import test from 'node:test';
import assert from 'node:assert/strict';
import { api, clearLimits, col, day, orderFor, owner, product } from './helper.js';

const rose = await product('single-red-rose'); // ready-made, 650, stock 18
const bouquet = await product('midnight-rose-bouquet'); // made to order, 4500, 14 days
const line = (p, quantity = 1, options = {}) => ({ productId: p._id, name: p.name, options, quantity });
const place = (items, extra, token) => api('POST', '/orders', orderFor(items, extra), token);
const stock = async () => (await product('single-red-rose')).stock;

test('the server sets prices, options and totals itself', async () => {
  const { status, data: o } = await place([{ ...line(bouquet, 2, { Size: 'Medium', Wrapping: 'Luxury Black' }), unitPrice: 1 }], { customerId: 'someone-else', total: 1 });
  assert.equal(status, 201);
  assert.equal(o.orderNumber, 'MB-10001');
  assert.equal(o.items[0].unitPrice, 6300);
  assert.deepEqual([o.subtotal, o.deliveryFee, o.total], [12600, 450, 13050]);
  assert.equal(o.customer.phone, '03001112223');
  assert.equal(o.customerId, null);
  assert.ok(!('adminNotes' in o));
  assert.equal((await place([line(bouquet)])).status, 400, 'required option');
  assert.equal((await place([line(bouquet, 1, { Size: 'Huge' })])).status, 409, 'unknown option');
  assert.equal((await place([line(rose, 0)])).status, 400);
  assert.equal((await place([line(rose, -5)])).status, 400);
  assert.equal((await place([{ ...line(rose), productId: 'p-1' }])).status, 404);
  assert.equal((await place([line(rose, 2)], { expectedTotal: 100 })).status, 409, 'price changed since the cart was filled');
  assert.equal((await place([line(rose, 1)])).status, 400, 'minimum order');
});

test('delivery date rules', async () => {
  const at = async (requestedDate, item = line(bouquet, 1, { Size: 'Small' })) => (await place([item], { requestedDate })).status;
  assert.equal(await at(day(13)), 409);
  assert.equal(await at(day(14)), 201);
  assert.equal(await at('2027-02-30'), 400);
  await api('PUT', '/admin/settings', { blockedDates: [day(25)] }, owner);
  assert.equal(await at(day(25)), 409);
});

test('simultaneous orders never oversell stock, capacity or coupons', async () => {
  await clearLimits();
  const before = await stock();
  await (await col('products')).updateOne({ slug: 'single-red-rose' }, { $set: { stock: 5 } });
  const results = await Promise.all(Array.from({ length: 6 }, (_, i) => place([line(rose, 2)], { requestedDate: day(30 + i) })));
  assert.equal(results.filter((x) => x.status === 201).length, 2);
  assert.equal(await stock(), 1);
  assert.equal(new Set(results.filter((x) => x.status === 201).map((x) => x.data.orderNumber)).size, 2);

  await (await col('products')).updateOne({ slug: 'single-red-rose' }, { $set: { stock: before } });
  const full = await Promise.all(Array.from({ length: 7 }, () => place([line(bouquet, 1, { Size: 'Small' })], { requestedDate: day(40) })));
  assert.equal(full.filter((x) => x.status === 201).length, 5, 'daily capacity is 5');

  await clearLimits();
  await api('POST', '/admin/coupons', { code: 'once', type: 'percent', value: 10, minOrder: 0, startDate: '', endDate: '', usageLimit: 1, active: true, freeDelivery: false }, owner);
  const c = await Promise.all([50, 51, 52].map((d) => place([line(rose, 2)], { requestedDate: day(d), couponCode: 'once' })));
  assert.equal(c.filter((x) => x.status === 201).length, 1);
  assert.equal(c.find((x) => x.status === 201).data.discount, 130);
});

test('a repeated request returns the same order', async () => {
  await clearLimits();
  const before = await stock();
  const body = { requestId: 'checkout-1234', requestedDate: day(60) };
  const [a, b] = await Promise.all([place([line(rose, 2)], body), place([line(rose, 2)], body)]);
  assert.equal(a.data.orderNumber, b.data.orderNumber);
  assert.equal(await stock(), before - 2);
});

test('tracking needs the right phone, and hides private data', async () => {
  const o = (await place([line(rose, 2)], { requestedDate: day(61) })).data;
  await api('POST', `/admin/orders/${o._id}/notes`, { text: 'secret note' }, owner);
  await api('PUT', `/admin/orders/${o._id}/status`, { status: 'Confirmed', note: 'ok' }, owner);
  assert.equal((await api('POST', '/orders/track', { orderNumber: o.orderNumber, phone: '03009999999' })).status, 404);
  const t = await api('POST', '/orders/track', { orderNumber: o.orderNumber.toLowerCase(), phone: '03001112223' });
  assert.equal(t.data.status, 'Confirmed');
  assert.ok(!/secret note|owner@/.test(JSON.stringify(t.data)));
});

test('cancelling returns stock, re-opening takes it again', async () => {
  const o = (await place([line(rose, 3)], { requestedDate: day(62) })).data;
  const after = await stock();
  const set = (status) => api('PUT', `/admin/orders/${o._id}/status`, { status }, owner);
  await set('Cancelled');
  assert.equal(await stock(), after + 3);
  assert.equal((await set('Cancelled')).status, 409);
  assert.equal(await stock(), after + 3);
  await set('Confirmed');
  assert.equal(await stock(), after);
  assert.equal((await set('Nonsense')).status, 400);
});

test('customers see only their own orders and review only what they received', async () => {
  await clearLimits();
  const join = async (email) => (await api('POST', '/auth/register', { name: 'C', email, phone: '03331112223', password: 'password1' })).data.token;
  const [ali, eve] = await Promise.all([join('ali@example.com'), join('eve@example.com')]);
  const o = (await place([line(rose, 2)], { requestedDate: day(63) }, ali)).data;
  assert.equal((await api('GET', '/orders/mine', null, ali)).data.length, 1);
  assert.equal((await api('GET', `/orders/mine/${o._id}`, null, eve)).status, 404);
  const review = (t) => api('POST', `/products/${rose._id}/reviews`, { rating: 5, comment: 'Lovely', name: 'Fake', status: 'approved' }, t);
  assert.equal((await review(ali)).status, 403);
  await api('PUT', `/admin/orders/${o._id}/status`, { status: 'Delivered' }, owner);
  const made = await review(ali);
  assert.deepEqual([made.status, made.data.status, made.data.name], [201, 'pending', 'C']);
  assert.equal((await review(ali)).status, 409);
  assert.equal((await api('GET', `/products/${rose._id}/reviews`)).data.length, 0);
  await api('PUT', `/admin/reviews/${made.data._id}`, { status: 'approved' }, owner);
  assert.equal((await api('GET', `/products/${rose._id}/reviews`)).data.length, 1);
  const customers = (await api('GET', '/admin/customers', null, owner)).data;
  assert.equal(customers.find((c) => c.email === 'ali@example.com').orderCount, 1);
  assert.ok(customers.some((c) => !c.registered && c.phone === '03001112223'));
});
