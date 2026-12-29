// Read-only access to the Google Analytics Data API, Search Console and PageSpeed Insights
import jwt from 'jsonwebtoken';
import { config } from './config.js';
import { HttpError } from './http.js';

const SCOPES = 'https://www.googleapis.com/auth/analytics.readonly https://www.googleapis.com/auth/webmasters.readonly';
let token = null;

export const googleConnected = () => Boolean(config.google.email && config.google.key);

const call = async (service, url, options = {}, timeout = 15000) => {
  let res;
  try {
    res = await fetch(url, { ...options, signal: AbortSignal.timeout(timeout) });
  } catch {
    throw new HttpError(502, `${service} did not respond. Please try again.`);
  }
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new HttpError(502, `${service}: ${body.error?.message || body.error_description || `error ${res.status}`}`);
  return body;
};

const accessToken = async () => {
  if (token && token.until > Date.now()) return token.value;
  const { email, key } = config.google;
  let assertion;
  try {
    assertion = jwt.sign({ scope: SCOPES }, key, { algorithm: 'RS256', issuer: email, audience: 'https://oauth2.googleapis.com/token', expiresIn: '1h' });
  } catch {
    throw new HttpError(502, 'GOOGLE_PRIVATE_KEY is not a valid key. Copy the full "private_key" value again.');
  }
  const body = await call('Google sign-in', 'https://oauth2.googleapis.com/token', { method: 'POST', body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion }) });
  token = { value: body.access_token, until: Date.now() + (body.expires_in - 120) * 1000 };
  return token.value;
};
const post = async (service, url, body) =>
  call(service, url, { method: 'POST', headers: { Authorization: `Bearer ${await accessToken()}`, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

const num = (x) => Number(x?.value) || 0;

export const analyticsReport = async (propertyId, days) => {
  const range = [{ startDate: `${days}daysAgo`, endDate: 'yesterday' }];
  const metrics = (...names) => names.map((name) => ({ name }));
  const top = (dimension, metric) => ({ dateRanges: range, dimensions: [{ name: dimension }], metrics: metrics(metric), orderBys: [{ metric: { metricName: metric }, desc: true }], limit: 8 });
  const { reports } = await post('Google Analytics', `https://analyticsdata.googleapis.com/v1beta/properties/${propertyId}:batchRunReports`, {
    requests: [
      { dateRanges: [...range, { startDate: `${days * 2}daysAgo`, endDate: `${days + 1}daysAgo` }], metrics: metrics('activeUsers', 'sessions', 'screenPageViews', 'ecommercePurchases') },
      { dateRanges: range, dimensions: [{ name: 'date' }], metrics: metrics('activeUsers'), orderBys: [{ dimension: { dimensionName: 'date' } }] },
      top('pagePath', 'screenPageViews'),
      top('sessionDefaultChannelGroup', 'sessions'),
    ],
  });
  const totals = (name) => {
    const row = reports[0].rows?.find((x) => x.dimensionValues?.[0]?.value === name)?.metricValues || [];
    return { users: num(row[0]), sessions: num(row[1]), views: num(row[2]), purchases: num(row[3]) };
  };
  const rows = (i) => (reports[i].rows || []).map((x) => ({ label: x.dimensionValues[0].value, value: num(x.metricValues[0]) }));
  return {
    current: totals('date_range_0'), previous: totals('date_range_1'),
    byDay: rows(1).map((x) => ({ ...x, label: `${x.label.slice(0, 4)}-${x.label.slice(4, 6)}-${x.label.slice(6)}` })), pages: rows(2), channels: rows(3),
  };
};

export const searchReport = async (site, days) => {
  // Search Console data is about three days behind
  const day = (back) => new Date(Date.now() - back * 86400000).toISOString().slice(0, 10);
  const url = `https://www.googleapis.com/webmasters/v3/sites/${encodeURIComponent(site)}/searchAnalytics/query`;
  const query = (from, to, dimension) => post('Search Console', url, { startDate: day(from), endDate: day(to), ...(dimension && { dimensions: [dimension], rowLimit: 10 }) });
  const [now, before, queries, pages] = await Promise.all([query(days + 2, 3), query(days * 2 + 2, days + 3), query(days + 2, 3, 'query'), query(days + 2, 3, 'page')]);
  const total = (x) => ({ clicks: x.rows?.[0]?.clicks || 0, impressions: x.rows?.[0]?.impressions || 0, ctr: x.rows?.[0]?.ctr || 0, position: x.rows?.[0]?.position || 0 });
  const rows = (x) => (x.rows || []).map((q) => ({ label: q.keys[0], clicks: q.clicks, impressions: q.impressions, position: q.position }));
  return { current: total(now), previous: total(before), queries: rows(queries), pages: rows(pages) };
};

export const pageSpeed = async (url, strategy) => {
  const q = new URLSearchParams([['url', url], ['strategy', strategy], ...['performance', 'accessibility', 'best-practices', 'seo'].map((c) => ['category', c])]);
  if (config.pagespeedKey) q.set('key', config.pagespeedKey);
  const { lighthouseResult: lh } = await call('PageSpeed Insights', `https://www.googleapis.com/pagespeedonline/v5/runPagespeed?${q}`, {}, 55000);
  const score = (k) => Math.round((lh.categories[k]?.score || 0) * 100);
  const metric = (k) => lh.audits[k]?.displayValue || '–';
  return {
    url, strategy, at: new Date(),
    scores: { Performance: score('performance'), Accessibility: score('accessibility'), 'Best practices': score('best-practices'), SEO: score('seo') },
    metrics: { 'Largest Contentful Paint': metric('largest-contentful-paint'), 'Total Blocking Time': metric('total-blocking-time'), 'Cumulative Layout Shift': metric('cumulative-layout-shift'), 'Speed Index': metric('speed-index') },
  };
};
