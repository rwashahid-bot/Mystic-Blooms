// Customers, staff accounts and the audit log
import { Router } from 'express';
import { z } from 'zod';
import { audit } from '../lib/audit.js';
import { allow, hashPassword, PERMISSIONS, permissionsOf } from '../lib/auth.js';
import { col, oid } from '../lib/db.js';
import { HttpError, parse } from '../lib/http.js';
import { normalizePhone } from '../lib/util.js';

const r = Router();
const text = (max) => z.string().trim().max(max);

r.get('/admin/customers', allow('customers'), async (_req, res) => {
  const [users, orders] = await Promise.all([
    (await col('users')).find({ role: 'customer' }).toArray(),
    (await col('orders')).find({}, { projection: { orderNumber: 1, createdAt: 1, total: 1, status: 1, customer: 1, customerId: 1, 'shipping.city': 1 } }).sort({ createdAt: -1 }).toArray(),
  ]);
  const byId = new Map();
  const byPhone = new Map();
  for (const u of users) {
    const c = { _id: String(u._id), name: u.name, phone: u.phone || '', email: u.email, city: u.addresses?.[0]?.city || '', registered: true, notes: u.adminNotes || '', addresses: u.addresses || [], orders: [] };
    byId.set(c._id, c);
    if (c.phone && !byPhone.has(c.phone)) byPhone.set(c.phone, c);
  }
  const guests = [];
  for (const o of orders) {
    let c = byId.get(o.customerId) || byPhone.get(o.customer.phone);
    if (!c) {
      c = { _id: `guest-${o.customer.phone}`, name: o.customer.name, phone: o.customer.phone, email: o.customer.email, city: o.shipping.city, registered: false, notes: '', addresses: [], orders: [] };
      byPhone.set(c.phone, c);
      guests.push(c);
    }
    c.city ||= o.shipping.city;
    c.orders.push({ _id: o._id, orderNumber: o.orderNumber, createdAt: o.createdAt, total: o.total, status: o.status });
  }
  res.json([...byId.values(), ...guests].map((c) => ({
    ...c, orderCount: c.orders.length, lastOrder: c.orders[0]?.createdAt || null,
    totalSpend: c.orders.filter((o) => o.status !== 'Cancelled').reduce((s, o) => s + o.total, 0),
  })));
});
r.put('/admin/customers/:id/notes', allow('customers'), async (req, res) => {
  if (req.params.id.startsWith('guest-')) throw new HttpError(400, 'Notes can only be saved on registered customers for now.');
  const { notes } = parse(z.object({ notes: text(5000) }), req.body);
  const done = await (await col('users')).updateOne({ _id: oid(req.params.id, 'Customer'), role: 'customer' }, { $set: { adminNotes: notes } });
  if (!done.matchedCount) throw new HttpError(404, 'Customer not found');
  await audit(req, 'note', 'customer', req.params.id);
  res.json({ ok: true });
});

// ---------- Staff ----------
const staffView = (u) => ({ _id: u._id, name: u.name, email: u.email, phone: u.phone || '', role: u.role, permissions: permissionsOf(u), disabled: Boolean(u.disabled), createdAt: u.createdAt });
const staffShape = z.object({ name: text(100).min(1, 'Name is required.'), phone: text(30).transform(normalizePhone), permissions: z.array(z.enum(PERMISSIONS)), disabled: z.boolean() });
const password = z.string().min(8, 'Temporary password must be at least 8 characters.').max(72);

/** Nobody can hand out, or take over an account with, more access than they have themselves. */
const within = (req, permissions) => {
  const own = permissionsOf(req.user);
  if (permissions.some((p) => !own.includes(p))) throw new HttpError(403, 'You can only manage access that you have yourself.');
};
const target = async (req) => {
  const u = await (await col('users')).findOne({ _id: oid(req.params.id, 'Staff member'), role: { $in: ['admin', 'staff'] } });
  if (!u) throw new HttpError(404, 'Staff member not found');
  if (u.role === 'admin') throw new HttpError(403, 'The owner account cannot be changed here.');
  within(req, permissionsOf(u));
  return u;
};

r.get('/admin/staff', allow('staff'), async (_req, res) => res.json((await (await col('users')).find({ role: { $in: ['admin', 'staff'] } }).sort({ createdAt: 1 }).toArray()).map(staffView)));
r.post('/admin/staff', allow('staff'), async (req, res) => {
  const { password: pw, ...data } = parse(staffShape.partial({ phone: true, disabled: true }).extend({ email: z.string().trim().toLowerCase().pipe(z.email('Enter a valid email.')), password }), req.body);
  within(req, data.permissions);
  const u = { phone: '', disabled: false, ...data, role: 'staff', passwordHash: await hashPassword(pw), addresses: [], tokenVersion: 0, createdAt: new Date() };
  await (await col('users')).insertOne(u);
  await audit(req, 'create', 'staff', u._id, `${u.email} (${u.permissions.join(', ')})`);
  res.status(201).json(staffView(u));
});
r.put('/admin/staff/:id', allow('staff'), async (req, res) => {
  const { password: pw, ...data } = parse(staffShape.partial().extend({ password: password.optional() }), req.body);
  const u = await target(req);
  if (data.permissions) within(req, data.permissions);
  const lockOut = pw || data.disabled; // ends sessions that are already open
  const after = await (await col('users')).findOneAndUpdate({ _id: u._id }, { $set: { ...data, ...(pw && { passwordHash: await hashPassword(pw) }) }, $inc: { tokenVersion: lockOut ? 1 : 0 } }, { returnDocument: 'after' });
  await audit(req, 'update', 'staff', u._id, `${u.email}${data.permissions ? `: ${data.permissions.join(', ')}` : ''}${pw ? ' (password reset)' : ''}`);
  res.json(staffView(after));
});
r.delete('/admin/staff/:id', allow('staff'), async (req, res) => {
  const u = await target(req);
  await (await col('users')).deleteOne({ _id: u._id });
  await audit(req, 'delete', 'staff', u._id, u.email);
  res.json({ ok: true });
});

r.get('/admin/audit-log', allow('audit'), async (_req, res) => res.json(await (await col('auditLog')).find().sort({ at: -1 }).limit(500).toArray()));

export default r;
