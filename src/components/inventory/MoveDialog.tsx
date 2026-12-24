import React, { useMemo, useState } from 'react';
import { ScanLine, X } from 'lucide-react';
import {
  cleanQuantity, findByCode, matchesSearch, naira, parseQuantity, quantity, type InventoryItem, type InventorySupplier, type MoveKind,
} from '../../lib/inventory';
import { moveStock, type MoveLine } from '../../services/inventoryService';
import { Button, FieldLabel, Input, Modal, Select } from '../ui';

interface MoveDialogProps {
  direction: 'in' | 'out';
  /** Already on the list when the window opens. */
  start?: InventoryItem;
  items: InventoryItem[];
  suppliers: InventorySupplier[];
  onClose: () => void;
  onSaved: (message: string) => void;
}

const REASONS: Record<'in' | 'out', { kind: MoveKind; label: string }[]> = {
  in: [{ kind: 'in', label: 'Bought from a supplier' }, { kind: 'return', label: 'Returned to us' }],
  out: [{ kind: 'out', label: 'Sold or used' }, { kind: 'waste', label: 'Damaged or expired' }],
};

export const MoveDialog: React.FC<MoveDialogProps> = ({ direction, start, items, suppliers, onClose, onSaved }) => {
  const isIn = direction === 'in';
  const [kind, setKind] = useState<MoveKind>(REASONS[direction][0].kind);
  const [lines, setLines] = useState<MoveLine[]>(start ? [{ itemId: start.id, quantity: '' }] : []);
  const [search, setSearch] = useState('');
  const [supplierId, setSupplierId] = useState(start?.supplierId ?? '');
  const [reference, setReference] = useState('');
  const [note, setNote] = useState('');
  const [requestId] = useState(() => crypto.randomUUID());
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState('');

  const active = useMemo(() => items.filter((i) => !i.archived), [items]);
  const byId = useMemo(() => new Map(items.map((i) => [i.id, i])), [items]);
  const found = search.trim() ? active.filter((i) => matchesSearch(i, search) && !lines.some((l) => l.itemId === i.id)).slice(0, 6) : [];

  const update = (id: string, change: Partial<MoveLine>) => setLines((all) => all.map((l) => (l.itemId === id ? { ...l, ...change } : l)));

  const add = (item: InventoryItem, scanned: boolean) => {
    setError('');
    setSearch('');
    setLines((all) =>
      all.some((l) => l.itemId === item.id)
        ? all.map((l) => (l.itemId === item.id ? { ...l, quantity: String((parseQuantity(l.quantity) ?? 0) + 1) } : l))
        : [...all, { itemId: item.id, quantity: scanned ? '1' : '' }]
    );
  };

  const onEnter = () => {
    const match = findByCode(active, search);
    if (match) add(match, true);
    else if (found.length === 1) add(found[0], false);
    else if (search.trim() && !found.length) setError(`Nothing found for "${search.trim()}". Add it as a new item first.`);
  };

  const tooMany = (l: MoveLine) => !isIn && (parseQuantity(l.quantity) ?? 0) > (byId.get(l.itemId)?.quantity ?? 0);
  const ready = lines.length > 0 && lines.every((l) => (parseQuantity(l.quantity) ?? 0) > 0 && !tooMany(l));
  const total = lines.reduce(
    (sum, l) => sum + (parseQuantity(l.quantity) ?? 0) * (parseQuantity(l.unitCost ?? '') ?? byId.get(l.itemId)?.unitCost ?? 0), 0);

  const save = async () => {
    setIsSaving(true);
    try {
      await moveStock(kind, lines, requestId, { supplierId: kind === 'in' ? supplierId : '', reference, note });
      onSaved(`${lines.length} ${lines.length === 1 ? 'item' : 'items'} saved.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save. Please try again.');
      setIsSaving(false);
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      maxWidthClass="max-w-2xl"
      title={isIn ? 'Stock in' : 'Stock out'}
      subtitle={isIn ? 'Record goods coming into the store.' : 'Record goods leaving the store.'}
      footer={
        <>
          <span className="mr-auto text-[14px] text-ink-secondary">Value: <strong className="num text-ink">{naira(total)}</strong></span>
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button disabled={!ready || isSaving} onClick={() => void save()}>
            {isSaving ? 'Saving…' : isIn ? 'Add to stock' : 'Take out of stock'}
          </Button>
        </>
      }
    >
      <div className="space-y-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <FieldLabel htmlFor="move-kind">Reason</FieldLabel>
            <Select id="move-kind" value={kind} onChange={(e) => setKind(e.target.value as MoveKind)}>
              {REASONS[direction].map((r) => <option key={r.kind} value={r.kind}>{r.label}</option>)}
            </Select>
          </div>
          {kind === 'in' && (
            <div>
              <FieldLabel htmlFor="move-supplier">Supplier</FieldLabel>
              <Select id="move-supplier" value={supplierId} onChange={(e) => setSupplierId(e.target.value)}>
                <option value="">Not set</option>
                {suppliers.filter((s) => !s.archived).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </Select>
            </div>
          )}
        </div>

        <div className="relative">
          <FieldLabel htmlFor="move-search">Add an item</FieldLabel>
          <ScanLine className="w-4 h-4 text-ink-muted absolute left-3.5 bottom-3.5 pointer-events-none" strokeWidth={1.75} />
          <Input id="move-search" autoFocus autoComplete="off" className="pl-10" placeholder="Scan a barcode or type a name" value={search}
            onChange={(e) => setSearch(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && onEnter()} />
          {found.length > 0 && (
            <ul className="absolute z-10 left-0 right-0 mt-1 bg-surface border border-line rounded-control shadow-elevated overflow-hidden">
              {found.map((i) => (
                <li key={i.id}>
                  <button type="button" onClick={() => add(i, false)} className="w-full px-3.5 py-2.5 text-left text-[14px] hover:bg-subtle flex justify-between gap-3">
                    <span>{i.name}</span>
                    <span className="text-ink-muted num whitespace-nowrap">{quantity(i.quantity)} {i.unit}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
        {error && <p role="alert" className="text-[14px] text-status-danger">{error}</p>}

        {lines.length === 0 ? (
          <p className="py-6 text-center text-[14px] text-ink-muted">No items yet.</p>
        ) : (
          <ul className="divide-y divide-line border-y border-line">
            {lines.map((l) => {
              const item = byId.get(l.itemId)!;
              return (
                <li key={l.itemId} className="py-3 flex flex-wrap items-end gap-3">
                  <div className="flex-1 min-w-[140px]">
                    <p className="text-[14px] font-medium text-ink">{item.name}</p>
                    <p className={`text-[13px] num ${tooMany(l) ? 'text-status-danger' : 'text-ink-muted'}`}>
                      {tooMany(l) ? 'Only ' : ''}{quantity(item.quantity)} {item.unit} in stock
                    </p>
                  </div>
                  <div className="w-24">
                    <FieldLabel htmlFor={`q-${l.itemId}`}>Quantity</FieldLabel>
                    <Input id={`q-${l.itemId}`} inputMode="decimal" className="num" hasError={tooMany(l)} value={l.quantity}
                      onChange={(e) => update(l.itemId, { quantity: cleanQuantity(e.target.value) })} />
                  </div>
                  {kind === 'in' && (
                    <div className="w-28">
                      <FieldLabel htmlFor={`c-${l.itemId}`}>Cost of one</FieldLabel>
                      <Input id={`c-${l.itemId}`} inputMode="decimal" className="num" placeholder={String(item.unitCost || '₦')} value={l.unitCost ?? ''}
                        onChange={(e) => update(l.itemId, { unitCost: cleanQuantity(e.target.value) })} />
                    </div>
                  )}
                  {isIn && (
                    <div className="w-40">
                      <FieldLabel htmlFor={`e-${l.itemId}`}>Expiry (if any)</FieldLabel>
                      <Input id={`e-${l.itemId}`} type="date" value={l.expiryDate ?? ''} onChange={(e) => update(l.itemId, { expiryDate: e.target.value })} />
                    </div>
                  )}
                  <button type="button" aria-label={`Remove ${item.name}`} onClick={() => setLines(lines.filter((x) => x !== l))}
                    className="min-h-[44px] min-w-[36px] inline-flex items-center justify-center text-ink-muted hover:text-ink">
                    <X className="w-4 h-4" strokeWidth={1.75} />
                  </button>
                </li>
              );
            })}
          </ul>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <FieldLabel htmlFor="move-ref">{isIn ? 'Invoice or receipt number' : 'Reference'}</FieldLabel>
            <Input id="move-ref" maxLength={80} value={reference} onChange={(e) => setReference(e.target.value)} />
          </div>
          <div>
            <FieldLabel htmlFor="move-note">Note</FieldLabel>
            <Input id="move-note" maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} />
          </div>
        </div>
      </div>
    </Modal>
  );
};
