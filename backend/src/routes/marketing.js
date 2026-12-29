// Coupons, reviews and enquiries
import { Router } from 'express';
import { z } from 'zod';
import { audit } from '../lib/audit.js';
import { allow, requireUser } from '../lib/auth.js';
import { col, getSingleton, oid } from '../lib/db.js';
import { enquiryEmail } from '../lib/email.js';
import { HttpError, parse } from '../lib/http.js';
import { saveImage } from '../lib/media.js';
import { rateLimit } from '../lib/rateLimit.js';
import { checkCoupon, isPkPhone, isRealDate, normalizePhone } from '../lib/util.js';
import { seedSettings } from '../seed/defaults.js';

const r = Router();
const text = (max) => z.string().trim().max(max);
const optionalDate = z.string().refine((s) => !s || isRealDate(s), 'Enter a valid date.');
const found = (doc, what) => {
  if (!doc) throw new HttpError(404, `${what} not found`);
  return doc;
};

// ---------- Coupons ----------
const coupon = z.object({
  code: z.string().trim().toUpperCase().regex(/^[A-Z0-9_-]{3,20}$/, 'Code must be 3–20 letters/numbers.'),
  type: z.enum(['percent', 'fixed']), value: z.number().min(0).max(10_000_000), minOrder: z.number().min(0),
  startDate: optionalDate, endDate: optionalDate, usageLimit: z.number().int().min(0), active: z.boolean(), freeDelivery: z.boolean(),
}).refine((c) => c.type !== 'percent' || c.value <= 100, 'Percentage must be 1–100.');

r.post('/coupons/validate', rateLimit('coupon', 30, 10), async (req, res) => {
  const { code, subtotal } = parse(z.object({ code: text(40), subtotal: z.number().min(0) }), req.body);
  const c = await (await col('coupons')).findOne({ code: code.toUpperCase() });
  const problem = checkCoupon(c, subtotal);
  if (problem) throw new HttpError(400, problem);
  const { used, usageLimit, createdAt, updatedAt, ...safe } = c;
  res.json(safe);
});
r.get('/admin/coupons', allow('coupons'), async (_req, res) => res.json(await (await col('coupons')).find().sort({ createdAt: -1 }).toArray()));
r.post('/admin/coupons', allow('coupons'), async (req, res) => {
  const c = { ...parse(coupon, req.body), used: 0, createdAt: new Date() };
  await (await col('coupons')).insertOne(c);
  await audit(req, 'create', 'coupon', c._id, c.code);
  res.status(201).json(c);
});
r.put('/admin/coupons/:id', allow('coupons'), async (req, res) => {
  const data = parse(coupon, req.body);
  const c = found(await (await col('coupons')).findOneAndUpdate({ _id: oid(req.params.id, 'Coupon') }, { $set: { ...data, updatedAt: new Date() } }, { returnDocument: 'after' }), 'Coupon');
  await audit(req, 'update', 'coupon', c._id, c.code);
  res.json(c);
});
r.delete('/admin/coupons/:id', allow('coupons'), async (req, res) => {
  const c = found(await (await col('coupons')).findOneAndDelete({ _id: oid(req.params.id, 'Coupon') }), 'Coupon');
  await audit(req, 'delete', 'coupon', c._id, c.code);
  res.json({ ok: true });
});

// ---------- Reviews ----------
r.get('/products/:id/reviews', async (req, res) =>
  res.json(await (await col('reviews')).find({ productId: req.params.id, status: 'approved' }, { projection: { userId: 0, orderId: 0 } }).sort({ createdAt: -1 }).toArray()));
r.post('/products/:id/reviews', requireUser, async (req, res) => {
  const data = parse(z.object({ rating: z.number().int().min(1).max(5), comment: text(1000).min(1, 'Please write a short comment.') }), req.body);
  const userId = String(req.user._id);
  const order = await (await col('orders')).findOne({ customerId: userId, status: 'Delivered', 'items.productId': req.params.id });
  if (!order) throw new HttpError(403, 'Only customers with a delivered order of this product can leave a review.');
  const review = { productId: req.params.id, userId, orderId: String(order._id), name: req.user.name, ...data, status: 'pending', createdAt: new Date() };
  await (await col('reviews')).insertOne(review);
  res.status(201).json(review);
});
r.get('/admin/reviews', allow('reviews'), async (_req, res) => res.json(await (await col('reviews')).find().sort({ createdAt: -1 }).toArray()));
r.put('/admin/reviews/:id', allow('reviews'), async (req, res) => {
  const { status } = parse(z.object({ status: z.enum(['pending', 'approved', 'rejected']) }), req.body);
  const review = found(await (await col('reviews')).findOneAndUpdate({ _id: oid(req.params.id, 'Review') }, { $set: { status, publishedAt: status === 'approved' ? new Date() : null } }, { returnDocument: 'after' }), 'Review');
  await audit(req, `review-${status}`, 'review', review._id);
  res.json(review);
});
r.delete('/admin/reviews/:id', allow('reviews'), async (req, res) => {
  const review = found(await (await col('reviews')).findOneAndDelete({ _id: oid(req.params.id, 'Review') }), 'Review');
  await audit(req, 'delete', 'review', review._id);
  res.json({ ok: true });
});

// ---------- Enquiries ----------
const person = {
  name: text(100).min(1, 'Please enter your name.'),
  phone: z.string().max(30).refine((s) => !s || isPkPhone(s), 'Enter a valid mobile number.').transform(normalizePhone).default(''),
  email: z.union([z.literal(''), z.email('Enter a valid email.')]).default(''),
  message: text(5000).min(10, 'Message should be at least 10 characters.'),
};
const enquiry = z.discriminatedUnion('type', [
  z.object({ type: z.literal('contact'), ...person, subject: text(200).min(1, 'Please add a subject.') }),
  z.object({
    type: z.literal('custom'), ...person, occasion: text(100).default(''), colours: text(300).default(''), budget: text(60).default(''), size: text(60).default(''),
    deliveryDate: optionalDate.default(''), city: text(80).default(''), referenceImage: z.string().max(4_000_000).default(''),
  }),
]);
r.post('/enquiries', rateLimit('enquiry', 6, 10), async (req, res) => {
  const { referenceImage, ...data } = parse(enquiry, req.body);
  if (!data.phone && !data.email) throw new HttpError(400, 'Enter a valid phone number or email.');
  const doc = { ...data, userId: req.user ? String(req.user._id) : null, status: 'new', createdAt: new Date() };
  if (data.type === 'custom') {
    doc.referenceImage = '';
    if (referenceImage) {
      const base64 = /^data:image\/[a-z+.-]+;base64,([A-Za-z0-9+/=]+)$/.exec(referenceImage)?.[1];
      if (!base64) throw new HttpError(400, 'The reference image could not be read.');
      doc.referenceImage = await saveImage(Buffer.from(base64, 'base64'), req, 'enquiry');
    }
  }
  await (await col('enquiries')).insertOne(doc);
  await enquiryEmail(doc, await getSingleton('settings', seedSettings));
  res.status(201).json({ ok: true, _id: doc._id });
});
r.get('/admin/enquiries', allow('enquiries'), async (_req, res) => res.json(await (await col('enquiries')).find().sort({ createdAt: -1 }).toArray()));
r.put('/admin/enquiries/:id', allow('enquiries'), async (req, res) => {
  const data = parse(z.object({ status: z.enum(['new', 'replied', 'quoted', 'converted', 'closed']).optional(), quote: z.number().min(0).max(100_000_000).optional() }), req.body);
  const e = found(await (await col('enquiries')).findOneAndUpdate({ _id: oid(req.params.id, 'Enquiry') }, { $set: { ...data, updatedAt: new Date() } }, { returnDocument: 'after' }), 'Enquiry');
  await audit(req, 'update', 'enquiry', e._id, data.status || '');
  res.json(e);
});
r.delete('/admin/enquiries/:id', allow('enquiries'), async (req, res) => {
  const e = found(await (await col('enquiries')).findOneAndDelete({ _id: oid(req.params.id, 'Enquiry') }), 'Enquiry');
  const mediaId = /\/api\/media\/([a-f0-9]{32})$/.exec(e.referenceImage || '')?.[1];
  if (mediaId) await (await col('media')).deleteOne({ _id: mediaId, source: 'enquiry' });
  await audit(req, 'delete', 'enquiry', e._id);
  res.json({ ok: true });
});

export default r;
