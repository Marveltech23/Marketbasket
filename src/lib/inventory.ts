// Inventory: a stock system of its own (migration 012). Nothing here touches
// the shop, its orders or its prices.

import { sanitizeCsvCell } from './securityUtils';

export type InventoryRole = 'lead' | 'shopper';
export type MoveKind = 'in' | 'return' | 'out' | 'waste';

export interface InventoryItem {
  id: string;
  sku: string;
  barcode: string | null;
  name: string;
  category: string;
  unit: string;
  quantity: number;
  unitCost: number;
  reorderLevel: number;
  location: string | null;
  supplierId: string | null;
  notes: string | null;
  archived: boolean;
}

export interface InventorySupplier {
  id: string;
  name: string;
  phone: string | null;
  address: string | null;
  notes: string | null;
  archived: boolean;
}

export interface InventoryMember {
  userId: string;
  name: string;
  email: string;
  role: InventoryRole;
  status: 'pending' | 'approved' | 'blocked';
  at: string;
  isMe: boolean;
}

export interface ExpiringBatch {
  itemId: string;
  expiryDate: string;
  quantity: number;
}

export interface InventoryBoard {
  role: InventoryRole;
  items: InventoryItem[];
  suppliers: InventorySupplier[];
  expiring: ExpiringBatch[];
  members: InventoryMember[];
}

export interface InventoryMovement {
  id: number;
  itemId: string;
  item: string;
  unit: string;
  kind: MoveKind | 'opening' | 'count' | 'cost';
  change: number;
  balance: number;
  unitCost: number;
  supplier: string | null;
  reference: string | null;
  expiryDate: string | null;
  note: string | null;
  by: string;
  at: string;
}

export interface InventoryReportRow {
  itemId: string;
  item: string;
  unit: string;
  inQty: number;
  inValue: number;
  outQty: number;
  outValue: number;
  wasteQty: number;
  wasteValue: number;
  countQty: number;
  countValue: number;
}

export const MOVEMENT_LABEL: Record<InventoryMovement['kind'], string> = {
  opening: 'First stock',
  in: 'Stock in',
  return: 'Returned',
  out: 'Stock out',
  waste: 'Damaged or expired',
  count: 'Stock count',
  cost: 'Cost changed',
};

export const CATEGORY_SUGGESTIONS = [
  'Grains', 'Tubers', 'Oils', 'Beans', 'Flour & Swallow', 'Spices', 'Fish & Meat', 'Vegetables', 'Provisions', 'Packaging', 'Other',
];
export const UNIT_SUGGESTIONS = ['piece', 'bag', 'paint bucket', 'kg', 'litre', 'pack', 'carton', 'tuber', 'basket', 'bottle', 'tin'];

export const naira = (n: number) => `₦${Math.round(n).toLocaleString('en-NG')}`;
export const quantity = (n: number) => n.toLocaleString('en-NG', { maximumFractionDigits: 2 });

export type StockState = 'out' | 'low' | 'ok';
export const stockState = (item: Pick<InventoryItem, 'quantity' | 'reorderLevel'>): StockState =>
  item.quantity <= 0 ? 'out' : item.quantity <= item.reorderLevel ? 'low' : 'ok';

export const stockValue = (items: Pick<InventoryItem, 'quantity' | 'unitCost'>[]) =>
  items.reduce((sum, i) => sum + i.quantity * i.unitCost, 0);

/** Scanners read the same product as 12 digits, or 13 with a 0 in front. */
export const cleanBarcode = (code: string) => {
  const c = code.trim();
  return /^0\d{12}$/.test(c) ? c.slice(1) : c;
};

export const findByCode = <T extends Pick<InventoryItem, 'sku' | 'barcode'>>(items: T[], code: string): T | undefined => {
  const c = cleanBarcode(code);
  if (!c) return undefined;
  return items.find((i) => i.sku.toLowerCase() === c.toLowerCase()) ?? items.find((i) => i.barcode === c);
};

export const matchesSearch = (item: InventoryItem, search: string) => {
  const q = search.trim().toLowerCase();
  return !q || [item.name, item.sku, item.barcode, item.category, item.location].some((v) => v?.toLowerCase().includes(q));
};

/** What a person may type as a quantity: digits with up to two decimals. */
export const cleanQuantity = (raw: string) => {
  const [whole, ...rest] = raw.replace(/[^\d.]/g, '').split('.');
  return rest.length ? `${whole.slice(0, 9)}.${rest.join('').slice(0, 2)}` : whole.slice(0, 9);
};

/** The same rule as the database, so "1." and "." are not sent. */
export const parseQuantity = (raw: string): number | null => (/^\d{1,9}(\.\d{1,2})?$/.test(raw) ? Number(raw) : null);

export const daysUntil = (isoDate: string, today = new Date()) => {
  const lagos = new Date(today.getTime() + 3_600_000).toISOString().slice(0, 10);
  return Math.round((Date.parse(isoDate) - Date.parse(lagos)) / 86_400_000);
};

export const itemsCsv = (items: InventoryItem[], suppliers: InventorySupplier[]) => {
  const supplier = new Map(suppliers.map((s) => [s.id, s.name]));
  const rows = items.map((i) => [
    i.sku, i.barcode, i.name, i.category, i.unit, i.quantity, i.unitCost, Math.round(i.quantity * i.unitCost), i.reorderLevel,
    i.location, supplier.get(i.supplierId ?? ''), i.archived ? 'Archived' : '',
  ]);
  return [
    ['Code', 'Barcode', 'Item', 'Category', 'Unit', 'In stock', 'Cost each (NGN)', 'Value (NGN)', 'Warn at', 'Place', 'Supplier', 'Status'],
    ...rows,
  ].map((r) => r.map((c) => sanitizeCsvCell(c)).join(',')).join('\n');
};

// Code 39, which every scanner reads. Only what our own codes use (FB-00001).
const CODE39: Record<string, string> = {
  '0': 'nnnwwnwnn', '1': 'wnnwnnnnw', '2': 'nnwwnnnnw', '3': 'wnwwnnnnn', '4': 'nnnwwnnnw', '5': 'wnnwwnnnn', '6': 'nnwwwnnnn',
  '7': 'nnnwnnwnw', '8': 'wnnwnnwnn', '9': 'nnwwnnwnn', B: 'nnwnnwnnw', F: 'nnwnwwnnn', '-': 'nwnnnnwnw', '*': 'nwnnwnwnn',
};

/** Bars for one of our labels: positions and widths in narrow-bar units. */
export const code39Bars = (sku: string): { bars: { x: number; w: number }[]; width: number } => {
  const bars: { x: number; w: number }[] = [];
  let x = 0;
  for (const ch of `*${sku}*`) {
    const pattern = CODE39[ch];
    if (!pattern) throw new Error(`This code cannot be printed: ${sku}`);
    [...pattern].forEach((size, i) => {
      const w = size === 'w' ? 3 : 1;
      if (i % 2 === 0) bars.push({ x, w });
      x += w;
    });
    x += 1;
  }
  return { bars, width: x - 1 };
};
