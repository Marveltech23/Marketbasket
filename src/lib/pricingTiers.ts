import type { DeliveryProvider, MarvabSettlementStatus, Order, Product } from '../types';

export interface PricingTier {
  id: string;
  name: string;
  minPrice: number;
  maxPrice: number | null; // null = no upper limit
  percent: number; // e.g. 15 means 15%
  floorAmount: number; // Minimum NGN markup to guarantee zero cliffs between tiers
}

/**
 * 7-Tier Cliff-Free Markup Schedule (₦1 -> ₦500,000+)
 * - Fair to Abuja buyers across both small retail items and bulk 50kg/catering orders.
 * - Rounded cleanly to the nearest ₦50.
 * - Monotonically non-decreasing in NGN across tier boundaries (zero cliffs).
 */
export const PRICING_TIERS: PricingTier[] = [
  { id: 'tier-1', name: 'Small Retail', minPrice: 1, maxPrice: 3000, percent: 15, floorAmount: 150 },
  { id: 'tier-2', name: 'Mid Retail', minPrice: 3001, maxPrice: 10000, percent: 12, floorAmount: 450 },
  { id: 'tier-3', name: 'Family Packs', minPrice: 10001, maxPrice: 20000, percent: 9, floorAmount: 1200 },
  { id: 'tier-4', name: 'Half Bags & 25L', minPrice: 20001, maxPrice: 50000, percent: 6.5, floorAmount: 1800 },
  { id: 'tier-5', name: 'Bulk Bags', minPrice: 50001, maxPrice: 100000, percent: 5, floorAmount: 3250 },
  { id: 'tier-6', name: 'Heavy Bulk', minPrice: 100001, maxPrice: 200000, percent: 4, floorAmount: 5000 },
  { id: 'tier-7', name: 'Catering & B2B', minPrice: 200001, maxPrice: null, percent: 3, floorAmount: 8000 },
];

export const DELIVERY_PROVIDERS: DeliveryProvider[] = [
  'Bolt',
  'inDrive',
  'Bike Rider',
  'Logistics Company',
  'Pay Driver on Arrival',
];

export function roundToNearest50(amount: number): number {
  if (!Number.isFinite(amount) || amount <= 0) return 0;
  return Math.round(amount / 50) * 50;
}

export function getTierForSupplyPrice(obmSupplyPrice: number): PricingTier {
  const safePrice = Math.max(0, Number(obmSupplyPrice) || 0);
  const matched = PRICING_TIERS.find(
    (t) => safePrice >= t.minPrice && (t.maxPrice === null || safePrice <= t.maxPrice)
  );
  return matched || PRICING_TIERS[0];
}

export interface TieredPricingBreakdown {
  tier: PricingTier;
  marketCost: number;
  obmSupplyPrice: number;
  obmGain: number;
  marvabMarkup: number;
  customerPrice: number;
  effectiveMarkupPercent: number;
}

/**
 * Forward pricing: given OBM Foods' supply price (and optional market stall cost),
 * compute Marvab Technology's auto-tiered markup and final Customer Selling Price.
 */
export function calculateTieredPricing(
  obmSupplyPriceInput: number,
  marketCostInput?: number,
  customCustomerPriceOverride?: number
): TieredPricingBreakdown {
  const obmSupplyPrice = Math.max(0, Math.round(Number(obmSupplyPriceInput) || 0));
  const marketCost = Math.max(0, Math.round(Number(marketCostInput ?? 0) || 0));
  const tier = getTierForSupplyPrice(obmSupplyPrice);

  if (obmSupplyPrice <= 0) {
    return {
      tier,
      marketCost,
      obmSupplyPrice: 0,
      obmGain: 0,
      marvabMarkup: 0,
      customerPrice: 0,
      effectiveMarkupPercent: 0,
    };
  }

  const rawPercentMarkup = roundToNearest50((obmSupplyPrice * tier.percent) / 100);
  const autoMarkup = Math.max(tier.floorAmount, rawPercentMarkup);
  const customerPrice =
    customCustomerPriceOverride !== undefined && Number.isFinite(customCustomerPriceOverride) && customCustomerPriceOverride > 0
      ? Math.round(customCustomerPriceOverride)
      : obmSupplyPrice + autoMarkup;

  const marvabMarkup = Math.max(0, customerPrice - obmSupplyPrice);
  const obmGain = marketCost > 0 ? obmSupplyPrice - marketCost : 0;
  const effectiveMarkupPercent =
    obmSupplyPrice > 0 ? Number(((marvabMarkup / obmSupplyPrice) * 100).toFixed(1)) : 0;

  return {
    tier,
    marketCost,
    obmSupplyPrice,
    obmGain,
    marvabMarkup,
    customerPrice,
    effectiveMarkupPercent,
  };
}

/**
 * Reverse decomposition for legacy/existing catalogue products or historical orders
 * where only customerPrice (and optionally marketCost) was recorded before tiered fields were saved.
 */
export function decomposeCustomerPrice(
  customerPriceInput: number,
  marketCostInput?: number
): TieredPricingBreakdown {
  const customerPrice = Math.max(0, Math.round(Number(customerPriceInput) || 0));
  const marketCost = Math.max(0, Math.round(Number(marketCostInput ?? 0) || 0));

  if (customerPrice <= 0) {
    return calculateTieredPricing(0, marketCost);
  }

  // Approximate the tier using customerPrice divided by (1 + pct)
  let matchedTier = PRICING_TIERS[0];
  for (const t of PRICING_TIERS) {
    const estSupply = customerPrice / (1 + t.percent / 100);
    if (estSupply >= t.minPrice && (t.maxPrice === null || estSupply <= t.maxPrice)) {
      matchedTier = t;
      break;
    }
  }

  const estSupplyRaw = Math.round(customerPrice / (1 + matchedTier.percent / 100));
  const rawMarkup = Math.max(matchedTier.floorAmount, roundToNearest50(customerPrice - estSupplyRaw));
  // Never let Marvab markup push OBM supply price below marketCost (when marketCost is known and below customerPrice)
  const maxSafeMarkup =
    marketCost > 0 && customerPrice > marketCost
      ? Math.min(rawMarkup, customerPrice - marketCost)
      : Math.min(rawMarkup, Math.round(customerPrice * 0.2));

  const marvabMarkup = Math.max(0, maxSafeMarkup);
  const obmSupplyPrice = Math.max(0, customerPrice - marvabMarkup);
  const obmGain = marketCost > 0 ? obmSupplyPrice - marketCost : 0;
  const effectiveMarkupPercent =
    obmSupplyPrice > 0 ? Number(((marvabMarkup / obmSupplyPrice) * 100).toFixed(1)) : 0;

  return {
    tier: matchedTier,
    marketCost,
    obmSupplyPrice,
    obmGain,
    marvabMarkup,
    customerPrice,
    effectiveMarkupPercent,
  };
}

/**
 * Computes Marvab markup for a multi-item Custom Shopping List in either:
 * - 'per_item': each line item uses its own tier (default for mixed household lists)
 * - 'whole_list_bulk': applies the whole-list total tier (e.g. 4% or 3% for ₦100k–₦200k+ catering lists)
 */
export function applyCustomListPricingMode<
  T extends {
    id: string;
    quantityQuoted: string;
    unitPrice: number;
    itemSubtotal: number;
    marketCost?: number;
    obmSupplyPrice?: number;
    marvabMarkup?: number;
  }
>(items: T[], mode: 'per_item' | 'whole_list_bulk'): T[] {
  if (items.length === 0) return items;

  if (mode === 'per_item') {
    return items.map((item) => {
      const qty = Math.max(0.01, parseFloat(item.quantityQuoted) || 1);
      const baseObmUnit =
        item.obmSupplyPrice && item.obmSupplyPrice > 0
          ? item.obmSupplyPrice
          : decomposeCustomerPrice(item.unitPrice, item.marketCost).obmSupplyPrice;
      const calc = calculateTieredPricing(baseObmUnit, item.marketCost);
      return {
        ...item,
        obmSupplyPrice: calc.obmSupplyPrice,
        marvabMarkup: calc.marvabMarkup,
        unitPrice: calc.customerPrice,
        itemSubtotal: Math.round(calc.customerPrice * qty),
      };
    });
  }

  // Whole-list bulk tier: determine single tier from total OBM supply subtotal
  const totalObmSubtotal = items.reduce((sum, item) => {
    const qty = Math.max(0.01, parseFloat(item.quantityQuoted) || 1);
    const baseObmUnit =
      item.obmSupplyPrice && item.obmSupplyPrice > 0
        ? item.obmSupplyPrice
        : decomposeCustomerPrice(item.unitPrice, item.marketCost).obmSupplyPrice;
    return sum + baseObmUnit * qty;
  }, 0);

  const wholeTier = getTierForSupplyPrice(totalObmSubtotal);

  return items.map((item) => {
    const qty = Math.max(0.01, parseFloat(item.quantityQuoted) || 1);
    const baseObmUnit =
      item.obmSupplyPrice && item.obmSupplyPrice > 0
        ? item.obmSupplyPrice
        : decomposeCustomerPrice(item.unitPrice, item.marketCost).obmSupplyPrice;
    const unitMarkup = Math.max(50, roundToNearest50((baseObmUnit * wholeTier.percent) / 100));
    const nextUnitPrice = baseObmUnit + unitMarkup;
    return {
      ...item,
      obmSupplyPrice: baseObmUnit,
      marvabMarkup: unitMarkup,
      unitPrice: nextUnitPrice,
      itemSubtotal: Math.round(nextUnitPrice * qty),
    };
  });
}

export interface OrderAccountingBreakdown {
  orderId: string;
  orderNumber: string;
  createdAt: string;
  customerName: string;
  district: string;
  isCustomListOrder: boolean;
  paymentStatus: Order['paymentStatus'];
  orderStatus: Order['orderStatus'];
  // Total cash received in OBM Foods' Moniepoint account
  totalReceivedMoniepoint: number;
  foodSubtotal: number;
  // Bucket 1: Marvab Technology (To Transfer from OBM -> Marvab)
  marvabEarnings: number;
  marvabSettlementStatus: MarvabSettlementStatus;
  marvabSettlementRef?: string;
  marvabSettledAt?: string;
  // Bucket 2: OBM Foods (Shopper Account — Delivery Strictly Excluded)
  obmMarketCapital: number;
  obmPackagingCost: number;
  obmSupplyTotal: number;
  obmShopperEarnings: number;
  obmTotalAccount: number; // obmMarketCapital + obmPackagingCost + obmShopperEarnings (=== obmSupplyTotal)
  // Bucket 3: Stand-Alone Delivery Record (Bolt / inDrive / Rider — NOT in OBM or Marvab earnings)
  deliveryCollected: number;
  deliveryDriverPaid: number;
  deliveryVariance: number; // deliveryCollected - deliveryDriverPaid
  deliveryProvider: DeliveryProvider;
  // Reconciliation check (should always be 0)
  reconciliationVariance: number;
}

/**
 * Breaks down any order into the exact 3 independent Moniepoint buckets:
 * 1) Marvab Technology Earning (To Transfer)
 * 2) OBM Foods Shopper Account (Market Cost + Packaging + OBM Earning — Delivery EXCLUDED)
 * 3) Stand-Alone Delivery Record (Bolt / inDrive / Rider — NOT added to OBM or Marvab)
 */
export function calculateOrderAccounting(
  order: Order,
  products: Product[] = []
): OrderAccountingBreakdown {
  const s = order.sourcing;
  const foodSubtotal = Math.max(0, Math.round(order.subtotal || 0));
  const deliveryCollected = Math.max(0, Math.round(order.deliveryFee || 0));
  const totalReceivedMoniepoint = foodSubtotal + deliveryCollected;

  // Build quick variant lookup for products that already have saved obmSupplyPrice / marketPurchaseEstCost
  const variantLookup = new Map<string, { marketCost?: number; obmSupplyPrice?: number; marvabMarkup?: number }>();
  for (const p of products) {
    for (const v of p.variants || []) {
      variantLookup.set(`${p.id}::${v.name}`, {
        marketCost: v.marketPurchaseEstCost,
        obmSupplyPrice: v.obmSupplyPrice,
        marvabMarkup: v.marvabMarkup,
      });
    }
  }

  // Estimate per-item breakdown when explicit order sourcing totals aren't saved yet
  let itemMarketSum = 0;
  let itemObmSupplySum = 0;
  let itemMarvabSum = 0;

  for (const item of order.items || []) {
    const qty = Math.max(0, Number(item.quantity) || 1);
    const unitPrice = Math.max(0, Number(item.unitPrice) || 0);
    const lookup = item.productId ? variantLookup.get(`${item.productId}::${item.variantName}`) : undefined;

    const unitMarketCost =
      item.actualMarketCost !== undefined && item.actualMarketCost > 0
        ? item.actualMarketCost
        : lookup?.marketCost ?? Math.round(unitPrice * 0.78);

    let unitObmSupply = item.obmSupplyPrice ?? lookup?.obmSupplyPrice;
    let unitMarvab = item.marvabMarkup ?? lookup?.marvabMarkup;

    if (unitObmSupply === undefined || unitMarvab === undefined) {
      const dec = decomposeCustomerPrice(unitPrice, unitMarketCost);
      unitObmSupply = dec.obmSupplyPrice;
      unitMarvab = dec.marvabMarkup;
    }

    itemMarketSum += Math.round(unitMarketCost * qty);
    itemObmSupplySum += Math.round(unitObmSupply * qty);
    itemMarvabSum += Math.round(unitMarvab * qty);
  }

  // Prefer explicit saved sourcing values when present
  const marvabEarnings =
    s?.marvabEarnings !== undefined && Number.isFinite(s.marvabEarnings)
      ? Math.max(0, Math.round(s.marvabEarnings))
      : Math.min(foodSubtotal, Math.max(0, Math.round(itemMarvabSum)));

  const obmSupplyTotal =
    s?.obmSupplyTotal !== undefined && Number.isFinite(s.obmSupplyTotal)
      ? Math.max(0, Math.round(s.obmSupplyTotal))
      : Math.max(0, foodSubtotal - marvabEarnings);

  const obmMarketCapital =
    s?.actualMarketTotalCost !== undefined && Number.isFinite(s.actualMarketTotalCost)
      ? Math.max(0, Math.round(s.actualMarketTotalCost))
      : Math.min(obmSupplyTotal, Math.max(0, Math.round(itemMarketSum)));

  const obmPackagingCost =
    s?.packagingCost !== undefined && Number.isFinite(s.packagingCost)
      ? Math.max(0, Math.round(s.packagingCost))
      : 0;

  // OBM Shopper Earnings strictly exclude delivery fees!
  const obmShopperEarnings =
    s?.obmEarnings !== undefined && Number.isFinite(s.obmEarnings)
      ? Math.round(s.obmEarnings)
      : obmSupplyTotal - obmMarketCapital - obmPackagingCost;

  // OBM Total Account = Market Capital + Packaging + OBM Shopper Earnings (always equals foodSubtotal - marvabEarnings)
  const obmTotalAccount = foodSubtotal - marvabEarnings;

  // Stand-Alone Delivery Record (Bolt / inDrive / Rider)
  const deliveryDriverPaid =
    s?.riderDeliveryFeePaid !== undefined && Number.isFinite(s.riderDeliveryFeePaid)
      ? Math.max(0, Math.round(s.riderDeliveryFeePaid))
      : deliveryCollected;

  const deliveryProvider: DeliveryProvider = s?.deliveryProvider || 'Bolt';
  const deliveryVariance = deliveryCollected - deliveryDriverPaid;

  const reconciliationVariance =
    totalReceivedMoniepoint - (marvabEarnings + obmTotalAccount + deliveryCollected);

  return {
    orderId: order.id,
    orderNumber: order.orderNumber,
    createdAt: order.createdAt,
    customerName: order.customer.name,
    district: order.customer.district,
    isCustomListOrder: Boolean(order.isCustomListOrder),
    paymentStatus: order.paymentStatus,
    orderStatus: order.orderStatus,
    totalReceivedMoniepoint,
    foodSubtotal,
    marvabEarnings,
    marvabSettlementStatus: s?.marvabSettlementStatus || 'unsettled',
    marvabSettlementRef: s?.marvabSettlementRef,
    marvabSettledAt: s?.marvabSettledAt,
    obmMarketCapital,
    obmPackagingCost,
    obmSupplyTotal,
    obmShopperEarnings,
    obmTotalAccount,
    deliveryCollected,
    deliveryDriverPaid,
    deliveryVariance,
    deliveryProvider,
    reconciliationVariance,
  };
}

export function generateAccountingCsv(rows: OrderAccountingBreakdown[]): string {
  const headers = [
    'Order Number',
    'Date',
    'Customer',
    'District',
    'Order Type',
    'Status',
    'Total Received (Moniepoint NGN)',
    'Food Subtotal (NGN)',
    'OBM Market Cost (NGN)',
    'OBM Packaging (NGN)',
    'OBM Shopper Earning (NGN)',
    'Marvab Technology Earning (NGN)',
    'Stand-Alone Delivery Collected (NGN)',
    'Delivery Provider',
    'Delivery Driver Paid (NGN)',
    'Marvab Transfer Status',
    'Moniepoint Transfer Ref',
  ];

  const escapeCsv = (val: string | number | undefined) => {
    const str = String(val ?? '');
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const lines = rows.map((r) =>
    [
      r.orderNumber,
      new Date(r.createdAt).toLocaleDateString('en-NG'),
      r.customerName,
      r.district,
      r.isCustomListOrder ? 'Custom List' : 'Catalogue',
      r.orderStatus,
      r.totalReceivedMoniepoint,
      r.foodSubtotal,
      r.obmMarketCapital,
      r.obmPackagingCost,
      r.obmShopperEarnings,
      r.marvabEarnings,
      r.deliveryCollected,
      r.deliveryProvider,
      r.deliveryDriverPaid,
      r.marvabSettlementStatus,
      r.marvabSettlementRef || '',
    ]
      .map(escapeCsv)
      .join(',')
  );

  return [headers.join(','), ...lines].join('\n');
}
