import { col, getDb } from '../lib/db.js';
import { hashPassword } from '../lib/auth.js';
import { seedCategories, seedCms, seedProducts, seedSettings } from './defaults.js';

/** Fills an empty database. Safe to run again: existing data is never overwritten. */
export const seedStore = async ({ admin, sampleProducts = true } = {}) => {
  await getDb();
  const done = [];
  const singletons = await col('singletons');
  const now = new Date();

  const put = async (_id, doc) => {
    const r = await singletons.updateOne({ _id }, { $setOnInsert: doc }, { upsert: true });
    if (r.upsertedCount) done.push(_id);
  };
  await put('settings', seedSettings);
  await put('cms', { published: seedCms, draft: seedCms, updatedAt: now, updatedBy: 'system', revisions: [] });

  const categories = await col('categories');
  if (!(await categories.countDocuments())) {
    const ids = {};
    for (const { _id, ...c } of seedCategories) {
      ids[_id] = String((await categories.insertOne({ ...c, seoTitle: '', seoDescription: '', createdAt: now, updatedAt: now })).insertedId);
    }
    done.push(`${seedCategories.length} categories`);
    const products = await col('products');
    if (sampleProducts && !(await products.countDocuments())) {
      await products.insertMany(seedProducts.map(({ _id, ...p }, i) => ({ ...p, category: ids[p.category], sold: 0, createdAt: new Date(now - i * 1000), updatedAt: now })));
      done.push(`${seedProducts.length} sample products`);
    }
  }

  if (admin) {
    const users = await col('users');
    if (await users.findOne({ role: 'admin' })) done.push('owner account already exists (unchanged)');
    else {
      await users.insertOne({ name: admin.name || 'Owner', email: admin.email.trim().toLowerCase(), phone: '', passwordHash: await hashPassword(admin.password), role: 'admin', addresses: [], tokenVersion: 0, createdAt: now });
      done.push('owner account');
    }
  }
  return done;
};
