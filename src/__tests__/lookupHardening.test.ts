import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { collectKnownPhones, mergeTrackedOrder, mergeTrackedRequest } from '../lib/trackedMerge';
import type { CustomShoppingRequest, Order } from '../types';

const migration = readFileSync(
  resolve(__dirname, '../../supabase/migrations/007_security_lookup_hardening.sql'),
  'utf8'
);

describe('migration 007: public lookup hardening', () => {
  it('locks the rate-limit helpers away from the public', () => {
    expect(migration).toMatch(
      /REVOKE EXECUTE ON FUNCTION public\.check_rate_limit\(TEXT, INTEGER, INTEGER\) FROM PUBLIC, anon, authenticated;/
    );
    expect(migration).toMatch(/REVOKE EXECUTE ON FUNCTION public\.check_visitor_rate_limit/);
  });

  it('returns personal details only to trusted callers or with the owner phone', () => {
    for (const fn of ['get_tracked_orders', 'get_tracked_custom_requests']) {
      expect(migration).toContain(`CREATE FUNCTION public.${fn}(p_identifiers TEXT[], p_phones TEXT[] DEFAULT NULL)`);
      expect(migration).toContain(`check_visitor_rate_limit('rpc:${fn}'`);
    }
    expect(migration).toContain("CASE WHEN v_trusted OR public.normalize_ng_phone(o.customer_phone) = ANY(v_phones) THEN");
    expect(migration).toContain("CASE WHEN v_trusted OR public.normalize_ng_phone(r.phone) = ANY(v_phones) THEN");
    // The status-only order view must not leak the delivery PIN or contact details.
    const limitedOrder = migration.split("-- Status-only view: no name, phone, email, address, rider or PIN.")[1].split('END')[0];
    for (const field of ["'delivery_pin'", "'customer_phone'", "'customer_email'", "'delivery_address'", "'assigned_rider'"]) {
      expect(limitedOrder).not.toContain(field);
    }
  });

  it('rate limits history restore, CRM upserts and the public forms', () => {
    expect(migration).toContain("check_visitor_rate_limit('rpc:restore_customer_history'");
    expect(migration).toContain("check_visitor_rate_limit('rpc:upsert_customer'");
    expect(migration).toContain('CREATE TRIGGER trg_limit_contact_messages');
    expect(migration).toContain('CREATE TRIGGER trg_limit_newsletter_subscribers');
  });

  it('stops strangers overwriting a saved customer', () => {
    expect(migration).toContain('WHERE v_trusted_caller');
    expect(migration).toContain('LOWER(TRIM(public.customers.email)) = v_clean_email');
  });
});

const baseOrder: Order = {
  id: 'ord-abc123',
  orderNumber: 'MB-ABJ-1A2B3C4D',
  createdAt: '2026-12-21T10:00:00Z',
  customer: { name: 'Ada', phone: '08030000000', email: 'ada@example.com', address: '12 Example St', district: 'Wuse' },
  items: [],
  subtotal: 5000,
  deliveryFee: 0,
  total: 5000,
  paymentStatus: 'pending',
  paymentMethod: 'monnify' as Order['paymentMethod'],
  orderStatus: 'order_received' as Order['orderStatus'],
  statusHistory: [],
  deliveryPin: '4821',
};

describe('tracked lookup merging', () => {
  it('keeps local personal details when the server sends a status-only order', () => {
    const fresh: Order = {
      ...baseOrder,
      customer: { name: '', phone: '', email: '', address: '', district: 'Wuse' },
      deliveryPin: undefined,
      orderStatus: 'out_for_delivery' as Order['orderStatus'],
      isLimited: true,
    };
    const merged = mergeTrackedOrder(baseOrder, fresh);
    expect(merged.orderStatus).toBe('out_for_delivery');
    expect(merged.customer.phone).toBe('08030000000');
    expect(merged.deliveryPin).toBe('4821');
    expect(merged.isLimited).toBeUndefined();
  });

  it('uses a full row as-is', () => {
    const fresh = { ...baseOrder, orderStatus: 'delivered' as Order['orderStatus'] };
    expect(mergeTrackedOrder(baseOrder, fresh)).toBe(fresh);
  });

  it('keeps local request details for a status-only list', () => {
    const prev = {
      id: 'req-1', requestNumber: 'REQ-ABJ-ABCDEF', createdAt: '', customerName: 'Ada', phone: '0803',
      email: 'a@b.c', deliveryAddress: '12 Example St', district: 'Wuse', items: [], status: 'submitted',
      statusHistory: [{ status: 'submitted', timestamp: '', note: 'x' }],
    } as unknown as CustomShoppingRequest;
    const fresh = { ...prev, customerName: '', phone: '', email: '', deliveryAddress: '', statusHistory: [], status: 'quotation_ready', isLimited: true } as unknown as CustomShoppingRequest;
    const merged = mergeTrackedRequest(prev, fresh);
    expect(merged.status).toBe('quotation_ready');
    expect(merged.phone).toBe('0803');
    expect(merged.statusHistory).toHaveLength(1);
  });

  it('collects up to 5 distinct phones', () => {
    expect(collectKnownPhones(' 0801 ', ['0801', '0802', undefined, ''], ['0803', '0804', '0805', '0806'])).toEqual([
      '0801', '0802', '0803', '0804', '0805',
    ]);
  });
});
