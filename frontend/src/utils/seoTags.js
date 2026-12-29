// Turns the backend's page SEO data into <head> tags. Shared by the browser (SeoManager)
// and the server-side middleware.js, so visitors and Google always get the same tags.

/** [tagName, attributes, text] */
const tagList = (p) =>
  [
    ['meta', { name: 'description', content: p.description }],
    ['meta', { name: 'robots', content: p.robots }],
    p.canonical && ['link', { rel: 'canonical', href: p.canonical }],
    p.siteVerification && ['meta', { name: 'google-site-verification', content: p.siteVerification }],
    ['meta', { property: 'og:type', content: p.type }],
    ['meta', { property: 'og:locale', content: 'en_PK' }],
    ['meta', { property: 'og:site_name', content: p.siteName }],
    ['meta', { property: 'og:title', content: p.title }],
    ['meta', { property: 'og:description', content: p.description }],
    p.canonical && ['meta', { property: 'og:url', content: p.canonical }],
    p.image && ['meta', { property: 'og:image', content: p.image }],
    p.image && ['meta', { property: 'og:image:alt', content: p.title }],
    ['meta', { name: 'twitter:card', content: p.image ? 'summary_large_image' : 'summary' }],
    ...p.jsonLd.map((data) => ['script', { type: 'application/ld+json' }, JSON.stringify(data).replace(/</g, '\\u003c')]),
  ].filter(Boolean);

let managedPath = null;
/** True when the current address already has its final tags. */
export const isSeoManaged = () => managedPath === window.location.pathname;

export const applySeo = (page) => {
  managedPath = window.location.pathname;
  document.title = page.title;
  document.head.querySelectorAll('[data-seo]').forEach((el) => el.remove());
  tagList(page).forEach(([tag, attrs, text]) => {
    const el = document.createElement(tag);
    Object.entries(attrs).forEach(([k, v]) => el.setAttribute(k, v));
    el.setAttribute('data-seo', '');
    if (text) el.text = text;
    document.head.appendChild(el);
  });
};

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export const injectSeo = (html, page) => {
  const tags = tagList(page)
    .map(([tag, attrs, text]) => `<${tag} ${Object.entries(attrs).map(([k, v]) => `${k}="${esc(v)}"`).join(' ')} data-seo>${tag === 'script' ? `${text}</script>` : ''}`)
    .join('\n    ');
  // The shop itself is drawn by JavaScript. Crawlers that cannot run it get the same text and links here.
  const plain = `<noscript><h1>${esc(page.title)}</h1>${String(page.text || page.description).split('\n').filter(Boolean).map((x) => `<p>${esc(x)}</p>`).join('')}<ul>${(page.links || []).map((l) => `<li><a href="${esc(l.path)}">${esc(l.name)}</a></li>`).join('')}</ul></noscript>`;
  return html
    .replace(/<noscript>[\s\S]*?<\/noscript>/, () => plain)
    .replace(/<meta\b[^>]*\bdata-seo\b[^>]*>\s*/g, '')
    .replace(/<script data-seo[^>]*>[\s\S]*?<\/script>\s*/g, '')
    .replace(/<title>[\s\S]*?<\/title>/, () => `<title>${esc(page.title)}</title>`)
    .replace('</head>', () => `  ${tags}\n  </head>`);
};
