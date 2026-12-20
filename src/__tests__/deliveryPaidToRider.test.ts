import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import {
  buildOrderWhatsAppMessage,
  formatRiderFareLine,
  isDeliveryPaidToRider,
} from '../lib/businessConfig';
import { calculateOrderAccounting } from '../lib/pricingTiers';
import { Order } from '../types';

const ROOT = path.resolve(__dirname, '../..');
const migration = fs.readFileSync(
  path.join(ROOT, 'supabase/migrations/006_delivery_paid_to_rider.sql'),
  'utf8'
);

const baseOrder = (overrides: Partial<Order> = {}): Order =>
  ({
    id: 'ord-1',
    orderNumber: 'MB-ABJ-TEST01',
    createdAt: '2026-12-20T10:00:00Z',
    customer: {
      name: 'Ada Obi',
      phone: '08030000000',
      email: 'ada@example.com',
      address: '1 Test Close',
      district: 'Gwarinpa Estate',
    },
    items: [],
    subtotal: 7100,
    deliveryFee: 0,
    total: 7100,
    paymentStatus: 'paid',
    paymentMethod: 'monnify',
    orderStatus: 'out_for_delivery',
    statusHistory: [],
    deliveryPin: '4821',
    ...overrides,
  }) as Order;

describe('Delivery paid to the rider on arrival (migration 006)', () => {
  it('charges foodstuffs only on the server for catalogue orders and quotations', () => {
    expect(migration).toContain('v_delivery_fee := 0;');
    expect(migration).toContain('v_total := v_subtotal + v_delivery_fee;');
    expect(migration).toContain('v_total := v_calc_subtotal;');
    expect(migration).not.toContain('delivery_fee - 200');
    expect(migration).not.toContain('COALESCE(v_quot.delivery_fee, 0)');
    // The district is still validated: the rider is booked with it.
    expect(migration).toContain('Unsupported Abuja delivery district');
  });

  it('treats a ₦0 delivery fee as paid to the rider, and old orders as paid online', () => {
    expect(isDeliveryPaidToRider(baseOrder())).toBe(true);
    expect(isDeliveryPaidToRider(baseOrder({ deliveryFee: 1800, total: 8900 }))).toBe(false);
  });

  it('shows the customer the rider fare to pay on arrival', () => {
    const order = baseOrder({
      assignedRider: { name: 'Musa', phone: '08031112222', riderFare: 2300 },
    });
    expect(formatRiderFareLine(order)).toBe('Delivery fare: pay the rider ₦2,300 on arrival.');
    const msg = buildOrderWhatsAppMessage(order);
    expect(msg).toContain('Rider: Musa (08031112222)');
    expect(msg).toContain('pay the rider ₦2,300 on arrival');
    expect(formatRiderFareLine(baseOrder())).toBeNull();
  });

  it('keeps delivery out of the money received in accounting', () => {
    const acct = calculateOrderAccounting(
      baseOrder({
        sourcing: {
          marketLocation: 'Abuja Operations Hub',
          shopperName: 'OBM Foods',
          actualMarketTotalCost: 5500,
          packagingCost: 0,
          riderDeliveryFeePaid: 0,
          customerDeliveryFeeCollected: 0,
          productRevenue: 7100,
          netContribution: 1600,
        },
      })
    );
    expect(acct.deliveryCollected).toBe(0);
    expect(acct.deliveryDriverPaid).toBe(0);
    expect(acct.totalReceivedMoniepoint).toBe(7100);
  });
});
