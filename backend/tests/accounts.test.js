import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { api, clearLimits, col, login, owner } from './helper.js';

const person = { name: 'Sara', email: 'Sara@Example.com', phone: '0300-1234567', password: 'password1' };

test('register, login, profile, addresses and password change', async () => {
  const reg = await api('POST', '/auth/register', { ...person, role: 'admin' });
  assert.equal(reg.status, 201);
  assert.equal(reg.data.user.role, 'customer');
  assert.equal(reg.data.user.phone, '03001234567');
  assert.ok(!JSON.stringify(reg.data).includes('passwordHash'));
  assert.equal((await api('POST', '/auth/register', person)).status, 409);
  assert.equal((await api('POST', '/auth/login', { email: person.email, password: 'wrong' })).status, 401);
  assert.equal((await api('POST', '/auth/login', { email: { $ne: null }, password: 'x' })).status, 400);
  assert.equal((await api('POST', '/auth/admin/login', { email: person.email, password: person.password })).status, 403);

  const { token } = reg.data;
  let u = (await api('POST', '/users/me/addresses', { label: 'Home', address: 'A', city: 'Lahore' }, token)).data;
  assert.equal(u.addresses[0].isDefault, true);
  u = (await api('POST', '/users/me/addresses', { label: 'Work', address: 'B', city: 'Karachi', isDefault: true }, token)).data;
  assert.deepEqual(u.addresses.map((a) => a.isDefault), [false, true]);
  u = (await api('DELETE', `/users/me/addresses/${u.addresses[1]._id}`, null, token)).data;
  assert.deepEqual(u.addresses.map((a) => a.isDefault), [true]);

  assert.equal((await api('PUT', '/users/me/password', { current: 'nope', next: 'password2' }, token)).status, 400);
  const changed = await api('PUT', '/users/me/password', { current: 'password1', next: 'password2' }, token);
  assert.equal((await api('GET', '/auth/me', null, token)).status, 401, 'old sessions end');
  assert.equal((await api('GET', '/auth/me', null, changed.data.token)).status, 200);
});

test('password reset works once and never reveals accounts', async () => {
  const known = await api('POST', '/auth/forgot-password', { email: 'sara@example.com' });
  const unknown = await api('POST', '/auth/forgot-password', { email: 'nobody@example.com' });
  assert.deepEqual(known.data, unknown.data);
  const token = 'a'.repeat(64);
  await (await col('users')).updateOne({ email: 'sara@example.com' }, { $set: { resetTokenHash: createHash('sha256').update(token).digest('hex') } });
  assert.equal((await api('POST', '/auth/reset-password', { token, password: 'password3' })).status, 200);
  assert.equal((await api('POST', '/auth/reset-password', { token, password: 'password4' })).status, 400);
  assert.ok(await login('sara@example.com', 'password3'));
});

test('staff only get what they were granted and cannot escalate', async () => {
  const add = (email, permissions, token = owner) => api('POST', '/admin/staff', { name: 'S', email, password: 'temp-pass-1', role: 'admin', permissions }, token);
  const s1 = await add('manager@shop.test', ['orders', 'staff']);
  assert.equal(s1.status, 201);
  assert.equal(s1.data.role, 'staff');
  const s2 = await add('settings@shop.test', ['settings']);
  const manager = await login('manager@shop.test', 'temp-pass-1', true);

  assert.equal((await api('GET', '/admin/orders', null, manager)).status, 200);
  for (const p of ['/admin/coupons', '/admin/customers', '/admin/audit-log', '/admin/seo', '/admin/google', '/admin/cms']) assert.equal((await api('GET', p, null, manager)).status, 403, p);
  assert.equal((await api('PUT', '/admin/settings', { tagline: 'x' }, manager)).status, 403);
  assert.equal((await add('x@shop.test', ['settings'], manager)).status, 403, 'cannot grant what they lack');
  assert.equal((await api('PUT', `/admin/staff/${s1.data._id}`, { permissions: ['orders', 'staff', 'settings'] }, manager)).status, 403);
  assert.equal((await api('PUT', `/admin/staff/${s2.data._id}`, { password: 'taken-over' }, manager)).status, 403, 'cannot take over stronger accounts');
  const team = (await api('GET', '/admin/staff', null, manager)).data;
  assert.equal((await api('PUT', `/admin/staff/${team.find((t) => t.role === 'admin')._id}`, { password: 'taken-over' }, manager)).status, 403);

  await api('PUT', `/admin/staff/${s1.data._id}`, { disabled: true }, owner);
  assert.equal((await api('GET', '/admin/orders', null, manager)).status, 401, 'disabling ends the session');
});

test('every admin endpoint refuses visitors and customers', async () => {
  const customer = await login('sara@example.com', 'password3');
  for (const p of ['orders', 'customers', 'staff', 'coupons', 'reviews', 'enquiries', 'cms', 'inventory/log', 'audit-log', 'seo', 'google', 'google/report']) {
    assert.equal((await api('GET', `/admin/${p}`)).status, 401, p);
    assert.equal((await api('GET', `/admin/${p}`, null, customer)).status, 403, p);
  }
});

test('login attempts are limited', async () => {
  await clearLimits();
  const tries = [];
  for (let i = 0; i < 11; i++) tries.push((await api('POST', '/auth/login', { email: 'owner@shop.test', password: 'bad' })).status);
  assert.deepEqual([tries[0], tries.at(-1)], [401, 429]);
});
