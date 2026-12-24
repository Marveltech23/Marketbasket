import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowDownToLine, ArrowUpFromLine, ClipboardCheck, Download, Plus, Printer, ScanLine } from 'lucide-react';
import {
  daysUntil, findByCode, itemsCsv, matchesSearch, naira, quantity, stockState, stockValue,
  type InventoryBoard, type InventoryItem, type InventoryMember, type InventoryRole, type InventorySupplier,
} from '../../lib/inventory';
import { archiveInventoryItem, fetchInventory, saveInventorySupplier, setInventoryMember } from '../../services/inventoryService';
import {
  Badge, Button, Card, FieldLabel, Input, Modal, Select, StatePanel, Table, TableBody, TableCell, TableContainer, TableHead, TableHeaderCell, TableRow, Tabs,
} from '../ui';
import { CountDialog } from './CountDialog';
import { ItemDialog } from './ItemDialog';
import { MoveDialog } from './MoveDialog';
import { Movements } from './Movements';
import { Reports } from './Reports';
import { printLabels } from './labels';

interface InventoryPanelProps {
  /** A lead looking at the desk as the shopper sees what the shopper sees. */
  asLead: boolean;
  onNotify: (message: string, tone?: 'success' | 'warning' | 'info' | 'error') => void;
}

type Tab = 'items' | 'buy' | 'expiring' | 'history' | 'suppliers' | 'reports' | 'team';
type Dialog =
  | { type: 'item'; item?: InventoryItem; barcode?: string }
  | { type: 'in' | 'out'; item?: InventoryItem }
  | { type: 'count' }
  | { type: 'details'; id: string }
  | { type: 'supplier'; supplier?: InventorySupplier };

const STATE_BADGE = { out: ['danger', 'Finished'], low: ['warning', 'Low'], ok: ['success', 'In stock'] } as const;
const date = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

export const InventoryPanel: React.FC<InventoryPanelProps> = ({ asLead, onNotify }) => {
  const [board, setBoard] = useState<InventoryBoard | null>(null);
  const [error, setError] = useState('');
  const [tab, setTab] = useState<Tab>('items');
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [showArchived, setShowArchived] = useState(false);
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const [version, setVersion] = useState(0);
  const [isBusy, setIsBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      setBoard(await fetchInventory());
      setVersion((v) => v + 1);
      setError('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load the inventory.');
    }
  }, []);

  // Someone may be scanning on a phone while this page is open.
  useEffect(() => {
    void load();
    const refresh = () => { if (document.visibilityState === 'visible') void load(); };
    window.addEventListener('focus', refresh);
    const timer = setInterval(refresh, 60_000);
    return () => { window.removeEventListener('focus', refresh); clearInterval(timer); };
  }, [load]);

  const items = useMemo(() => board?.items ?? [], [board]);
  const active = useMemo(() => items.filter((i) => !i.archived), [items]);
  const byId = useMemo(() => new Map(items.map((i) => [i.id, i])), [items]);
  const categories = useMemo(() => [...new Set(active.map((i) => i.category))].sort(), [active]);
  const suppliers = board?.suppliers ?? [];
  const supplierName = (id: string | null) => suppliers.find((s) => s.id === id)?.name;

  if (error && !board) {
    return <StatePanel title="The inventory could not load" description={error} action={<Button onClick={() => void load()}>Try again</Button>} />;
  }
  if (!board) return <p className="py-8 text-[14px] text-ink-muted">Loading…</p>;

  const isLead = asLead && board.role === 'lead';
  const toBuy = active.filter((i) => stockState(i) !== 'ok');
  const expiring = board.expiring.filter((b) => byId.get(b.itemId) && !byId.get(b.itemId)!.archived);
  const waiting = board.members.filter((m) => m.status === 'pending').length;
  const visible = items.filter((i) => i.archived === showArchived && (!category || i.category === category) && matchesSearch(i, search));

  const done = (message: string) => {
    setDialog(null);
    onNotify(message, 'success');
    void load();
  };
  const run = async (work: () => Promise<unknown>, message: string) => {
    setIsBusy(true);
    try {
      await work();
      done(message);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not save. Please try again.', 'error');
    }
    setIsBusy(false);
  };

  // A USB or Bluetooth scanner types the code, then presses Enter.
  const onScan = () => {
    const match = findByCode(items, search);
    if (match) setDialog({ type: 'details', id: match.id });
    else if (/^\d{8,14}$/.test(search.trim())) setDialog({ type: 'item', barcode: search.trim() });
    else return;
    setSearch('');
  };

  const exportCsv = () => {
    const url = URL.createObjectURL(new Blob(['\ufeff', itemsCsv(items, suppliers)], { type: 'text/csv;charset=utf-8' }));
    const link = Object.assign(document.createElement('a'), { href: url, download: `inventory-${new Date().toISOString().slice(0, 10)}.csv` });
    link.click();
    URL.revokeObjectURL(url);
  };

  const itemRows = (list: InventoryItem[]) => (
    <TableContainer>
      <Table>
        <TableHead>
          <TableRow>
            {['Item', 'In stock', 'Status', 'Cost of one', 'Value', 'Kept in'].map((h) => <TableHeaderCell key={h}>{h}</TableHeaderCell>)}
          </TableRow>
        </TableHead>
        <TableBody>
          {list.map((i) => {
            const [tone, label] = STATE_BADGE[stockState(i)];
            return (
              <TableRow key={i.id}>
                <TableCell>
                  <button type="button" onClick={() => setDialog({ type: 'details', id: i.id })} className="text-left font-medium text-ink hover:text-brand hover:underline">{i.name}</button>
                  <span className="block text-[12px] text-ink-muted">{i.sku} · {i.category}</span>
                </TableCell>
                <TableCell className="num whitespace-nowrap"><strong className="font-semibold">{quantity(i.quantity)}</strong> {i.unit}</TableCell>
                <TableCell><Badge tone={i.archived ? 'neutral' : tone}>{i.archived ? 'Archived' : label}</Badge></TableCell>
                <TableCell className="num">{i.unitCost ? naira(i.unitCost) : <span className="text-ink-muted">Not set</span>}</TableCell>
                <TableCell className="num">{naira(i.quantity * i.unitCost)}</TableCell>
                <TableCell className="text-ink-secondary">{i.location || '–'}</TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </TableContainer>
  );

  const stats: { label: string; value: string; tab: Tab; alert?: boolean }[] = [
    { label: 'Items', value: String(active.length), tab: 'items' },
    { label: 'Money in stock', value: naira(stockValue(active)), tab: 'reports' },
    { label: 'Low or finished', value: String(toBuy.length), tab: 'buy', alert: toBuy.length > 0 },
    { label: 'Expiring in 30 days', value: String(expiring.length), tab: 'expiring', alert: expiring.length > 0 },
  ];

  const details = dialog?.type === 'details' ? byId.get(dialog.id) : undefined;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-2.5">
        <Button onClick={() => setDialog({ type: 'item' })}><Plus className="w-4 h-4" /> Add item</Button>
        <Button variant="secondary" disabled={!active.length} onClick={() => setDialog({ type: 'in' })}><ArrowDownToLine className="w-4 h-4" /> Stock in</Button>
        <Button variant="secondary" disabled={!active.length} onClick={() => setDialog({ type: 'out' })}><ArrowUpFromLine className="w-4 h-4" /> Stock out</Button>
        <Button variant="secondary" disabled={!active.length} onClick={() => setDialog({ type: 'count' })}><ClipboardCheck className="w-4 h-4" /> Count stock</Button>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {stats.map((s) => (
          <button key={s.label} type="button" onClick={() => setTab(s.tab)} className="text-left p-4 bg-surface border border-line rounded-card hover:border-line-strong transition-colors">
            <span className="block text-[13px] text-ink-muted">{s.label}</span>
            <span className={`block mt-1 text-[22px] font-semibold num ${s.alert ? 'text-status-warning' : 'text-ink'}`}>{s.value}</span>
          </button>
        ))}
      </div>

      <Tabs
        variant="underline"
        ariaLabel="Inventory"
        activeId={tab}
        onChange={(id) => setTab(id as Tab)}
        items={[
          { id: 'items', label: 'Items' },
          { id: 'buy', label: 'To buy', count: toBuy.length || undefined },
          { id: 'expiring', label: 'Expiring', count: expiring.length || undefined },
          { id: 'history', label: 'History' },
          { id: 'suppliers', label: 'Suppliers' },
          { id: 'reports', label: 'Reports' },
          ...(isLead ? [{ id: 'team', label: 'Team', count: waiting || undefined }] : []),
        ]}
      />

      {tab === 'items' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-[220px]">
              <ScanLine className="w-4 h-4 text-ink-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" strokeWidth={1.75} />
              <Input aria-label="Scan or search" placeholder="Scan a barcode or search" className="pl-10" value={search}
                onChange={(e) => setSearch(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && onScan()} />
            </div>
            <div className="w-full sm:w-52">
              <Select aria-label="Category" value={category} onChange={(e) => setCategory(e.target.value)}>
                <option value="">All categories</option>
                {categories.map((c) => <option key={c}>{c}</option>)}
              </Select>
            </div>
            {items.some((i) => i.archived) && (
              <Button variant="ghost" onClick={() => setShowArchived(!showArchived)}>{showArchived ? 'Show active' : 'Show archived'}</Button>
            )}
            <Button variant="ghost" disabled={!visible.length} onClick={() => printLabels(visible, 1)}><Printer className="w-4 h-4" /> Labels</Button>
            <Button variant="ghost" disabled={!items.length} onClick={exportCsv}><Download className="w-4 h-4" /> Excel</Button>
          </div>
          {visible.length > 0 ? itemRows(visible) : (
            <StatePanel
              title={items.length ? 'Nothing found' : 'No items yet'}
              description={items.length ? 'Try another word or category.' : 'Add your first item here, or scan it with the mobile app.'}
              action={!items.length && <Button onClick={() => setDialog({ type: 'item' })}>Add item</Button>}
            />
          )}
        </div>
      )}

      {tab === 'buy' && (toBuy.length ? (
        <div className="space-y-4">
          <p className="text-[14px] text-ink-secondary">These have dropped to your warning number, or are finished.</p>
          <TableContainer>
            <Table>
              <TableHead><TableRow>{['Item', 'In stock', 'Warn at', 'Usual supplier', ''].map((h) => <TableHeaderCell key={h}>{h}</TableHeaderCell>)}</TableRow></TableHead>
              <TableBody>
                {toBuy.map((i) => {
                  const [tone, label] = STATE_BADGE[stockState(i)];
                  return (
                    <TableRow key={i.id}>
                      <TableCell><span className="font-medium">{i.name}</span></TableCell>
                      <TableCell className="num whitespace-nowrap">{quantity(i.quantity)} {i.unit} <Badge tone={tone} className="ml-1.5">{label}</Badge></TableCell>
                      <TableCell className="num">{i.reorderLevel ? quantity(i.reorderLevel) : '–'}</TableCell>
                      <TableCell>{supplierName(i.supplierId) ?? '–'}</TableCell>
                      <TableCell className="text-right"><Button size="sm" variant="secondary" onClick={() => setDialog({ type: 'in', item: i })}>Stock in</Button></TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </TableContainer>
        </div>
      ) : <StatePanel tone="success" title="Nothing to buy" description="No item is low or finished." />)}

      {tab === 'expiring' && (expiring.length ? (
        <Card className="px-5 py-2">
          <ul className="divide-y divide-line">
            {expiring.map((b) => {
              const i = byId.get(b.itemId)!;
              const days = daysUntil(b.expiryDate);
              return (
                <li key={`${b.itemId}${b.expiryDate}`} className="py-3 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-[14px] font-medium text-ink">{i.name}</p>
                    <p className="text-[13px] text-ink-muted num">About {quantity(b.quantity)} {i.unit}, {date(b.expiryDate)}</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <Badge tone={days < 0 ? 'danger' : 'warning'}>{days < 0 ? 'Expired' : days === 0 ? 'Expires today' : `${days} ${days === 1 ? 'day' : 'days'} left`}</Badge>
                    <Button size="sm" variant="secondary" onClick={() => setDialog({ type: 'out', item: i })}>Take out</Button>
                  </div>
                </li>
              );
            })}
          </ul>
        </Card>
      ) : <StatePanel tone="success" title="Nothing is about to expire" description="Items with an expiry date appear here 30 days before." />)}

      {tab === 'history' && <Card className="px-5 py-2"><Movements key={version} /></Card>}

      {tab === 'suppliers' && (
        <div className="space-y-4">
          <Button variant="secondary" onClick={() => setDialog({ type: 'supplier' })}><Plus className="w-4 h-4" /> Add supplier</Button>
          {suppliers.length ? (
            <Card className="px-5 py-2">
              <ul className="divide-y divide-line">
                {suppliers.map((s) => (
                  <li key={s.id} className="py-3 flex items-center justify-between gap-3">
                    <div className="min-w-0 text-[14px]">
                      <p className="font-medium text-ink">{s.name} {s.archived && <Badge>Archived</Badge>}</p>
                      <p className="text-[13px] text-ink-muted">
                        {s.phone && <><a className="text-brand underline num" href={`tel:${s.phone}`}>{s.phone}</a> · </>}
                        {[s.address, `Items: ${active.filter((i) => i.supplierId === s.id).length}`].filter(Boolean).join(' · ')}
                      </p>
                    </div>
                    <Button size="sm" variant="ghost" onClick={() => setDialog({ type: 'supplier', supplier: s })}>Edit</Button>
                  </li>
                ))}
              </ul>
            </Card>
          ) : <StatePanel title="No suppliers yet" description="Add the people you buy from, so each purchase shows where it came from." />}
        </div>
      )}

      {tab === 'reports' && <Reports items={items} />}

      {tab === 'team' && isLead && (
        <Team members={board.members} isBusy={isBusy}
          onDecide={(m, status, role) => void run(() => setInventoryMember(m, status, role), status === 'approved' ? `${m.name} can use the inventory.` : `${m.name} has no access.`)} />
      )}

      {dialog?.type === 'item' && (
        <ItemDialog item={dialog.item} barcode={dialog.barcode} categories={categories} suppliers={suppliers} onClose={() => setDialog(null)} onSaved={done} />
      )}
      {(dialog?.type === 'in' || dialog?.type === 'out') && (
        <MoveDialog direction={dialog.type} start={dialog.item} items={items} suppliers={suppliers} onClose={() => setDialog(null)} onSaved={done} />
      )}
      {dialog?.type === 'count' && <CountDialog items={items} onClose={() => setDialog(null)} onSaved={done} />}
      {dialog?.type === 'supplier' && (
        <SupplierDialog supplier={dialog.supplier} isBusy={isBusy} onClose={() => setDialog(null)}
          onSave={(s) => void run(() => saveInventorySupplier(s), 'Supplier saved.')} />
      )}
      {details && (
        <Modal
          open
          onClose={() => setDialog(null)}
          title={details.name}
          subtitle={[details.sku, details.barcode && `Barcode ${details.barcode}`, details.category].filter(Boolean).join(' · ')}
          footer={
            <>
              <Button size="sm" variant="ghost" onClick={() => printLabels([details], 1)}><Printer className="w-4 h-4" /> Label</Button>
              {isLead && (
                <Button size="sm" variant="ghost" disabled={isBusy} onClick={() => void run(() => archiveInventoryItem(details.id, !details.archived), details.archived ? 'Item is back.' : 'Item archived.')}>
                  {details.archived ? 'Bring back' : 'Archive'}
                </Button>
              )}
              <Button size="sm" variant="secondary" onClick={() => setDialog({ type: 'item', item: details })}>Edit</Button>
              {!details.archived && (
                <>
                  <Button size="sm" variant="secondary" onClick={() => setDialog({ type: 'out', item: details })}>Stock out</Button>
                  <Button size="sm" onClick={() => setDialog({ type: 'in', item: details })}>Stock in</Button>
                </>
              )}
            </>
          }
        >
          <dl className="grid grid-cols-2 sm:grid-cols-3 gap-4 pb-4 border-b border-line text-[14px]">
            {[
              ['In stock', `${quantity(details.quantity)} ${details.unit}`],
              ['Cost of one', details.unitCost ? naira(details.unitCost) : 'Not set'],
              ['Value', naira(details.quantity * details.unitCost)],
              ['Warn at', details.reorderLevel ? quantity(details.reorderLevel) : 'Not set'],
              ['Kept in', details.location || 'Not set'],
              ['Supplier', supplierName(details.supplierId) ?? 'Not set'],
            ].map(([label, value]) => (
              <div key={label}><dt className="text-[13px] text-ink-muted">{label}</dt><dd className="font-medium text-ink num">{value}</dd></div>
            ))}
          </dl>
          {details.notes && <p className="pt-3 text-[14px] text-ink-secondary">{details.notes}</p>}
          <h3 className="pt-4 text-[15px] font-semibold text-ink">History</h3>
          <Movements itemId={details.id} key={`${details.id}${version}`} />
        </Modal>
      )}
    </div>
  );
};

const Team: React.FC<{
  members: InventoryMember[];
  isBusy: boolean;
  onDecide: (member: InventoryMember, status: 'approved' | 'blocked', role: InventoryRole) => void;
}> = ({ members, isBusy, onDecide }) => (
  <div className="space-y-4">
    <p className="text-[14px] text-ink-secondary">
      People who signed up in the mobile app. They only see this inventory, never your orders, customers or accounts. A lead can also approve people and archive items.
    </p>
    {members.length ? (
      <Card className="px-5 py-2">
        <ul className="divide-y divide-line">
          {members.map((m) => (
            <li key={m.userId} className="py-3 flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[14px] font-medium text-ink">
                  {m.name}{' '}
                  <Badge tone={m.status === 'approved' ? 'success' : m.status === 'pending' ? 'warning' : 'neutral'}>
                    {m.status === 'approved' ? 'Has access' : m.status === 'pending' ? 'Waiting for you' : 'No access'}
                  </Badge>
                </p>
                <p className="text-[13px] text-ink-muted break-all">{m.email} · {m.status === 'pending' ? 'asks to be ' : ''}{m.role === 'lead' ? 'Lead' : 'Shopper'}</p>
              </div>
              {m.isMe ? <span className="text-[13px] text-ink-muted">You</span> : (
                <div className="flex flex-wrap gap-2">
                  {m.status === 'approved' ? (
                    <>
                      <Button size="sm" variant="ghost" disabled={isBusy} onClick={() => onDecide(m, 'approved', m.role === 'lead' ? 'shopper' : 'lead')}>
                        Make {m.role === 'lead' ? 'shopper' : 'lead'}
                      </Button>
                      <Button size="sm" variant="secondary" disabled={isBusy} onClick={() => onDecide(m, 'blocked', m.role)}>Remove access</Button>
                    </>
                  ) : (
                    <>
                      {m.status === 'pending' && <Button size="sm" variant="ghost" disabled={isBusy} onClick={() => onDecide(m, 'blocked', m.role)}>Decline</Button>}
                      {m.role === 'lead' && <Button size="sm" variant="secondary" disabled={isBusy} onClick={() => onDecide(m, 'approved', 'shopper')}>Approve as shopper</Button>}
                      <Button size="sm" disabled={isBusy} onClick={() => onDecide(m, 'approved', m.role)}>Approve as {m.role}</Button>
                    </>
                  )}
                </div>
              )}
            </li>
          ))}
        </ul>
      </Card>
    ) : <StatePanel title="Nobody has signed up yet" description="When someone signs up in the mobile app, approve them here." />}
  </div>
);

const SupplierDialog: React.FC<{
  supplier?: InventorySupplier;
  isBusy: boolean;
  onClose: () => void;
  onSave: (supplier: Partial<InventorySupplier>) => void;
}> = ({ supplier, isBusy, onClose, onSave }) => {
  const [draft, setDraft] = useState<Partial<InventorySupplier>>(supplier ?? {});
  const field = (key: 'name' | 'phone' | 'address' | 'notes', label: string, max: number) => (
    <div>
      <FieldLabel htmlFor={`sup-${key}`}>{label}</FieldLabel>
      <Input id={`sup-${key}`} maxLength={max} type={key === 'phone' ? 'tel' : 'text'} value={draft[key] ?? ''} onChange={(e) => setDraft({ ...draft, [key]: e.target.value })} />
    </div>
  );
  return (
    <Modal
      open
      onClose={onClose}
      title={supplier ? 'Edit supplier' : 'Add supplier'}
      footer={
        <>
          {supplier && (
            <Button variant="ghost" className="mr-auto" disabled={isBusy} onClick={() => onSave({ ...supplier, archived: !supplier.archived })}>
              {supplier.archived ? 'Bring back' : 'Archive'}
            </Button>
          )}
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button disabled={isBusy || !draft.name?.trim()} onClick={() => onSave(draft)}>Save</Button>
        </>
      }
    >
      <div className="space-y-4">
        {field('name', 'Name', 120)}
        {field('phone', 'Phone', 40)}
        {field('address', 'Market or address', 200)}
        {field('notes', 'Notes', 500)}
      </div>
    </Modal>
  );
};
