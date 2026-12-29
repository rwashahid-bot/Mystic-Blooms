// Runs on Vercel before a page is served. The site is a single-page app, so without this
// Google, WhatsApp and Facebook would see the same title and description on every page.
// If the API is slow or down, visitors simply get the normal page.
import { injectSeo } from './src/utils/seoTags.js';

export const config = { matcher: ['/((?!assets/|index.html|favicon.svg).*)'] };

const API = (process.env.VITE_API_URL || '').replace(/\/$/, '');

export default async function middleware(request) {
  if (!API || !['GET', 'HEAD'].includes(request.method)) return undefined;
  const url = new URL(request.url);
  const { pathname } = url;
  const get = (address) => fetch(address, { signal: AbortSignal.timeout(4000) });

  try {
    if (pathname === '/sitemap.xml' || pathname === '/robots.txt') {
      const res = await get(`${API}/api/seo${pathname}`);
      if (!res.ok) return undefined;
      return new Response(await res.text(), { headers: { 'Content-Type': res.headers.get('content-type'), 'Cache-Control': 'public, max-age=600' } });
    }
    if (/\.[a-z0-9]+$/i.test(pathname) || /^\/(admin|account)(\/|$)/.test(pathname)) return undefined;

    const [seo, shell] = await Promise.all([get(`${API}/api/seo/page?path=${encodeURIComponent(pathname)}`), get(new URL('/index.html', url))]);
    if (!seo.ok || !shell.ok) return undefined;
    const page = await seo.json();
    if (page.redirect) return Response.redirect(new URL(page.redirect, url), 301);
    return new Response(injectSeo(await shell.text(), page), {
      status: page.status,
      headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'public, max-age=0, must-revalidate' },
    });
  } catch {
    return undefined;
  }
}
