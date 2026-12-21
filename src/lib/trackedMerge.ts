import { CustomShoppingRequest, Order } from '../types';

// Migration 007: the public tracking lookups return personal details (name,
// phone, email, address, rider, delivery PIN) only when the caller also sends
// the customer's phone number. Otherwise the server returns a status-only row
// flagged `isLimited`. These helpers keep the details this device already has
// when such a row arrives, so a refresh never wipes them.

/** Up to 5 distinct, non-empty phone numbers this device knows about. */
export function collectKnownPhones(
  ...sources: Array<string | null | undefined | Array<string | null | undefined>>
): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const src of sources) {
    const list = Array.isArray(src) ? src : [src];
    for (const raw of list) {
      const phone = (raw || '').trim();
      if (!phone || seen.has(phone)) continue;
      seen.add(phone);
      out.push(phone);
      if (out.length >= 5) return out;
    }
  }
  return out;
}

export function mergeTrackedOrder(prev: Order | undefined, fresh: Order): Order {
  if (!fresh.isLimited || !prev) return fresh;
  const prevItems = new Map(prev.items.map((i) => [i.id, i]));
  return {
    ...fresh,
    customer: { ...prev.customer, district: fresh.customer.district || prev.customer.district },
    assignedRider: prev.assignedRider,
    deliveryPin: prev.deliveryPin,
    items: fresh.items.map((i) => {
      const old = prevItems.get(i.id);
      return old ? { ...i, instructions: old.instructions } : i;
    }),
    isLimited: prev.isLimited,
  };
}

export function mergeTrackedRequest(
  prev: CustomShoppingRequest | undefined,
  fresh: CustomShoppingRequest
): CustomShoppingRequest {
  if (!fresh.isLimited || !prev) return fresh;
  const quotation =
    fresh.quotation && prev.quotation && prev.quotation.id === fresh.quotation.id
      ? { ...fresh.quotation, customer: prev.quotation.customer, staffNotes: prev.quotation.staffNotes }
      : fresh.quotation;
  return {
    ...fresh,
    customerName: prev.customerName,
    phone: prev.phone,
    email: prev.email,
    deliveryAddress: prev.deliveryAddress,
    additionalInstructions: prev.additionalInstructions,
    attachedPhotoUrl: prev.attachedPhotoUrl,
    statusHistory: prev.statusHistory,
    hasUnreadEdit: prev.hasUnreadEdit,
    quotation,
    isLimited: prev.isLimited,
  };
}
