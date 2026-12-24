import { describe, expect, it } from 'vitest';
import {
  cleanQuantity, code39Bars, daysUntil, findByCode, itemsCsv, matchesSearch, parseQuantity, stockState, stockValue, type InventoryItem,
} from '../lib/inventory';

const item = (over: Partial<InventoryItem> = {}): InventoryItem => ({
  id: 'a', sku: 'FB-00001', barcode: '012345678905', name: 'Local Rice', category: 'Grains', unit: 'bag', quantity: 4, unitCost: 1500,
  reorderLevel: 5, location: 'Shelf 2', supplierId: null, notes: null, archived: false, ...over,
});

describe('inventory', () => {
  it('finds an item by its barcode or our own label', () => {
    const items = [item(), item({ id: 'b', sku: 'FB-00002', barcode: '12345678905' })];
    expect(findByCode(items, ' fb-00002 ')?.id).toBe('b');
    expect(findByCode(items, '0012345678905')?.id).toBe('a');
    expect(findByCode(items, '012345678905')?.id).toBe('a');
    expect(findByCode(items, '')).toBeUndefined();
    expect(findByCode(items, '999')).toBeUndefined();
  });

  it('warns at the chosen number and when finished', () => {
    expect(stockState(item({ quantity: 6 }))).toBe('ok');
    expect(stockState(item({ quantity: 5 }))).toBe('low');
    expect(stockState(item({ quantity: 0, reorderLevel: 0 }))).toBe('out');
    expect(stockValue([item(), item({ quantity: 0.5, unitCost: 100 })])).toBe(6050);
  });

  it('only accepts quantities the database accepts', () => {
    expect(cleanQuantity('-1.555kg')).toBe('1.55');
    expect(parseQuantity('2.5')).toBe(2.5);
    for (const bad of ['', '.', '1.', '1.234', '-1', '1e5']) expect(parseQuantity(bad)).toBeNull();
  });

  it('counts days to expiry in Abuja time', () => {
    // 23:30 UTC on the 24th is already the 25th in Abuja.
    expect(daysUntil('2026-12-25', new Date('2026-12-24T23:30:00Z'))).toBe(0);
    expect(daysUntil('2026-12-24', new Date('2026-12-24T23:30:00Z'))).toBe(-1);
  });

  it('searches names, codes and places, and exports safely', () => {
    expect(matchesSearch(item(), 'shelf')).toBe(true);
    expect(matchesSearch(item(), 'beans')).toBe(false);
    expect(itemsCsv([item({ name: '=HYPERLINK("x")' })], [])).not.toContain(',"=HYPER');
  });

  it('draws a label for our own codes only', () => {
    // 10 characters of 9 stripes (3 wide, 6 narrow) with a gap between each.
    expect(code39Bars('FB-00001')).toMatchObject({ width: 10 * 15 + 9 });
    expect(() => code39Bars('Ü')).toThrow();
  });
});
