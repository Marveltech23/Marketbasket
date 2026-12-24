import React, { useCallback, useEffect, useMemo, useState } from 'react';
import type { AvailabilityBoard, AvailabilityMode, Product, Shortage } from '../types';
import { fetchAvailabilityBoard, reportShortage, resolveShortage, saveAvailability } from '../services/accountsService';
import { broadcastStorefrontUpdate } from '../services/supabaseService';
import { availabilityMode, groupToBuy, type ToBuyLine } from '../lib/availability';
import { formatDeliveryDate } from '../lib/abujaHours';
import { Badge, Button, Card, FieldLabel, Input, Modal, Select, StatePanel } from './ui';

interface AdminAvailabilityPanelProps {
  products: Product[];
  /** The owner also sees customer contacts and the history, and records refunds. */
  isOwner: boolean;
  /** Changes whenever orders change, so the page reloads. */
  refreshKey: string;
  onSaved: () => Promise<void> | void;
  onNotify: (message: string, tone?: 'success' | 'warning' | 'info' | 'error') => void;
}

interface Draft {
  mode: AvailabilityMode;
  limit: number;
}

const OUTCOMES = { replaced: 'Replaced', refunded: 'Refunded', found: 'Found' };

const time = (iso: string) =>
  new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

export const AdminAvailabilityPanel: React.FC<AdminAvailabilityPanelProps> = ({
  products,
  isOwner,
  refreshKey,
  onSaved,
  onNotify,
}) => {
  const [board, setBoard] = useState<AvailabilityBoard | null>(null);
  const [error, setError] = useState('');
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [search, setSearch] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [missing, setMissing] = useState<ToBuyLine | null>(null);
  const [picked, setPicked] = useState<string[]>([]);
  const [note, setNote] = useState('');

  const load = useCallback(async () => {
    try {
      setBoard(await fetchAvailabilityBoard());
      setError('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load this page.');
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load, refreshKey]);

  const rows = useMemo(
    () =>
      [...products]
        .sort((a, b) => a.name.localeCompare(b.name))
        .flatMap((p) =>
          p.variants.map((v) => {
            const limit = board?.limits[v.id];
            const saved: Draft = { mode: availabilityMode(p, v, limit?.perDelivery), limit: limit?.perDelivery ?? 0 };
            return { id: v.id, name: p.name, variant: v.name, saved, now: drafts[v.id] ?? saved, paid: limit?.paid ?? 0 };
          })
        ),
    [products, board, drafts]
  );

  const changed = rows.filter(
    (r) => r.now.mode !== r.saved.mode || (r.now.mode === 'limited' && r.now.limit !== r.saved.limit)
  );
  const needsNumber = changed.some((r) => r.now.mode === 'limited' && r.now.limit < 1);
  const visible = rows.filter((r) => `${r.name} ${r.variant}`.toLowerCase().includes(search.trim().toLowerCase()));
  const toBuy = useMemo(() => groupToBuy(board?.toBuy ?? []), [board]);
  const openShortages = (board?.shortages ?? []).filter((s) => !s.outcome);
  const doneShortages = (board?.shortages ?? []).filter((s) => s.outcome);

  const run = async (work: Promise<{ ok: boolean; error?: string }>, message: string): Promise<boolean> => {
    setIsSaving(true);
    const res = await work;
    onNotify(res.ok ? message : res.error || 'Could not save. Please try again.', res.ok ? 'success' : 'error');
    await load();
    setIsSaving(false);
    return res.ok;
  };

  const save = async () => {
    const changes = changed.map((r) => ({
      variantId: r.id,
      mode: r.now.mode,
      ...(r.now.mode === 'limited' ? { limit: r.now.limit } : {}),
    }));
    const saved = await run(
      saveAvailability(changes).then(async (res) => {
        if (res.ok) {
          void broadcastStorefrontUpdate({ kind: 'catalog_update', summary: 'Availability updated' });
          await onSaved();
        }
        return res;
      }),
      `Saved ${changes.length} ${changes.length === 1 ? 'change' : 'changes'}. Customers can see it now.`
    );
    if (saved) setDrafts({});
  };

  const openMissing = (line: ToBuyLine) => {
    setMissing(line);
    setPicked(line.orders.map((o) => o.itemId));
    setNote('');
  };

  if (error && !board) {
    return (
      <StatePanel
        title="This page could not load"
        description={error}
        action={<Button onClick={() => void load()}>Try again</Button>}
      />
    );
  }
  if (!board) return <p className="text-[14px] text-ink-muted py-8">Loading…</p>;

  const shortageRow = (s: Shortage) => (
    <li key={s.itemId} className="py-3 flex flex-wrap items-start justify-between gap-3">
      <div className="min-w-0 text-[14px] text-ink">
        <strong className="font-semibold num">{s.quantity} ×</strong> {s.name} <span className="text-ink-muted">({s.variant})</span>
        <span className="block text-[13px] text-ink-secondary num">
          {s.orderNumber} · {s.district}
          {s.deliveryDate ? ` · ${formatDeliveryDate(s.deliveryDate, true)}` : ''}
          {s.amount !== undefined ? ` · customer paid ₦${Number(s.amount).toLocaleString()}` : ''}
        </span>
        {s.customerPhone && (
          <span className="block text-[13px] text-ink-secondary">
            {s.customerName}:{' '}
            <a className="text-brand underline num" href={`tel:${s.customerPhone}`}>
              {s.customerPhone}
            </a>
          </span>
        )}
        <span className="block text-[12px] text-ink-muted">
          {s.reportedBy}, {time(s.reportedAt)}
          {s.note ? `: ${s.note}` : ''}
        </span>
      </div>
      {s.outcome ? (
        <Badge tone="success">{OUTCOMES[s.outcome]}</Badge>
      ) : (
        <div className="flex flex-wrap gap-2">
          {isOwner && (
            <>
              <Button
                size="sm"
                disabled={isSaving}
                onClick={() => void run(resolveShortage(s.itemId, 'replaced'), 'Recorded as replaced.')}
              >
                Replaced
              </Button>
              <Button
                size="sm"
                variant="secondary"
                disabled={isSaving}
                onClick={() => {
                  if (window.confirm('Have you already sent this refund yourself? This only records it. No money moves.')) {
                    void run(
                      resolveShortage(s.itemId, 'refunded'),
                      'Recorded as refunded. Also enter the refund on the order, so your accounts stay right.'
                    );
                  }
                }}
              >
                Refunded
              </Button>
            </>
          )}
          <Button
            size="sm"
            variant="ghost"
            disabled={isSaving}
            onClick={() => void run(resolveShortage(s.itemId, 'found'), 'Back on the list to buy.')}
          >
            Found it
          </Button>
        </div>
      )}
    </li>
  );

  return (
    <div className="space-y-6">
      {openShortages.length > 0 && (
        <Card className="p-5 space-y-2 border-status-danger-border">
          <h3 className="text-[16px] font-semibold text-ink">Couldn't get it ({openShortages.length})</h3>
          <p className="text-[13px] text-ink-muted">
            {isOwner
              ? 'These customers have already paid. Call them to agree a replacement, or refund them.'
              : 'The owner will contact these customers. If you find the item after all, press "Found it".'}
          </p>
          <ul className="divide-y divide-line">{openShortages.map(shortageRow)}</ul>
        </Card>
      )}

      <Card className="p-5 space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="max-w-xl">
            <h3 className="text-[16px] font-semibold text-ink">What customers can order</h3>
            <p className="text-[13px] text-ink-muted mt-0.5">
              Limits count paid orders for {formatDeliveryDate(board.nextDeliveryDate)}, then start again for the next delivery.
            </p>
          </div>
          <Input
            aria-label="Search items"
            placeholder="Search items"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="sm:max-w-[220px]"
          />
        </div>

        <ul className="divide-y divide-line">
          {visible.map((r) => {
            const left = r.saved.limit - r.paid;
            const edited = changed.some((c) => c.id === r.id);
            return (
              <li key={r.id} className={`py-3 flex flex-wrap items-center gap-3 ${edited ? 'bg-brand-soft -mx-2 px-2 rounded-control' : ''}`}>
                <div className="flex-1 min-w-[180px]">
                  <span className="text-[14px] font-medium text-ink">{r.name}</span>
                  <span className="block text-[12px] text-ink-muted">{r.variant}</span>
                </div>
                {!edited && r.saved.mode === 'limited' && (
                  <Badge tone={left <= 0 ? 'danger' : left <= 5 ? 'warning' : 'success'} className="num">
                    {left < 0 ? `Sold ${-left} too many` : left === 0 ? 'Sold out' : `${left} of ${r.saved.limit} left`}
                  </Badge>
                )}
                <div className="flex items-center gap-2 w-full sm:w-auto">
                  <Select
                    aria-label={`Availability of ${r.name}, ${r.variant}`}
                    value={r.now.mode}
                    disabled={isSaving}
                    onChange={(e) =>
                      setDrafts({ ...drafts, [r.id]: { mode: e.target.value as AvailabilityMode, limit: r.now.limit } })
                    }
                    className="flex-1 sm:w-40 sm:flex-none"
                  >
                    <option value="available">Available</option>
                    <option value="limited">Limited</option>
                    <option value="off">Not available</option>
                  </Select>
                  {r.now.mode === 'limited' && (
                    <Input
                      aria-label={`How many of ${r.name}, ${r.variant} per delivery`}
                      inputMode="numeric"
                      placeholder="How many"
                      disabled={isSaving}
                      value={r.now.limit || ''}
                      onChange={(e) =>
                        setDrafts({
                          ...drafts,
                          [r.id]: { mode: 'limited', limit: Number(e.target.value.replace(/\D/g, '').slice(0, 5)) },
                        })
                      }
                      className="w-28 num"
                    />
                  )}
                </div>
              </li>
            );
          })}
        </ul>
        {visible.length === 0 && <p className="text-[14px] text-ink-muted">No item matches your search.</p>}

        {changed.length > 0 && (
          <div className="sticky bottom-0 bg-surface py-3 border-t border-line flex flex-wrap items-center gap-3">
            <Button disabled={isSaving || needsNumber} onClick={() => void save()}>
              {isSaving ? 'Saving…' : `Save ${changed.length} ${changed.length === 1 ? 'change' : 'changes'}`}
            </Button>
            <Button variant="ghost" disabled={isSaving} onClick={() => setDrafts({})}>
              Cancel
            </Button>
            {needsNumber && <span className="text-[13px] text-status-danger">Type how many you can get for each limited item.</span>}
          </div>
        )}
      </Card>

      <Card className="p-5 space-y-3">
        <div>
          <h3 className="text-[16px] font-semibold text-ink">To buy for paid orders</h3>
          <p className="text-[13px] text-ink-muted mt-0.5">If the market doesn't have something, press "Couldn't get it".</p>
        </div>
        {toBuy.length === 0 ? (
          <p className="text-[14px] text-ink-muted">Nothing to buy right now.</p>
        ) : (
          <ul className="divide-y divide-line">
            {toBuy.map((l) => (
              <li key={l.key} className="py-2.5 flex flex-wrap items-center justify-between gap-3 text-[14px]">
                <span className="text-ink">
                  <strong className="font-semibold num">{l.quantity} ×</strong> {l.name}{' '}
                  <span className="text-ink-muted">({l.variant})</span>
                  <span className="block text-[12px] text-ink-muted num">
                    {formatDeliveryDate(l.deliveryDate, true) ?? 'No delivery day'} · {l.orders.length}{' '}
                    {l.orders.length === 1 ? 'order' : 'orders'}
                  </span>
                </span>
                <Button size="sm" variant="secondary" disabled={isSaving} onClick={() => openMissing(l)}>
                  Couldn't get it
                </Button>
              </li>
            ))}
          </ul>
        )}
      </Card>

      {doneShortages.length > 0 && (
        <Card className="p-5 space-y-2">
          <h3 className="text-[16px] font-semibold text-ink">Sorted out in the last 30 days</h3>
          <ul className="divide-y divide-line">{doneShortages.map(shortageRow)}</ul>
        </Card>
      )}

      {isOwner && board.history.length > 0 && (
        <Card className="p-5 space-y-2">
          <h3 className="text-[16px] font-semibold text-ink">Who changed what</h3>
          <ul className="divide-y divide-line max-h-80 overflow-y-auto">
            {board.history.map((h) => (
              <li key={h.id} className="py-2.5 text-[14px] text-ink">
                {h.item}: {h.change}
                <span className="block text-[12px] text-ink-muted">
                  {h.by}, {time(h.at)}
                </span>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <Modal
        open={missing !== null}
        onClose={() => setMissing(null)}
        title="Couldn't get it"
        subtitle={missing ? `${missing.name} (${missing.variant})` : undefined}
        maxWidthClass="max-w-md"
      >
        {missing && (
          <div className="space-y-4">
            <fieldset className="space-y-1">
              <legend className="text-[14px] text-ink-secondary mb-2">Which orders will go without it?</legend>
              {missing.orders.map((o) => (
                <label key={o.itemId} className="flex items-center gap-3 min-h-[44px] text-[14px] text-ink cursor-pointer">
                  <input
                    type="checkbox"
                    className="w-5 h-5 accent-brand"
                    checked={picked.includes(o.itemId)}
                    onChange={(e) =>
                      setPicked(e.target.checked ? [...picked, o.itemId] : picked.filter((id) => id !== o.itemId))
                    }
                  />
                  <span className="num">
                    {o.quantity} × for {o.orderNumber} <span className="text-ink-muted">({o.district})</span>
                  </span>
                </label>
              ))}
            </fieldset>
            <div>
              <FieldLabel htmlFor="shortage-note">Note for the owner (optional)</FieldLabel>
              <Input
                id="shortage-note"
                value={note}
                maxLength={300}
                placeholder="For example: only small ones, or got 2 of 5"
                onChange={(e) => setNote(e.target.value)}
              />
            </div>
            <Button
              className="w-full"
              disabled={isSaving || picked.length === 0}
              onClick={() =>
                void run(
                  reportShortage(picked, note),
                  isOwner ? 'Recorded. It is now at the top of this page.' : 'Recorded. The owner can see it now.'
                ).then(() => setMissing(null))
              }
            >
              {isSaving ? 'Saving…' : `Record for ${picked.length} ${picked.length === 1 ? 'order' : 'orders'}`}
            </Button>
          </div>
        )}
      </Modal>
    </div>
  );
};
