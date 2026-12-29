const env = process.env;
const trim = (s = '') => s.trim().replace(/\/+$/, '');

// Getters, so tests and scripts can set variables before first use.
export const config = {
  get port() { return Number(env.PORT) || 5000; },
  get mongoUri() { return env.MONGODB_URI || ''; },
  get jwtSecret() { return env.JWT_SECRET || ''; },
  get clientUrls() { return (env.CLIENT_URL || 'http://localhost:5173').split(',').map(trim).filter(Boolean); },
  get siteUrl() { return this.clientUrls[0]; },
  get apiUrl() { return trim(env.API_PUBLIC_URL); },
  get production() { return env.NODE_ENV === 'production' || Boolean(env.VERCEL); },
  // Only trust X-Forwarded-* when a known proxy sets them; otherwise clients could fake their IP.
  get trustProxy() { return env.VERCEL ? 1 : Number(env.TRUST_PROXY) || false; },
  get smtp() {
    if (!env.SMTP_HOST) return null;
    const port = Number(env.SMTP_PORT) || 465;
    return { host: env.SMTP_HOST, port, secure: port === 465, auth: env.SMTP_USER ? { user: env.SMTP_USER, pass: env.SMTP_PASS } : undefined };
  },
  get mailFrom() { return env.MAIL_FROM || env.SMTP_USER || ''; },
  get google() { return { email: env.GOOGLE_CLIENT_EMAIL || '', key: (env.GOOGLE_PRIVATE_KEY || '').replace(/\\n/g, '\n') }; },
  get pagespeedKey() { return env.PAGESPEED_API_KEY || ''; },
  missing() {
    return [!this.mongoUri && 'MONGODB_URI', this.jwtSecret.length < 32 && 'JWT_SECRET (32+ characters)', this.production && !env.CLIENT_URL && 'CLIENT_URL'].filter(Boolean);
  },
};
