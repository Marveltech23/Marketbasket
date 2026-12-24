// Store settings, accounts, payment problems (migration 008) and availability (010).
// The database decides who may read or change each of these.

import { supabase } from '../lib/supabase';
import type { AvailabilityBoard, AvailabilityMode, OwnerFinance, PaymentProblem, ShopperAccount, StoreSettings } from '../types';

type Result = { ok: boolean; error?: string };

const call = async <T>(fn: string, args: Record<string, unknown> = {}): Promise<T> => {
  if (!supabase) throw new Error('The database is not connected.');
  const { data, error } = await supabase.rpc(fn, args);
  if (error) throw new Error(error.message);
  return data as T;
};

const attempt = async (work: () => Promise<unknown>): Promise<Result> => {
  try {
    await work();
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Something went wrong. Please try again.' };
  }
};

/** The minimum order, which any visitor may know. */
export const fetchMinOrder = async (): Promise<number | null> => {
  try {
    const info = await call<{ minOrder?: number }>('get_store_info');
    return Number.isFinite(Number(info?.minOrder)) ? Number(info.minOrder) : null;
  } catch {
    return null;
  }
};

export const fetchStoreSettings = async (): Promise<StoreSettings | null> => {
  if (!supabase) return null;
  const { data } = await supabase
    .from('store_settings')
    .select('delivery_cost, delivery_share_percent, min_order')
    .maybeSingle();
  return data
    ? {
        deliveryCost: Number(data.delivery_cost),
        deliverySharePercent: Number(data.delivery_share_percent),
        minOrder: Number(data.min_order),
      }
    : null;
};

export const saveStoreSettings = async (settings: StoreSettings): Promise<Result & { pricesChanged?: number }> => {
  let pricesChanged = 0;
  const res = await attempt(async () => {
    const data = await call<{ pricesChanged: number }>('save_store_settings', {
      p_delivery_cost: settings.deliveryCost,
      p_delivery_share_percent: settings.deliverySharePercent,
      p_min_order: settings.minOrder,
      p_update_prices: true,
    });
    pricesChanged = Number(data?.pricesChanged || 0);
  });
  return { ...res, pricesChanged };
};

export const saveShopperPrices = (prices: { id: string; price: number }[]) =>
  attempt(() => call('save_shopper_prices', { p_prices: prices }));

export const fetchShopperAccount = (): Promise<ShopperAccount> =>
  call<ShopperAccount>('get_shopper_account', { p_limit: 1000 });

/** Owner only: the database returns no rows to anyone else. */
export const fetchOwnerFinance = async (): Promise<OwnerFinance> => {
  if (!supabase) return {};
  const { data, error } = await supabase
    .from('order_finance')
    .select('order_id, customer_total, payment_fee, orders!inner(subtotal, order_sourcing_records(product_revenue))')
    .not('paid_at', 'is', null)
    .order('paid_at', { ascending: false })
    .limit(1000);
  if (error) throw new Error(error.message);
  const first = <T,>(value: T | T[] | null | undefined): T | undefined =>
    (Array.isArray(value) ? value[0] : value) ?? undefined;
  return Object.fromEntries(
    (data || []).map((row) => {
      const order = first(row.orders as unknown as { subtotal: number; order_sourcing_records: unknown });
      const sourcing = first(order?.order_sourcing_records as { product_revenue: number | null } | null);
      // A part-refund lowers the recorded revenue; that money is not ours.
      const refunded =
        order && sourcing?.product_revenue != null
          ? Math.max(0, Number(order.subtotal) - Number(sourcing.product_revenue))
          : 0;
      return [
        row.order_id as string,
        { customerTotal: Number(row.customer_total) - refunded, paymentFee: Number(row.payment_fee || 0) },
      ];
    })
  );
};

export const recordShopperPayout = (orderIds: string[], reference: string) =>
  attempt(() => call('create_shopper_payout', { p_order_ids: orderIds, p_reference: reference.trim() || null }));

export const undoShopperPayout = (payoutId: string) =>
  attempt(() => call('void_shopper_payout', { p_payout_id: payoutId }));

export const adjustOrderDues = (orderId: string, foodDue: number, deliveryDue: number) =>
  attempt(async () => {
    const changed = await call<boolean>('adjust_order_dues', {
      p_order_id: orderId,
      p_food_due: foodDue,
      p_delivery_due: deliveryDue,
    });
    if (!changed) throw new Error('This order was already sent to the shopper, so it cannot be changed.');
  });

export const saveShopperMarketCost = (orderId: string, marketCost: number | null) =>
  attempt(() => call('set_shopper_market_cost', { p_order_id: orderId, p_market_cost: marketCost }));

export const fetchAvailabilityBoard = (): Promise<AvailabilityBoard> => call<AvailabilityBoard>('get_availability_board');

export const saveAvailability = (changes: { variantId: string; mode: AvailabilityMode; limit?: number }[]) =>
  attempt(() => call('set_availability', { p_changes: changes }));

export const reportShortage = (itemIds: string[], note: string) =>
  attempt(async () => {
    const saved = await call<number>('report_shortage', { p_item_ids: itemIds, p_note: note.trim() || null });
    if (!saved) throw new Error('These orders were already recorded or delivered. The list has been refreshed.');
  });

export const resolveShortage = (itemId: string, outcome: 'found' | 'replaced' | 'refunded') =>
  attempt(async () => {
    const saved = await call<boolean>('resolve_shortage', { p_item_id: itemId, p_outcome: outcome });
    if (!saved) throw new Error('This was already sorted out. The list has been refreshed.');
  });

export const fetchPaymentProblems = (search: string): Promise<PaymentProblem[]> =>
  call<PaymentProblem[]>('get_payment_problems', { p_search: search.trim() });

export const resolvePaymentProblem = (reference: string) =>
  attempt(() => call('resolve_payment_problem', { p_reference: reference }));

/** Owner's "Check with Paystack" button. */
export const recheckPayment = async (reference: string): Promise<{ status: string; error?: string }> => {
  if (!supabase) return { status: 'error', error: 'The database is not connected.' };
  const { data, error } = await supabase.functions.invoke('paystack-recheck', { body: { reference } });
  if (error || !data?.ok) return { status: 'error', error: data?.error || 'Paystack did not answer. Please try again shortly.' };
  return { status: String(data.status), error: data.error };
};
