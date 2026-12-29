// Business rules shared by the routes. pricing/phone logic mirrors frontend/src/utils.
export const normalizePhone = (phone = '') => {
  const p = String(phone).replace(/[\s-]/g, '');
  if (p.startsWith('+92')) return `0${p.slice(3)}`;
  if (p.startsWith('0092')) return `0${p.slice(4)}`;
  return p;
};
export const isPkPhone = (phone = '') => /^(\+92|0092|0)3\d{9}$/.test(String(phone).replace(/[\s-]/g, ''));

export const slugify = (text = '') =>
  String(text).toLowerCase().trim().replace(/[^a-z0-9\s-]/g, '').replace(/\s+/g, '-').replace(/-+/g, '-');

// ---------- Dates: always Pakistan time, the server itself runs in UTC ----------
const dayFormat = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Karachi', year: 'numeric', month: '2-digit', day: '2-digit' });
export const pkDate = (offsetDays = 0) => dayFormat.format(new Date(Date.now() + offsetDays * 86400000));

export const isRealDate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s)) && new Date(s).toISOString().slice(0, 10) === s;

export const checkDeliveryDate = (date, items, settings, ordersThatDay) => {
  const lead = Math.max(...items.map((i) => Number(i.leadTimeDays ?? settings.leadTimeDays) || 0));
  const earliest = pkDate(lead);
  if (date < earliest) return `Handmade orders need ${lead} days. Earliest available date is ${earliest}.`;
  if ((settings.blockedDates || []).includes(date)) return 'Sorry, we are not taking deliveries on this date. Please choose another.';
  if (settings.dailyCapacity > 0 && ordersThatDay >= settings.dailyCapacity) return 'This date is fully booked. Please choose another date.';
  return '';
};

// ---------- Pricing ----------
export const basePrice = (p) => (p.salePrice && p.salePrice < p.price ? p.salePrice : p.price);

export const unitPrice = (product, selected = {}) =>
  (product.options || []).reduce((sum, o) => sum + (Number(o.values.find((v) => v.label === selected[o.name])?.priceAdjustment) || 0), basePrice(product));

export const checkCoupon = (c, subtotal) => {
  if (!c) return 'Invalid coupon code.';
  if (!c.active) return 'This coupon is not active.';
  const today = pkDate();
  if (c.startDate && today < c.startDate) return 'This coupon is not valid yet.';
  if (c.endDate && today > c.endDate) return 'This coupon has expired.';
  if (c.usageLimit && c.used >= c.usageLimit) return 'This coupon has reached its usage limit.';
  if (c.minOrder && subtotal < c.minOrder) return `Minimum order of Rs. ${c.minOrder} required.`;
  return '';
};

/** Delivery fee for a city, or null when the store does not deliver there. */
export const deliveryFee = (city, settings, subtotal) => {
  const zones = settings.deliveryZones || [];
  const zone = zones.find((z) => z.city.toLowerCase() === city.toLowerCase()) || zones.find((z) => z.city === 'Other');
  if (!zone) return null;
  return settings.freeDeliveryOver && subtotal >= settings.freeDeliveryOver ? 0 : Number(zone.fee) || 0;
};

export const calcTotals = ({ items, coupon, fee }) => {
  const subtotal = items.reduce((s, i) => s + i.lineTotal, 0);
  let discount = 0;
  if (coupon) discount = coupon.type === 'percent' ? Math.round((subtotal * coupon.value) / 100) : Math.min(coupon.value || 0, subtotal);
  const delivery = coupon?.freeDelivery ? 0 : fee;
  return { subtotal, discount, deliveryFee: delivery, total: Math.max(subtotal - discount + delivery, 0) };
};
