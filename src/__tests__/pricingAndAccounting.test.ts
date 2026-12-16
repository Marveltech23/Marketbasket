import { describe, expect, it } from 'vitest';
import {
  PRICING_TIERS,
  applyCustomListPricingMode,
  calculateOrderAccounting,
  calculateTieredPricing,
  decomposeCustomerPrice,
  generateAccountingCsv,
} from '../lib/pricingTiers';
import type { Order } from '../types';

describe('7-Tier Pricing Engine (₦1 -> ₦500,000+)', () => {
  it('computes fair tiered markups across all 7 price brackets', () => {
    expect(calculateTieredPricing(1000, 800)).toMatchObject({
      marvabMarkup: 150,
      customerPrice: 1150,
      obmGain: 200,
    });

    expect(calculateTieredPricing(3000, 2600)).toMatchObject({
      marvabMarkup: 450,
      customerPrice: 3450,
      obmGain: 400,
    });

    expect(calculateTieredPricing(10000, 8800)).toMatchObject({
      marvabMarkup: 1200,
      customerPrice: 11200,
      obmGain: 1200,
    });

    expect(calculateTieredPricing(20000, 18000)).toMatchObject({
      marvabMarkup: 1800,
      customerPrice: 21800,
      obmGain: 2000,
    });

    expect(calculateTieredPricing(50000, 46000)).toMatchObject({
      marvabMarkup: 3250,
      customerPrice: 53250,
      obmGain: 4000,
    });

    expect(calculateTieredPricing(100000, 92000)).toMatchObject({
      marvabMarkup: 5000,
      customerPrice: 105000,
      obmGain: 8000,
    });

    expect(calculateTieredPricing(200000, 185000)).toMatchObject({
      marvabMarkup: 8000,
      customerPrice: 208000,
      obmGain: 15000,
    });

    expect(calculateTieredPricing(500000, 470000)).toMatchObject({
      marvabMarkup: 15000,
      customerPrice: 515000,
      obmGain: 30000,
    });
  });

  it('has zero downward cliffs across every tier boundary', () => {
    const boundaries = [3000, 10000, 20000, 50000, 100000, 200000];
    for (const b of boundaries) {
      const below = calculateTieredPricing(b);
      const above = calculateTieredPricing(b + 1);
      expect(above.marvabMarkup).toBeGreaterThanOrEqual(below.marvabMarkup);
      expect(above.customerPrice).toBeGreaterThan(below.customerPrice);
    }
    expect(PRICING_TIERS).toHaveLength(7);
  });

  it('supports manual customer price overrides cleanly', () => {
    const overridden = calculateTieredPricing(3000, 2500, 3500);
    expect(overridden.customerPrice).toBe(3500);
    expect(overridden.marvabMarkup).toBe(500);
    expect(overridden.obmGain).toBe(500);
  });

  it('supports whole-list bulk tier mode for large ₦100k-₦200k+ custom lists', () => {
    const lineItems = [
      { id: '1', quantityQuoted: '10', unitPrice: 11200, itemSubtotal: 112000, obmSupplyPrice: 10000, marketCost: 9000, marvabMarkup: 1200 },
      { id: '2', quantityQuoted: '10', unitPrice: 11200, itemSubtotal: 112000, obmSupplyPrice: 10000, marketCost: 9000, marvabMarkup: 1200 },
    ];
    // Total OBM supply = ₦200,000 -> Tier 6 (4%) -> ₦400/unit instead of 12% (₦1,200/unit)
    const bulkPriced = applyCustomListPricingMode(lineItems, 'whole_list_bulk');
    expect(bulkPriced[0].marvabMarkup).toBe(400);
    expect(bulkPriced[0].unitPrice).toBe(10400);
    expect(bulkPriced[0].itemSubtotal).toBe(104000);
  });
});

describe('3-Bucket Moniepoint Accounting Reconciliation (Marvab + OBM Shopper + Stand-Alone Delivery)', () => {
  const sampleOrder: Order = {
    id: 'ord-test-1',
    orderNumber: 'MB-ABJ-9001',
    createdAt: '2026-12-16T10:00:00Z',
    customer: {
      name: 'Adaeze Obi',
      phone: '+234 803 111 2222',
      email: 'adaeze@example.com',
      address: 'Wuse 2, Abuja',
      district: 'Wuse 1 & 2',
    },
    items: [
      {
        id: 'i-1',
        productName: 'Palm Oil',
        variantName: '1 Litre',
        unit: 'litre',
        unitPrice: 3450,
        quantity: 2,
        subtotal: 6900,
        actualMarketCost: 2600,
        obmSupplyPrice: 3000,
        marvabMarkup: 450,
      },
    ],
    subtotal: 6900,
    deliveryFee: 2500, // Custom Bolt fare added to total
    total: 9400,
    paymentStatus: 'paid',
    paymentMethod: 'paystack_transfer',
    orderStatus: 'delivered',
    statusHistory: [],
    sourcing: {
      marketLocation: 'Wuse Market',
      shopperName: 'OBM Foods',
      actualMarketTotalCost: 5200,
      packagingCost: 0,
      riderDeliveryFeePaid: 2500,
      customerDeliveryFeeCollected: 2500,
      deliveryProvider: 'Bolt',
      productRevenue: 6900,
      netContribution: 1700,
      obmSupplyTotal: 6000,
      obmEarnings: 800,
      marvabEarnings: 900,
      marvabSettlementStatus: 'unsettled',
    },
  };

  it('strictly separates Marvab earnings, OBM shopper earnings, and stand-alone Bolt/inDrive delivery with ₦0 variance', () => {
    const acct = calculateOrderAccounting(sampleOrder);
    expect(acct.totalReceivedMoniepoint).toBe(9400);
    expect(acct.marvabEarnings).toBe(900);
    expect(acct.obmMarketCapital).toBe(5200);
    expect(acct.obmShopperEarnings).toBe(800);
    // Delivery MUST NOT be included in OBM shopper account or Marvab earnings
    expect(acct.obmTotalAccount).toBe(6000);
    expect(acct.deliveryCollected).toBe(2500);
    expect(acct.deliveryProvider).toBe('Bolt');
    expect(acct.reconciliationVariance).toBe(0);
    expect(acct.marvabEarnings + acct.obmTotalAccount + acct.deliveryCollected).toBe(9400);
  });

  it('decomposes legacy orders cleanly and generates valid CSV', () => {
    const dec = decomposeCustomerPrice(3450, 2600);
    expect(dec.obmSupplyPrice + dec.marvabMarkup).toBe(3450);

    const csv = generateAccountingCsv([calculateOrderAccounting(sampleOrder)]);
    expect(csv).toContain('MB-ABJ-9001');
    expect(csv).toContain('Bolt');
    expect(csv).toContain('9400');
  });
});
