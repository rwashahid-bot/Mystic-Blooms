import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import { config } from './config.js';
import { col, oid } from './db.js';
import { HttpError } from './http.js';

export const PERMISSIONS = [
  'dashboard', 'orders', 'products', 'categories', 'inventory', 'customers', 'reviews', 'coupons', 'enquiries',
  'content', 'seo', 'google', 'reports', 'notifications', 'staff', 'settings', 'audit',
];
const DEFAULT_STAFF = ['dashboard', 'orders'];

export const hashPassword = (pw) => bcrypt.hash(pw, 11);
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', 11);
/** Always does a bcrypt comparison, so response time does not reveal whether an account exists. */
export const checkPassword = async (pw, hash) => (await bcrypt.compare(pw, hash || DUMMY_HASH)) && Boolean(hash);

export const signToken = (user) => {
  if (config.jwtSecret.length < 32) throw new Error('JWT_SECRET must be set (32+ characters)');
  return jwt.sign({ v: user.tokenVersion || 0 }, config.jwtSecret, { subject: String(user._id), expiresIn: '7d', algorithm: 'HS256' });
};

/** Whitelist of what the browser may see. Never spread a user document into a response. */
export const publicUser = (u) => ({
  _id: u._id, name: u.name, email: u.email, phone: u.phone || '', role: u.role, addresses: u.addresses || [], createdAt: u.createdAt,
  ...(u.role === 'staff' && { permissions: u.permissions || DEFAULT_STAFF }),
});

export const permissionsOf = (u) => (u?.role === 'admin' ? PERMISSIONS : u?.role === 'staff' ? u.permissions || DEFAULT_STAFF : []);
export const can = (u, ...perms) => perms.some((p) => permissionsOf(u).includes(p));
export const isTeam = (u) => u?.role === 'admin' || u?.role === 'staff';

/** Sets req.user when a valid token is sent. Runs on every request; guards below decide what is required. */
export const loadUser = async (req, _res, next) => {
  const token = /^Bearer (.+)$/.exec(req.get('authorization') || '')?.[1];
  if (token) {
    let claims = null;
    try {
      claims = jwt.verify(token, config.jwtSecret, { algorithms: ['HS256'] });
    } catch {
      // Expired or invalid: treat as logged out
    }
    if (claims) {
      const user = await (await col('users')).findOne({ _id: oid(claims.sub) });
      if (user && !user.disabled && (user.tokenVersion || 0) === claims.v) req.user = user;
    }
  }
  next();
};

export const requireUser = (req, _res, next) => next(req.user ? undefined : new HttpError(401, 'Please log in to continue.'));

export const requireTeam = (req, _res, next) => {
  if (!req.user) return next(new HttpError(401, 'Please log in to continue.'));
  next(isTeam(req.user) ? undefined : new HttpError(403, 'You do not have admin access.'));
};

/** Passes when the user has ANY of the given permissions. */
export const allow = (...perms) => (req, _res, next) => {
  if (!req.user) return next(new HttpError(401, 'Please log in to continue.'));
  next(can(req.user, ...perms) ? undefined : new HttpError(403, 'You do not have permission to do this.'));
};
