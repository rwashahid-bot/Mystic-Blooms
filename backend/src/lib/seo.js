// SEO engine: one source of truth for titles, meta tags, canonical URLs, structured data,
// redirects, sitemap and robots.txt. Used by the browser and by frontend/middleware.js.
import { config } from './config.js';
import { col, getSingleton } from './db.js';
import { basePrice } from './util.js';
import { seedCms, seedSettings } from '../seed/defaults.js';

export const SEPARATORS = ['|', '–', '—', '·', '»'];
export const SEO_DEFAULTS = {
  siteName: 'Mystic Blooms', separator: '|', homeTitle: 'Mystic Blooms | Handmade Flowers in Islamabad, Pakistan',
  productTitle: '%title% %sep% %sitename%', categoryTitle: '%title% %sep% %sitename%', pageTitle: '%title% %sep% %sitename%',
  defaultDescription: 'Mystic Blooms makes chenille (pipe cleaner) flower bouquets, baskets and gifts that never wilt. Handmade in Islamabad, delivered across Pakistan.',
  defaultImage: '', socialProfiles: [], hideFromSearch: false, pages: {},
};
export const GOOGLE_DEFAULTS = { ga4MeasurementId: '', gtmId: '', siteVerification: '', ga4PropertyId: '', searchConsoleSite: '' };

/** Editable pages. Policies are added from the CMS. */
export const PAGES = {
  '/': { title: '', description: '' },
  '/shop': { title: 'Buy Handmade Flowers Online in Pakistan', description: 'Shop handmade chenille bouquets, single roses, flower baskets and gift boxes that never wilt. Made in Islamabad, delivered across Pakistan.' },
  '/custom-order': { title: 'Custom Flower Bouquet Order', description: 'Request a custom chenille bouquet in your own colours, flowers and budget. Handmade by Mystic Blooms in Islamabad, delivered across Pakistan.' },
  '/about': { title: 'About Our Islamabad Flower Studio', description: 'The story behind Mystic Blooms, a small Islamabad studio making chenille flowers by hand, petal by petal, for customers across Pakistan.' },
  '/faqs': { title: 'Chenille Flower FAQs', description: 'Answers about ordering handmade chenille flowers from Mystic Blooms: booking time, delivery in Pakistan, payment, gifts and flower care.' },
  '/contact': { title: 'Contact Us in Islamabad', description: 'Contact Mystic Blooms in Islamabad by WhatsApp, phone or email for handmade flower orders, custom bouquets, gifts and bulk orders.' },
  '/track-order': { title: 'Track Your Order', description: 'Check the status of your order with your order number and mobile number.' },
  // Landing pages: the visible text is in frontend/src/data/landingPages.js
  '/flower-delivery-islamabad': { title: 'Flower & Bouquet Delivery in Islamabad', description: 'Send handmade flowers in Islamabad and Rawalpindi. Bouquets, baskets and gifts that never wilt, with cash on delivery available.' },
  '/pipe-cleaner-flowers': { title: 'Pipe Cleaner Flowers & Bouquet Price in Pakistan', description: 'See prices for handmade pipe cleaner flowers and bouquets in Pakistan. Single stems, bouquets, baskets and custom designs, made in Islamabad.' },
  '/birthday-flowers': { title: 'Birthday Flowers & Gifts', description: 'Handmade birthday bouquets, flower baskets and gift boxes that never wilt. Add a message card and send them anywhere in Pakistan.' },
  '/anniversary-flowers': { title: 'Anniversary Flowers & Roses', description: 'Handmade chenille roses and bouquets for anniversaries. Romantic flowers that never wilt, made in Islamabad and delivered across Pakistan.' },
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
  const make = ({ title, description, text, image, noindex, type = 'website', status = 200, jsonLd = [], canonical = true }) => ({
    path, status, title,
    description: shorten(description || seo.defaultDescription),
    canonical: canonical && status === 200 ? `${site}${encodeURI(path === '/' ? '/' : path)}` : '',
    robots: noindex || seo.hideFromSearch || status !== 200 ? 'noindex, follow' : 'index, follow, max-image-preview:large',
    image: image || seo.defaultImage || `${site}/og-image.png`, text: text || description || seo.defaultDescription, type, siteName: seo.siteName, jsonLd,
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
      title: fillTitle(seo.productTitle, p.seoTitle || p.name, seo), description: p.seoDescription || p.description, image: p.ogImage || p.images?.[0], noindex: p.noindex, type: 'product', text: `${p.description}\n\nPKR ${basePrice(p)}`,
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
    return make({ title: fillTitle(seo.categoryTitle, c.seoTitle || c.name, seo), description: c.seoDescription || c.description, text: c.description, image: c.ogImage || c.image, noindex: c.noindex, jsonLd: [crumbs(['Shop', '/shop'], [c.name, path])] });
  }

  const cms = (await getSingleton('cms', { published: seedCms })).published;
  const policy = section === 'policies' && slug && !extra && Object.hasOwn(cms.policies, slug) ? cms.policies[slug] : null;
  const base = Object.hasOwn(PAGES, path) ? PAGES[path] : policy && { title: policy.title, description: policy.content, text: policy.content };
  if (!base) return notFound();
  const own = (Object.hasOwn(seo.pages, path) && seo.pages[path]) || {};

  if (path === '/') {
    const settings = await getSingleton('settings', seedSettings);
    const { contact } = settings;
    // The store starts with sample contact details. Never give those to Google as real ones.
    const phone = /0{6}/.test(contact.phone) ? undefined : contact.phone || undefined;
    const email = contact.email === seedSettings.contact.email ? undefined : contact.email || undefined;
    return make({
      title: own.title || seo.homeTitle, description: own.description || seo.defaultDescription, image: own.image || cms.hero.image, noindex: own.noindex,
      jsonLd: [
        {
          '@context': 'https://schema.org', '@type': 'Florist', '@id': `${site}/#business`, name: settings.businessName, alternateName: ['MysticBlooms', 'Mystic Blooms Pakistan', 'Mystic Blooms Islamabad'], url: `${site}/`, description: seo.defaultDescription, currenciesAccepted: 'PKR',
          logo: settings.logoUrl || `${site}/logo.png`, image: seo.defaultImage || `${site}/og-image.png`, telephone: phone, email,
          address: postalAddress(contact.address), areaServed: [...settings.deliveryZones.filter((z) => z.city !== 'Other').map((z) => ({ '@type': 'City', name: z.city })), { '@type': 'Country', name: 'Pakistan' }], sameAs: [...new Set([contact.instagram, ...seo.socialProfiles].filter(Boolean))],
        },
        { '@context': 'https://schema.org', '@type': 'WebSite', name: seo.siteName, alternateName: ['MysticBlooms', 'mysticblooms.store'], url: `${site}/` },
      ],
    });
  }
  const jsonLd = [crumbs([base.title, path])];
  if (path === '/faqs' && cms.faqs.length) {
    jsonLd.push({ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: cms.faqs.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) });
  }
  return make({ title: fillTitle(seo.pageTitle, own.title || base.title, seo), description: own.description || base.description, text: path === '/about' ? cms.about.story : base.text, image: own.image, noindex: own.noindex, jsonLd });
};

/** "House 1, Street 2, Islamabad, Pakistan" → schema.org address */
const postalAddress = (address = '') => {
  const parts = address.split(',').map((x) => x.trim()).filter((x) => x && !/^pakistan$/i.test(x));
  const city = parts.pop();
  return { '@type': 'PostalAddress', streetAddress: parts.join(', ') || undefined, addressLocality: city, addressCountry: 'PK' };
};

/** Links shown to crawlers that do not run JavaScript (Bing, AI assistants, link previews). */
export const crawlLinks = async (path) => {
  const categories = await (await col('categories')).find({ active: true }).sort({ order: 1 }).toArray();
  const current = categories.find((c) => path === `/category/${c.slug}`);
  const filter = current ? [String(current._id)] : ['/', '/shop'].includes(path) ? categories.map((c) => String(c._id)) : [];
  const products = filter.length ? await (await col('products')).find({ status: 'published', category: { $in: filter } }, { projection: { name: 1, slug: 1 } }).limit(200).toArray() : [];
  return [
    ...Object.entries(PAGES).map(([p, x]) => ({ name: x.title || 'Home', path: p })),
    ...categories.map((c) => ({ name: c.name, path: `/category/${c.slug}` })),
    ...products.map((p) => ({ name: p.name, path: `/product/${p.slug}` })),
  ];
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
