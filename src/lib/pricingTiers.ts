import type { DeliveryProvider, StoreSettings } from '../types';
import { parsePositiveQuantity } from './securityUtils';

/** Used until the owner's saved settings load. Keep in step with migration 008. */
export const DEFAULT_STORE_SETTINGS: StoreSettings = {
  deliveryCost: 3000,
  deliverySharePercent: 8,
  minOrder: 35000,
};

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
  /** What the shopper charges us. Their own profit is already inside it. */
  obmSupplyPrice: number;
  /** The owner's part: our percentage on top of the shopper's price. */
  marvabMarkup: number;
  /** The part of the price that pays for "free" delivery. */
  deliveryShare: number;
  customerPrice: number;
}

export function getOwnerMarkup(shopperPrice: number): number {
  if (shopperPrice <= 0) return 0;
  const tier = getTierForSupplyPrice(shopperPrice);
  return Math.max(tier.floorAmount, roundToNearest50((shopperPrice * tier.percent) / 100));
}

export function getDeliveryShare(priceBeforeDelivery: number, settings: StoreSettings): number {
  return Math.min(
    settings.deliveryCost,
    roundToNearest50((priceBeforeDelivery * settings.deliverySharePercent) / 100)
  );
}

/**
 * Customer price = shopper's price + our percentage + a delivery share.
 * The database has the same rule (customer_price in migration 008).
 * With a hand-typed price, our part is whatever that price leaves (it can be
 * negative, which the admin page shows in red).
 */
export function calculateTieredPricing(
  shopperPriceInput: number,
  marketCostInput?: number,
  customCustomerPrice?: number,
  settings: StoreSettings = DEFAULT_STORE_SETTINGS
): TieredPricingBreakdown {
  const obmSupplyPrice = Math.max(0, Math.round(Number(shopperPriceInput) || 0));
  const marketCost = Math.max(0, Math.round(Number(marketCostInput ?? 0) || 0));
  const tier = getTierForSupplyPrice(obmSupplyPrice);
  if (obmSupplyPrice <= 0) {
    return { tier, marketCost, obmSupplyPrice: 0, marvabMarkup: 0, deliveryShare: 0, customerPrice: 0 };
  }

  const autoMarkup = getOwnerMarkup(obmSupplyPrice);
  const deliveryShare = getDeliveryShare(obmSupplyPrice + autoMarkup, settings);
  const customerPrice =
    customCustomerPrice !== undefined && Number.isFinite(customCustomerPrice) && customCustomerPrice > 0
      ? Math.round(customCustomerPrice)
      : obmSupplyPrice + autoMarkup + deliveryShare;

  return {
    tier,
    marketCost,
    obmSupplyPrice,
    marvabMarkup: customerPrice - obmSupplyPrice - deliveryShare,
    deliveryShare,
    customerPrice,
  };
}

/**
 * For an item with a customer price but no saved shopper price yet: the highest
 * shopper price (in ₦50 steps) that still gives this customer price or less.
 */
export function decomposeCustomerPrice(
  customerPriceInput: number,
  marketCostInput?: number,
  settings: StoreSettings = DEFAULT_STORE_SETTINGS
): TieredPricingBreakdown {
  const customerPrice = Math.max(0, Math.round(Number(customerPriceInput) || 0));
  let low = 0;
  let high = Math.floor(customerPrice / 50);
  while (low < high) {
    const mid = Math.ceil((low + high) / 2);
    if (calculateTieredPricing(mid * 50, 0, undefined, settings).customerPrice <= customerPrice) low = mid;
    else high = mid - 1;
  }
  return calculateTieredPricing(low * 50, marketCostInput, customerPrice, settings);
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
>(items: T[], mode: 'per_item' | 'whole_list_bulk', settings: StoreSettings = DEFAULT_STORE_SETTINGS): T[] {
  if (items.length === 0) return items;

  if (mode === 'per_item') {
    return items.map((item) => {
      const qty = parsePositiveQuantity(item.quantityQuoted, 1);
      const baseObmUnit =
        item.obmSupplyPrice && item.obmSupplyPrice > 0
          ? item.obmSupplyPrice
          : decomposeCustomerPrice(item.unitPrice, item.marketCost, settings).obmSupplyPrice;
      const calc = calculateTieredPricing(baseObmUnit, item.marketCost, undefined, settings);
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
    const qty = parsePositiveQuantity(item.quantityQuoted, 1);
    const baseObmUnit =
      item.obmSupplyPrice && item.obmSupplyPrice > 0
        ? item.obmSupplyPrice
        : decomposeCustomerPrice(item.unitPrice, item.marketCost, settings).obmSupplyPrice;
    return sum + baseObmUnit * qty;
  }, 0);

  const wholeTier = getTierForSupplyPrice(totalObmSubtotal);

  return items.map((item) => {
    const qty = parsePositiveQuantity(item.quantityQuoted, 1);
    const baseObmUnit =
      item.obmSupplyPrice && item.obmSupplyPrice > 0
        ? item.obmSupplyPrice
        : decomposeCustomerPrice(item.unitPrice, item.marketCost, settings).obmSupplyPrice;
    const unitMarkup = Math.max(50, roundToNearest50((baseObmUnit * wholeTier.percent) / 100));
    const nextUnitPrice = baseObmUnit + unitMarkup + getDeliveryShare(baseObmUnit + unitMarkup, settings);
    return {
      ...item,
      obmSupplyPrice: baseObmUnit,
      marvabMarkup: unitMarkup,
      unitPrice: nextUnitPrice,
      itemSubtotal: Math.round(nextUnitPrice * qty),
    };
  });
}
