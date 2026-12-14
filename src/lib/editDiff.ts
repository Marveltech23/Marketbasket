import { CustomQuotation, CustomShoppingRequest, OrderStatus, QuotationLineItem } from '../types';

export interface ActivityLine {
  kind: 'added' | 'removed' | 'updated' | 'instruction' | 'header' | 'text';
  text: string;
}

const cleanText = (val?: string | null): string => (val || '').trim();

const formatItemSpec = (item: CustomShoppingRequest['items'][number]): string => {
  const parts = [`${item.foodstuffName} (${item.quantity} ${item.unit})`];
  if (cleanText(item.qualityVariety)) {
    parts.push(`Preference: ${cleanText(item.qualityVariety)}`);
  }
  if (cleanText(item.notes)) {
    parts.push(`Item Note: ${cleanText(item.notes)}`);
  }
  return parts.join(' · ');
};

/**
 * Produces a complete, human-readable, unclipped field-by-field changelog
 * comparing a Custom Shopping List before and after a customer edit.
 */
export function buildCustomRequestEditDiff(params: {
  before: CustomShoppingRequest;
  afterItems: CustomShoppingRequest['items'];
  afterInstructions?: string;
  afterDeliveryAddress?: string;
  afterDistrict?: string;
  editNumber: number;
  wasQuoted: boolean;
}): string {
  const { before, afterItems, afterInstructions, afterDeliveryAddress, afterDistrict, editNumber, wasQuoted } = params;
  const changes: string[] = [];

  const beforeById = new Map(before.items.map((item) => [item.id, item]));
  const afterById = new Map(afterItems.map((item) => [item.id, item]));

  // Match items that existed before vs added/updated
  const matchedBeforeIds = new Set<string>();

  for (const nextItem of afterItems) {
    let prevItem = beforeById.get(nextItem.id);
    if (!prevItem) {
      // Fallback match by normalized name if an item was re-created without preserving id
      prevItem = before.items.find(
        (b) =>
          !afterById.has(b.id) &&
          !matchedBeforeIds.has(b.id) &&
          b.foodstuffName.trim().toLowerCase() === nextItem.foodstuffName.trim().toLowerCase()
      );
    }

    if (!prevItem) {
      changes.push(`+ Added item: ${formatItemSpec(nextItem)}`);
      continue;
    }

    matchedBeforeIds.add(prevItem.id);
    const fieldDiffs: string[] = [];

    if (cleanText(prevItem.foodstuffName) !== cleanText(nextItem.foodstuffName)) {
      fieldDiffs.push(`Name "${cleanText(prevItem.foodstuffName)}" → "${cleanText(nextItem.foodstuffName)}"`);
    }
    if (cleanText(prevItem.quantity) !== cleanText(nextItem.quantity) || cleanText(prevItem.unit) !== cleanText(nextItem.unit)) {
      fieldDiffs.push(
        `Quantity "${cleanText(prevItem.quantity)} ${cleanText(prevItem.unit)}" → "${cleanText(nextItem.quantity)} ${cleanText(nextItem.unit)}"`
      );
    }
    if (cleanText(prevItem.qualityVariety) !== cleanText(nextItem.qualityVariety)) {
      fieldDiffs.push(
        `Preference "${cleanText(prevItem.qualityVariety) || 'None'}" → "${cleanText(nextItem.qualityVariety) || 'None'}"`
      );
    }
    if (cleanText(prevItem.notes) !== cleanText(nextItem.notes)) {
      fieldDiffs.push(
        `Item Note "${cleanText(prevItem.notes) || 'None'}" → "${cleanText(nextItem.notes) || 'None'}"`
      );
    }

    if (fieldDiffs.length > 0) {
      changes.push(`~ Updated "${nextItem.foodstuffName}": ${fieldDiffs.join('; ')}`);
    }
  }

  for (const prevItem of before.items) {
    if (!matchedBeforeIds.has(prevItem.id)) {
      changes.push(`- Removed item: ${formatItemSpec(prevItem)}`);
    }
  }

  // Shopper Instructions change
  const prevInstr = cleanText(before.additionalInstructions);
  const nextInstr =
    afterInstructions !== undefined ? cleanText(afterInstructions) : prevInstr;
  if (prevInstr !== nextInstr) {
    if (!prevInstr && nextInstr) {
      changes.push(`~ Shopper Instructions added: "${nextInstr}"`);
    } else if (prevInstr && !nextInstr) {
      changes.push(`~ Shopper Instructions removed (was: "${prevInstr}")`);
    } else {
      changes.push(`~ Shopper Instructions updated: "${prevInstr}" → "${nextInstr}"`);
    }
  }

  // Delivery Address change
  const prevAddr = cleanText(before.deliveryAddress);
  const nextAddr =
    afterDeliveryAddress !== undefined && cleanText(afterDeliveryAddress)
      ? cleanText(afterDeliveryAddress)
      : prevAddr;
  if (prevAddr !== nextAddr) {
    changes.push(`~ Delivery Address updated: "${prevAddr}" → "${nextAddr}"`);
  }

  // District change
  const prevDist = cleanText(before.district);
  const nextDist = afterDistrict ? cleanText(afterDistrict) : prevDist;
  if (prevDist !== nextDist) {
    changes.push(`~ Delivery District updated: "${prevDist}" → "${nextDist}"`);
  }

  const header = wasQuoted
    ? `Customer edited list (Edit #${editNumber} · ${afterItems.length} ${afterItems.length === 1 ? 'item' : 'items'} — previous quote expired for re-pricing):`
    : `Customer edited list (Edit #${editNumber} · ${afterItems.length} ${afterItems.length === 1 ? 'item' : 'items'}):`;

  if (changes.length === 0) {
    return `${header}\n~ Re-saved list with no field changes (${afterItems.length} ${afterItems.length === 1 ? 'item' : 'items'}).`;
  }

  return `${header}\n${changes.join('\n')}`;
}

/**
 * Builds a complete, unclipped quotation log entry showing every priced item,
 * subtotal, delivery fee, grand total, and staff notes.
 */
export function buildQuotationActivityNote(
  quotation: CustomQuotation,
  lineItems: QuotationLineItem[]
): string {
  const itemLines = lineItems.map((item) => {
    const comment = cleanText(item.staffComment) ? ` — Note: ${cleanText(item.staffComment)}` : '';
    return `+ ${item.foodstuffName} (${item.quantityQuoted}): ₦${item.itemSubtotal.toLocaleString()}${comment}`;
  });

  const lines = [
    `Itemized quotation ${quotation.quotationNumber} issued — Total: ₦${quotation.totalPayable.toLocaleString()} (Items: ₦${quotation.itemsSubtotal.toLocaleString()} + ${quotation.customer.district} Delivery: ₦${quotation.deliveryFee.toLocaleString()}):`,
    ...itemLines,
  ];

  if (cleanText(quotation.staffNotes)) {
    lines.push(`~ Shopper Note: ${cleanText(quotation.staffNotes)}`);
  }

  return lines.join('\n');
}

const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  order_received: 'Order Received',
  payment_confirmed: 'Payment Confirmed',
  shopping_in_progress: 'Shopping in Progress',
  checked_and_packed: 'Checked & Packed',
  awaiting_dispatch: 'Awaiting Dispatch',
  out_for_delivery: 'Out for Delivery',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
  refunded: 'Refunded',
};

export function formatOrderStatusLabel(status: OrderStatus): string {
  return ORDER_STATUS_LABELS[status] || status.replace(/_/g, ' ');
}

/**
 * Splits a multi-line activity note into typed visual lines for clear,
 * unclipped rendering in Admin Live Activity History & Customer Live Updates.
 */
export function parseActivityHistoryLines(note: string): ActivityLine[] {
  const rawLines = (note || '')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);

  return rawLines.map((line, idx) => {
    if (line.startsWith('+ ')) {
      return { kind: 'added', text: line.slice(2) };
    }
    if (line.startsWith('- ')) {
      return { kind: 'removed', text: line.slice(2) };
    }
    if (line.startsWith('~ Shopper Instructions') || line.startsWith('~ Shopper Note')) {
      return { kind: 'instruction', text: line.slice(2) };
    }
    if (line.startsWith('~ ')) {
      return { kind: 'updated', text: line.slice(2) };
    }
    if (idx === 0 && rawLines.length > 1) {
      return { kind: 'header', text: line };
    }
    return { kind: 'text', text: line };
  });
}
