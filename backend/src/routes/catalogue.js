// Products, categories, inventory and image uploads
import { Router, raw } from 'express';
import { z } from 'zod';
import { audit } from '../lib/audit.js';
import { allow, can, isTeam } from '../lib/auth.js';
import { col, oid } from '../lib/db.js';
import { HttpError, parse } from '../lib/http.js';
import { MAX_IMAGE_BYTES, saveImage } from '../lib/media.js';
import { onSlugChange } from '../lib/seo.js';
import { basePrice, slugify } from '../lib/util.js';

const r = Router();

const text = (max) => z.string().trim().max(max);
export const imageUrl = z.string().trim().max(2000).refine((s) => !s || /^https?:\/\//.test(s), 'must be an http(s) image address');
const slug = z.string().trim().max(120).regex(/^[a-z0-9-]*$/, 'may only contain a-z, 0-9 and dashes');
const list = z.array(text(60).min(1)).max(40);
const money = z.number().min(0).max(10_000_000);

const seoFields = { seoTitle: text(120), seoDescription: text(320), focusKeyphrase: text(100), ogImage: imageUrl, noindex: z.boolean() };

// No .default() here: these shapes are also used for partial updates, where a default would
// silently overwrite the stored value. Defaults for new documents are applied in the create routes.
const productShape = z.object({
  name: text(150).min(1, 'Name is required.'), slug, description: text(5000), category: z.string().max(40),
  images: z.array(imageUrl.min(1)).max(8), imageAlts: z.array(text(200)).max(8), color: z.string().regex(/^#[0-9a-f]{6}$/i),
  price: money.positive(), salePrice: money.nullable(), sku: text(60), type: z.enum(['ready-made', 'made-to-order', 'custom']),
  stock: z.number().int().min(0).max(1_000_000).nullable(), lowStockThreshold: z.number().int().min(0).max(100_000), leadTimeDays: z.number().int().min(0).max(365),
  featured: z.boolean(), bestseller: z.boolean(), isNew: z.boolean(), available: z.boolean(), status: z.enum(['draft', 'published', 'archived']),
  tags: list, colors: list, occasions: list,
  options: z.array(z.object({
    name: text(60).min(1), required: z.boolean(),
    values: z.array(z.object({ label: text(120).min(1), priceAdjustment: z.number().min(-10_000_000).max(10_000_000) })).min(1).max(50),
  })).max(20),
  personalisation: z.object({ recipientName: z.boolean().optional(), messageCard: z.boolean().optional(), colourPreference: z.boolean().optional(), specialInstructions: z.boolean().optional() }),
  careInstructions: text(1000), ...seoFields,
});
const productDefaults = {
  description: '', images: [], imageAlts: [], color: '#e89bb3', salePrice: null, sku: '', type: 'made-to-order', stock: null, lowStockThreshold: 0, leadTimeDays: 14,
  featured: false, bestseller: false, isNew: false, available: true, status: 'draft', tags: [], colors: [], occasions: [], options: [], personalisation: {},
  careInstructions: '', seoTitle: '', seoDescription: '', focusKeyphrase: '', ogImage: '', noindex: false,
};

const checkProduct = async (p) => {
  if (p.salePrice && p.salePrice >= p.price) throw new HttpError(400, 'Sale price must be lower than the price.');
  if (!(await (await col('categories')).findOne({ _id: oid(p.category, 'Category') }))) throw new HttpError(400, 'Choose a valid category.');
};
const logStock = async (req, productId, change, reason, stockAfter) =>
  (await col('inventoryLog')).insertOne({ productId: String(productId), change, reason, stockAfter, at: new Date(), by: req.user.email });

const inStock = (p) => p.available && (p.type !== 'ready-made' || (p.stock ?? 0) > 0);
const sorters = {
  newest: (a, b) => b.createdAt - a.createdAt,
  'price-asc': (a, b) => basePrice(a) - basePrice(b),
  'price-desc': (a, b) => basePrice(b) - basePrice(a),
  popular: (a, b) => (b.sold || 0) - (a.sold || 0),
  featured: (a, b) => Number(b.featured) - Number(a.featured) || (b.sold || 0) - (a.sold || 0),
};

r.get('/products', async (req, res) => {
  const str = z.string().max(200).optional();
  const q = parse(z.object({ category: str, search: str, minPrice: str, maxPrice: str, availability: str, occasion: str, color: str, type: str, sort: str, admin: str, featured: str, bestseller: str, isNew: str, limit: str }), req.query);
  const admin = q.admin === 'true';
  if (admin && !isTeam(req.user)) throw new HttpError(403, 'You do not have admin access.');

  const categories = await (await col('categories')).find({}).toArray();
  const activeIds = categories.filter((c) => c.active).map((c) => String(c._id));
  let items = await (await col('products')).find(admin ? {} : { status: 'published', category: { $in: activeIds } }).toArray();
  const keep = (on, fn) => { if (on) items = items.filter(fn); };

  const cat = q.category && categories.find((c) => c.slug === q.category || String(c._id) === q.category);
  keep(q.category, (p) => cat && p.category === String(cat._id));
  const needle = q.search?.trim().toLowerCase();
  keep(needle, (p) => [p.name, p.description, p.sku, ...(p.tags || [])].join(' ').toLowerCase().includes(needle));
  keep(Number(q.minPrice) > 0, (p) => basePrice(p) >= Number(q.minPrice));
  keep(Number(q.maxPrice) > 0, (p) => basePrice(p) <= Number(q.maxPrice));
  keep(q.availability === 'in-stock', inStock);
  keep(q.availability === 'out-of-stock', (p) => !inStock(p));
  keep(q.occasion, (p) => p.occasions?.includes(q.occasion));
  keep(q.color, (p) => p.colors?.includes(q.color));
  keep(q.type, (p) => p.type === q.type);
  keep(q.featured === 'true', (p) => p.featured);
  keep(q.bestseller === 'true', (p) => p.bestseller);
  keep(q.isNew === 'true', (p) => p.isNew);

  items.sort(Object.hasOwn(sorters, q.sort || '') ? sorters[q.sort] : sorters.featured);
  res.json(Number(q.limit) > 0 ? items.slice(0, Number(q.limit)) : items);
});

r.get('/products/filters', async (_req, res) => {
  const items = await (await col('products')).find({ status: 'published' }, { projection: { occasions: 1, colors: 1 } }).toArray();
  const uniq = (k) => [...new Set(items.flatMap((p) => p[k] || []))].sort();
  res.json({ occasions: uniq('occasions'), colors: uniq('colors') });
});

const visible = async (p, req) => {
  if (!p) return false;
  if (isTeam(req.user)) return true;
  return p.status === 'published' && Boolean(await (await col('categories')).findOne({ _id: oid(p.category), active: true }));
};
r.get('/products/slug/:slug', async (req, res) => {
  const p = await (await col('products')).findOne({ slug: req.params.slug, status: 'published' });
  if (!(await visible(p, req))) throw new HttpError(404, 'Product not found');
  res.json(p);
});
r.get('/products/:id', async (req, res) => {
  const p = await (await col('products')).findOne({ _id: oid(req.params.id, 'Product') });
  if (!(await visible(p, req))) throw new HttpError(404, 'Product not found');
  res.json(p);
});

r.post('/admin/products', allow('products'), async (req, res) => {
  const data = parse(productShape.partial().required({ name: true, price: true, category: true }), req.body);
  const now = new Date();
  const p = { ...productDefaults, ...data, slug: data.slug || slugify(data.name), sold: 0, createdAt: now, updatedAt: now };
  if (!p.slug) throw new HttpError(400, 'Please enter a URL slug (letters or numbers).');
  await checkProduct(p);
  await (await col('products')).insertOne(p);
  await onSlugChange(null, `/product/${p.slug}`);
  await audit(req, 'create', 'product', p._id, p.name);
  res.status(201).json(p);
});

r.put('/admin/products/:id', allow('products', 'inventory'), async (req, res) => {
  const data = parse(productShape.partial(), req.body);
  // Inventory staff may only switch a product on or off
  if (!can(req.user, 'products') && Object.keys(data).some((k) => k !== 'available')) throw new HttpError(403, 'You can only change availability.');
  if (data.slug === '') delete data.slug;
  const products = await col('products');
  const before = await products.findOne({ _id: oid(req.params.id, 'Product') });
  if (!before) throw new HttpError(404, 'Product not found');
  await checkProduct({ ...before, ...data });
  const p = await products.findOneAndUpdate({ _id: before._id }, { $set: { ...data, updatedAt: new Date() } }, { returnDocument: 'after' });
  if (p.slug !== before.slug) await onSlugChange(`/product/${before.slug}`, `/product/${p.slug}`);
  if (p.type === 'ready-made' && (p.stock ?? 0) !== (before.stock ?? 0)) await logStock(req, p._id, (p.stock ?? 0) - (before.stock ?? 0), 'Edited in product form', p.stock ?? 0);
  if (p.price !== before.price) await audit(req, 'price-change', 'product', p._id, `${before.price} → ${p.price}`);
  await audit(req, 'update', 'product', p._id, p.name);
  res.json(p);
});

r.post('/admin/products/:id/duplicate', allow('products'), async (req, res) => {
  const products = await col('products');
  const src = await products.findOne({ _id: oid(req.params.id, 'Product') });
  if (!src) throw new HttpError(404, 'Product not found');
  const { _id, ...rest } = src;
  const now = new Date();
  const copy = { ...rest, name: `${src.name} (Copy)`, slug: `${src.slug}-copy-${Date.now().toString(36).slice(-4)}`, status: 'draft', sold: 0, createdAt: now, updatedAt: now };
  await products.insertOne(copy);
  await audit(req, 'duplicate', 'product', copy._id, src.name);
  res.status(201).json(copy);
});

r.delete('/admin/products/:id', allow('products'), async (req, res) => {
  const p = await (await col('products')).findOneAndDelete({ _id: oid(req.params.id, 'Product') });
  if (!p) throw new HttpError(404, 'Product not found');
  await audit(req, 'delete', 'product', p._id, p.name);
  res.json({ ok: true });
});

r.post('/admin/products/:id/stock', allow('inventory'), async (req, res) => {
  const { change, reason } = parse(z.object({ change: z.coerce.number().int().min(-100_000).max(100_000).refine((n) => n !== 0, 'Enter a non-zero quantity.'), reason: text(100).default('Correction') }), req.body);
  // Computed inside MongoDB, so a simultaneous order cannot be overwritten
  const before = await (await col('products')).findOneAndUpdate(
    { _id: oid(req.params.id, 'Product'), type: 'ready-made' },
    [{ $set: { stock: { $max: [{ $add: [{ $ifNull: ['$stock', 0] }, change] }, 0] }, updatedAt: '$$NOW' } }],
    { returnDocument: 'before' }
  );
  if (!before) throw new HttpError(404, 'Ready-made product not found');
  const stock = Math.max((before.stock ?? 0) + change, 0);
  await logStock(req, before._id, stock - (before.stock ?? 0), reason, stock);
  await audit(req, 'stock-adjust', 'product', before._id, `${change > 0 ? '+' : ''}${change} (${reason})`);
  res.json({ ...before, stock });
});
r.get('/admin/inventory/log', allow('inventory'), async (_req, res) => res.json(await (await col('inventoryLog')).find().sort({ at: -1 }).limit(500).toArray()));

// ---------- Categories ----------
const categoryShape = z.object({ name: text(100).min(1, 'Name is required.'), slug, description: text(500), image: imageUrl, active: z.boolean(), ...seoFields });

r.get('/categories', async (req, res) => {
  const all = req.query.includeInactive === 'true' && isTeam(req.user);
  const [categories, counts] = await Promise.all([
    (await col('categories')).find(all ? {} : { active: true }).sort({ order: 1 }).toArray(),
    (await col('products')).aggregate([...(all ? [] : [{ $match: { status: 'published' } }]), { $group: { _id: '$category', n: { $sum: 1 } } }]).toArray(),
  ]);
  const count = Object.fromEntries(counts.map((c) => [c._id, c.n]));
  res.json(categories.map((c) => ({ ...c, productCount: count[String(c._id)] || 0 })));
});
r.get('/categories/:slug', async (req, res) => {
  const c = await (await col('categories')).findOne({ slug: req.params.slug, active: true });
  if (!c) throw new HttpError(404, 'Category not found');
  res.json(c);
});

r.post('/admin/categories', allow('categories'), async (req, res) => {
  const data = parse(categoryShape.partial().required({ name: true }), req.body);
  const categories = await col('categories');
  const now = new Date();
  const c = { description: '', image: '', active: true, seoTitle: '', seoDescription: '', ...data, slug: data.slug || slugify(data.name), order: (await categories.countDocuments()) + 1, createdAt: now, updatedAt: now };
  if (!c.slug) throw new HttpError(400, 'Please enter a URL slug (letters or numbers).');
  await categories.insertOne(c);
  await onSlugChange(null, `/category/${c.slug}`);
  await audit(req, 'create', 'category', c._id, c.name);
  res.status(201).json(c);
});
r.put('/admin/categories/reorder', allow('categories'), async (req, res) => {
  const { ids } = parse(z.object({ ids: z.array(z.string()).min(1).max(500) }), req.body);
  await (await col('categories')).bulkWrite(ids.map((id, i) => ({ updateOne: { filter: { _id: oid(id, 'Category') }, update: { $set: { order: i + 1 } } } })));
  await audit(req, 'reorder', 'category');
  res.json({ ok: true });
});
r.put('/admin/categories/:id', allow('categories'), async (req, res) => {
  const data = parse(categoryShape.partial(), req.body);
  if (data.slug === '') delete data.slug;
  const before = await (await col('categories')).findOneAndUpdate({ _id: oid(req.params.id, 'Category') }, { $set: { ...data, updatedAt: new Date() } }, { returnDocument: 'before' });
  if (!before) throw new HttpError(404, 'Category not found');
  const c = { ...before, ...data };
  if (c.slug !== before.slug) await onSlugChange(`/category/${before.slug}`, `/category/${c.slug}`);
  await audit(req, 'update', 'category', c._id, c.name);
  res.json(c);
});
r.delete('/admin/categories/:id', allow('categories'), async (req, res) => {
  const _id = oid(req.params.id, 'Category');
  const count = await (await col('products')).countDocuments({ category: String(_id) });
  if (count) throw new HttpError(409, `Cannot delete: ${count} product(s) are still assigned. Reassign them first.`);
  await (await col('categories')).deleteOne({ _id });
  await audit(req, 'delete', 'category', _id);
  res.json({ ok: true });
});

// ---------- Image upload: the request body is the image file itself ----------
r.post('/admin/uploads', allow('products', 'categories', 'content', 'settings', 'seo'), raw({ type: 'image/*', limit: MAX_IMAGE_BYTES }), async (req, res) =>
  res.status(201).json({ url: await saveImage(req.body, req, req.user.email) }));

export default r;
