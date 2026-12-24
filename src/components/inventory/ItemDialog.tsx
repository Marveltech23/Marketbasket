import React, { useState } from 'react';
import { CATEGORY_SUGGESTIONS, UNIT_SUGGESTIONS, cleanQuantity, type InventoryItem, type InventorySupplier } from '../../lib/inventory';
import { saveInventoryItem, type ItemDraft } from '../../services/inventoryService';
import { Button, FieldLabel, Input, Modal, Select } from '../ui';

interface ItemDialogProps {
  /** Empty for a new item. */
  item?: InventoryItem;
  /** A code that was scanned but is not known yet. */
  barcode?: string;
  categories: string[];
  suppliers: InventorySupplier[];
  onClose: () => void;
  onSaved: (message: string) => void;
}

export const ItemDialog: React.FC<ItemDialogProps> = ({ item, barcode, categories, suppliers, onClose, onSaved }) => {
  const [draft, setDraft] = useState<ItemDraft>({
    id: item?.id,
    name: item?.name ?? '',
    barcode: item?.barcode ?? barcode ?? '',
    category: item?.category ?? '',
    unit: item?.unit ?? '',
    unitCost: item?.unitCost ? String(item.unitCost) : '',
    reorderLevel: item?.reorderLevel ? String(item.reorderLevel) : '',
    location: item?.location ?? '',
    supplierId: item?.supplierId ?? '',
    notes: item?.notes ?? '',
    openingQuantity: '',
    openingExpiry: '',
  });
  const [requestId] = useState(() => crypto.randomUUID());
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState('');

  const set = (key: keyof ItemDraft, clean: (v: string) => string = (v) => v) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setDraft({ ...draft, [key]: clean(e.target.value) });

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      await saveInventoryItem(draft, requestId);
      onSaved(item ? 'Item saved.' : `${draft.name.trim()} was added.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save. Please try again.');
      setIsSaving(false);
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={item ? 'Edit item' : 'Add item'}
      subtitle={item ? `Code ${item.sku}` : 'Each item gets its own code, so it can be scanned even without a barcode.'}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button type="submit" form="inventory-item" disabled={isSaving || !draft.name.trim()}>
            {isSaving ? 'Saving…' : item ? 'Save' : 'Add item'}
          </Button>
        </>
      }
    >
      <form id="inventory-item" onSubmit={save} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {error && <p role="alert" className="sm:col-span-2 text-[14px] text-status-danger">{error}</p>}
        <div className="sm:col-span-2">
          <FieldLabel htmlFor="inv-name">Item name</FieldLabel>
          <Input id="inv-name" autoFocus required maxLength={120} placeholder="e.g. Honey Beans" value={draft.name} onChange={set('name')} />
        </div>
        <div className="sm:col-span-2">
          <FieldLabel htmlFor="inv-barcode">Barcode (leave empty if it has none)</FieldLabel>
          {/* A scanner presses Enter after the code; that must not save the form. */}
          <Input id="inv-barcode" maxLength={120} placeholder="Scan or type it" value={draft.barcode} onChange={set('barcode')}
            onKeyDown={(e) => e.key === 'Enter' && e.preventDefault()} />
        </div>
        <div>
          <FieldLabel htmlFor="inv-category">Category</FieldLabel>
          <Input id="inv-category" list="inv-categories" maxLength={60} placeholder="e.g. Grains" value={draft.category} onChange={set('category')} />
          <datalist id="inv-categories">
            {[...new Set([...categories, ...CATEGORY_SUGGESTIONS])].map((c) => <option key={c} value={c} />)}
          </datalist>
        </div>
        <div>
          <FieldLabel htmlFor="inv-unit">Counted in</FieldLabel>
          <Input id="inv-unit" list="inv-units" maxLength={40} placeholder="e.g. paint bucket" value={draft.unit} onChange={set('unit')} />
          <datalist id="inv-units">{UNIT_SUGGESTIONS.map((u) => <option key={u} value={u} />)}</datalist>
        </div>
        {!item && (
          <>
            <div>
              <FieldLabel htmlFor="inv-opening">Quantity you have now</FieldLabel>
              <Input id="inv-opening" inputMode="decimal" placeholder="0" value={draft.openingQuantity} onChange={set('openingQuantity', cleanQuantity)} />
            </div>
            <div>
              <FieldLabel htmlFor="inv-expiry">Expiry date (if any)</FieldLabel>
              <Input id="inv-expiry" type="date" value={draft.openingExpiry} onChange={set('openingExpiry')} />
            </div>
          </>
        )}
        <div>
          <FieldLabel htmlFor="inv-cost">Cost of one (₦)</FieldLabel>
          <Input id="inv-cost" inputMode="decimal" placeholder="0" value={draft.unitCost} onChange={set('unitCost', cleanQuantity)} />
        </div>
        <div>
          <FieldLabel htmlFor="inv-level">Warn me when it drops to</FieldLabel>
          <Input id="inv-level" inputMode="decimal" placeholder="0" value={draft.reorderLevel} onChange={set('reorderLevel', cleanQuantity)} />
        </div>
        <div>
          <FieldLabel htmlFor="inv-location">Where it is kept</FieldLabel>
          <Input id="inv-location" maxLength={80} placeholder="e.g. Store room, shelf 2" value={draft.location} onChange={set('location')} />
        </div>
        <div>
          <FieldLabel htmlFor="inv-supplier">Usual supplier</FieldLabel>
          <Select id="inv-supplier" value={draft.supplierId} onChange={set('supplierId')}>
            <option value="">None</option>
            {suppliers.filter((s) => !s.archived || s.id === draft.supplierId).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </Select>
        </div>
        <div className="sm:col-span-2">
          <FieldLabel htmlFor="inv-notes">Notes</FieldLabel>
          <Input id="inv-notes" maxLength={500} value={draft.notes} onChange={set('notes')} />
        </div>
        {item && (
          <p className="sm:col-span-2 text-[13px] text-ink-muted">
            To change the quantity, use Stock in, Stock out or Count, so the history stays correct.
          </p>
        )}
      </form>
    </Modal>
  );
};
