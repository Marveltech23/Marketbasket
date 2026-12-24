// Inventory calls. The database decides who may read or change stock.

import { supabase } from '../lib/supabase';
import type {
  InventoryBoard, InventoryMember, InventoryMovement, InventoryReportRow, InventorySupplier, MoveKind,
} from '../lib/inventory';

const call = async <T>(fn: string, args: Record<string, unknown> = {}): Promise<T> => {
  if (!supabase) throw new Error('The database is not connected.');
  const { data, error } = await supabase.rpc(fn, args);
  if (error) throw new Error(error.message);
  return data as T;
};

export interface ItemDraft {
  id?: string;
  name: string;
  barcode: string;
  category: string;
  unit: string;
  unitCost: string;
  reorderLevel: string;
  location: string;
  supplierId: string;
  notes: string;
  openingQuantity?: string;
  openingExpiry?: string;
}

export interface MoveLine {
  itemId: string;
  quantity: string;
  unitCost?: string;
  expiryDate?: string;
}

export const fetchInventory = () => call<InventoryBoard>('inv_board');
export const fetchMovements = (itemId?: string, before?: number) =>
  call<InventoryMovement[]>('inv_history', { p_item_id: itemId ?? null, p_before: before ?? null, p_limit: 50 });
export const fetchInventoryReport = (from: string, to: string) =>
  call<InventoryReportRow[]>('inv_report', { p_from: from, p_to: to });

export const saveInventoryItem = (item: ItemDraft, requestId: string) =>
  call<string>('inv_save_item', { p_item: item, p_request_id: requestId });
export const archiveInventoryItem = (id: string, archived: boolean) =>
  call('inv_archive_item', { p_item_id: id, p_archived: archived });
export const saveInventorySupplier = (supplier: Partial<InventorySupplier>) =>
  call<string>('inv_save_supplier', { p_supplier: supplier });

export const moveStock = (
  kind: MoveKind, lines: MoveLine[], requestId: string, extra: { supplierId?: string; reference?: string; note?: string }
) =>
  call<number>('inv_move', {
    p_kind: kind, p_lines: lines, p_request_id: requestId,
    p_supplier_id: extra.supplierId || null, p_reference: extra.reference || null, p_note: extra.note || null,
  });
export const countStock = (lines: { itemId: string; counted: string; expected: string }[], requestId: string, note: string) =>
  call<number>('inv_count', { p_lines: lines, p_request_id: requestId, p_note: note || null });

export const setInventoryMember = (member: InventoryMember, status: 'approved' | 'blocked', role = member.role) =>
  call('inv_set_member', { p_user_id: member.userId, p_status: status, p_role: role });
