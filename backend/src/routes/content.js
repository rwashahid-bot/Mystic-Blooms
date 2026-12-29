// Store settings and website content (draft / published / revisions)
import { Router } from 'express';
import { z } from 'zod';
import { audit } from '../lib/audit.js';
import { allow, isTeam } from '../lib/auth.js';
import { getSingleton, setSingleton } from '../lib/db.js';
import { HttpError, parse } from '../lib/http.js';
import { isRealDate } from '../lib/util.js';
import { seedCms, seedSettings } from '../seed/defaults.js';
import { imageUrl } from './catalogue.js';

const r = Router();
const text = (max) => z.string().trim().max(max);
const webUrl = z.string().trim().max(500).refine((s) => !s || /^https?:\/\//.test(s), 'must start with https://');
const CORE_STATUSES = seedSettings.orderStatuses;

const settingsShape = z.object({
  businessName: text(100).min(1, 'Business name is required.'), tagline: text(300), logoUrl: imageUrl, storeStatus: z.enum(['open', 'closed', 'preorder']),
  leadTimeDays: z.number().int().min(0).max(365), dailyCapacity: z.number().int().min(0).max(10_000), blockedDates: z.array(z.string().refine(isRealDate, 'Invalid date')).max(1000),
  minOrderValue: z.number().min(0), freeDeliveryOver: z.number().min(0), orderPrefix: z.string().regex(/^[A-Z]{1,8}$/, 'Order prefix must be 1–8 letters.'),
  contact: z.object({ whatsapp: z.string().regex(/^\d{0,15}$/), phone: text(40), email: text(200), instagram: webUrl, address: text(300), hours: text(200), responseTime: text(300) }),
  deliveryZones: z.array(z.object({ city: text(80).min(1), fee: z.number().min(0), days: text(40) })).min(1, 'Add at least one delivery city.').max(300),
  paymentMethods: z.array(z.object({ id: text(30).min(1), label: text(80), enabled: z.boolean(), instructions: text(2000) })).max(20).refine((m) => m.some((x) => x.enabled), 'Enable at least one payment method.'),
  orderStatuses: z.array(text(60).min(1)).max(40).refine((s) => CORE_STATUSES.every((c) => s.includes(c)), 'The standard order statuses cannot be removed.'),
  notifications: z.object({ adminEmail: text(200), orderConfirmation: text(2000), statusUpdate: text(2000) }),
});

/** The private alert address is only shown to the team. */
const settingsFor = (req, s) => (isTeam(req.user) ? s : { ...s, notifications: { ...s.notifications, adminEmail: undefined } });

r.get('/settings', async (req, res) => res.json(settingsFor(req, await getSingleton('settings', seedSettings))));
r.put('/admin/settings', allow('settings'), async (req, res) => {
  const data = parse(settingsShape.partial(), req.body);
  await setSingleton('settings', data);
  await audit(req, 'update', 'settings', '-', Object.keys(data).join(', '));
  res.json(await getSingleton('settings', seedSettings));
});

const cmsShape = z.object({
  announcement: z.object({ enabled: z.boolean(), text: text(500) }),
  hero: z.object({
    eyebrow: text(200), heading: text(300), subheading: text(1000), image: imageUrl, buttonText: text(60),
    buttonLink: text(500).refine((s) => !s || /^(\/(?!\/)|https?:\/\/)/.test(s), 'must be a page like /shop or start with https://'),
  }),
  about: z.object({ title: text(200), story: text(20_000), process: z.array(z.object({ title: text(200), text: text(1000) })).max(20), image: imageUrl }),
  faqs: z.array(z.object({ q: text(500), a: text(5000) })).max(100),
  testimonials: z.array(z.object({ name: text(100), city: text(100), rating: z.number().min(1).max(5), text: text(2000) })).max(100),
  policies: z.record(z.string().regex(/^[a-z0-9-]{1,60}$/), z.object({ title: text(200), content: text(50_000) })),
});
const cmsFallback = () => ({ published: seedCms, draft: seedCms, updatedAt: new Date(), updatedBy: 'system', revisions: [] });

r.get('/cms', async (_req, res) => res.json((await getSingleton('cms', cmsFallback())).published));
r.get('/admin/cms', allow('content'), async (_req, res) => res.json(await getSingleton('cms', cmsFallback())));
r.put('/admin/cms/draft', allow('content'), async (req, res) => {
  await setSingleton('cms', { draft: parse(cmsShape, req.body), draftSavedAt: new Date(), updatedBy: req.user.email });
  res.json(await getSingleton('cms', cmsFallback()));
});
r.post('/admin/cms/publish', allow('content'), async (req, res) => {
  const next = parse(cmsShape, req.body);
  const cms = await getSingleton('cms', cmsFallback());
  const revisions = [{ at: new Date(), by: req.user.email, content: cms.published }, ...cms.revisions].slice(0, 5);
  await setSingleton('cms', { published: next, draft: next, updatedAt: new Date(), updatedBy: req.user.email, draftSavedAt: null, revisions });
  await audit(req, 'publish', 'cms');
  res.json(await getSingleton('cms', cmsFallback()));
});
r.post('/admin/cms/revisions/:index/restore', allow('content'), async (req, res) => {
  const cms = await getSingleton('cms', cmsFallback());
  const revision = cms.revisions[Number(req.params.index)];
  if (!revision) throw new HttpError(404, 'Revision not found');
  await setSingleton('cms', { draft: revision.content });
  await audit(req, 'restore-revision', 'cms', '-', revision.at.toISOString());
  res.json(await getSingleton('cms', cmsFallback()));
});

export default r;
