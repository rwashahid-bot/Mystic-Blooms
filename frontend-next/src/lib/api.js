// Server-side reads from the Node backend, used to build pages before they are sent.
import { cache } from 'react';

const API = (process.env.NEXT_PUBLIC_API_URL || '').replace(/\/$/, '');
const REFRESH_SECONDS = 60;

/** Returns null when the backend says "not found"; throws when it cannot answer. */
export const load = async (path, { fresh = false } = {}) => {
  if (!API) throw new Error('NEXT_PUBLIC_API_URL is not set. It must be the address of the backend.');
  const res = await fetch(`${API}/api${path}`, { ...(fresh ? { cache: 'no-store' } : { next: { revalidate: REFRESH_SECONDS } }), signal: AbortSignal.timeout(20000) });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`Backend answered ${res.status} for ${path}`);
  return res.json();
};

export const loadStore = cache(async () => {
  const [settings, cms, categories] = await Promise.all([load('/settings'), load('/cms'), load('/categories')]);
  return { settings, cms, categories };
});

export const loadProducts = (params = {}, options) => load(`/products?${new URLSearchParams(params)}`, options);

const FILTERS = ['search', 'category', 'minPrice', 'maxPrice', 'availability', 'type', 'occasion', 'color', 'sort'];
/** Products for the shop and category pages, with the filters from the address. */
export const loadListing = async (searchParams, categorySlug) => {
  const query = {};
  FILTERS.forEach((k) => {
    const v = [searchParams[k]].flat()[0];
    if (v) query[k] = v;
  });
  const filtered = Object.keys(query).length > 0;
  if (categorySlug) query.category = categorySlug;
  query.sort ||= 'featured';
  const [products, filterOptions] = await Promise.all([loadProducts(query, { fresh: filtered }), load('/products/filters')]);
  return { products, filterOptions };
};
