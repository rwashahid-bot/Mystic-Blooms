// Titles, descriptions, canonical addresses, structured data and redirects.
// The backend decides them (Admin > SEO); this file puts them into the page.
import { notFound, permanentRedirect } from 'next/navigation';
import { load } from './api';

/** SEO data of one page. Follows redirects and shows the 404 page when the address does not exist. */
export const loadPage = async (path) => {
  const page = await load(`/seo/page?path=${encodeURIComponent(path)}`);
  if (page.redirect) permanentRedirect(page.redirect);
  if (page.status === 404) notFound();
  return page;
};

export const pageMetadata = async (path) => {
  const p = await loadPage(path);
  const images = p.image ? [{ url: p.image, alt: p.title }] : undefined;
  return {
    title: { absolute: p.title },
    description: p.description,
    robots: p.robots,
    alternates: p.canonical ? { canonical: p.canonical } : undefined,
    openGraph: { type: 'website', locale: 'en_PK', siteName: p.siteName, title: p.title, description: p.description, url: p.canonical || undefined, images },
    twitter: { card: images ? 'summary_large_image' : 'summary', title: p.title, description: p.description, images },
    verification: p.siteVerification ? { google: p.siteVerification } : undefined,
  };
};

export const JsonLd = async ({ path }) => {
  const { jsonLd } = await loadPage(path);
  return jsonLd.map((data, i) => <script key={i} type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, '\\u003c') }} />);
};
