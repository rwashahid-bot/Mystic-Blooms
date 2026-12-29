// Login, registration, password reset, profile and addresses
import { createHash, randomBytes } from 'node:crypto';
import { Router } from 'express';
import { ObjectId } from 'mongodb';
import { z } from 'zod';
import { audit } from '../lib/audit.js';
import { checkPassword, hashPassword, isTeam, publicUser, requireUser, signToken } from '../lib/auth.js';
import { config } from '../lib/config.js';
import { col } from '../lib/db.js';
import { resetEmail } from '../lib/email.js';
import { HttpError, parse } from '../lib/http.js';
import { rateLimit } from '../lib/rateLimit.js';
import { isPkPhone, normalizePhone } from '../lib/util.js';

const r = Router();

const email = z.string().trim().toLowerCase().max(200).pipe(z.email('Enter a valid email.'));
const name = z.string().trim().min(1, 'Name is required.').max(100);
const phone = z.string().max(30).refine(isPkPhone, 'Enter a valid mobile number, e.g. 03001234567.').transform(normalizePhone);
const newPassword = z.string().min(8, 'Password must be at least 8 characters.').max(72, 'Password is too long (maximum 72 characters).');
const sha256 = (s) => createHash('sha256').update(s).digest('hex');

const login = (adminOnly) => async (req, res) => {
  const body = parse(z.object({ email: z.string().max(200), password: z.string().max(200) }), req.body);
  const user = await (await col('users')).findOne({ email: body.email.trim().toLowerCase() });
  if (!(await checkPassword(body.password, user?.passwordHash))) throw new HttpError(401, 'Invalid email or password.');
  if (user.disabled) throw new HttpError(403, 'This account has been disabled.');
  if (adminOnly && !isTeam(user)) throw new HttpError(403, 'You do not have admin access.');
  if (isTeam(user)) await audit({ user }, 'login', 'user', user._id);
  res.json({ token: signToken(user), user: publicUser(user) });
};
const loginLimits = [rateLimit('login-ip', 40, 15), rateLimit('login', 10, 15, (req) => `${req.ip}|${String(req.body?.email).toLowerCase()}`)];
r.post('/auth/login', loginLimits, login(false));
r.post('/auth/admin/login', loginLimits, login(true));

r.post('/auth/register', rateLimit('register', 10, 60), async (req, res) => {
  const { password, ...data } = parse(z.object({ name, email, phone, password: newPassword }), req.body);
  const user = { ...data, passwordHash: await hashPassword(password), role: 'customer', addresses: [], tokenVersion: 0, createdAt: new Date() };
  await (await col('users')).insertOne(user);
  res.status(201).json({ token: signToken(user), user: publicUser(user) });
});

r.get('/auth/me', requireUser, (req, res) => res.json(publicUser(req.user)));

r.post('/auth/forgot-password', rateLimit('forgot-ip', 10, 60), rateLimit('forgot', 3, 60, (req) => String(req.body?.email).toLowerCase()), async (req, res) => {
  const body = parse(z.object({ email }), req.body);
  const users = await col('users');
  const user = await users.findOne({ email: body.email, disabled: { $ne: true } });
  if (user) {
    const token = randomBytes(32).toString('hex');
    // Only the hash is stored, so a leaked database cannot be used to reset passwords
    await users.updateOne({ _id: user._id }, { $set: { resetTokenHash: sha256(token), resetExpires: new Date(Date.now() + 3600000) } });
    await resetEmail(user, `${config.siteUrl}/reset-password?token=${token}`);
  }
  res.json({ message: 'If an account exists for this email, a reset link has been sent.' });
});

r.post('/auth/reset-password', rateLimit('reset', 10, 60), async (req, res) => {
  const { token, password } = parse(z.object({ token: z.string().length(64, 'This reset link is not valid.'), password: newPassword }), req.body);
  const done = await (await col('users')).updateOne(
    { resetTokenHash: sha256(token), resetExpires: { $gt: new Date() } },
    { $set: { passwordHash: await hashPassword(password) }, $unset: { resetTokenHash: '', resetExpires: '' }, $inc: { tokenVersion: 1 } }
  );
  if (!done.matchedCount) throw new HttpError(400, 'This reset link is invalid or has expired. Please request a new one.');
  res.json({ message: 'Password changed. You can now log in.' });
});

r.put('/users/me', requireUser, async (req, res) => {
  const data = parse(z.object({ name, email, phone }), req.body);
  res.json(publicUser(await (await col('users')).findOneAndUpdate({ _id: req.user._id }, { $set: data }, { returnDocument: 'after' })));
});

r.put('/users/me/password', requireUser, rateLimit('password', 10, 15, (req) => req.user._id), async (req, res) => {
  const { current, next } = parse(z.object({ current: z.string().max(200), next: newPassword }), req.body);
  if (!(await checkPassword(current, req.user.passwordHash))) throw new HttpError(400, 'Current password is incorrect.');
  const user = await (await col('users')).findOneAndUpdate({ _id: req.user._id }, { $set: { passwordHash: await hashPassword(next) }, $inc: { tokenVersion: 1 } }, { returnDocument: 'after' });
  // Every other device is logged out; this one continues with the new token
  res.json({ ok: true, token: signToken(user) });
});

const address = z.object({
  label: z.string().trim().max(40).default('Home'),
  address: z.string().trim().min(1, 'Address is required.').max(400),
  city: z.string().trim().min(1, 'City is required.').max(80),
  postalCode: z.string().trim().max(20).default(''),
  isDefault: z.boolean().default(false),
});
const saveAddresses = async (req, res, addresses) => {
  if (addresses.length && !addresses.some((a) => a.isDefault)) addresses[0].isDefault = true;
  res.json(publicUser(await (await col('users')).findOneAndUpdate({ _id: req.user._id }, { $set: { addresses } }, { returnDocument: 'after' })));
};
const others = (req, isDefault) => (req.user.addresses || []).map((a) => ({ ...a, isDefault: isDefault ? false : a.isDefault }));

r.post('/users/me/addresses', requireUser, async (req, res) => {
  const data = parse(address, req.body);
  if ((req.user.addresses || []).length >= 20) throw new HttpError(400, 'You can save up to 20 addresses.');
  await saveAddresses(req, res, [...others(req, data.isDefault), { ...data, _id: new ObjectId().toString() }]);
});
r.put('/users/me/addresses/:id', requireUser, async (req, res) => {
  const data = parse(address, req.body);
  const list = others(req, data.isDefault);
  if (!list.some((a) => a._id === req.params.id)) throw new HttpError(404, 'Address not found');
  await saveAddresses(req, res, list.map((a) => (a._id === req.params.id ? { ...data, _id: a._id } : a)));
});
r.delete('/users/me/addresses/:id', requireUser, (req, res) => saveAddresses(req, res, others(req, false).filter((a) => a._id !== req.params.id)));

export default r;
