// Checkout, order tracking and order management
import { Router } from 'express';
import { z } from 'zod';
import { audit } from '../lib/audit.js';
import { allow, requireUser } from '../lib/auth.js';
import { col, getSingleton, oid, withTx } from '../lib/db.js';
import { orderEmails, statusEmail } from '../lib/email.js';
import { HttpError, parse } from '../lib/http.js';
import { rateLimit } from '../lib/rateLimit.js';
import { calcTotals, checkCoupon, checkDeliveryDate, deliveryFee, isPkPhone, isRealDate, normalizePhone, pkDate, unitPrice } from '../lib/util.js';
import { seedSettings } from '../seed/defaults.js';

const r = Router();
export const PAYMENT_STATUSES = ['Unpaid', 'Awaiting Verification', 'Partially Paid', 'Paid', 'Refunded', 'Failed'];

const text = (max) => z.string().trim().max(max);
const phone = z.string().max(30).refine(isPkPhone, 'Enter a valid mobile number, e.g. 03001234567.').transform(normalizePhone);

const orderInput = z.object({
  requestId: z.string().min(8).max(64).optional(),
  expectedTotal: z.number().optional(),
  customer: z.object({ name: text(100).min(1, 'Please enter your full name.'), phone, email: z.union([z.literal(''), z.email('Enter a valid email address.')]).default('') }),
  shipping: z.object({ address: text(400).min(8, 'Please enter your complete address.'), city: text(80).min(1, 'Please select your city.'), zone: text(80).optional(), postalCode: text(20).default(''), notes: text(500).default('') }),
  recipient: z.discriminatedUnion('isGift', [
    z.object({ isGift: z.literal(false) }),
    z.object({ isGift: z.literal(true), name: text(100).min(1, "Recipient's name is required."), phone, message: text(300).default(''), hidePrices: z.boolean().default(true) }),
  ]).default({ isGift: false }),
  requestedDate: z.string().refine(isRealDate, 'Please choose a delivery date.'),
  items: z.array(z.object({
    productId: z.string().max(40), name: text(200).default('This item'),
    options: z.record(z.string().max(60), z.string().max(120)).default({}),
    personalisation: z.object({ recipientName: text(100).optional(), messageCard: text(300).optional(), colourPreference: text(200).optional(), specialInstructions: text(500).optional() }).default({}),
    quantity: z.number().int().min(1).max(99),
  })).min(1, 'Your cart is empty.').max(50),
  couponCode: text(40).default(''),
  payment: z.object({ method: text(30), reference: text(100).default('') }),
});

/** Customers never see private notes, staff emails or internal flags. */
const publicOrder = ({ adminNotes, seen, requestId, payment, statusHistory, ...o }) => ({
  ...o,
  payment: { method: payment.method, status: payment.status, reference: payment.reference },
  statusHistory: statusHistory.map(({ by, ...h }) => h),
});

r.get('/orders/capacity', async (_req, res) => {
  const rows = await (await col('orders')).aggregate([{ $match: { status: { $ne: 'Cancelled' }, requestedDate: { $gte: pkDate(-1) } } }, { $group: { _id: '$requestedDate', n: { $sum: 1 } } }]).toArray();
  res.json(Object.fromEntries(rows.map((x) => [x._id, x.n])));
});

r.post('/orders', rateLimit('order', 20, 60), async (req, res) => {
  const input = parse(orderInput, req.body);
  const settings = await getSingleton('settings', seedSettings);
  if (settings.storeStatus === 'closed') throw new HttpError(409, 'The store is temporarily closed and not accepting orders.');
  if (!settings.paymentMethods.some((m) => m.enabled && m.id === input.payment.method)) throw new HttpError(400, 'Please choose a payment method.');
  if (deliveryFee(input.shipping.city, settings, 0) === null) throw new HttpError(400, `Sorry, we do not deliver to ${input.shipping.city} yet.`);

  let repeated = false;
  const order = await withTx(async (session, db) => {
    // Taking the number first makes simultaneous checkouts run one after another, so stock,
    // daily capacity and coupon limits cannot be exceeded. A failed order gives its number back.
    const { seq } = await db.collection('counters').findOneAndUpdate({ _id: 'order' }, { $inc: { seq: 1 } }, { session, returnDocument: 'after' });

    // The same checkout sent twice (double click, lost connection) returns the first order
    const existing = input.requestId && (await db.collection('orders').findOne({ requestId: input.requestId, 'customer.phone': input.customer.phone }, { session }));
    repeated = Boolean(existing);
    if (existing) return existing;

    const products = db.collection('products');
    const now = new Date();
    const items = [];
    for (const line of input.items) {
      const p = await products.findOne({ _id: oid(line.productId, `"${line.name}"`) }, { session });
      if (!p || p.status !== 'published' || !p.available) throw new HttpError(409, `"${line.name}" is no longer available.`);
      if (p.type === 'custom') throw new HttpError(400, `"${p.name}" needs a quote first. Please use the custom order form.`);
      for (const [name, value] of Object.entries(line.options)) {
        if (!p.options.some((o) => o.name === name && o.values.some((v) => v.label === value))) throw new HttpError(409, `The options of "${p.name}" have changed. Please add it to your cart again.`);
      }
      const missing = p.options.find((o) => o.required && !line.options[o.name]);
      if (missing) throw new HttpError(400, `Please choose a ${missing.name.toLowerCase()} for "${p.name}".`);

      if (p.type === 'ready-made') {
        const after = await products.findOneAndUpdate({ _id: p._id, stock: { $gte: line.quantity } }, { $inc: { stock: -line.quantity, sold: line.quantity } }, { session, returnDocument: 'after' });
        if (!after) throw new HttpError(409, `Only ${p.stock ?? 0} left of "${p.name}".`);
        await db.collection('inventoryLog').insertOne({ productId: String(p._id), change: -line.quantity, reason: `Order ${settings.orderPrefix}-${seq}`, stockAfter: after.stock, at: now }, { session });
      } else {
        await products.updateOne({ _id: p._id }, { $inc: { sold: line.quantity } }, { session });
      }
      const price = unitPrice(p, line.options);
      items.push({
        productId: String(p._id), name: p.name, sku: p.sku, type: p.type, color: p.color, image: p.images?.[0] || '',
        options: line.options, personalisation: line.personalisation, leadTimeDays: p.leadTimeDays, unitPrice: price, quantity: line.quantity, lineTotal: price * line.quantity,
      });
    }

    const sameDay = await db.collection('orders').countDocuments({ requestedDate: input.requestedDate, status: { $ne: 'Cancelled' } }, { session });
    const dateError = checkDeliveryDate(input.requestedDate, items, settings, sameDay);
    if (dateError) throw new HttpError(409, dateError);

    const subtotal = items.reduce((s, i) => s + i.lineTotal, 0);
    if (settings.minOrderValue && subtotal < settings.minOrderValue) throw new HttpError(400, `Minimum order value is Rs. ${settings.minOrderValue}.`);
    let coupon = null;
    if (input.couponCode) {
      coupon = await db.collection('coupons').findOne({ code: input.couponCode.toUpperCase() }, { session });
      const problem = checkCoupon(coupon, subtotal);
      if (problem) throw new HttpError(409, problem);
      await db.collection('coupons').updateOne({ _id: coupon._id }, { $inc: { used: 1 } }, { session });
    }
    const totals = calcTotals({ items, coupon, fee: deliveryFee(input.shipping.city, settings, subtotal) });
    // Never charge more than the customer saw on the button
    if (input.expectedTotal !== undefined && totals.total > input.expectedTotal) {
      throw new HttpError(409, `Prices have changed: your new total is Rs. ${totals.total.toLocaleString('en-PK')}. Please review your order and try again.`);
    }

    const status = settings.orderStatuses[0] || 'New';
    const doc = {
      orderNumber: `${settings.orderPrefix || 'MB'}-${seq}`,
      ...(input.requestId && { requestId: input.requestId }),
      customerId: req.user?.role === 'customer' ? String(req.user._id) : null,
      customer: input.customer, shipping: input.shipping, recipient: input.recipient, requestedDate: input.requestedDate,
      items, ...totals, couponCode: coupon?.code || '',
      payment: { method: input.payment.method, reference: input.payment.reference, status: input.payment.method !== 'cod' && input.payment.reference ? 'Awaiting Verification' : 'Unpaid' },
      status, statusHistory: [{ status, at: now, note: 'Order placed' }],
      adminNotes: [], courier: { name: '', tracking: '', dispatchDate: '' }, seen: false, createdAt: now, updatedAt: now,
    };
    await db.collection('orders').insertOne(doc, { session });
    return doc;
  });

  if (!repeated) await orderEmails(order, settings);
  res.status(repeated ? 200 : 201).json(publicOrder(order));
});

r.post('/orders/track', rateLimit('track', 30, 15), async (req, res) => {
  const { orderNumber, phone: p } = parse(z.object({ orderNumber: text(40), phone: z.string().max(30) }), req.body);
  const o = await (await col('orders')).findOne({ orderNumber: orderNumber.toUpperCase(), 'customer.phone': normalizePhone(p) });
  if (!o) throw new HttpError(404, 'No order found with this order number and phone.');
  res.json(publicOrder(o));
});

r.get('/orders/mine', requireUser, async (req, res) => {
  const list = await (await col('orders')).find({ customerId: String(req.user._id) }).sort({ createdAt: -1 }).toArray();
  res.json(list.map(publicOrder));
});
r.get('/orders/mine/:id', requireUser, async (req, res) => {
  const { id } = req.params;
  const o = await (await col('orders')).findOne({ customerId: String(req.user._id), ...(/^[a-f0-9]{24}$/i.test(id) ? { _id: oid(id) } : { orderNumber: id }) });
  if (!o) throw new HttpError(404, 'Order not found');
  res.json(publicOrder(o));
});

// ---------- Admin ----------
r.get('/admin/orders', allow('orders', 'dashboard', 'reports'), async (_req, res) => res.json(await (await col('orders')).find().sort({ createdAt: -1 }).toArray()));

const patchOrder = async (id, update) => {
  const o = await (await col('orders')).findOneAndUpdate({ _id: oid(id, 'Order') }, { ...update, $set: { updatedAt: new Date(), ...update.$set } }, { returnDocument: 'after' });
  if (!o) throw new HttpError(404, 'Order not found');
  return o;
};
r.get('/admin/orders/:id', allow('orders'), async (req, res) => res.json(await patchOrder(req.params.id, { $set: { seen: true } })));

r.put('/admin/orders/:id/status', allow('orders'), async (req, res) => {
  const { status, note } = parse(z.object({ status: text(60), note: text(500).default('') }), req.body);
  const settings = await getSingleton('settings', seedSettings);
  if (!settings.orderStatuses.includes(status)) throw new HttpError(400, 'Unknown order status.');
  const _id = oid(req.params.id, 'Order');

  let previous;
  const order = await withTx(async (session, db) => {
    const orders = db.collection('orders');
    const o = await orders.findOne({ _id }, { session });
    if (!o) throw new HttpError(404, 'Order not found');
    if (o.status === status) throw new HttpError(409, `The order is already ${status}.`);
    previous = o.status;
    const now = new Date();

    // Cancelling returns stock and the coupon use; re-opening a cancelled order takes them again
    const cancel = status === 'Cancelled';
    if (cancel || o.status === 'Cancelled') {
      const sign = cancel ? 1 : -1;
      for (const i of o.items) {
        const id = oid(i.productId);
        const ready = i.type === 'ready-made';
        const after = await db.collection('products').findOneAndUpdate(
          { _id: id, ...(ready && !cancel && { stock: { $gte: i.quantity } }) },
          { $inc: { sold: -sign * i.quantity, ...(ready && { stock: sign * i.quantity }) } },
          { session, returnDocument: 'after' }
        );
        if (!after && ready && !cancel) throw new HttpError(409, `Not enough stock of "${i.name}" to re-open this order.`);
        if (after && ready) await db.collection('inventoryLog').insertOne({ productId: i.productId, change: sign * i.quantity, reason: `Order ${o.orderNumber} ${cancel ? 'cancelled' : 're-opened'}`, stockAfter: after.stock, at: now, by: req.user.email }, { session });
      }
      if (o.couponCode) await db.collection('coupons').updateOne({ code: o.couponCode }, { $inc: { used: -sign } }, { session });
    }
    return orders.findOneAndUpdate({ _id }, { $set: { status, updatedAt: now }, $push: { statusHistory: { status, at: now, note, by: req.user.email } } }, { session, returnDocument: 'after' });
  });
  await audit(req, 'status-change', 'order', _id, `${order.orderNumber}: ${previous} → ${status}`);
  await statusEmail(order, note, settings);
  res.json(order);
});

r.put('/admin/orders/:id/payment', allow('orders'), async (req, res) => {
  const { status } = parse(z.object({ status: z.enum(PAYMENT_STATUSES) }), req.body);
  const o = await patchOrder(req.params.id, { $set: { 'payment.status': status, 'payment.verifiedBy': req.user.email, 'payment.verifiedAt': new Date() } });
  await audit(req, 'payment-change', 'order', o._id, `${o.orderNumber}: ${status}`);
  res.json(o);
});
r.post('/admin/orders/:id/notes', allow('orders'), async (req, res) => {
  const { text: note } = parse(z.object({ text: text(2000).min(1, 'Write a note first.') }), req.body);
  res.status(201).json(await patchOrder(req.params.id, { $push: { adminNotes: { text: note, at: new Date(), by: req.user.email } } }));
});
r.put('/admin/orders/:id/courier', allow('orders'), async (req, res) => {
  const courier = parse(z.object({ name: text(80).default(''), tracking: text(80).default(''), dispatchDate: z.string().refine((s) => !s || isRealDate(s), 'Enter a valid date.').default('') }), req.body);
  const o = await patchOrder(req.params.id, { $set: { courier } });
  await audit(req, 'courier-update', 'order', o._id, `${o.orderNumber}: ${courier.name} ${courier.tracking}`);
  res.json(o);
});

export default r;
