import React, { useMemo, useState } from 'react';
import type {
  DeliveryProvider,
  MarvabSettlementStatus,
  Order,
  OrderSourcingRecord,
  Product,
} from '../types';
import {
  DELIVERY_PROVIDERS,
  PRICING_TIERS,
  calculateOrderAccounting,
  calculateTieredPricing,
  generateAccountingCsv,
  type OrderAccountingBreakdown,
} from '../lib/pricingTiers';
import {
  blockInvalidMoneyKeys,
  formatPositiveInputValue,
  sanitizeNairaInput,
  sanitizePlainText,
} from '../lib/securityUtils';
import { Badge, Button, Card, Input, Select } from './ui';
import {
  Calculator,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Download,
  Edit3,
  Landmark,
  Receipt,
  Send,
  Truck,
  UserCheck,
  X,
} from 'lucide-react';

interface AdminAccountingSectionProps {
  orders: Order[];
  products: Product[];
  staffRole: 'lead' | 'shopper' | 'dispatcher';
  onUpdateOrderSourcing: (orderId: string, sourcing: Partial<OrderSourcingRecord>) => void;
  onNotify: (message: string, tone?: 'success' | 'warning' | 'info' | 'error') => void;
}

type DateRangeFilter = 'all' | 'today' | '7d' | '30d';
type SourceFilter = 'all' | 'catalogue' | 'custom_list';
type SettlementFilter = 'all' | 'unsettled' | 'transfer_logged' | 'settled';

export const AdminAccountingSection: React.FC<AdminAccountingSectionProps> = ({
  orders,
  products,
  staffRole,
  onUpdateOrderSourcing,
  onNotify,
}) => {
  const [dateRange, setDateRange] = useState<DateRangeFilter>('all');
  const [sourceFilter, setSourceFilter] = useState<SourceFilter>('all');
  const [settlementFilter, setSettlementFilter] = useState<SettlementFilter>('all');
  const [showTierCalculator, setShowTierCalculator] = useState(false);

  // Interactive 7-Tier Pricing Calculator state
  const [calcMarketCost, setCalcMarketCost] = useState<number>(2600);
  const [calcObmPrice, setCalcObmPrice] = useState<number>(3000);

  // Batch Transfer Modal (OBM -> Marvab Moniepoint transfer)
  const [isTransferModalOpen, setIsTransferModalOpen] = useState(false);
  const [transferRefInput, setTransferRefInput] = useState('');
  const [transferNoteInput, setTransferNoteInput] = useState('');

  // Quick Per-Order Accounting Editor Modal
  const [editingOrder, setEditingOrder] = useState<OrderAccountingBreakdown | null>(null);
  const [editMarketCost, setEditMarketCost] = useState<number>(0);
  const [editPackaging, setEditPackaging] = useState<number>(0);
  const [editObmSupplyTotal, setEditObmSupplyTotal] = useState<number>(0);
  const [editMarvabEarnings, setEditMarvabEarnings] = useState<number>(0);
  const [editDeliveryProvider, setEditDeliveryProvider] = useState<DeliveryProvider>('Bolt');
  const [editDriverPaid, setEditDriverPaid] = useState<number>(0);
  const [editSettlementStatus, setEditSettlementStatus] = useState<MarvabSettlementStatus>('unsettled');
  const [editSettlementRef, setEditSettlementRef] = useState<string>('');

  // Active (non-cancelled, non-refunded) orders feed the accounting ledger
  const validOrders = useMemo(
    () => orders.filter((o) => o.orderStatus !== 'cancelled' && o.orderStatus !== 'refunded'),
    [orders]
  );

  const allBreakdowns = useMemo(
    () => validOrders.map((o) => calculateOrderAccounting(o, products)),
    [validOrders, products]
  );

  const filteredRows = useMemo(() => {
    const now = Date.now();
    return allBreakdowns.filter((row) => {
      if (dateRange !== 'all') {
        const ts = new Date(row.createdAt).getTime();
        if (dateRange === 'today') {
          const todayStr = new Date().toDateString();
          if (new Date(row.createdAt).toDateString() !== todayStr) return false;
        } else if (dateRange === '7d' && now - ts > 7 * 24 * 60 * 60 * 1000) {
          return false;
        } else if (dateRange === '30d' && now - ts > 30 * 24 * 60 * 60 * 1000) {
          return false;
        }
      }
      if (sourceFilter === 'catalogue' && row.isCustomListOrder) return false;
      if (sourceFilter === 'custom_list' && !row.isCustomListOrder) return false;
      if (settlementFilter !== 'all' && row.marvabSettlementStatus !== settlementFilter) return false;
      return true;
    });
  }, [allBreakdowns, dateRange, sourceFilter, settlementFilter]);

  const totals = useMemo(() => {
    return filteredRows.reduce(
      (acc, r) => {
        acc.totalReceived += r.totalReceivedMoniepoint;
        acc.foodSubtotal += r.foodSubtotal;
        acc.marvabTotal += r.marvabEarnings;
        if (r.marvabSettlementStatus === 'settled') {
          acc.marvabSettled += r.marvabEarnings;
        } else if (r.marvabSettlementStatus === 'transfer_logged') {
          acc.marvabLogged += r.marvabEarnings;
        } else {
          acc.marvabUnsettled += r.marvabEarnings;
        }
        acc.obmMarketCapital += r.obmMarketCapital;
        acc.obmPackaging += r.obmPackagingCost;
        acc.obmEarnings += r.obmShopperEarnings;
        acc.obmTotalAccount += r.obmTotalAccount;
        acc.deliveryCollected += r.deliveryCollected;
        acc.deliveryDriverPaid += r.deliveryDriverPaid;
        return acc;
      },
      {
        totalReceived: 0,
        foodSubtotal: 0,
        marvabTotal: 0,
        marvabUnsettled: 0,
        marvabLogged: 0,
        marvabSettled: 0,
        obmMarketCapital: 0,
        obmPackaging: 0,
        obmEarnings: 0,
        obmTotalAccount: 0,
        deliveryCollected: 0,
        deliveryDriverPaid: 0,
      }
    );
  }, [filteredRows]);

  const unsettledOrders = useMemo(
    () => allBreakdowns.filter((r) => r.marvabSettlementStatus === 'unsettled' && r.marvabEarnings > 0),
    [allBreakdowns]
  );
  const transferLoggedOrders = useMemo(
    () => allBreakdowns.filter((r) => r.marvabSettlementStatus === 'transfer_logged' && r.marvabEarnings > 0),
    [allBreakdowns]
  );

  const totalPendingToMarvab = useMemo(
    () => unsettledOrders.reduce((sum, r) => sum + r.marvabEarnings, 0),
    [unsettledOrders]
  );
  const totalAwaitingLeadConfirm = useMemo(
    () => transferLoggedOrders.reduce((sum, r) => sum + r.marvabEarnings, 0),
    [transferLoggedOrders]
  );

  const calcPreview = useMemo(
    () => calculateTieredPricing(calcObmPrice, calcMarketCost),
    [calcObmPrice, calcMarketCost]
  );

  const openOrderEditor = (row: OrderAccountingBreakdown) => {
    setEditingOrder(row);
    setEditMarketCost(row.obmMarketCapital);
    setEditPackaging(row.obmPackagingCost);
    setEditObmSupplyTotal(row.obmSupplyTotal);
    setEditMarvabEarnings(row.marvabEarnings);
    setEditDeliveryProvider(row.deliveryProvider);
    setEditDriverPaid(row.deliveryDriverPaid);
    setEditSettlementStatus(row.marvabSettlementStatus);
    setEditSettlementRef(row.marvabSettlementRef || '');
  };

  const handleSaveOrderAccounting = () => {
    if (!editingOrder) return;
    const foodTotal = editingOrder.foodSubtotal;
    const safeMarvab = Math.max(0, Math.min(foodTotal, Math.round(editMarvabEarnings)));
    const safeObmSupply = Math.max(0, Math.round(editObmSupplyTotal));
    const safeMarket = Math.max(0, Math.round(editMarketCost));
    const safePack = Math.max(0, Math.round(editPackaging));
    const obmNet = safeObmSupply - safeMarket - safePack;

    onUpdateOrderSourcing(editingOrder.orderId, {
      shopperName: 'OBM Foods',
      actualMarketTotalCost: safeMarket,
      packagingCost: safePack,
      obmSupplyTotal: safeObmSupply,
      obmEarnings: obmNet,
      marvabEarnings: safeMarvab,
      deliveryProvider: editDeliveryProvider,
      riderDeliveryFeePaid: Math.max(0, Math.round(editDriverPaid)),
      customerDeliveryFeeCollected: editingOrder.deliveryCollected,
      marvabSettlementStatus: editSettlementStatus,
      marvabSettlementRef: sanitizePlainText(editSettlementRef, 120) || undefined,
      marvabSettledAt:
        editSettlementStatus === 'settled'
          ? editingOrder.marvabSettledAt || new Date().toISOString()
          : undefined,
    });
    setEditingOrder(null);
  };

  const handleBatchLogTransfer = () => {
    if (unsettledOrders.length === 0) return;
    const cleanRef = sanitizePlainText(transferRefInput, 120);
    const cleanNote = sanitizePlainText(transferNoteInput, 400);
    if (cleanRef.length < 3) {
      onNotify('Enter a valid Moniepoint transfer reference (at least 3 characters).', 'warning');
      return;
    }

    const nextStatus: MarvabSettlementStatus = staffRole === 'lead' ? 'settled' : 'transfer_logged';
    const nowIso = new Date().toISOString();

    for (const row of unsettledOrders) {
      onUpdateOrderSourcing(row.orderId, {
        shopperName: 'OBM Foods',
        actualMarketTotalCost: row.obmMarketCapital,
        packagingCost: row.obmPackagingCost,
        obmSupplyTotal: row.obmSupplyTotal,
        obmEarnings: row.obmShopperEarnings,
        marvabEarnings: row.marvabEarnings,
        deliveryProvider: row.deliveryProvider,
        riderDeliveryFeePaid: row.deliveryDriverPaid,
        customerDeliveryFeeCollected: row.deliveryCollected,
        marvabSettlementStatus: nextStatus,
        marvabSettlementRef: cleanRef,
        marvabSettledAt: nextStatus === 'settled' ? nowIso : undefined,
        internalStaffNotes: cleanNote || undefined,
      });
    }

    onNotify(
      nextStatus === 'settled'
        ? `Confirmed ₦${totalPendingToMarvab.toLocaleString()} settled across ${unsettledOrders.length} orders (Ref: ${cleanRef}).`
        : `Logged Moniepoint transfer of ₦${totalPendingToMarvab.toLocaleString()} across ${unsettledOrders.length} orders for Marvab Lead confirmation.`,
      'success'
    );
    setTransferRefInput('');
    setTransferNoteInput('');
    setIsTransferModalOpen(false);
  };

  const handleConfirmLoggedTransfers = () => {
    if (transferLoggedOrders.length === 0) return;
    const nowIso = new Date().toISOString();
    for (const row of transferLoggedOrders) {
      onUpdateOrderSourcing(row.orderId, {
        marvabSettlementStatus: 'settled',
        marvabSettledAt: nowIso,
      });
    }
    onNotify(
      `Confirmed ₦${totalAwaitingLeadConfirm.toLocaleString()} received in Marvab Technology account (${transferLoggedOrders.length} orders).`,
      'success'
    );
  };

  const handleExportCsv = () => {
    const csv = generateAccountingCsv(filteredRows);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `foodbasket-accounting-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    onNotify(`Exported ${filteredRows.length} order accounting records to CSV.`, 'success');
  };

  return (
    <div className="space-y-6">
      {/* Header & Actions */}
      <Card className="p-5 sm:p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-[20px] font-semibold text-ink tracking-[-0.02em]">
                Marvab &amp; OBM Foods Accounting
              </h2>
              <Badge tone="brand">Moniepoint Open Ledger</Badge>
              <Badge tone="neutral">
                Viewing as: {staffRole === 'lead' ? 'Marvab Technology (Lead)' : 'OBM Foods (Shopper)'}
              </Badge>
            </div>
            <p className="text-[13px] text-ink-secondary leading-[1.5]">
              Every customer payment into OBM&apos;s Moniepoint account is cleanly split into{' '}
              <strong className="font-semibold text-ink">Marvab Technology Earnings</strong>,{' '}
              <strong className="font-semibold text-ink">OBM Foods Shopper Account</strong>, and{' '}
              <strong className="font-semibold text-ink">Stand-Alone Delivery (Bolt / inDrive / Rider)</strong>.
              Delivery money is never added to OBM&apos;s or Marvab&apos;s earnings.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setShowTierCalculator((prev) => !prev)}
            >
              <Calculator className="w-4 h-4" strokeWidth={1.75} />
              <span>7-Tier Calculator</span>
              {showTierCalculator ? (
                <ChevronUp className="w-3.5 h-3.5" strokeWidth={1.75} />
              ) : (
                <ChevronDown className="w-3.5 h-3.5" strokeWidth={1.75} />
              )}
            </Button>
            <Button variant="secondary" size="sm" onClick={handleExportCsv}>
              <Download className="w-4 h-4" strokeWidth={1.75} />
              <span>Export CSV</span>
            </Button>
          </div>
        </div>

        {/* 4 Independent Financial Summary Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {/* Card 1: Total Received in OBM Moniepoint */}
          <div className="p-4 rounded-card bg-subtle border border-line space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold text-ink-muted uppercase tracking-[0.06em]">
                Total in Moniepoint
              </span>
              <Landmark className="w-4 h-4 text-ink-muted" strokeWidth={1.75} />
            </div>
            <p className="text-[24px] font-semibold text-ink num tracking-[-0.02em]">
              ₦{totals.totalReceived.toLocaleString()}
            </p>
            <p className="text-[12px] text-ink-secondary num">
              Foodstuffs: ₦{totals.foodSubtotal.toLocaleString()} + Delivery: ₦{totals.deliveryCollected.toLocaleString()}
            </p>
          </div>

          {/* Card 2: Marvab Technology Earnings (To Transfer) */}
          <div className="p-4 rounded-card bg-brand-soft/60 border border-brand/25 space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold text-brand uppercase tracking-[0.06em]">
                Marvab Technology Earning
              </span>
              <Receipt className="w-4 h-4 text-brand" strokeWidth={1.75} />
            </div>
            <p className="text-[24px] font-semibold text-ink num tracking-[-0.02em]">
              ₦{totals.marvabTotal.toLocaleString()}
            </p>
            <p className="text-[12px] text-ink-secondary num">
              Pending Transfer: <strong className="font-semibold text-ink">₦{(totals.marvabUnsettled + totals.marvabLogged).toLocaleString()}</strong> &middot; Settled: ₦{totals.marvabSettled.toLocaleString()}
            </p>
          </div>

          {/* Card 3: OBM Foods (Shopper Account — Delivery Excluded) */}
          <div className="p-4 rounded-card bg-surface border border-line space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold text-ink-muted uppercase tracking-[0.06em]">
                OBM Foods (Shopper Earning)
              </span>
              <UserCheck className="w-4 h-4 text-ink-muted" strokeWidth={1.75} />
            </div>
            <p className="text-[24px] font-semibold text-ink num tracking-[-0.02em]">
              ₦{totals.obmEarnings.toLocaleString()}
            </p>
            <p className="text-[12px] text-ink-secondary num">
              Market Capital: ₦{totals.obmMarketCapital.toLocaleString()}
              {totals.obmPackaging > 0 ? ` · Pack: ₦${totals.obmPackaging.toLocaleString()}` : ''} (Excl. Delivery)
            </p>
          </div>

          {/* Card 4: Stand-Alone Delivery Record (Bolt / inDrive / Rider) */}
          <div className="p-4 rounded-card bg-surface border border-line space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold text-ink-muted uppercase tracking-[0.06em]">
                Stand-Alone Delivery
              </span>
              <Truck className="w-4 h-4 text-ink-muted" strokeWidth={1.75} />
            </div>
            <p className="text-[24px] font-semibold text-ink num tracking-[-0.02em]">
              ₦{totals.deliveryCollected.toLocaleString()}
            </p>
            <p className="text-[12px] text-ink-secondary num">
              Paid to Bolt / inDrive / Riders: ₦{totals.deliveryDriverPaid.toLocaleString()} &middot; Pass-through only
            </p>
            <p className="text-[11px] text-ink-muted">
              New orders: customers pay the rider directly on arrival, so delivery is ₦0 here.
            </p>
          </div>
        </div>

        {/* Live Transfer / Settlement Action Strip (OBM -> Marvab) */}
        <div className="p-4 rounded-card bg-subtle border border-line flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="text-[13px] font-semibold text-ink">
              Transfer Due from OBM Foods (Moniepoint) &rarr; Marvab Technology
            </p>
            <p className="text-[13px] text-ink-secondary num">
              Unsettled Balance:{' '}
              <strong className="font-semibold text-ink">
                ₦{totalPendingToMarvab.toLocaleString()}
              </strong>{' '}
              ({unsettledOrders.length} {unsettledOrders.length === 1 ? 'order' : 'orders'})
              {totalAwaitingLeadConfirm > 0 && (
                <>
                  {' '}
                  &middot; Awaiting Lead Confirmation:{' '}
                  <strong className="font-semibold text-status-warning">
                    ₦{totalAwaitingLeadConfirm.toLocaleString()}
                  </strong>{' '}
                  ({transferLoggedOrders.length})
                </>
              )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {totalPendingToMarvab > 0 && (
              <Button
                variant="primary"
                size="sm"
                onClick={() => setIsTransferModalOpen(true)}
              >
                <Send className="w-3.5 h-3.5" strokeWidth={1.75} />
                <span>
                  {staffRole === 'lead'
                    ? `Mark ₦${totalPendingToMarvab.toLocaleString()} Settled`
                    : `Log Transfer (₦${totalPendingToMarvab.toLocaleString()})`}
                </span>
              </Button>
            )}
            {staffRole === 'lead' && totalAwaitingLeadConfirm > 0 && (
              <Button
                variant="secondary"
                size="sm"
                onClick={handleConfirmLoggedTransfers}
              >
                <CheckCircle2 className="w-3.5 h-3.5 text-status-success" strokeWidth={1.75} />
                <span>Confirm Received (₦{totalAwaitingLeadConfirm.toLocaleString()})</span>
              </Button>
            )}
            {totalPendingToMarvab === 0 && totalAwaitingLeadConfirm === 0 && (
              <Badge tone="success">All Marvab Transfers Settled</Badge>
            )}
          </div>
        </div>
      </Card>

      {/* Collapsible Interactive 7-Tier Pricing Calculator & Schedule */}
      {showTierCalculator && (
        <Card className="p-5 sm:p-6 space-y-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h3 className="text-[16px] font-semibold text-ink">
                7-Tier Auto-Pricing Schedule (₦1 &rarr; ₦500,000+)
              </h3>
              <p className="text-[13px] text-ink-secondary mt-0.5">
                Used automatically when OBM enters supply prices on Catalogue Products and Custom Shopping Lists.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowTierCalculator(false)}
              className="p-1.5 rounded-control text-ink-muted hover:text-ink hover:bg-subtle"
              aria-label="Close calculator"
            >
              <X className="w-4 h-4" strokeWidth={1.75} />
            </button>
          </div>

          {/* Live Test Calculator */}
          <div className="p-4 rounded-card bg-subtle border border-line grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
            <div className="md:col-span-3">
              <label className="block text-[12px] font-medium text-ink-secondary mb-1">
                Market Stall Cost (₦)
              </label>
              <Input
                type="text"
                inputMode="numeric"
                placeholder="e.g. 2600"
                value={formatPositiveInputValue(calcMarketCost)}
                onKeyDown={blockInvalidMoneyKeys}
                onChange={(e) => setCalcMarketCost(sanitizeNairaInput(e.target.value))}
              />
            </div>
            <div className="md:col-span-3">
              <label className="block text-[12px] font-medium text-ink-secondary mb-1">
                OBM Shopper Price (₦)
              </label>
              <Input
                type="text"
                inputMode="numeric"
                placeholder="e.g. 3000"
                value={formatPositiveInputValue(calcObmPrice)}
                onKeyDown={blockInvalidMoneyKeys}
                onChange={(e) => setCalcObmPrice(sanitizeNairaInput(e.target.value))}
              />
            </div>
            <div className="md:col-span-6 grid grid-cols-3 gap-3 bg-surface p-3 rounded-control border border-line">
              <div>
                <span className="block text-[11px] text-ink-muted">OBM Earning</span>
                <span className="text-[15px] font-semibold text-ink num">
                  ₦{calcPreview.obmGain.toLocaleString()}
                </span>
              </div>
              <div>
                <span className="block text-[11px] text-ink-muted">
                  Marvab ({calcPreview.tier.percent}%)
                </span>
                <span className="text-[15px] font-semibold text-brand num">
                  +₦{calcPreview.marvabMarkup.toLocaleString()}
                </span>
              </div>
              <div>
                <span className="block text-[11px] text-ink-muted">Buyer Pays</span>
                <span className="text-[15px] font-semibold text-ink num">
                  ₦{calcPreview.customerPrice.toLocaleString()}
                </span>
              </div>
            </div>
          </div>

          {/* 7-Tier Reference Table */}
          <div className="border border-line rounded-card overflow-x-auto">
            <table className="w-full text-left border-collapse text-[13px]">
              <thead>
                <tr className="bg-subtle text-ink-secondary border-b border-line">
                  <th className="py-2.5 px-3 font-semibold">Tier</th>
                  <th className="py-2.5 px-3 font-semibold">OBM Supply Price Range</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Marvab %</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Min Floor</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Example Buyer Price</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {PRICING_TIERS.map((t) => {
                  const sampleObm = t.maxPrice ? t.maxPrice : 300000;
                  const sample = calculateTieredPricing(sampleObm);
                  return (
                    <tr key={t.id} className="hover:bg-subtle/50">
                      <td className="py-2.5 px-3 font-medium text-ink">{t.name}</td>
                      <td className="py-2.5 px-3 text-ink-secondary num">
                        ₦{t.minPrice.toLocaleString()} &ndash;{' '}
                        {t.maxPrice ? `₦${t.maxPrice.toLocaleString()}` : 'Upward'}
                      </td>
                      <td className="py-2.5 px-3 text-right font-semibold text-brand num">
                        {t.percent}%
                      </td>
                      <td className="py-2.5 px-3 text-right text-ink-secondary num">
                        ₦{t.floorAmount.toLocaleString()}
                      </td>
                      <td className="py-2.5 px-3 text-right text-ink num">
                        ₦{sampleObm.toLocaleString()} &rarr;{' '}
                        <strong>₦{sample.customerPrice.toLocaleString()}</strong> (+₦
                        {sample.marvabMarkup.toLocaleString()})
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Order-by-Order 3-Bucket Ledger Table */}
      <Card className="p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-[16px] font-semibold text-ink">
              Order-by-Order Accounting Ledger ({filteredRows.length})
            </h3>
            <p className="text-[12px] text-ink-muted">
              Reconciliation check: Marvab + OBM (Cost &amp; Earning) + Stand-Alone Delivery = Exact Moniepoint Total.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 shrink-0">
            <Select
              value={dateRange}
              onChange={(e) => setDateRange(e.target.value as DateRangeFilter)}
              className="min-w-[125px] h-9 text-[13px]"
              aria-label="Filter by date range"
            >
              <option value="all">All Dates</option>
              <option value="today">Today</option>
              <option value="7d">Last 7 Days</option>
              <option value="30d">Last 30 Days</option>
            </Select>
            <Select
              value={sourceFilter}
              onChange={(e) => setSourceFilter(e.target.value as SourceFilter)}
              className="min-w-[130px] h-9 text-[13px]"
              aria-label="Filter by order source"
            >
              <option value="all">All Sources</option>
              <option value="catalogue">Catalogue Only</option>
              <option value="custom_list">Custom Lists</option>
            </Select>
            <Select
              value={settlementFilter}
              onChange={(e) => setSettlementFilter(e.target.value as SettlementFilter)}
              className="min-w-[140px] h-9 text-[13px]"
              aria-label="Filter by transfer status"
            >
              <option value="all">All Transfers</option>
              <option value="unsettled">Pending Transfer</option>
              <option value="transfer_logged">Transfer Logged</option>
              <option value="settled">Settled</option>
            </Select>
          </div>
        </div>

        {filteredRows.length === 0 ? (
          <div className="p-8 text-center rounded-card bg-subtle border border-line text-[14px] text-ink-secondary">
            No orders match the selected accounting filter.
          </div>
        ) : (
          <div className="border border-line rounded-card overflow-x-auto">
            <table className="w-full text-left border-collapse text-[13px]">
              <thead>
                <tr className="bg-subtle text-ink-secondary border-b border-line">
                  <th className="py-3 px-3 font-semibold whitespace-nowrap">Order</th>
                  <th className="py-3 px-3 font-semibold text-right whitespace-nowrap">
                    Total (Moniepoint)
                  </th>
                  <th className="py-3 px-3 font-semibold text-right whitespace-nowrap">
                    OBM Cost
                  </th>
                  <th className="py-3 px-3 font-semibold text-right whitespace-nowrap">
                    OBM Earning
                  </th>
                  <th className="py-3 px-3 font-semibold text-right whitespace-nowrap">
                    Marvab Earning
                  </th>
                  <th className="py-3 px-3 font-semibold text-right whitespace-nowrap">
                    Stand-Alone Delivery
                  </th>
                  <th className="py-3 px-3 font-semibold whitespace-nowrap">Transfer Status</th>
                  <th className="py-3 px-3 font-semibold text-right whitespace-nowrap">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {filteredRows.map((row) => (
                  <tr key={row.orderId} className="hover:bg-subtle/40 transition-colors">
                    <td className="py-3 px-3 whitespace-nowrap">
                      <p className="font-semibold text-ink font-mono text-[12px]">
                        {row.orderNumber}
                      </p>
                      <p className="text-[11px] text-ink-muted">
                        {row.customerName} &middot; {row.isCustomListOrder ? 'Custom List' : 'Catalogue'}
                      </p>
                    </td>
                    <td className="py-3 px-3 text-right font-semibold text-ink num whitespace-nowrap">
                      ₦{row.totalReceivedMoniepoint.toLocaleString()}
                      <span className="block text-[11px] font-normal text-ink-muted">
                        Food: ₦{row.foodSubtotal.toLocaleString()}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-right text-ink-secondary num whitespace-nowrap">
                      ₦{row.obmMarketCapital.toLocaleString()}
                      {row.obmPackagingCost > 0 && (
                        <span className="block text-[11px] text-ink-muted">
                          +₦{row.obmPackagingCost.toLocaleString()} pack
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-3 text-right font-semibold text-ink num whitespace-nowrap">
                      ₦{row.obmShopperEarnings.toLocaleString()}
                    </td>
                    <td className="py-3 px-3 text-right font-semibold text-brand num whitespace-nowrap">
                      ₦{row.marvabEarnings.toLocaleString()}
                    </td>
                    <td className="py-3 px-3 text-right text-ink-secondary num whitespace-nowrap">
                      <span className="font-medium text-ink">
                        ₦{row.deliveryCollected.toLocaleString()}
                      </span>
                      <span className="block text-[11px] text-ink-muted">
                        {row.deliveryProvider} &middot; Paid: ₦{row.deliveryDriverPaid.toLocaleString()}
                      </span>
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      {row.marvabSettlementStatus === 'settled' ? (
                        <div>
                          <Badge tone="success">Settled</Badge>
                          {row.marvabSettlementRef && (
                            <span className="block text-[10px] text-ink-muted font-mono mt-0.5">
                              {row.marvabSettlementRef}
                            </span>
                          )}
                        </div>
                      ) : row.marvabSettlementStatus === 'transfer_logged' ? (
                        <div>
                          <Badge tone="warning">Transfer Logged</Badge>
                          {row.marvabSettlementRef && (
                            <span className="block text-[10px] text-ink-muted font-mono mt-0.5">
                              {row.marvabSettlementRef}
                            </span>
                          )}
                        </div>
                      ) : (
                        <Badge tone="neutral">Pending Transfer</Badge>
                      )}
                    </td>
                    <td className="py-3 px-3 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => openOrderEditor(row)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-control border border-line bg-surface hover:bg-subtle text-[12px] font-medium text-ink transition-colors"
                      >
                        <Edit3 className="w-3.5 h-3.5 text-ink-muted" strokeWidth={1.75} />
                        <span>Adjust</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Batch Transfer Settlement Modal */}
      {isTransferModalOpen && (
        <div className="fixed inset-0 z-[60] bg-ink/45 flex items-center justify-center p-4">
          <div className="bg-surface rounded-card border border-line shadow-elevated w-full max-w-md p-6 space-y-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-[18px] font-semibold text-ink">
                  {staffRole === 'lead'
                    ? 'Confirm Marvab Settlement'
                    : 'Log Moniepoint Transfer to Marvab'}
                </h3>
                <p className="text-[13px] text-ink-secondary mt-1">
                  Settling {unsettledOrders.length}{' '}
                  {unsettledOrders.length === 1 ? 'order' : 'orders'} totaling{' '}
                  <strong className="font-semibold text-ink num">
                    ₦{totalPendingToMarvab.toLocaleString()}
                  </strong>
                  .
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsTransferModalOpen(false)}
                className="p-1.5 rounded-control text-ink-muted hover:text-ink hover:bg-subtle"
              >
                <X className="w-4 h-4" strokeWidth={1.75} />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-[13px] font-medium text-ink mb-1">
                  Moniepoint Transfer Reference *
                </label>
                <Input
                  type="text"
                  placeholder="e.g. MNFY-20261216-94821"
                  value={transferRefInput}
                  onChange={(e) => setTransferRefInput(e.target.value)}
                />
              </div>
              <div>
                <label className="block text-[13px] font-medium text-ink mb-1">
                  Note (Optional)
                </label>
                <Input
                  type="text"
                  placeholder="e.g. Friday evening transfer from OBM Moniepoint"
                  value={transferNoteInput}
                  onChange={(e) => setTransferNoteInput(e.target.value)}
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-line">
              <Button variant="secondary" size="md" onClick={() => setIsTransferModalOpen(false)}>
                Cancel
              </Button>
              <Button variant="primary" size="md" onClick={handleBatchLogTransfer}>
                {staffRole === 'lead' ? 'Confirm Settled' : 'Log Transfer'}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Per-Order Accounting Adjustment Modal */}
      {editingOrder && (
        <div className="fixed inset-0 z-[60] bg-ink/45 flex items-center justify-center p-4">
          <div className="bg-surface rounded-card border border-line shadow-elevated w-full max-w-lg max-h-[90vh] overflow-y-auto p-6 space-y-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-[18px] font-semibold text-ink">
                  Adjust Accounting: {editingOrder.orderNumber}
                </h3>
                <p className="text-[13px] text-ink-secondary mt-0.5 num">
                  Total in Moniepoint: ₦{editingOrder.totalReceivedMoniepoint.toLocaleString()} (Food: ₦
                  {editingOrder.foodSubtotal.toLocaleString()} + Delivery: ₦
                  {editingOrder.deliveryCollected.toLocaleString()})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingOrder(null)}
                className="p-1.5 rounded-control text-ink-muted hover:text-ink hover:bg-subtle"
              >
                <X className="w-4 h-4" strokeWidth={1.75} />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-[12px] font-medium text-ink-secondary mb-1">
                  OBM Market Stall Cost (₦)
                </label>
                <Input
                  type="text"
                  inputMode="numeric"
                  placeholder="Enter amount"
                  value={formatPositiveInputValue(editMarketCost)}
                  onKeyDown={blockInvalidMoneyKeys}
                  onChange={(e) => setEditMarketCost(sanitizeNairaInput(e.target.value))}
                />
              </div>
              <div>
                <label className="block text-[12px] font-medium text-ink-secondary mb-1">
                  Packaging Cost (₦)
                </label>
                <Input
                  type="text"
                  inputMode="numeric"
                  placeholder="Optional"
                  value={formatPositiveInputValue(editPackaging)}
                  onKeyDown={blockInvalidMoneyKeys}
                  onChange={(e) => setEditPackaging(sanitizeNairaInput(e.target.value))}
                />
              </div>
              <div>
                <label className="block text-[12px] font-medium text-ink-secondary mb-1">
                  OBM Supply Total (₦)
                </label>
                <Input
                  type="text"
                  inputMode="numeric"
                  placeholder="Enter amount"
                  value={formatPositiveInputValue(editObmSupplyTotal)}
                  onKeyDown={blockInvalidMoneyKeys}
                  onChange={(e) => {
                    const nextObm = sanitizeNairaInput(e.target.value, editingOrder.foodSubtotal);
                    setEditObmSupplyTotal(nextObm);
                    setEditMarvabEarnings(Math.max(0, editingOrder.foodSubtotal - nextObm));
                  }}
                />
              </div>
              <div>
                <label className="block text-[12px] font-medium text-ink-secondary mb-1">
                  Marvab Earning (₦)
                </label>
                <Input
                  type="text"
                  inputMode="numeric"
                  placeholder="Enter amount"
                  value={formatPositiveInputValue(editMarvabEarnings)}
                  onKeyDown={blockInvalidMoneyKeys}
                  onChange={(e) => {
                    const nextMarvab = sanitizeNairaInput(e.target.value, editingOrder.foodSubtotal);
                    setEditMarvabEarnings(nextMarvab);
                    setEditObmSupplyTotal(Math.max(0, editingOrder.foodSubtotal - nextMarvab));
                  }}
                />
              </div>
            </div>

            {/* Stand-Alone Delivery Section */}
            <div className="p-4 rounded-card bg-subtle border border-line space-y-3">
              <p className="text-[12px] font-semibold text-ink uppercase tracking-[0.05em]">
                Stand-Alone Delivery Record (Not Added to OBM or Marvab Earnings)
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[12px] font-medium text-ink-secondary mb-1">
                    Logistics Provider
                  </label>
                  <Select
                    value={editDeliveryProvider}
                    onChange={(e) => setEditDeliveryProvider(e.target.value as DeliveryProvider)}
                  >
                    {DELIVERY_PROVIDERS.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </Select>
                </div>
                <div>
                  <label className="block text-[12px] font-medium text-ink-secondary mb-1">
                    Actual Driver Fare Paid (₦)
                  </label>
                  <Input
                    type="text"
                    inputMode="numeric"
                    placeholder="Enter driver fare"
                    value={formatPositiveInputValue(editDriverPaid)}
                    onKeyDown={blockInvalidMoneyKeys}
                    onChange={(e) => setEditDriverPaid(sanitizeNairaInput(e.target.value))}
                  />
                </div>
              </div>
            </div>

            {/* Settlement Status */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[12px] font-medium text-ink-secondary mb-1">
                  Marvab Transfer Status
                </label>
                <Select
                  value={editSettlementStatus}
                  onChange={(e) => setEditSettlementStatus(e.target.value as MarvabSettlementStatus)}
                >
                  <option value="unsettled">Pending Transfer</option>
                  <option value="transfer_logged">Transfer Logged (OBM Sent)</option>
                  <option value="settled">Settled (Confirmed by Marvab)</option>
                </Select>
              </div>
              <div>
                <label className="block text-[12px] font-medium text-ink-secondary mb-1">
                  Moniepoint Transfer Ref
                </label>
                <Input
                  type="text"
                  placeholder="Optional ref..."
                  value={editSettlementRef}
                  onChange={(e) => setEditSettlementRef(e.target.value)}
                />
              </div>
            </div>

            {/* Live Split Check */}
            <div className="p-3.5 rounded-control bg-brand-soft/60 border border-brand/20 flex flex-wrap justify-between gap-2 text-[13px] num">
              <span>
                OBM Earning:{' '}
                <strong className="font-semibold text-ink">
                  ₦{(editObmSupplyTotal - editMarketCost - editPackaging).toLocaleString()}
                </strong>
              </span>
              <span>
                Marvab Earning:{' '}
                <strong className="font-semibold text-brand">
                  ₦{editMarvabEarnings.toLocaleString()}
                </strong>
              </span>
              <span>
                Delivery (Driver):{' '}
                <strong className="font-semibold text-ink">
                  ₦{editingOrder.deliveryCollected.toLocaleString()}
                </strong>
              </span>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-line">
              <Button variant="secondary" size="md" onClick={() => setEditingOrder(null)}>
                Cancel
              </Button>
              <Button variant="primary" size="md" onClick={handleSaveOrderAccounting}>
                Save Accounting Record
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
