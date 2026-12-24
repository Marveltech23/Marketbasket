import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  availabilityMode,
  basketLineProblem,
  firstAvailableSize,
  groupToBuy,
  isProductSoldOut,
  isSizeSoldOut,
} from '../lib/availability';
import type { CartItem, Product, ToBuyItem } from '../types';

const size = (id: string, extra = {}) => ({ id, name: id, unit: 'basket' as const, unitAmount: 1, price: 1000, inStock: true, ...extra });
const product = (variants: Product['variants'], inStock = true): Product => ({
  id: 'p', name: 'Tomatoes', category: 'c', description: '', image: '', variants, inStock, lastPriceUpdated: '',
});
const line = (variantId: string, quantity: number) => ({ productId: 'p', variantId, quantity }) as CartItem;

describe('Availability in the shop', () => {
  it('treats a size as sold out when it is off or has none left', () => {
    const p = product([size('a')]);
    expect(isSizeSoldOut(p, size('a'))).toBe(false);
    expect(isSizeSoldOut(p, size('a', { leftForDelivery: 3 }))).toBe(false);
    expect(isSizeSoldOut(p, size('a', { leftForDelivery: 0 }))).toBe(true);
    expect(isSizeSoldOut(p, size('a', { inStock: false }))).toBe(true);
    expect(isSizeSoldOut(product([], false), size('a'))).toBe(true);
  });

  it('keeps other sizes on sale and shows one of them first', () => {
    const p = product([size('a', { leftForDelivery: 0 }), size('b')]);
    expect(isProductSoldOut(p)).toBe(false);
    expect(firstAvailableSize(p)?.id).toBe('b');
    expect(isProductSoldOut(product([size('a', { leftForDelivery: 0 }), size('b', { inStock: false })]))).toBe(true);
  });

  it('explains what is wrong with a basket line', () => {
    const products = [product([size('a', { leftForDelivery: 2 }), size('b', { leftForDelivery: 0 }), size('c')])];
    expect(basketLineProblem(line('a', 2), products)).toBeNull();
    expect(basketLineProblem(line('a', 3), products)).toContain('Only 2 left');
    expect(basketLineProblem(line('b', 1), products)).toContain('Sold out');
    expect(basketLineProblem(line('c', 500), products)).toBeNull();
    expect(basketLineProblem(line('gone', 1), products)).toBeNull();
  });
});

describe('Availability in admin', () => {
  it('works out the setting of a size', () => {
    expect(availabilityMode(product([]), size('a'))).toBe('available');
    expect(availabilityMode(product([]), size('a'), 20)).toBe('limited');
    expect(availabilityMode(product([]), size('a', { inStock: false }), 20)).toBe('off');
    expect(availabilityMode(product([], false), size('a'))).toBe('off');
  });

  it('adds up the same size, but keeps delivery days apart', () => {
    const item = (itemId: string, deliveryDate: string, quantity: number): ToBuyItem => ({
      itemId, deliveryDate, quantity, orderNumber: itemId, district: 'Wuse', name: 'Tomatoes', variant: 'Basket',
    });
    const lines = groupToBuy([item('1', '2026-12-26', 4), item('2', '2026-12-26', 3), item('3', '2026-12-30', 1)]);
    expect(lines.map((l) => [l.quantity, l.orders.length])).toEqual([[7, 2], [1, 1]]);
  });
});

describe('Availability in the database', () => {
  const sql = fs.readFileSync(path.resolve(__dirname, '../../supabase/migrations/010_availability.sql'), 'utf8');

  it('closes the new tables to everyone and the staff functions to visitors', () => {
    for (const table of ['variant_limits', 'availability_log', 'order_shortages']) {
      expect(sql).toContain(`ALTER TABLE public.${table} ENABLE ROW LEVEL SECURITY`);
    }
    expect(sql).toMatch(/REVOKE ALL ON public\.variant_limits, public\.availability_log, public\.order_shortages FROM PUBLIC, anon, authenticated/);
    expect(sql).toContain("'set_availability(JSONB)', 'report_shortage(TEXT[], TEXT)', 'resolve_shortage(TEXT, TEXT)', 'get_availability_board()'");
  });

  it('counts only paid orders and checks again before taking money', () => {
    expect(sql).toMatch(/variant_paid_quantity[\s\S]*?payment_status = 'paid'/);
    const start = sql.slice(sql.indexOf('FUNCTION public.start_payment_attempt'));
    expect(start.indexOf('order_availability_problem')).toBeLessThan(start.indexOf('INSERT INTO public.payment_attempts'));
  });
});
