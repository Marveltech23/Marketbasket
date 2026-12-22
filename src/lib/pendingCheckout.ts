// Remembers which unpaid order belongs to the basket on this device, so the
// basket is only emptied once that order is really paid.

import type { CartItem, Order } from '../types';

export interface PendingCheckout {
  orderId: string;
  /** cart signature + "||" + delivery details signature */
  signature: string;
  at: number;
}

export const cartSignature = (cart: CartItem[]): string =>
  cart
    .map((i) => [i.productId, i.variantId, i.quantity, i.unitPrice, i.specialInstructions || ''].join(':'))
    .sort()
    .join('|');

export const checkoutSignature = (cart: CartItem[], customer: Order['customer']): string =>
  `${cartSignature(cart)}||${JSON.stringify([
    customer.name,
    customer.phone,
    customer.email.toLowerCase(),
    customer.address,
    customer.district,
    customer.landmark || '',
    customer.deliveryInstructions || '',
  ])}`;

export const readPendingCheckout = (): PendingCheckout | null => {
  try {
    const saved = JSON.parse(localStorage.getItem('mb_pending_checkout') || 'null');
    return saved && typeof saved.orderId === 'string' && typeof saved.signature === 'string' ? saved : null;
  } catch {
    return null;
  }
};
