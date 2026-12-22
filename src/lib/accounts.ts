// The owner's and the shopper's accounts. Only paid orders are ever included.
//
// Customers pay the owner. The owner sends the shopper the food money (the
// shopper's own prices, which already include the shopper's profit) plus the
// delivery money. What is left after Paystack's fee is the owner's gain.

import type { OwnerFinance, ShopperOrderAccount, StoreSettings } from '../types';
import { sanitizeCsvCell } from './securityUtils';

export interface AccountTotals {
  orders: number;
  food: number;
  delivery: number;
  toShopper: number;
  received: number;
  paystackFees: number;
  ownerGain: number;
  estimatedOrders: number;
}

export const orderGain = (order: ShopperOrderAccount, finance: OwnerFinance): number => {
  const money = finance[order.orderId];
  return money ? money.customerTotal - money.paymentFee - order.foodDue - order.deliveryDue : 0;
};

export const sumAccounts = (orders: ShopperOrderAccount[], finance: OwnerFinance = {}): AccountTotals =>
  orders.reduce<AccountTotals>(
    (sum, o) => {
      const money = finance[o.orderId];
      return {
        orders: sum.orders + 1,
        food: sum.food + o.foodDue,
        delivery: sum.delivery + o.deliveryDue,
        toShopper: sum.toShopper + o.foodDue + o.deliveryDue,
        received: sum.received + (money?.customerTotal ?? 0),
        paystackFees: sum.paystackFees + (money?.paymentFee ?? 0),
        ownerGain: sum.ownerGain + orderGain(o, finance),
        estimatedOrders: sum.estimatedOrders + (o.hasEstimates ? 1 : 0),
      };
    },
    { orders: 0, food: 0, delivery: 0, toShopper: 0, received: 0, paystackFees: 0, ownerGain: 0, estimatedOrders: 0 }
  );

/** Paystack's published fee: 1.5% + ₦100 (no ₦100 under ₦2,500), at most ₦2,000. */
export const paystackFee = (amount: number): number =>
  Math.min(2000, Math.round(amount * 0.015) + (amount >= 2500 ? 100 : 0));

/** Our gain if someone buys only this item, just enough to reach the minimum order. */
export const gainOnMinimumOrder = (shopperPrice: number, customerPrice: number, settings: StoreSettings): number => {
  if (customerPrice <= 0) return 0;
  const quantity = Math.max(1, Math.ceil(settings.minOrder / customerPrice));
  const total = quantity * customerPrice;
  return total - quantity * shopperPrice - settings.deliveryCost - paystackFee(total);
};

export interface ShoppingLine {
  key: string;
  name: string;
  variant: string;
  quantity: number;
  total: number;
}

/** One combined market list for all the orders going out on a delivery day. */
export const buildShoppingList = (orders: ShopperOrderAccount[]): ShoppingLine[] => {
  const lines = new Map<string, ShoppingLine>();
  for (const item of orders.flatMap((o) => o.items)) {
    const key = `${item.name}|${item.variant}`;
    const line = lines.get(key) ?? { key, name: item.name, variant: item.variant, quantity: 0, total: 0 };
    line.quantity += Number(item.quantity) || 0;
    line.total += Number(item.shopperTotal) || 0;
    lines.set(key, line);
  }
  return [...lines.values()].sort((a, b) => a.name.localeCompare(b.name));
};

/** Orders for the same area together, busiest area first. */
export const groupByArea = (orders: ShopperOrderAccount[]): [string, ShopperOrderAccount[]][] => {
  const areas = new Map<string, ShopperOrderAccount[]>();
  for (const o of orders) areas.set(o.district, [...(areas.get(o.district) ?? []), o]);
  return [...areas].sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0]));
};

/** Our lowest acceptable gain on an order; anything under it is shown in red. */
export const LOW_GAIN = 500;

export const accountsCsv = (orders: ShopperOrderAccount[], finance: OwnerFinance | null): string => {
  const headers = ['Order', 'Paid on', 'Delivery day', 'Area', 'Food to shopper', 'Delivery to shopper', 'Total to shopper', 'Sent to shopper'];
  if (finance) headers.push('Customer paid', 'Paystack fee', 'My gain');
  const rows = orders.map((o) => {
    const row: (string | number)[] = [
      o.orderNumber,
      o.paidAt ? o.paidAt.slice(0, 10) : '',
      o.deliveryDate ?? '',
      o.district,
      o.foodDue,
      o.deliveryDue,
      o.foodDue + o.deliveryDue,
      o.payoutId ? 'Yes' : 'No',
    ];
    if (finance) {
      const money = finance[o.orderId];
      row.push(money?.customerTotal ?? 0, money?.paymentFee ?? 0, orderGain(o, finance));
    }
    return row;
  });
  return [headers, ...rows].map((r) => r.map((c) => sanitizeCsvCell(c)).join(',')).join('\n');
};
