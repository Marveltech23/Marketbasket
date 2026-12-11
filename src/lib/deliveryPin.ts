import { Order } from '../types';

/**
 * Returns the order's 4-digit Proof-of-Delivery Confirmation PIN.
 * - Authoritative mode (live DB after Migration 001): returns the server-generated CSPRNG PIN
 *   stored privately in `public.order_delivery_pins` (invisible to dispatchers, verified via RPC).
 * - Legacy / offline fallback: deterministic 4-digit fallback only for pre-migration/local rows.
 */
export const getOrderDeliveryPin = (
  order: Pick<Order, 'id' | 'orderNumber' | 'customer' | 'deliveryPin'>
): string => {
  if (order.deliveryPin && /^\d{4}$/.test(order.deliveryPin)) {
    return order.deliveryPin;
  }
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
