import { CustomShoppingRequest, Order } from '../types';
import { getOrderDeliveryPin } from './deliveryPin';

/**
 * Central Business Identity & Contact Configuration.
 * Override any value via Cloudflare Pages environment variables (VITE_*) without touching code:
 *   - VITE_SUPPORT_PHONE_DISPLAY (e.g. "+234 (0) 803 821 0044")
 *   - VITE_SUPPORT_PHONE_E164    (e.g. "+2348038210044")
 *   - VITE_WHATSAPP_NUMBER       (digits only with country code, e.g. "2348038210044")
 *   - VITE_SUPPORT_EMAIL         (e.g. "support@getfoodbasket.com")
 *   - VITE_SITE_URL              (e.g. "https://getfoodbasket.com")
 */
export const BUSINESS_CONFIG = {
  brandName: 'Food Basket',
  shortName: 'Food Basket',
  tagline: 'Your Market, Delivered.',
  poweredBy: 'MARVAB TECHNOLOGY',
  city: 'Abuja, FCT, Nigeria',
  operatingHours: 'Mon – Sat, 7:00 AM – 6:30 PM (WAT)',
  supportPhoneDisplay:
    import.meta.env.VITE_SUPPORT_PHONE_DISPLAY || '+234 (0) 803 821 0044',
  supportPhoneE164:
    import.meta.env.VITE_SUPPORT_PHONE_E164 || '+2348038210044',
  whatsappNumber:
    (import.meta.env.VITE_WHATSAPP_NUMBER || '2348038210044').replace(/\D/g, ''),
  supportEmail:
    import.meta.env.VITE_SUPPORT_EMAIL || 'support@getfoodbasket.com',
  siteUrl: (
    import.meta.env.VITE_SITE_URL ||
    (typeof window !== 'undefined' && window.location.origin.startsWith('http')
      ? window.location.origin
      : 'https://getfoodbasket.com')
  ).replace(/\/$/, ''),
};

/**
 * Delivery policy: the customer pays only for the foodstuffs online. Delivery
 * (Bolt / inDrive or our own rider) is paid by the customer directly to the
 * rider when the order arrives. The server stores delivery_fee = 0 for these
 * orders (migration 006).
 */
export const DELIVERY_POLICY = {
  lineLabel: 'Paid to rider on arrival',
  shortNote: 'Delivery (Bolt / inDrive) is paid directly to the rider when your order arrives.',
  estimate: 'Estimated ₦1,500 – ₦3,500 depending on your area.',
  consent: 'I understand that I will pay the rider for delivery when my order arrives.',
} as const;

/** True when the customer pays the rider directly (no delivery fee charged online). */
export function isDeliveryPaidToRider(order: { deliveryFee: number }): boolean {
  return !(order.deliveryFee > 0);
}

export function formatRiderFareLine(order: Order): string | null {
  const fare = order.assignedRider?.riderFare;
  if (!isDeliveryPaidToRider(order) || !fare || fare <= 0) return null;
  return `Delivery fare: pay the rider ₦${fare.toLocaleString()} on arrival.`;
}

export function normalizeNigerianPhoneForWhatsApp(phone: string): string {
  const digits = (phone || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.length === 11 && digits.startsWith('0')) return `234${digits.slice(1)}`;
  if (digits.length === 10 && /^[789]/.test(digits)) return `234${digits}`;
  if (digits.length === 14 && digits.startsWith('2340')) return `234${digits.slice(4)}`;
  return digits;
}

export function getSupportPhoneHref(): string {
  return `tel:${BUSINESS_CONFIG.supportPhoneE164}`;
}

export function getSupportEmailHref(subject?: string): string {
  const query = subject ? `?subject=${encodeURIComponent(subject)}` : '';
  return `mailto:${BUSINESS_CONFIG.supportEmail}${query}`;
}

export function getSupportWhatsAppHref(message?: string): string {
  const text =
    message ||
    'Hello Food Basket! I would like help with a foodstuff order.';
  return `https://wa.me/${BUSINESS_CONFIG.whatsappNumber}?text=${encodeURIComponent(text)}`;
}

export function getCustomerWhatsAppHref(phone: string, message: string): string | null {
  const normalized = normalizeNigerianPhoneForWhatsApp(phone);
  if (normalized.length < 10) return null;
  return `https://wa.me/${normalized}?text=${encodeURIComponent(message)}`;
}

/**
 * 1-Tap Staff WhatsApp Templates — tailored to the exact order stage or quotation status.
 */
export function buildOrderWhatsAppMessage(order: Order): string {
  const firstName = order.customer.name.trim().split(/\s+/)[0] || 'there';
  const pin = getOrderDeliveryPin(order);
  const trackUrl = `${BUSINESS_CONFIG.siteUrl}/orders`;

  if (order.orderStatus === 'out_for_delivery') {
    const riderLine = order.assignedRider
      ? `Rider: ${order.assignedRider.name} (${order.assignedRider.phone})${
          order.assignedRider.eta ? ` · ETA: ${order.assignedRider.eta}` : ''
        }`
      : 'Your rider is on the way.';
    const fareLine =
      formatRiderFareLine(order) ||
      (isDeliveryPaidToRider(order) ? 'Delivery fare: please pay the rider on arrival.' : null);
    return [
      `Hello ${firstName}, your Food Basket order *#${order.orderNumber}* is out for delivery to ${order.customer.district}!`,
      '',
      riderLine,
      ...(fareLine ? [fareLine] : []),
      `Delivery Confirmation PIN: *${pin}* (share with the rider only when your basket arrives).`,
      '',
      `Track live: ${trackUrl}`,
    ].join('\n');
  }

  if (order.orderStatus === 'delivered') {
    return [
      `Hello ${firstName}, thank you for shopping with Food Basket! Your order *#${order.orderNumber}* has been delivered.`,
      '',
      'Let us know if everything arrived fresh and complete. We look forward to your next basket!',
    ].join('\n');
  }

  const stageLabels: Record<string, string> = {
    order_received: 'received and logged at our Abuja order desk',
    payment_confirmed: 'confirmed and assigned to your Abuja personal shopper',
    shopping_in_progress: 'currently being hand-picked fresh by your shopper',
    checked_and_packed: 'quality-checked, packed hygienically, and getting ready for dispatch',
    awaiting_dispatch: 'packed and queued for an Abuja dispatch rider',
    cancelled: 'cancelled — reach out if you need help placing a new basket',
    refunded: 'refunded — reach out if you need any clarification',
  };
  const stageText = stageLabels[order.orderStatus] || 'in progress';

  return [
    `Hello ${firstName}, quick update on your Food Basket order *#${order.orderNumber}* (₦${order.total.toLocaleString()}):`,
    '',
    `Status: Your foodstuffs are ${stageText}.`,
    `Delivery Confirmation PIN: *${pin}* (keep handy for handover).`,
    '',
    `Track live anytime: ${trackUrl}`,
  ].join('\n');
}

export function buildCustomListWhatsAppMessage(req: CustomShoppingRequest): string {
  const firstName = req.customerName.trim().split(/\s+/)[0] || 'there';
  const trackUrl = `${BUSINESS_CONFIG.siteUrl}/orders`;

  if (req.quotation) {
    const expiryText = req.quotation.expiresAt
      ? new Date(req.quotation.expiresAt).toLocaleString('en-NG', {
          day: 'numeric',
          month: 'short',
          hour: '2-digit',
          minute: '2-digit',
        })
      : 'within 24 hours';

    return [
      `Hello ${firstName}, your itemized quotation *#${req.quotation.quotationNumber}* for Custom List *#${req.requestNumber}* is ready!`,
      '',
      `Items priced: ${req.quotation.items.length}`,
      `Foodstuffs total: *₦${req.quotation.itemsSubtotal.toLocaleString()}* (delivery is paid to the rider on arrival)`,
      `Valid until: ${expiryText}`,
      '',
      `Tap here to review, adjust, or approve: ${trackUrl}`,
    ].join('\n');
  }

  return [
    `Hello ${firstName}, we received your Food Basket Custom Shopping List *#${req.requestNumber}* (${req.items.length} ${
      req.items.length === 1 ? 'item' : 'items'
    }) for ${req.district}.`,
    '',
    `Our Abuja sourcing desk is confirming fresh daily pricing and will send your itemized quotation shortly.`,
    `Track updates here: ${trackUrl}`,
  ].join('\n');
}
