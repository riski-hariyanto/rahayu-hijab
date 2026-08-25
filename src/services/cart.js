import { S } from '../state/store.js';

export function addToCart(productId, variantId, qty) {
  const existing = S.cart.find(c => c.productId === productId && c.variantId === variantId);
  if (existing) existing.qty += qty;
  else S.cart.push({ productId, variantId, qty });
}
