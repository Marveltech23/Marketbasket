import React, { useCallback, useEffect, useState } from 'react';
import { MOVEMENT_LABEL, quantity, type InventoryMovement } from '../../lib/inventory';
import { fetchMovements } from '../../services/inventoryService';
import { Button } from '../ui';

const time = (iso: string) =>
  new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
const date = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

/** Every change of stock, newest first: for one item, or for all of them. */
export const Movements: React.FC<{ itemId?: string }> = ({ itemId }) => {
  const [rows, setRows] = useState<InventoryMovement[] | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async (before?: number) => {
    try {
      const next = await fetchMovements(itemId, before);
      setRows((old) => (before ? [...(old ?? []), ...next] : next));
      setHasMore(next.length === 50);
      setError('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load the history.');
    }
  }, [itemId]);

  useEffect(() => { void load(); }, [load]);

  if (error) return <p role="alert" className="py-4 text-[14px] text-status-danger">{error}</p>;
  if (!rows) return <p className="py-4 text-[14px] text-ink-muted">Loading…</p>;
  if (!rows.length) return <p className="py-6 text-center text-[14px] text-ink-muted">Nothing recorded yet.</p>;

  return (
    <>
      <ul className="divide-y divide-line">
        {rows.map((m) => (
          <li key={m.id} className="py-3 flex items-start justify-between gap-4">
            <div className="min-w-0">
              <p className="text-[14px] text-ink">
                <span className="font-medium">{itemId ? MOVEMENT_LABEL[m.kind] : m.item}</span>
                {!itemId && <span className="text-ink-secondary"> · {MOVEMENT_LABEL[m.kind]}</span>}
              </p>
              <p className="text-[13px] text-ink-muted">
                {[time(m.at), m.by, m.supplier, m.reference && `No. ${m.reference}`, m.expiryDate && `expires ${date(m.expiryDate)}`].filter(Boolean).join(' · ')}
              </p>
              {m.note && <p className="text-[13px] text-ink-secondary">{m.note}</p>}
            </div>
            {m.kind !== 'cost' && (
              <div className="text-right shrink-0 num">
                <p className={`text-[14px] font-semibold ${m.change < 0 ? 'text-status-danger' : m.change > 0 ? 'text-status-success' : 'text-ink-muted'}`}>
                  {m.change > 0 ? '+' : m.change < 0 ? '−' : ''}{quantity(Math.abs(m.change))}
                </p>
                <p className="text-[13px] text-ink-muted">{quantity(m.balance)} {m.unit}</p>
              </div>
            )}
          </li>
        ))}
      </ul>
      {hasMore && (
        <div className="pt-3 text-center">
          <Button size="sm" variant="secondary" onClick={() => void load(rows[rows.length - 1].id)}>Show older</Button>
        </div>
      )}
    </>
  );
};
