import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  buildCustomRequestEditDiff,
  buildQuotationActivityNote,
  parseActivityHistoryLines,
} from '../lib/editDiff';
import {
  playLiveAlertFeedback,
  setStorefrontAlertsEnabled,
  isStorefrontAlertsEnabled,
} from '../lib/liveAlerts';
import type { CustomQuotation, CustomShoppingRequest } from '../types';

const sampleRequest: CustomShoppingRequest = {
  id: 'req-1',
  requestNumber: 'REQ-ABJ-1001',
  customerName: 'Amina Bello',
  phone: '08031112222',
  email: 'amina@example.com',
  deliveryAddress: '12 Aminu Kano Crescent, Wuse II',
  district: 'Wuse 1 & 2',
  additionalInstructions: 'Please pick dry yams only.',
  items: [
    {
      id: 'item-1',
      foodstuffName: 'Benue Yam',
      quantity: '2',
      unit: 'tubers',
      qualityVariety: 'Medium',
      notes: 'Firm tubers',
    },
    {
      id: 'item-2',
      foodstuffName: 'Red Palm Oil',
      quantity: '1',
      unit: 'bottle',
    },
  ],
  status: 'under_review',
  createdAt: '2026-12-14T10:00:00Z',
};

describe('Detailed Live Activity Edit Diff', () => {
  it('records added, removed, and updated items plus Shopper Instructions, address, and district changes in full', () => {
    const diff = buildCustomRequestEditDiff({
      before: sampleRequest,
      afterItems: [
        {
          id: 'item-1',
          foodstuffName: 'Benue Yam',
          quantity: '5',
          unit: 'tubers',
          qualityVariety: 'Large dry tubers',
          notes: 'Cut into halves and wrap cleanly',
        },
        {
          id: 'item-3',
          foodstuffName: 'White Garri',
          quantity: '2',
          unit: 'paint bucket',
          qualityVariety: 'Ijebu extra sour',
          notes: 'Double seal bag',
        },
      ],
      afterInstructions: 'Please pick dry yams only and call gate security upon arrival at Block B.',
      afterDeliveryAddress: '45 Adetokunbo Ademola Crescent, Wuse II',
      afterDistrict: 'Gwarinpa Estate',
      editNumber: 2,
      wasQuoted: true,
    });

    expect(diff).toContain('Edit #2');
    expect(diff).toContain('previous quote expired for re-pricing');
    expect(diff).toContain('+ Added item: White Garri (2 paint bucket)');
    expect(diff).toContain('Preference: Ijebu extra sour');
    expect(diff).toContain('Item Note: Double seal bag');
    expect(diff).toContain('- Removed item: Red Palm Oil (1 bottle)');
    expect(diff).toContain('~ Updated "Benue Yam":');
    expect(diff).toContain('Quantity "2 tubers" → "5 tubers"');
    expect(diff).toContain('Preference "Medium" → "Large dry tubers"');
    expect(diff).toContain('Item Note "Firm tubers" → "Cut into halves and wrap cleanly"');
    expect(diff).toContain(
      '~ Shopper Instructions updated: "Please pick dry yams only." → "Please pick dry yams only and call gate security upon arrival at Block B."'
    );
    expect(diff).toContain(
      '~ Delivery Address updated: "12 Aminu Kano Crescent, Wuse II" → "45 Adetokunbo Ademola Crescent, Wuse II"'
    );
    expect(diff).toContain('~ Delivery District updated: "Wuse 1 & 2" → "Gwarinpa Estate"');

    const parsed = parseActivityHistoryLines(diff);
    expect(parsed.some((l) => l.kind === 'added')).toBe(true);
    expect(parsed.some((l) => l.kind === 'removed')).toBe(true);
    expect(parsed.some((l) => l.kind === 'updated')).toBe(true);
    expect(parsed.some((l) => l.kind === 'instruction')).toBe(true);
  });

  it('builds a complete itemized quotation activity log without clipping', () => {
    const quotation: CustomQuotation = {
      id: 'quot-1',
      quotationNumber: 'QT-ABJ-999',
      requestId: 'req-1',
      createdAt: '2026-12-14T11:00:00Z',
      expiresAt: '2026-12-15T11:00:00Z',
      customer: {
        name: 'Amina Bello',
        phone: '08031112222',
        email: 'amina@example.com',
        deliveryAddress: '12 Aminu Kano Crescent, Wuse II',
        district: 'Wuse 1 & 2',
      },
      items: [
        {
          id: 'ql-1',
          originalRequestItemId: 'item-1',
          foodstuffName: 'Benue Yam',
          quantityRequested: '5 tubers',
          quantityQuoted: '5 tubers',
          unit: 'tubers',
          unitPrice: 2500,
          itemSubtotal: 12500,
          availability: 'available',
          sourcingMarket: 'Garki International Market',
          staffComment: 'Fresh dry Benue tubers from Garki market',
        },
      ],
      itemsSubtotal: 12500,
      deliveryFee: 1200,
      totalPayable: 13700,
      status: 'awaiting_customer_approval',
      staffNotes: 'Ready for same-day afternoon delivery.',
    };

    const note = buildQuotationActivityNote(quotation, quotation.items);
    expect(note).toContain('QT-ABJ-999');
    expect(note).toContain('₦13,700');
    expect(note).toContain('+ Benue Yam (5 tubers): ₦12,500 — Note: Fresh dry Benue tubers from Garki market');
    expect(note).toContain('~ Shopper Note: Ready for same-day afternoon delivery.');
  });
});

describe('Storefront Live Sound & Vibration Alerts', () => {
  beforeEach(() => {
    const store: Record<string, string> = {};
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => store[k] ?? null,
      setItem: (k: string, v: string) => {
        store[k] = v;
      },
      removeItem: (k: string) => {
        delete store[k];
      },
    });
  });

  it('triggers device vibration when storefront alerts are enabled and respects mute preference', () => {
    const vibrateMock = vi.fn(() => true);
    vi.stubGlobal('navigator', { vibrate: vibrateMock });

    expect(isStorefrontAlertsEnabled()).toBe(true);
    playLiveAlertFeedback('admin_update');
    expect(vibrateMock).toHaveBeenCalledWith([150, 70, 220, 70, 150]);

    vibrateMock.mockClear();
    setStorefrontAlertsEnabled(false);
    expect(isStorefrontAlertsEnabled()).toBe(false);
    playLiveAlertFeedback('admin_update');
    expect(vibrateMock).not.toHaveBeenCalled();

    // Force option still plays/vibrates when toggling back on or testing
    playLiveAlertFeedback('admin_update', { force: true });
    expect(vibrateMock).toHaveBeenCalledTimes(1);
  });
});
