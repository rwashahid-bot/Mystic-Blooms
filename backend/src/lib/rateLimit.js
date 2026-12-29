import { col } from './db.js';
import { HttpError } from './http.js';

/** Fixed-window limiter stored in MongoDB, so it also works across serverless instances. */
export const rateLimit = (name, max, minutes, keyOf = (req) => req.ip) => async (req, _res, next) => {
  const ms = minutes * 60000;
  const window = Math.floor(Date.now() / ms);
  const _id = `${name}:${String(keyOf(req)).slice(0, 200)}:${window}`;
  const doc = await (await col('rateLimits')).findOneAndUpdate(
    { _id },
    { $inc: { n: 1 }, $setOnInsert: { expiresAt: new Date((window + 1) * ms) } },
    { upsert: true, returnDocument: 'after' }
  );
  next(doc.n > max ? new HttpError(429, 'Too many attempts. Please wait a few minutes and try again.') : undefined);
};
