import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { config } from './lib/config.js';
import { getDb } from './lib/db.js';
import { HttpError } from './lib/http.js';
import { loadUser } from './lib/auth.js';
import { serveImage } from './lib/media.js';
import accounts from './routes/accounts.js';
import catalogue from './routes/catalogue.js';
import orders from './routes/orders.js';
import marketing from './routes/marketing.js';
import content from './routes/content.js';
import seo from './routes/seo.js';
import google from './routes/google.js';
import team from './routes/team.js';

const app = express();
app.set('trust proxy', config.trustProxy);
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
app.use(cors({ origin: (origin, cb) => cb(null, !origin || config.clientUrls.includes(origin)), maxAge: 86400 }));

app.get('/api/health', async (_req, res) => {
  const missing = config.missing();
  const database = await getDb().then((db) => db.command({ ping: 1 })).then(() => true, () => false);
  res.status(database && !missing.length ? 200 : 503).json({ ok: database && !missing.length, database, missing, email: Boolean(config.smtp) });
});
app.get('/api/media/:id', serveImage);

app.use((_req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
});
// Only custom-order requests may carry an embedded photo; everything else stays small.
app.use('/api/enquiries', express.json({ limit: '4mb' }));
app.use(express.json({ limit: '1mb' }));
app.use('/api', loadUser, accounts, catalogue, orders, marketing, content, seo, google, team);

app.use((_req, _res, next) => next(new HttpError(404, 'Not found')));

const DUPLICATE = { email: 'An account with this email already exists.', slug: 'This URL slug is already in use.', code: 'Coupon code already exists.', productId: 'You have already reviewed this product.', from: 'A redirect for this address already exists.' };

// eslint-disable-next-line no-unused-vars
app.use((err, req, res, _next) => {
  if (err.code === 11000) err = new HttpError(409, DUPLICATE[Object.keys(err.keyPattern || {})[0]] || 'This already exists.');
  const status = err.status || err.statusCode || 500;
  if (status >= 500 && !(err instanceof HttpError)) {
    console.error(req.method, req.path, err);
    return res.status(500).json({ message: 'Something went wrong on our side. Please try again.' });
  }
  res.status(status).json({ message: status === 413 ? 'The file is too large.' : err.message });
});

export default app;
