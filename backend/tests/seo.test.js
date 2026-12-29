import test from 'node:test';
import assert from 'node:assert/strict';
import { generateKeyPairSync } from 'node:crypto';
import { api, owner, product } from './helper.js';

const page = async (path) => (await api('GET', `/seo/page?path=${encodeURIComponent(path)}`)).data;

test('pages get titles, canonical URLs and structured data', async () => {
  const p = await page('/product/blush-peony-bouquet/?utm_source=x');
  assert.equal(p.title, 'Blush Pink Peony Chenille Bouquet | Mystic Blooms');
  assert.equal(p.canonical, 'https://shop.test/product/blush-peony-bouquet');
  assert.equal(p.jsonLd[0].offers.price, 3400);
  assert.equal(p.jsonLd[0].aggregateRating, undefined, 'no invented ratings');
  assert.match((await page('/')).title, /Mystic Blooms/);
  assert.ok((await page('/faqs')).jsonLd.some((x) => x['@type'] === 'FAQPage'));
  assert.match((await page('/checkout')).robots, /noindex/);
  assert.match((await page('/account/orders/1')).robots, /noindex/);
  for (const x of ['/nope', '/product/nope', '/policies/constructor', '/product/blush-peony-bouquet/extra']) assert.equal((await page(x)).status, 404, x);
});

test('local business details are real, and landing pages are listed', async () => {
  const home = await page('/');
  const shop = home.jsonLd[0];
  assert.deepEqual(shop.address, { '@type': 'PostalAddress', addressLocality: 'Islamabad', addressCountry: 'PK' });
  assert.equal(shop.telephone, undefined, 'sample phone is not published');
  assert.equal(shop.email, undefined, 'sample email is not published');
  assert.ok(home.links.some((l) => l.path === '/product/tulip-trio'));
  const landing = await page('/flower-delivery-islamabad');
  assert.equal(landing.status, 200);
  assert.equal(landing.title, 'Flower & Bouquet Delivery in Islamabad | Mystic Blooms');
  assert.ok((await api('GET', '/seo/sitemap.xml')).data.includes('https://shop.test/flower-delivery-islamabad<'));
  for (const { path } of home.links) {
    const p = await page(path);
    assert.equal(p.status, 200, path);
    assert.ok(p.title.length <= 65 && p.description.length <= 158 && !p.description.endsWith('…'), `${path}: ${p.title.length}/${p.description.length}`);
  }
});

test('SEO settings change the output', async () => {
  const save = (b) => api('PUT', '/admin/seo', b, owner);
  assert.equal((await save({ separator: '–', pages: { '/shop': { title: 'Buy Flowers', description: 'D', noindex: true } } })).status, 200);
  const shop = await page('/shop');
  assert.equal(shop.title, 'Buy Flowers – Mystic Blooms');
  assert.match(shop.robots, /noindex/);
  assert.equal((await save({ productTitle: 'no placeholder' })).status, 400);
  const map = (await api('GET', '/seo/sitemap.xml')).data;
  assert.ok(map.includes('https://shop.test/product/tulip-trio') && !map.includes('/shop<'));
  assert.match((await api('GET', '/seo/robots.txt')).data, /Sitemap: https:\/\/shop\.test\/sitemap\.xml/);
});

test('changing a slug redirects the old address, without chains or loops', async () => {
  const p = await product('tulip-trio');
  const slug = (s) => api('PUT', `/admin/products/${p._id}`, { slug: s }, owner);
  await slug('b');
  await slug('c');
  assert.equal((await page('/product/tulip-trio')).redirect, '/product/c');
  assert.equal((await page('/product/b')).redirect, '/product/c');
  await slug('tulip-trio');
  assert.equal((await page('/product/tulip-trio')).status, 200);
  assert.equal((await page('/product/c')).redirect, '/product/tulip-trio');
  const add = async (from, to) => (await api('POST', '/admin/seo/redirects', { from, to }, owner)).status;
  assert.equal(await add('/old', '/shop'), 201);
  assert.equal(await add('/old', '/about'), 409);
  assert.equal(await add('/shop', '/about'), 400, 'working page');
  assert.equal(await add('/x', '/old'), 400, 'chain');
  assert.equal(await add('/x', '//evil.test'), 400);
  assert.equal(await add('/x', 'javascript:alert(1)'), 400);
});

test('Google settings, reports and errors', async () => {
  const good = { ga4MeasurementId: 'g-abc123xyz', gtmId: '', siteVerification: '<meta name="google-site-verification" content="abc_DEF-123" />', ga4PropertyId: '123', searchConsoleSite: 'https://shop.test/' };
  assert.equal((await api('PUT', '/admin/google', { ...good, ga4MeasurementId: 'UA-1"><script>' }, owner)).status, 400);
  assert.equal((await api('PUT', '/admin/google', good, owner)).data.settings.siteVerification, 'abc_DEF-123');
  assert.deepEqual((await api('GET', '/seo/tracking')).data, { ga4MeasurementId: 'G-ABC123XYZ', gtmId: '' });
  assert.equal((await page('/')).siteVerification, 'abc_DEF-123');
  assert.deepEqual((await api('GET', '/admin/google/report', null, owner)).data, { analytics: { ready: false }, search: { ready: false } });

  process.env.GOOGLE_CLIENT_EMAIL = 'robot@x.iam.gserviceaccount.com';
  process.env.GOOGLE_PRIVATE_KEY = generateKeyPairSync('rsa', { modulusLength: 2048 }).privateKey.export({ type: 'pkcs8', format: 'pem' }).replace(/\n/g, '\\n');
  const real = globalThis.fetch;
  const reply = (b, status = 200) => new Response(JSON.stringify(b), { status });
  globalThis.fetch = async (url, opt) => {
    const u = String(url);
    if (!u.includes('googleapis.com')) return real(url, opt);
    if (u.includes('oauth2')) return reply({ access_token: 't', expires_in: 3600 });
    assert.ok(u.includes('pagespeed') || opt.headers.Authorization === 'Bearer t');
    if (u.includes('batchRunReports')) {
      const m = (...v) => v.map((value) => ({ value: String(value) }));
      return reply({ reports: [{ rows: [{ dimensionValues: m('date_range_0'), metricValues: m(10, 12, 40, 2) }, { dimensionValues: m('date_range_1'), metricValues: m(5, 6, 20, 0) }] }, { rows: [{ dimensionValues: m('20260101'), metricValues: m(3) }] }, { rows: [{ dimensionValues: m('/shop'), metricValues: m(9) }] }, {}] });
    }
    if (u.includes('searchAnalytics')) return reply({ error: { message: 'User does not have sufficient permission' } }, 403);
    return reply({ lighthouseResult: { categories: { performance: { score: 0.91 }, seo: { score: 1 } }, audits: {} } });
  };
  try {
    const { data } = await api('GET', '/admin/google/report?days=7', null, owner);
    assert.deepEqual(data.analytics.data.current, { users: 10, sessions: 12, views: 40, purchases: 2 });
    assert.equal(data.analytics.data.byDay[0].label, '2026-01-01');
    assert.match(data.search.error, /sufficient permission/);
    const speed = await api('POST', '/admin/google/pagespeed', { path: '/shop' }, owner);
    assert.equal(speed.data.scores.Performance, 91);
    assert.equal(speed.data.url, 'https://shop.test/shop');
  } finally {
    globalThis.fetch = real;
  }
});
