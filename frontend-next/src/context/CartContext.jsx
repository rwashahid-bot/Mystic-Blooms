'use client';

import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { productService } from '../services/productService';
import { calcUnitPrice } from '../utils/pricing';
import { toGaItem, track } from '../utils/tracking';

const CartContext = createContext(null);
const CART_KEY = 'mb_cart';

const readCart = () => {
  try {
    return JSON.parse(localStorage.getItem(CART_KEY)) || [];
  } catch {
    return [];
  }
};

// Same product + same options + same personalisation = same cart line
const lineKey = (productId, options, personalisation) => `${productId}|${JSON.stringify(options)}|${JSON.stringify(personalisation)}`;

export const CartProvider = ({ children }) => {
  // The server cannot see the saved cart, so it is read after the page has loaded
  const [items, setItems] = useState([]);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setItems(readCart());
    setReady(true);
  }, []);

  useEffect(() => {
    if (ready) localStorage.setItem(CART_KEY, JSON.stringify(items));
  }, [items, ready]);

  const addItem = (product, { options = {}, personalisation = {}, quantity = 1 } = {}) => {
    const key = lineKey(product._id, options, personalisation);
    const maxStock = product.type === 'ready-made' ? product.stock ?? 0 : 99;
    const unitPrice = calcUnitPrice(product, options);
    track('add_to_cart', { currency: 'PKR', value: unitPrice * quantity, items: [toGaItem({ ...product, options, unitPrice, quantity })] });
    setItems((prev) => {
      const existing = prev.find((i) => i.key === key);
      if (existing) {
        return prev.map((i) => (i.key === key ? { ...i, quantity: Math.min(i.quantity + quantity, maxStock) } : i));
      }
      return [
        ...prev,
        {
          key,
          productId: product._id,
          slug: product.slug,
          name: product.name,
          sku: product.sku,
          color: product.color,
          image: product.images?.[0] || '',
          type: product.type,
          leadTimeDays: product.leadTimeDays,
          maxStock,
          options,
          personalisation,
          unitPrice,
          quantity: Math.min(quantity, maxStock),
        },
      ];
    });
  };

  /** Updates saved items to today's prices and stock. Returns the names of items that are gone. */
  const syncCart = async () => {
    const results = await Promise.all(
      items.map(async (i) => {
        try {
          const p = await productService.getById(i.productId);
          const maxStock = p.type === 'ready-made' ? p.stock ?? 0 : 99;
          if (p.status !== 'published' || !p.available || maxStock < 1) return { key: i.key, gone: i.name };
          return { key: i.key, patch: { name: p.name, slug: p.slug, image: p.images?.[0] || '', leadTimeDays: p.leadTimeDays, maxStock, unitPrice: calcUnitPrice(p, i.options) } };
        } catch (err) {
          return err.status === 404 ? { key: i.key, gone: i.name } : { key: i.key, patch: {} };
        }
      })
    );
    setItems((prev) =>
      prev.flatMap((i) => {
        const r = results.find((x) => x.key === i.key);
        if (!r) return [i];
        if (r.gone) return [];
        const next = { ...i, ...r.patch };
        return [{ ...next, quantity: Math.min(next.quantity, next.maxStock) }];
      })
    );
    return results.filter((r) => r.gone).map((r) => r.gone);
  };

  const updateQuantity = (key, quantity) =>
    setItems((prev) => prev.map((i) => (i.key === key ? { ...i, quantity: Math.max(1, Math.min(quantity, i.maxStock)) } : i)));

  const removeItem = (key) => setItems((prev) => prev.filter((i) => i.key !== key));

  const clearCart = () => {
    setItems([]);
  };

  const count = useMemo(() => items.reduce((s, i) => s + i.quantity, 0), [items]);
  const subtotal = useMemo(() => items.reduce((s, i) => s + i.unitPrice * i.quantity, 0), [items]);

  return (
    <CartContext.Provider
      value={{ items, ready, addItem, updateQuantity, removeItem, clearCart, syncCart, count, subtotal }}
    >
      {children}
    </CartContext.Provider>
  );
};

export const useCart = () => useContext(CartContext);
