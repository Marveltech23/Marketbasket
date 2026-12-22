import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  DEFAULT_STORE_SETTINGS,
  PRICING_TIERS,
  applyCustomListPricingMode,
  calculateTieredPricing,
  decomposeCustomerPrice,
} from '../lib/pricingTiers';
import { accountsCsv, buildShoppingList, gainOnMinimumOrder, sumAccounts } from '../lib/accounts';
import { getDeliverySchedule } from '../lib/abujaHours';
import type { ShopperOrderAccount } from '../types';

const migration = fs.readFileSync(
  path.resolve(__dirname, '../../supabase/migrations/008_free_delivery_and_paystack.sql'),
  'utf8'
);

describe('Customer price = shopper price + our percentage + delivery share', () => {
  it('matches the agreed examples', () => {
    expect(calculateTieredPricing(5000)).toMatchObject({ marvabMarkup: 600, deliveryShare: 450, customerPrice: 6050 });
    expect(calculateTieredPricing(22000).customerPrice).toBe(25700);
    // The delivery share never goes above the real delivery cost.
    expect(calculateTieredPricing(71000)).toMatchObject({ marvabMarkup: 3550, deliveryShare: 3000, customerPrice: 77550 });
  });

  it('uses the same percentages as the database', () => {
    const tiers = PRICING_TIERS.map((t) => `(${t.minPrice}, ${t.percent.toFixed(1)}, ${t.floorAmount})`);
    const inSql = [...migration.matchAll(/\((\d+), (\d+\.\d), (\d+)\)/g)].map((m) => m[0]);
    expect(inSql).toEqual(tiers);
  });

  it('never drops when the shopper price goes up', () => {
    let last = 0;
    for (let p = 50; p <= 300000; p += 50) {
      const { customerPrice } = calculateTieredPricing(p);
      expect(customerPrice).toBeGreaterThanOrEqual(last);
      last = customerPrice;
    }
  });

  it('never loses money on a minimum order of any single item', () => {
    for (let p = 50; p <= 300000; p += 50) {
      expect(gainOnMinimumOrder(p, calculateTieredPricing(p).customerPrice, DEFAULT_STORE_SETTINGS)).toBeGreaterThan(0);
    }
  });

  it('shows a negative part when a typed price is too low', () => {
    expect(calculateTieredPricing(5000, 0, 5200).marvabMarkup).toBeLessThan(0);
  });

  it('works back from a customer price without going over it', () => {
    const back = decomposeCustomerPrice(6050);
    expect(back.customerPrice).toBe(6050);
    expect(calculateTieredPricing(back.obmSupplyPrice).customerPrice).toBeLessThanOrEqual(6050);
  });

  it('prices a big custom list at the bulk percentage', () => {
    const line = { id: '1', quantityQuoted: '10', unitPrice: 0, itemSubtotal: 0, obmSupplyPrice: 10000 };
    const [priced] = applyCustomListPricingMode([line, { ...line, id: '2' }], 'whole_list_bulk');
    // 10,000 + 4% (400) + 8% delivery share (850)
    expect(priced).toMatchObject({ marvabMarkup: 400, unitPrice: 11250, itemSubtotal: 112500 });
  });
});

describe('Accounts', () => {
  const order = (id: string, extra: Partial<ShopperOrderAccount> = {}): ShopperOrderAccount => ({
    orderId: id,
    orderNumber: `MB-${id}`,
    paidAt: '2026-12-22T10:00:00Z',
    deliveryDate: '2026-12-26',
    district: 'Wuse 1 & 2',
    orderStatus: 'payment_confirmed',
    items: [
      { name: 'Rice', variant: '1 Paint', unit: 'paint', quantity: 6, shopperUnit: 5000, shopperTotal: 30000, estimated: false },
    ],
    foodDue: 30000,
    deliveryDue: 3000,
    hasEstimates: false,
    payoutId: null,
    marketCost: null,
    ...extra,
  });
  const finance = { a: { customerTotal: 36300, paymentFee: 645 }, b: { customerTotal: 36300, paymentFee: 645 } };

  it('splits every naira between the shopper, Paystack and the owner', () => {
    const t = sumAccounts([order('a'), order('b')], finance);
    expect(t).toMatchObject({ received: 72600, food: 60000, delivery: 6000, toShopper: 66000, paystackFees: 1290, ownerGain: 5310 });
    expect(t.toShopper + t.paystackFees + t.ownerGain).toBe(t.received);
  });

  it('adds the same item across orders into one market line', () => {
    expect(buildShoppingList([order('a'), order('b')])).toEqual([
      expect.objectContaining({ name: 'Rice', quantity: 12, total: 60000 }),
    ]);
  });

  it("keeps the owner's gain out of the shopper's download, and blocks spreadsheet formulas", () => {
    const evil = order('a', { district: '@SUM(1,1)' });
    expect(accountsCsv([evil], null)).not.toMatch(/gain|Customer paid|36300/i);
    expect(accountsCsv([evil], finance)).toContain('2655');
    expect(accountsCsv([evil], null)).toContain(`"'@SUM(1,1)"`);
  });
});

describe('Delivery days', () => {
  it.each([
    ['2026-12-21T18:59:00Z', '2026-12-23'], // Monday 7:59 PM in Abuja
    ['2026-12-21T19:00:00Z', '2026-12-26'], // Monday 8 PM
    ['2026-12-24T18:59:00Z', '2026-12-26'], // Thursday 7:59 PM
    ['2026-12-24T19:00:00Z', '2026-12-30'], // Thursday 8 PM
  ])('%s is delivered on %s', (now, date) => {
    expect(getDeliverySchedule(new Date(now)).nextDate).toBe(date);
  });
});
