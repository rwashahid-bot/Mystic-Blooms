import { Router } from 'express';
import { z } from 'zod';
import { audit } from '../lib/audit.js';
import { allow } from '../lib/auth.js';
import { config } from '../lib/config.js';
import { col, getSingleton, oid, setSingleton } from '../lib/db.js';
import { HttpError, parse } from '../lib/http.js';
import { buildRobots, buildSitemap, cleanPath, crawlLinks, GOOGLE_DEFAULTS, loadSeo, PAGES, resolvePage, SEPARATORS } from '../lib/seo.js';
import { seedCms } from '../seed/defaults.js';
import { imageUrl } from './catalogue.js';

const r = Router();
const text = (max) => z.string().trim().max(max);
// The CDN gives one saved answer to every website, so these public answers cannot name a single allowed origin
const cache = (res, seconds) => {
  res.removeHeader('Vary');
  return res.set({ 'Cache-Control': `public, max-age=0, s-maxage=${seconds}, stale-while-revalidate=300`, 'Access-Control-Allow-Origin': '*' });
};

// Everything the <head> of one page needs
r.get('/seo/page', async (req, res) => {
  const [page, google] = await Promise.all([resolvePage(String(req.query.path || '/').slice(0, 500)), getSingleton('google', GOOGLE_DEFAULTS)]);
  const links = page.status === 200 ? await crawlLinks(page.path) : [];
  cache(res, 60).json({ ...page, links, siteVerification: google.siteVerification });
});
r.get('/seo/tracking', async (_req, res) => {
  const { ga4MeasurementId, gtmId } = await getSingleton('google', GOOGLE_DEFAULTS);
  cache(res, 60).json({ ga4MeasurementId, gtmId });
});
r.get('/seo/sitemap.xml', async (_req, res) => cache(res, 600).type('application/xml').send(await buildSitemap()));
r.get('/seo/robots.txt', (_req, res) => cache(res, 600).type('text/plain').send(buildRobots()));

// ---------- Admin ----------
const title = text(200).refine((s) => s.includes('%title%'), 'must contain %title%');
const settingsShape = z.object({
  siteName: text(80).min(1, 'Site name is required.'), separator: z.enum(SEPARATORS), homeTitle: text(150), productTitle: title, categoryTitle: title, pageTitle: title,
  defaultDescription: text(320), defaultImage: imageUrl, socialProfiles: z.array(z.url({ protocol: /^https?$/, error: 'must be a full https:// address' })).max(20), hideFromSearch: z.boolean(),
  pages: z.record(z.string().regex(/^\/[a-z0-9/-]*$/), z.object({ title: text(150).optional(), description: text(320).optional(), focusKeyphrase: text(100).optional(), image: imageUrl.optional(), noindex: z.boolean().optional() })),
});
const adminView = async () => {
  const [seo, cms, redirects] = await Promise.all([loadSeo(), getSingleton('cms', { published: seedCms }), (await col('redirects')).find().sort({ createdAt: -1 }).toArray()]);
  const { siteName, separator, homeTitle, productTitle, categoryTitle, pageTitle, defaultDescription, defaultImage, socialProfiles, hideFromSearch, pages } = seo;
  return {
    settings: { siteName, separator, homeTitle, productTitle, categoryTitle, pageTitle, defaultDescription, defaultImage, socialProfiles, hideFromSearch, pages },
    pageDefaults: [
      ...Object.entries(PAGES).map(([path, p]) => ({ path, title: p.title || 'Home', description: p.description })),
      ...Object.entries(cms.published.policies).map(([k, p]) => ({ path: `/policies/${k}`, title: p.title, description: '' })),
    ],
    redirects, siteUrl: config.siteUrl,
  };
};
r.get('/admin/seo', allow('seo'), async (_req, res) => res.json(await adminView()));
r.put('/admin/seo', allow('seo'), async (req, res) => {
  const data = parse(settingsShape.partial(), req.body);
  await setSingleton('seo', data);
  await audit(req, 'update', 'seo', '-', Object.keys(data).join(', '));
  res.json(await adminView());
});

const isPage = async (path) => (await resolvePage(path)).status === 200;
r.post('/admin/seo/redirects', allow('seo'), async (req, res) => {
  const body = parse(z.object({ from: text(300).regex(/^\/(?!\/)/, 'must start with /'), to: text(500).regex(/^(\/(?!\/)|https?:\/\/)/, 'must start with / or https://') }), req.body);
  const from = cleanPath(body.from);
  const to = body.to.startsWith('/') ? cleanPath(body.to) : body.to;
  if (from === to) throw new HttpError(400, 'Both addresses are the same.');
  const redirects = await col('redirects');
  if (from === '/' || from.startsWith('/admin') || (!(await redirects.findOne({ from })) && (await isPage(from)))) throw new HttpError(400, `${from} is a working page, so it cannot be redirected.`);
  if (await redirects.findOne({ from: to })) throw new HttpError(400, `${to} is itself redirected. Use its final address.`);
  const doc = { from, to, auto: false, createdAt: new Date() };
  await redirects.insertOne(doc);
  await redirects.updateMany({ to: from }, { $set: { to } });
  await audit(req, 'create', 'redirect', doc._id, `${from} → ${to}`);
  res.status(201).json(doc);
});
r.delete('/admin/seo/redirects/:id', allow('seo'), async (req, res) => {
  const d = await (await col('redirects')).findOneAndDelete({ _id: oid(req.params.id, 'Redirect') });
  if (!d) throw new HttpError(404, 'Redirect not found');
  await audit(req, 'delete', 'redirect', d._id, d.from);
  res.json({ ok: true });
});

export default r;
