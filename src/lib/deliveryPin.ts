import { Order } from '../types';

/**
 * Generates a consistent, unpredictable-looking 4-digit Delivery Confirmation PIN
 * tied to an order's immutable identity (orderNumber + id + customer phone digits).
 * Customers share this code with the dispatch rider ONLY upon physical doorstep handover.
 */
export const getOrderDeliveryPin = (order: Pick<Order, 'id' | 'orderNumber' | 'customer'>): string => {
  const phoneTail = (order.customer?.phone || '').replace(/\D/g, '').slice(-4);
  const seed = `MB-ABJ-POD-v2:${order.orderNumber}:${order.id}:${phoneTail}`;
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const positive = Math.abs(hash >>> 0);
  const code = 1000 + (positive % 9000);
  return String(code);
};
