// Starts the real app on a real (temporary) MongoDB. Every test file gets its own.
import { after } from 'node:test';
import { MongoMemoryReplSet } from 'mongodb-memory-server';

const mongo = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
Object.assign(process.env, { MONGODB_URI: mongo.getUri('test'), JWT_SECRET: 'x'.repeat(40), CLIENT_URL: 'https://shop.test', SMTP_HOST: '', NODE_ENV: 'test' });

const { default: app } = await import('../src/app.js');
const { seedStore } = await import('../src/seed/seed.js');
const { col, closeDb } = await import('../src/lib/db.js');
await seedStore({ admin: { email: 'owner@shop.test', password: 'owner-password' } });
const server = app.listen(0);
await new Promise((r) => server.once('listening', r));
export const base = `http://127.0.0.1:${server.address().port}`;

after(async () => {
  server.closeAllConnections();
  server.close();
  await closeDb();
  await mongo.stop();
});

export { col };
export const api = async (method, path, body, token, headers = {}) => {
  const raw = Buffer.isBuffer(body);
  const res = await fetch(`${base}/api${path}`, {
    method, headers: { ...(body && !raw && { 'Content-Type': 'application/json' }), ...(token && { Authorization: `Bearer ${token}` }), ...headers }, body: raw ? body : body && JSON.stringify(body),
  });
  const text = await res.text();
  let data = text;
  try { data = JSON.parse(text); } catch { /* not JSON */ }
  return { status: res.status, data, headers: res.headers };
};
export const login = async (email, password, admin = false) => (await api('POST', admin ? '/auth/admin/login' : '/auth/login', { email, password })).data.token;
export const owner = await login('owner@shop.test', 'owner-password', true);
export const clearLimits = async () => (await col('rateLimits')).deleteMany({});
export const day = (n) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Karachi' }).format(new Date(Date.now() + n * 86400000));
export const product = async (slug) => (await api('GET', `/products/slug/${slug}`)).data;
export const orderFor = (items, extra = {}) => ({
  customer: { name: 'Test Buyer', phone: '+92 300 1112223', email: '' }, shipping: { address: 'House 1, Street 2', city: 'Lahore' },
  requestedDate: day(20), items, payment: { method: 'cod' }, ...extra,
});
export const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
