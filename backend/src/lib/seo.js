// SEO engine: one source of truth for titles, meta tags, canonical URLs, structured data,
// redirects, sitemap and robots.txt. Used by the browser and by frontend/middleware.js.
import { config } from './config.js';
import { col, getSingleton } from './db.js';
import { basePrice } from './util.js';
import { seedCms, seedSettings } from '../seed/defaults.js';

export const SEPARATORS = ['|', '–', '—', '·', '»'];
export const SEO_DEFAULTS = {
  siteName: 'Mystic Blooms', separator: '|', homeTitle: 'Mystic Blooms | Handmade Chenille Flowers',
  productTitle: '%title% %sep% %sitename%', categoryTitle: '%title% %sep% %sitename%', pageTitle: '%title% %sep% %sitename%',
  defaultDescription: 'Handmade chenille-stem bouquets, baskets and gifts from Rawalpindi, delivered nationwide across Pakistan.',
  defaultImage: '', socialProfiles: [], hideFromSearch: false, pages: {},
};
export const GOOGLE_DEFAULTS = { ga4MeasurementId: '', gtmId: '', siteVerification: '', ga4PropertyId: '', searchConsoleSite: '' };

/** Editable pages. Policies are added from the CMS. */
export const PAGES = {
  '/': { title: '', description: '' },
  '/shop': { title: 'Shop All Flowers', description: 'Browse handmade chenille bouquets, single stems, baskets and gifts.' },
  '/custom-order': { title: 'Custom Order Request', description: 'Request a custom handmade chenille bouquet designed just for you.' },
  '/about': { title: 'About Us', description: 'The story behind Mystic Blooms, handmade chenille flowers from Rawalpindi.' },
  '/faqs': { title: 'FAQs', description: 'Answers about booking, delivery, payment and caring for chenille flowers.' },
  '/contact': { title: 'Contact Us', description: 'Get in touch by WhatsApp, phone or email for questions and bulk orders.' },
  '/track-order': { title: 'Track Your Order', description: 'Check the status of your order with your order number and mobile number.' },
};
const PRIVATE = { '/cart': 'Your Cart', '/checkout': 'Checkout', '/order-confirmation': 'Order Confirmed', '/login': 'Log In', '/register': 'Create Account', '/forgot-password': 'Reset Password', '/reset-password': 'Choose a New Password', '/account': 'My Account', '/admin': 'Admin' };

export const cleanPath = (p) => {
  let path = String(p || '/').split(/[?#]/)[0];
  try {
    path = decodeURI(path);
  } catch {
    // keep as sent
  }
  return `/${path.replace(/^\/+|\/+$/g, '')}`;
};

const shorten = (s = '', max = 158) => {
  const t = String(s).replace(/\s+/g, ' ').trim();
  return t.length <= max ? t : `${t.slice(0, max - 1).replace(/\s+\S*$/, '')}…`;
};
const fillTitle = (tpl, title, s) => tpl.replaceAll('%title%', title).replaceAll('%sep%', s.separator).replaceAll('%sitename%', s.siteName).replace(/\s+/g, ' ').trim();

export const loadSeo = () => getSingleton('seo', SEO_DEFAULTS);

/** Keeps old links working after a product or category gets a new address. */
export const onSlugChange = async (from, to) => {
  const redirects = await col('redirects');
  await redirects.deleteMany({ from: to }); // the address is a real page again
  if (!from) return;
  await redirects.updateMany({ to: from }, { $set: { to } }); // no redirect chains
  await redirects.updateOne({ from }, { $set: { to, auto: true, createdAt: new Date() } }, { upsert: true });
};

export const resolvePage = async (rawPath) => {
  const path = cleanPath(rawPath);
  const site = config.siteUrl;
  const redirect = await (await col('redirects')).findOne({ from: path });
  if (redirect) return { path, status: 301, redirect: redirect.to };

  const seo = await loadSeo();
  const make = ({ title, description, image, noindex, type = 'website', status = 200, jsonLd = [], canonical = true }) => ({
    path, status, title,
    description: shorten(description || seo.defaultDescription),
    canonical: canonical && status === 200 ? `${site}${encodeURI(path === '/' ? '/' : path)}` : '',
    robots: noindex || seo.hideFromSearch || status !== 200 ? 'noindex, follow' : 'index, follow, max-image-preview:large',
    image: image || seo.defaultImage || '', type, siteName: seo.siteName, jsonLd,
  });
  const notFound = () => make({ title: fillTitle(seo.pageTitle, 'Page Not Found', seo), status: 404 });
  const crumbs = (...items) => ({
    '@context': 'https://schema.org', '@type': 'BreadcrumbList',
    itemListElement: [['Home', '/'], ...items].map(([name, p], i) => ({ '@type': 'ListItem', position: i + 1, name, item: `${site}${p}` })),
  });

  const privateKey = Object.keys(PRIVATE).find((p) => path === p || path.startsWith(`${p}/`));
  if (privateKey) return make({ title: fillTitle(seo.pageTitle, PRIVATE[privateKey], seo), noindex: true, canonical: false });

  const [, section, slug, extra] = path.split('/');

  if (section === 'product' && slug && !extra) {
    const p = await (await col('products')).findOne({ slug, status: 'published' });
    const category = p && (await (await col('categories')).find({ active: true }).toArray()).find((c) => String(c._id) === p.category);
    if (!category) return notFound();
    const reviews = await (await col('reviews')).find({ productId: String(p._id), status: 'approved' }).sort({ createdAt: -1 }).toArray();
    const inStock = p.available && (p.type !== 'ready-made' || (p.stock ?? 0) > 0);
    return make({
      title: fillTitle(seo.productTitle, p.seoTitle || p.name, seo), description: p.seoDescription || p.description, image: p.ogImage || p.images?.[0], noindex: p.noindex, type: 'product',
      jsonLd: [
        {
          '@context': 'https://schema.org', '@type': 'Product', name: p.name, description: p.description, sku: p.sku || undefined, image: p.images?.length ? p.images : undefined, category: category.name,
          brand: { '@type': 'Brand', name: seo.siteName },
          offers: { '@type': 'Offer', url: `${site}${path}`, priceCurrency: 'PKR', price: basePrice(p), itemCondition: 'https://schema.org/NewCondition', availability: `https://schema.org/${!inStock ? 'OutOfStock' : p.type === 'ready-made' ? 'InStock' : 'MadeToOrder'}` },
          ...(reviews.length && {
            aggregateRating: { '@type': 'AggregateRating', ratingValue: (reviews.reduce((s, x) => s + x.rating, 0) / reviews.length).toFixed(1), reviewCount: reviews.length },
            review: reviews.slice(0, 5).map((x) => ({ '@type': 'Review', author: { '@type': 'Person', name: x.name }, datePublished: x.createdAt.toISOString().slice(0, 10), reviewBody: x.comment, reviewRating: { '@type': 'Rating', ratingValue: x.rating, bestRating: 5 } })),
          }),
        },
        crumbs(['Shop', '/shop'], [category.name, `/category/${category.slug}`], [p.name, path]),
      ],
    });
  }

  if (section === 'category' && slug && !extra) {
    const c = await (await col('categories')).findOne({ slug, active: true });
    if (!c) return notFound();
    return make({ title: fillTitle(seo.categoryTitle, c.seoTitle || c.name, seo), description: c.seoDescription || c.description, image: c.ogImage || c.image, noindex: c.noindex, jsonLd: [crumbs(['Shop', '/shop'], [c.name, path])] });
  }

  const cms = (await getSingleton('cms', { published: seedCms })).published;
  const policy = section === 'policies' && slug && !extra && Object.hasOwn(cms.policies, slug) ? cms.policies[slug] : null;
  const base = Object.hasOwn(PAGES, path) ? PAGES[path] : policy && { title: policy.title, description: policy.content };
  if (!base) return notFound();
  const own = (Object.hasOwn(seo.pages, path) && seo.pages[path]) || {};

  if (path === '/') {
    const settings = await getSingleton('settings', seedSettings);
    const { contact } = settings;
    return make({
      title: own.title || seo.homeTitle, description: own.description || seo.defaultDescription, image: own.image || cms.hero.image, noindex: own.noindex,
      jsonLd: [
        {
          '@context': 'https://schema.org', '@type': 'Florist', '@id': `${site}/#business`, name: settings.businessName, url: `${site}/`, description: seo.defaultDescription, currenciesAccepted: 'PKR',
          logo: settings.logoUrl || undefined, image: settings.logoUrl || seo.defaultImage || undefined, telephone: contact.phone || undefined, email: contact.email || undefined,
          address: { '@type': 'PostalAddress', addressLocality: contact.address, addressCountry: 'PK' }, areaServed: 'PK', sameAs: [...new Set([contact.instagram, ...seo.socialProfiles].filter(Boolean))],
        },
        { '@context': 'https://schema.org', '@type': 'WebSite', name: seo.siteName, url: `${site}/` },
      ],
    });
  }
  const jsonLd = [crumbs([base.title, path])];
  if (path === '/faqs' && cms.faqs.length) {
    jsonLd.push({ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: cms.faqs.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) });
  }
  return make({ title: fillTitle(seo.pageTitle, own.title || base.title, seo), description: own.description || base.description, image: own.image, noindex: own.noindex, jsonLd });
};

const xml = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[c]);

export const buildSitemap = async () => {
  const [seo, cms, categories, products] = await Promise.all([
    loadSeo(), getSingleton('cms', { published: seedCms }), (await col('categories')).find({ active: true }).toArray(), (await col('products')).find({ status: 'published' }).toArray(),
  ]);
  const active = new Set(categories.map((c) => String(c._id)));
  const pages = [...Object.keys(PAGES), ...Object.keys(cms.published.policies).map((k) => `/policies/${k}`)].filter((p) => !seo.pages[p]?.noindex);
  const urls = seo.hideFromSearch ? [] : [
    ...pages.map((path) => ({ path })),
    ...categories.filter((c) => !c.noindex).map((c) => ({ path: `/category/${c.slug}`, at: c.updatedAt, images: [c.image] })),
    ...products.filter((p) => !p.noindex && active.has(p.category)).map((p) => ({ path: `/product/${p.slug}`, at: p.updatedAt, images: p.images })),
  ];
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n${urls
    .map((u) => `<url><loc>${xml(config.siteUrl + u.path)}</loc>${u.at ? `<lastmod>${u.at.toISOString().slice(0, 10)}</lastmod>` : ''}${(u.images || []).filter(Boolean).map((i) => `<image:image><image:loc>${xml(i)}</image:loc></image:image>`).join('')}</url>`)
    .join('\n')}\n</urlset>\n`;
};

// "Hide from search" uses noindex instead of Disallow: a blocked page can still be listed by Google.
export const buildRobots = () => `User-agent: *\nDisallow: /admin\nDisallow: /account\nDisallow: /checkout\n\nSitemap: ${config.siteUrl}/sitemap.xml\n`;
