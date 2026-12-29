import { Router } from 'express';
import { z } from 'zod';
import { audit } from '../lib/audit.js';
import { allow } from '../lib/auth.js';
import { config } from '../lib/config.js';
import { getSingleton, setSingleton } from '../lib/db.js';
import { analyticsReport, googleConnected, pageSpeed, searchReport } from '../lib/google.js';
import { parse } from '../lib/http.js';
import { rateLimit } from '../lib/rateLimit.js';
import { cleanPath, GOOGLE_DEFAULTS } from '../lib/seo.js';

const r = Router();
const shape = z.object({
  ga4MeasurementId: z.string().trim().toUpperCase().regex(/^(G-[A-Z0-9]{4,20})?$/, 'Measurement ID looks like G-XXXXXXXXXX.'),
  gtmId: z.string().trim().toUpperCase().regex(/^(GTM-[A-Z0-9]{4,12})?$/, 'Container ID looks like GTM-XXXXXXX.'),
  // Accepts the whole <meta> tag that Google shows, or just its code
  siteVerification: z.string().trim().max(500).transform((s) => /content=["']([^"']+)["']/.exec(s)?.[1] ?? s).pipe(z.string().regex(/^[A-Za-z0-9_=-]{0,120}$/, 'Paste the HTML tag from Search Console.')),
  ga4PropertyId: z.string().trim().regex(/^\d{0,15}$/, 'Property ID contains only digits.'),
  searchConsoleSite: z.string().trim().max(300).regex(/^(sc-domain:[a-z0-9.-]+|https?:\/\/\S+\/)?$/i, 'Use https://your-site.com/ (with the last slash) or sc-domain:your-site.com.'),
});
const view = async () => ({ settings: await getSingleton('google', GOOGLE_DEFAULTS), connected: googleConnected(), serviceAccount: config.google.email, siteUrl: config.siteUrl });

r.get('/admin/google', allow('google'), async (_req, res) => res.json(await view()));
r.put('/admin/google', allow('google'), async (req, res) => {
  const data = parse(shape, req.body);
  await setSingleton('google', data);
  reports.clear();
  await audit(req, 'update', 'google', '-', Object.keys(data).filter((k) => data[k]).join(', '));
  res.json(await view());
});

const reports = new Map(); // small per-instance cache to save Google quota
r.get('/admin/google/report', allow('google'), async (req, res) => {
  const { days } = parse(z.object({ days: z.enum(['7', '28', '90']).default('28') }), req.query);
  const hit = reports.get(days);
  if (hit && hit.until > Date.now()) return res.json(hit.data);
  const s = await getSingleton('google', GOOGLE_DEFAULTS);
  const run = async (ready, fn) => {
    if (!ready || !googleConnected()) return { ready: false };
    try {
      return { ready: true, data: await fn() };
    } catch (e) {
      return { ready: true, error: e.message };
    }
  };
  const [analytics, search] = await Promise.all([
    run(s.ga4PropertyId, () => analyticsReport(s.ga4PropertyId, Number(days))),
    run(s.searchConsoleSite, () => searchReport(s.searchConsoleSite, Number(days))),
  ]);
  const data = { analytics, search };
  if (!analytics.error && !search.error) reports.set(days, { data, until: Date.now() + 10 * 60000 });
  res.json(data);
});

r.post('/admin/google/pagespeed', allow('google'), rateLimit('pagespeed', 20, 60), async (req, res) => {
  const { path, strategy } = parse(z.object({ path: z.string().max(300).default('/'), strategy: z.enum(['mobile', 'desktop']).default('mobile') }), req.body);
  res.json(await pageSpeed(`${config.siteUrl}${cleanPath(path)}`, strategy));
});

export default r;
