import React, { useState } from 'react';
import { cleanQuantity, findByCode, matchesSearch, naira, parseQuantity, quantity, type InventoryItem } from '../../lib/inventory';
import { countStock } from '../../services/inventoryService';
import { Button, FieldLabel, Input, Modal } from '../ui';

interface CountDialogProps {
  items: InventoryItem[];
  onClose: () => void;
  onSaved: (message: string) => void;
}

export const CountDialog: React.FC<CountDialogProps> = ({ items, onClose, onSaved }) => {
  // The numbers as they were when counting began; the database refuses the
  // count if someone moves stock in the meantime.
  const [rows] = useState(() => items.filter((i) => !i.archived));
  const [counts, setCounts] = useState<Record<string, string>>({});
  const [search, setSearch] = useState('');
  const [note, setNote] = useState('');
  const [requestId] = useState(() => crypto.randomUUID());
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState('');

  const counted = rows.filter((i) => (counts[i.id] ?? '') !== '');
  const invalid = counted.some((i) => parseQuantity(counts[i.id]) === null);
  const difference = (i: InventoryItem) => (parseQuantity(counts[i.id] ?? '') ?? i.quantity) - i.quantity;
  const changed = counted.filter((i) => difference(i) !== 0);
  const value = changed.reduce((sum, i) => sum + difference(i) * i.unitCost, 0);
  const scanned = findByCode(rows, search);
  const visible = scanned ? [scanned] : rows.filter((i) => matchesSearch(i, search));

  const save = async () => {
    setIsSaving(true);
    try {
      await countStock(counted.map((i) => ({ itemId: i.id, counted: counts[i.id], expected: String(i.quantity) })), requestId, note);
      onSaved(`${counted.length} ${counted.length === 1 ? 'item' : 'items'} counted, ${changed.length} corrected.`);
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
      title="Count stock"
      subtitle="Type what is really on the shelf. Items you leave empty are not changed."
      footer={
        <>
          <span className="mr-auto text-[14px] text-ink-secondary">
            {counted.length} counted, {changed.length} different
            {changed.length > 0 && <strong className={`num ml-1 ${value < 0 ? 'text-status-danger' : 'text-ink'}`}>({value < 0 ? '−' : '+'}{naira(Math.abs(value))})</strong>}
          </span>
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button disabled={!counted.length || invalid || isSaving} onClick={() => void save()}>{isSaving ? 'Saving…' : 'Save count'}</Button>
        </>
      }
    >
      <div className="space-y-4">
        <Input autoFocus aria-label="Find an item" placeholder="Scan a barcode or type a name" value={search} onChange={(e) => setSearch(e.target.value)} />
        {error && <p role="alert" className="text-[14px] text-status-danger">{error}</p>}
        <ul className="divide-y divide-line border-y border-line">
          {visible.map((i) => (
            <li key={i.id} className="py-3 flex items-center gap-4">
              <div className="flex-1 min-w-0">
                <p className="text-[14px] font-medium text-ink">{i.name}</p>
                <p className="text-[13px] text-ink-muted num">
                  Should be {quantity(i.quantity)} {i.unit}{i.location ? `, ${i.location}` : ''}
                </p>
              </div>
              {(counts[i.id] ?? '') !== '' && (
                <span className={`text-[13px] num font-medium ${difference(i) < 0 ? 'text-status-danger' : difference(i) > 0 ? 'text-status-warning' : 'text-status-success'}`}>
                  {difference(i) === 0 ? 'Correct' : `${difference(i) > 0 ? '+' : '−'}${quantity(Math.abs(difference(i)))}`}
                </span>
              )}
              <div className="w-24 shrink-0">
                <Input aria-label={`Counted ${i.name}`} inputMode="decimal" className="num" placeholder="Count" value={counts[i.id] ?? ''}
                  onChange={(e) => setCounts({ ...counts, [i.id]: cleanQuantity(e.target.value) })} />
              </div>
            </li>
          ))}
          {!visible.length && <li className="py-6 text-center text-[14px] text-ink-muted">Nothing found.</li>}
        </ul>
        <div>
          <FieldLabel htmlFor="count-note">Note</FieldLabel>
          <Input id="count-note" maxLength={300} placeholder="e.g. Monthly count" value={note} onChange={(e) => setNote(e.target.value)} />
        </div>
      </div>
    </Modal>
  );
};
