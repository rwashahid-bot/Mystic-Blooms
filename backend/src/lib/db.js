import { MongoClient, ObjectId } from 'mongodb';
import { config } from './config.js';
import { HttpError } from './http.js';

// One client per process, reused across warm serverless invocations.
let state = null;

const createIndexes = (db) =>
  Promise.all([
    db.collection('users').createIndex({ email: 1 }, { unique: true }),
    db.collection('users').createIndex({ resetTokenHash: 1 }, { sparse: true }),
    db.collection('products').createIndex({ slug: 1 }, { unique: true }),
    db.collection('products').createIndex({ category: 1 }),
    db.collection('categories').createIndex({ slug: 1 }, { unique: true }),
    db.collection('orders').createIndex({ orderNumber: 1 }, { unique: true }),
    db.collection('orders').createIndex({ requestId: 1 }, { unique: true, partialFilterExpression: { requestId: { $type: 'string' } } }),
    db.collection('orders').createIndex({ customerId: 1, createdAt: -1 }),
    db.collection('orders').createIndex({ createdAt: -1 }),
    db.collection('orders').createIndex({ requestedDate: 1 }),
    db.collection('coupons').createIndex({ code: 1 }, { unique: true }),
    db.collection('reviews').createIndex({ productId: 1, userId: 1 }, { unique: true }),
    db.collection('enquiries').createIndex({ createdAt: -1 }),
    db.collection('inventoryLog').createIndex({ at: -1 }),
    db.collection('auditLog').createIndex({ at: -1 }),
    db.collection('redirects').createIndex({ from: 1 }, { unique: true }),
    db.collection('rateLimits').createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
  ]);

const open = async () => {
  if (!config.mongoUri) throw new Error('MONGODB_URI is not set');
  const client = new MongoClient(config.mongoUri, { maxPoolSize: 10, serverSelectionTimeoutMS: 8000, promoteBuffers: true, ignoreUndefined: true });
  await client.connect();
  const db = client.db();
  await createIndexes(db);
  // Order numbers start after this value (first order = PREFIX-10001).
  await db.collection('counters').updateOne({ _id: 'order' }, { $setOnInsert: { seq: 10000 } }, { upsert: true });
  return { client, db };
};

const connect = () => {
  state ??= open().catch((e) => {
    state = null; // allow the next request to retry
    throw e;
  });
  return state;
};

export const getDb = async () => (await connect()).db;
export const col = async (name) => (await getDb()).collection(name);

/** Runs fn(session, db) in a transaction (needs a replica set; MongoDB Atlas always is one). */
export const withTx = async (fn) => {
  const { client, db } = await connect();
  return client.withSession((session) => session.withTransaction(() => fn(session, db)));
};

export const closeDb = async () => {
  if (state) await (await state).client.close();
  state = null;
};

/** Parses an id from a URL; unknown formats are simply "not found". */
export const oid = (id, what = 'Item') => {
  if (!/^[a-f0-9]{24}$/i.test(String(id))) throw new HttpError(404, `${what} not found`);
  return new ObjectId(String(id));
};

/** Settings-like single documents: settings, cms, seo, google. */
export const getSingleton = async (id, fallback, session) => {
  const doc = await (await col('singletons')).findOne({ _id: id }, { session });
  if (!doc) return structuredClone(fallback);
  const { _id, ...rest } = doc;
  return { ...structuredClone(fallback), ...rest };
};

export const setSingleton = async (id, patch) => {
  await (await col('singletons')).updateOne({ _id: id }, { $set: patch }, { upsert: true });
};
