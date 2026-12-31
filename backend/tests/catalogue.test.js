import test from 'node:test';
import assert from 'node:assert/strict';
import { api, base, owner, PNG, product } from './helper.js';

test('listing, filters and hidden products', async () => {
  const get = async (q) => (await api('GET', `/products?${q}`)).data;
  assert.equal((await get('')).length, 12);
  assert.equal((await get('category=bouquets')).length, 3);
  assert.equal((await get('search=sunflower')).length, 1);
  const cheap = await get('sort=price-asc&maxPrice=1000');
  assert.deepEqual(cheap.map((p) => p.price), [650, 700]);
  assert.equal((await get('sort=constructor')).length, 12);
  assert.equal((await api('GET', '/products?admin=true')).status, 403);
  const p = await product('single-red-rose');
  await api('PUT', `/admin/products/${p._id}`, { status: 'draft' }, owner);
  assert.equal((await api('GET', `/products/${p._id}`)).status, 404);
  assert.equal((await get('')).length, 11);
  await api('PUT', `/admin/products/${p._id}`, { status: 'published' }, owner);
});

test('a partial update leaves every other field alone', async () => {
  const p = await product('blush-peony-bouquet');
  const { data: after } = await api('PUT', `/admin/products/${p._id}`, { available: false }, owner);
  assert.deepEqual({ ...after, available: true, updatedAt: 0 }, { ...p, updatedAt: 0 });
  assert.equal((await api('PUT', `/admin/products/${p._id}`, { salePrice: 99999 }, owner)).status, 400);
});

test('create, duplicate slug, stock adjustment and delete', async () => {
  const cat = (await api('GET', '/categories')).data[0];
  const body = { name: 'New Rose', price: 900, category: cat._id, type: 'ready-made', stock: 3, status: 'published' };
  const made = await api('POST', '/admin/products', body, owner);
  assert.deepEqual([made.status, made.data.slug], [201, 'new-rose']);
  assert.equal((await api('POST', '/admin/products', body, owner)).status, 409);
  assert.equal((await api('POST', `/admin/products/${made.data._id}/stock`, { change: -10, reason: 'Damaged' }, owner)).data.stock, 0);
  assert.equal((await api('GET', '/admin/inventory/log', null, owner)).data[0].change, -3);
  assert.equal((await api('DELETE', `/admin/categories/${cat._id}`, null, owner)).status, 409);
  assert.equal((await api('DELETE', `/admin/products/${made.data._id}`, null, owner)).status, 200);
});

test('image upload accepts real images only', async () => {
  const up = (b, type = 'image/png', token = owner) => api('POST', '/admin/uploads', b, token, { 'Content-Type': type });
  const { status, data } = await up(PNG);
  assert.equal(status, 201);
  const img = await fetch(data.url);
  assert.equal(img.headers.get('content-type'), 'image/png');
  assert.deepEqual(Buffer.from(await img.arrayBuffer()), PNG);
  assert.equal((await up(Buffer.from('<svg onload="alert(1)"></svg>'), 'image/svg+xml')).status, 400);
  assert.equal((await up(PNG, 'image/png', null)).status, 401);
});

test('settings and CMS', async () => {
  const pub = (await api('GET', '/settings')).data;
  assert.equal(pub.notifications.adminEmail, undefined);
  const full = (await api('GET', '/settings', null, owner)).data;
  const saved = await api('PUT', '/admin/settings', { ...full, dailyCapacity: 9 }, owner);
  assert.equal(saved.data.dailyCapacity, 9);
  assert.equal((await api('PUT', '/admin/settings', { orderStatuses: ['New'] }, owner)).status, 400);

  const { draft } = (await api('GET', '/admin/cms', null, owner)).data;
  const next = { ...draft, hero: { ...draft.hero, heading: 'Changed' } };
  await api('PUT', '/admin/cms/draft', next, owner);
  assert.notEqual((await api('GET', '/cms')).data.hero.heading, 'Changed');
  await api('POST', '/admin/cms/publish', next, owner);
  assert.equal((await api('GET', '/cms')).data.hero.heading, 'Changed');
  assert.equal((await api('POST', '/admin/cms/revisions/0/restore', null, owner)).data.draft.hero.heading, draft.hero.heading);
  assert.equal((await api('PUT', '/admin/cms/draft', { ...next, hero: { ...next.hero, buttonLink: 'javascript:alert(1)' } }, owner)).status, 400);
});

test('enquiries store the reference photo as a file', async () => {
  const body = { type: 'custom', name: 'Zara', phone: '03001234567', email: '', message: 'A bridal bouquet please', occasion: 'Wedding', referenceImage: `data:image/png;base64,${PNG.toString('base64')}` };
  assert.equal((await api('POST', '/enquiries', body)).status, 201);
  const e = (await api('GET', '/admin/enquiries', null, owner)).data[0];
  assert.ok(e.referenceImage.startsWith(`${base}/api/media/`));
  await api('PUT', `/admin/enquiries/${e._id}`, { quote: 5000, status: 'quoted' }, owner);
  await api('DELETE', `/admin/enquiries/${e._id}`, null, owner);
  assert.equal((await fetch(e.referenceImage)).status, 404);
});

test('other websites are not allowed by CORS', async () => {
  const origin = async (o) => (await api('GET', '/settings', null, null, { Origin: o })).headers.get('access-control-allow-origin');
  assert.equal(await origin('https://shop.test'), 'https://shop.test');
  assert.equal(await origin('https://evil.test'), null);
  // Answers saved by the CDN must work no matter who asked first
  for (const Origin of ['https://shop.test', 'https://evil.test', '']) {
    const { headers } = await api('GET', '/seo/tracking', null, null, Origin ? { Origin } : {});
    assert.equal(headers.get('access-control-allow-origin'), '*');
    assert.equal(headers.get('vary'), null);
  }
});
