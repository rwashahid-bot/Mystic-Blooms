// Google Analytics 4 / Tag Manager. IDs come from Admin > Google. Page views, including
// in-app navigation, are counted by GA4 itself ("Enhanced measurement", on by default).
let ids = null; // null = not loaded yet
let queue = [];

function gtag() {
  // Google's tag needs the real `arguments` object, not an array
  window.dataLayer.push(arguments); // eslint-disable-line prefer-rest-params
}

const addScript = (src) => {
  const s = document.createElement('script');
  s.async = true;
  s.src = src;
  document.head.appendChild(s);
};

export const startTracking = ({ ga4MeasurementId, gtmId }) => {
  if (ids) return;
  ids = { ga4MeasurementId, gtmId };
  if (ga4MeasurementId || gtmId) window.dataLayer = window.dataLayer || [];
  if (gtmId) {
    window.dataLayer.push({ 'gtm.start': Date.now(), event: 'gtm.js' });
    addScript(`https://www.googletagmanager.com/gtm.js?id=${gtmId}`);
  }
  if (ga4MeasurementId) {
    gtag('js', new Date());
    gtag('config', ga4MeasurementId);
    addScript(`https://www.googletagmanager.com/gtag/js?id=${ga4MeasurementId}`);
  }
  queue.forEach((args) => track(...args));
  queue = [];
};

/** Admin pages are never counted. */
export const pauseTracking = (paused) => {
  if (ids?.ga4MeasurementId) window[`ga-disable-${ids.ga4MeasurementId}`] = paused;
};

/** Shop events (view_item, add_to_cart, begin_checkout, purchase). Never pass personal details. */
export const track = (event, params) => {
  if (!ids) {
    if (queue.length < 20) queue.push([event, params]);
    return;
  }
  if (ids.ga4MeasurementId) gtag('event', event, { ...params, send_to: ids.ga4MeasurementId });
  if (ids.gtmId) {
    window.dataLayer.push({ ecommerce: null });
    window.dataLayer.push({ event, ecommerce: params });
  }
};

export const toGaItem = (i) => ({
  item_id: i.sku || i.productId || i._id,
  item_name: i.name,
  item_variant: Object.values(i.options || {}).filter((v) => typeof v === 'string').join(' / ') || undefined,
  price: i.unitPrice,
  quantity: i.quantity || 1,
});
