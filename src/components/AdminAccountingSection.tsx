import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Download, RotateCcw } from 'lucide-react';
import type { OwnerFinance, ShopperAccount, ShopperOrderAccount } from '../types';
import {
  adjustOrderDues,
  fetchOwnerFinance,
  fetchShopperAccount,
  recordShopperPayout,
  saveShopperMarketCost,
  undoShopperPayout,
} from '../services/accountsService';
import { LOW_GAIN, accountsCsv, buildShoppingList, groupByArea, orderGain, sumAccounts } from '../lib/accounts';
import { formatDeliveryDate } from '../lib/abujaHours';
import { blockInvalidMoneyKeys, formatPositiveInputValue, sanitizeNairaInput } from '../lib/securityUtils';
import {
  Badge,
  Button,
  Card,
  FieldLabel,
  Input,
  Modal,
  Select,
  StatePanel,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableHeaderCell,
  TableRow,
} from './ui';

interface AdminAccountingSectionProps {
  /** The owner also sees money in, Paystack fees and their own gain. */
  isOwner: boolean;
  /** Changes whenever orders change, so the accounts reload. */
  refreshKey: string;
  onNotify: (message: string, tone?: 'success' | 'warning' | 'info' | 'error') => void;
}

const naira = (n: number) => (n < 0 ? `-₦${Math.abs(n).toLocaleString()}` : `₦${n.toLocaleString()}`);
const DAY = 86_400_000;

const matchesPeriod = (order: ShopperOrderAccount, period: string): boolean => {
  if (period === 'all') return true;
  if (period.startsWith('day:')) return order.deliveryDate === period.slice(4);
  const paid = order.paidAt ? new Date(order.paidAt).getTime() : 0;
  const now = new Date();
  if (period === 'month') return paid >= new Date(now.getFullYear(), now.getMonth(), 1).getTime();
  return paid >= now.getTime() - 7 * DAY;
};

const Line: React.FC<{ label: string; value: string; strong?: boolean; tone?: string }> = ({ label, value, strong, tone }) => (
  <div className={`flex justify-between gap-3 text-[14px] ${strong ? 'pt-3 border-t border-line' : ''}`}>
    <span className={strong ? 'font-semibold text-ink' : 'text-ink-secondary'}>{label}</span>
    <span className={`num ${strong ? 'text-[20px] font-semibold' : 'font-medium'} ${tone || 'text-ink'}`}>{value}</span>
  </div>
);

export const AdminAccountingSection: React.FC<AdminAccountingSectionProps> = ({ isOwner, refreshKey, onNotify }) => {
  const [account, setAccount] = useState<ShopperAccount | null>(null);
  const [finance, setFinance] = useState<OwnerFinance>({});
  const [error, setError] = useState('');
  const [period, setPeriod] = useState('all');
  const [isSending, setIsSending] = useState(false);
  const [reference, setReference] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [editing, setEditing] = useState<ShopperOrderAccount | null>(null);
  const [editFood, setEditFood] = useState(0);
  const [editDelivery, setEditDelivery] = useState(0);
  const [editMarket, setEditMarket] = useState(0);

  const load = useCallback(async () => {
    try {
      const [nextAccount, nextFinance] = await Promise.all([
        fetchShopperAccount(),
        isOwner ? fetchOwnerFinance() : Promise.resolve({}),
      ]);
      setAccount(nextAccount);
      setFinance(nextFinance);
      setError('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load the accounts.');
    }
  }, [isOwner]);

  useEffect(() => {
    void load();
  }, [load, refreshKey]);

  const orders = useMemo(() => (account?.orders || []).filter((o) => matchesPeriod(o, period)), [account, period]);
  const deliveryDays = useMemo(
    () => [...new Set((account?.orders || []).map((o) => o.deliveryDate).filter((d): d is string => Boolean(d)))].sort().reverse(),
    [account]
  );
  const unsent = useMemo(() => orders.filter((o) => !o.payoutId && o.foodDue + o.deliveryDue > 0), [orders]);
  const totals = sumAccounts(orders, finance);
  const due = sumAccounts(unsent, finance);
  const shoppingList = useMemo(() => buildShoppingList(orders), [orders]);
  const recorded = orders.filter((o) => o.marketCost !== null);
  const shopperProfit = recorded.reduce((sum, o) => sum + o.foodDue - (o.marketCost ?? 0), 0);

  const run = async (work: Promise<{ ok: boolean; error?: string }>, message: string) => {
    setIsSaving(true);
    const res = await work;
    setIsSaving(false);
    onNotify(res.ok ? message : res.error || 'Could not save. Please try again.', res.ok ? 'success' : 'error');
    if (res.ok) {
      setIsSending(false);
      setEditing(null);
      setReference('');
    }
    await load();
  };

  const openEditor = (order: ShopperOrderAccount) => {
    setEditing(order);
    setEditFood(order.foodDue);
    setEditDelivery(order.deliveryDue);
    setEditMarket(order.marketCost ?? 0);
  };

  const exportCsv = () => {
    const url = URL.createObjectURL(new Blob([accountsCsv(orders, isOwner ? finance : null)], { type: 'text/csv;charset=utf-8;' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `foodbasket-accounts-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  if (error && !account) {
    return (
      <StatePanel
        title="The accounts could not load"
        description={error}
        action={<Button onClick={() => void load()}>Try again</Button>}
      />
    );
  }
  if (!account) return <p className="text-[14px] text-ink-muted py-8">Loading accounts…</p>;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <p className="text-[14px] text-ink-secondary">Only paid orders are counted here.</p>
        <div className="flex flex-wrap gap-2">
          <Select aria-label="Choose a period" value={period} onChange={(e) => setPeriod(e.target.value)} className="sm:w-auto">
            <option value="all">All paid orders</option>
            <option value="week">Paid in the last 7 days</option>
            <option value="month">Paid this month</option>
            {deliveryDays.map((d) => (
              <option key={d} value={`day:${d}`}>
                Delivery: {formatDeliveryDate(d)}
              </option>
            ))}
          </Select>
          <Button variant="secondary" onClick={exportCsv} disabled={orders.length === 0}>
            <Download className="w-4 h-4" strokeWidth={1.75} />
            <span>Download</span>
          </Button>
        </div>
      </div>

      <div className={`grid grid-cols-1 gap-5 ${isOwner ? 'lg:grid-cols-2' : ''}`}>
        {isOwner && (
          <Card className="p-5 space-y-3">
            <h3 className="text-[16px] font-semibold text-ink">My account</h3>
            <Line label={`Money customers paid (${totals.orders} ${totals.orders === 1 ? 'order' : 'orders'})`} value={naira(totals.received)} />
            <Line label="Paystack fees" value={naira(-totals.paystackFees)} />
            <Line label="Food money for the shopper" value={naira(-totals.food)} />
            <Line label="Delivery money for the shopper" value={naira(-totals.delivery)} />
            <Line label="My gain" value={naira(totals.ownerGain)} strong tone={totals.ownerGain < 0 ? 'text-status-danger' : 'text-brand'} />
          </Card>
        )}

        <Card className="p-5 space-y-3">
          <h3 className="text-[16px] font-semibold text-ink">{isOwner ? "Shopper's account" : 'My account'}</h3>
          <Line label="Food for the bulk purchase" value={naira(totals.food)} />
          <Line label={`Delivery (${totals.orders} ${totals.orders === 1 ? 'order' : 'orders'})`} value={naira(totals.delivery)} />
          <Line label={isOwner ? 'Already sent' : 'Already received'} value={naira(totals.toShopper - due.toShopper)} />
          <Line label={isOwner ? 'Still to send' : 'Still to receive'} value={naira(due.toShopper)} strong />
          {recorded.length > 0 && (
            <p className="text-[13px] text-ink-muted num">
              Shopper's own profit on {recorded.length} recorded {recorded.length === 1 ? 'order' : 'orders'}: {naira(shopperProfit)}
            </p>
          )}
          {isOwner && unsent.length > 0 && (
            <Button className="w-full" onClick={() => setIsSending(true)}>
              Mark {naira(due.toShopper)} as sent
            </Button>
          )}
        </Card>
      </div>

      {totals.estimatedOrders > 0 && (
        <p className="p-3 rounded-control bg-status-warning-bg border border-status-warning-border text-[13px] text-ink">
          {totals.estimatedOrders} {totals.estimatedOrders === 1 ? 'order has' : 'orders have'} an estimated food amount because
          some items had no shopper price. {isOwner ? 'Press "Correct" on the order before you send the money.' : 'The owner will correct it.'}
        </p>
      )}

      {orders.length === 0 ? (
        <StatePanel title="No paid orders here yet" description="An order appears as soon as its payment is confirmed." />
      ) : (
        <>
          <TableContainer>
            <Table>
              <TableHead>
                <TableRow>
                  <TableHeaderCell>Order</TableHeaderCell>
                  <TableHeaderCell>Delivery day</TableHeaderCell>
                  {isOwner && <TableHeaderCell>Paid</TableHeaderCell>}
                  {isOwner && <TableHeaderCell>Fee</TableHeaderCell>}
                  <TableHeaderCell>Food</TableHeaderCell>
                  <TableHeaderCell>Delivery</TableHeaderCell>
                  {!isOwner && <TableHeaderCell>Total</TableHeaderCell>}
                  {isOwner && <TableHeaderCell>My gain</TableHeaderCell>}
                  <TableHeaderCell>Status</TableHeaderCell>
                  <TableHeaderCell>
                    <span className="sr-only">Actions</span>
                  </TableHeaderCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {orders.map((o) => {
                  const gain = orderGain(o, finance);
                  const isClosed = !o.payoutId && o.foodDue + o.deliveryDue === 0;
                  return (
                    <TableRow key={o.orderId}>
                      <TableCell>
                        <span className="font-medium text-ink num">{o.orderNumber}</span>
                        <span className="block text-[12px] text-ink-muted">{o.district}</span>
                      </TableCell>
                      <TableCell className="whitespace-nowrap">{formatDeliveryDate(o.deliveryDate, true) || '–'}</TableCell>
                      {isOwner && <TableCell className="num">{naira(finance[o.orderId]?.customerTotal ?? 0)}</TableCell>}
                      {isOwner && <TableCell className="num">{naira(finance[o.orderId]?.paymentFee ?? 0)}</TableCell>}
                      <TableCell className="num">
                        {naira(o.foodDue)}
                        {o.hasEstimates && <span className="block text-[12px] text-status-warning">Estimated</span>}
                      </TableCell>
                      <TableCell className="num">{naira(o.deliveryDue)}</TableCell>
                      {!isOwner && (
                        <TableCell className="num font-semibold text-ink">{naira(o.foodDue + o.deliveryDue)}</TableCell>
                      )}
                      {isOwner && (
                        <TableCell className={`num font-semibold ${gain < LOW_GAIN ? 'text-status-danger' : 'text-brand'}`}>{naira(gain)}</TableCell>
                      )}
                      <TableCell>
                        <Badge className="whitespace-nowrap" tone={o.payoutId ? 'success' : isClosed ? 'neutral' : 'warning'}>
                          {isClosed ? 'Refunded' : o.payoutId ? (isOwner ? 'Sent' : 'Received') : isOwner ? 'Not sent' : 'Waiting'}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        {!isClosed && (!isOwner || !o.payoutId) && (
                          <Button size="sm" variant="ghost" onClick={() => openEditor(o)}>
                            {isOwner ? 'Correct' : 'Record cost'}
                          </Button>
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </TableContainer>

          <Card className="p-5 space-y-3">
            <div>
              <h3 className="text-[16px] font-semibold text-ink">Shopping list</h3>
              <p className="text-[13px] text-ink-muted mt-0.5">
                Everything to buy for the orders shown above. Choose a delivery day at the top to see one day only.
              </p>
            </div>
            <ul className="divide-y divide-line text-[14px]">
              {shoppingList.map((l) => (
                <li key={l.key} className="py-2.5 flex justify-between gap-3">
                  <span className="text-ink">
                    <strong className="font-semibold num">{l.quantity} ×</strong> {l.name}{' '}
                    <span className="text-ink-muted">({l.variant})</span>
                  </span>
                  <span className="num text-ink-secondary shrink-0">{naira(l.total)}</span>
                </li>
              ))}
            </ul>
          </Card>

          <Card className="p-5 space-y-3">
            <h3 className="text-[16px] font-semibold text-ink">Deliveries by area</h3>
            <ul className="divide-y divide-line text-[14px]">
              {groupByArea(orders).map(([area, list]) => (
                <li key={area} className="py-2.5 flex flex-wrap justify-between gap-x-3 gap-y-1">
                  <span className="font-medium text-ink">
                    {area} <span className="font-normal text-ink-muted num">({list.length})</span>
                  </span>
                  <span className="text-ink-secondary num">{list.map((o) => o.orderNumber).join(', ')}</span>
                </li>
              ))}
            </ul>
          </Card>
        </>
      )}

      {account.payouts.length > 0 && (
        <Card className="p-5 space-y-3">
          <h3 className="text-[16px] font-semibold text-ink">{isOwner ? 'Money sent to the shopper' : 'Money received'}</h3>
          <ul className="divide-y divide-line text-[14px]">
            {account.payouts.map((p) => (
              <li key={p.id} className="py-2.5 flex flex-wrap items-center justify-between gap-3">
                <span>
                  <strong className="font-semibold text-ink num">{naira(p.food + p.delivery)}</strong>{' '}
                  <span className="text-ink-muted num">
                    food {naira(p.food)}, delivery {naira(p.delivery)}
                  </span>
                  <span className="block text-[12px] text-ink-muted">
                    {new Date(p.createdAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })} ·{' '}
                    {p.orders} {p.orders === 1 ? 'order' : 'orders'}
                    {p.reference ? ` · ${p.reference}` : ''}
                  </span>
                </span>
                {isOwner && (
                  <Button
                    size="sm"
                    variant="ghost"
                    disabled={isSaving}
                    onClick={() => {
                      if (window.confirm('Undo this record? The orders go back to "Not sent". No money moves.')) {
                        void run(undoShopperPayout(p.id), 'Record undone. Those orders are "Not sent" again.');
                      }
                    }}
                  >
                    <RotateCcw className="w-4 h-4" strokeWidth={1.75} />
                    <span>Undo</span>
                  </Button>
                )}
              </li>
            ))}
          </ul>
        </Card>
      )}

      <Modal open={isSending} onClose={() => setIsSending(false)} title="Mark as sent to the shopper" maxWidthClass="max-w-md">
        <div className="space-y-4">
          <p className="text-[14px] text-ink-secondary">
            Send the money from your own bank app first. This only records it, so the same orders are never paid twice.
          </p>
          <div className="space-y-2">
            <Line label="Food" value={naira(due.food)} />
            <Line label="Delivery" value={naira(due.delivery)} />
            <Line label={`Total (${due.orders} ${due.orders === 1 ? 'order' : 'orders'})`} value={naira(due.toShopper)} strong />
          </div>
          {due.estimatedOrders > 0 && (
            <p className="text-[13px] text-status-danger">
              {due.estimatedOrders} {due.estimatedOrders === 1 ? 'order is' : 'orders are'} still estimated. Correct{' '}
              {due.estimatedOrders === 1 ? 'it' : 'them'} first if you can.
            </p>
          )}
          <div>
            <FieldLabel htmlFor="payout-ref">Transfer reference (optional)</FieldLabel>
            <Input id="payout-ref" value={reference} maxLength={120} onChange={(e) => setReference(e.target.value)} />
          </div>
          <Button
            className="w-full"
            disabled={isSaving}
            onClick={() => void run(recordShopperPayout(unsent.map((o) => o.orderId), reference), `Recorded ${naira(due.toShopper)} as sent.`)}
          >
            {isSaving ? 'Saving…' : 'I have sent this money'}
          </Button>
        </div>
      </Modal>

      <Modal
        open={editing !== null}
        onClose={() => setEditing(null)}
        title={isOwner ? 'Correct this order' : 'Record what you spent'}
        subtitle={editing?.orderNumber}
        maxWidthClass="max-w-md"
      >
        {editing && (
          <div className="space-y-4">
            {isOwner ? (
              <>
                <div>
                  <FieldLabel htmlFor="edit-food">Food money for the shopper (₦)</FieldLabel>
                  <Input
                    id="edit-food"
                    inputMode="numeric"
                    value={formatPositiveInputValue(editFood)}
                    onKeyDown={blockInvalidMoneyKeys}
                    onChange={(e) => setEditFood(sanitizeNairaInput(e.target.value))}
                  />
                </div>
                <div>
                  <FieldLabel htmlFor="edit-delivery">Delivery money (₦)</FieldLabel>
                  <Input
                    id="edit-delivery"
                    inputMode="numeric"
                    value={formatPositiveInputValue(editDelivery)}
                    onKeyDown={blockInvalidMoneyKeys}
                    onChange={(e) => setEditDelivery(sanitizeNairaInput(e.target.value))}
                  />
                </div>
              </>
            ) : (
              <div>
                <FieldLabel htmlFor="edit-market">What you paid in the market (₦)</FieldLabel>
                <Input
                  id="edit-market"
                  inputMode="numeric"
                  value={formatPositiveInputValue(editMarket)}
                  onKeyDown={blockInvalidMoneyKeys}
                  onChange={(e) => setEditMarket(sanitizeNairaInput(e.target.value))}
                />
                {editMarket > 0 && (
                  <p className="text-[13px] text-ink-muted mt-2 num">Your profit: {naira(editing.foodDue - editMarket)}</p>
                )}
              </div>
            )}
            <Button
              className="w-full"
              disabled={isSaving}
              onClick={() =>
                void run(
                  isOwner
                    ? adjustOrderDues(editing.orderId, editFood, editDelivery)
                    : saveShopperMarketCost(editing.orderId, editMarket || null),
                  'Saved.'
                )
              }
            >
              {isSaving ? 'Saving…' : 'Save'}
            </Button>
          </div>
        )}
      </Modal>
    </div>
  );
};
