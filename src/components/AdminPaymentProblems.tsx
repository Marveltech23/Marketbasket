import React, { useCallback, useEffect, useState } from 'react';
import { Search } from 'lucide-react';
import type { PaymentProblem } from '../types';
import { fetchPaymentProblems, recheckPayment, resolvePaymentProblem } from '../services/accountsService';
import { getCustomerWhatsAppHref } from '../lib/businessConfig';
import { Badge, Button, Card, Input, StatePanel } from './ui';

interface AdminPaymentProblemsProps {
  onOrderPaid: () => Promise<void>;
  onNotify: (message: string, tone?: 'success' | 'warning' | 'info' | 'error') => void;
}

const naira = (n: number) => `₦${Number(n).toLocaleString()}`;

const LABELS: Record<PaymentProblem['status'], { text: string; tone: 'danger' | 'warning' | 'neutral' }> = {
  review: { text: 'Needs you', tone: 'danger' },
  started: { text: 'Not finished', tone: 'warning' },
  pending: { text: 'Not finished', tone: 'warning' },
  failed: { text: 'Failed', tone: 'neutral' },
  paid: { text: 'Paid', tone: 'neutral' },
  not_started: { text: 'Never tried to pay', tone: 'neutral' },
};

// Checkouts that never became orders, and payments that need a person.
export const AdminPaymentProblems: React.FC<AdminPaymentProblemsProps> = ({ onOrderPaid, onNotify }) => {
  const [search, setSearch] = useState('');
  const [rows, setRows] = useState<PaymentProblem[] | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');
  const [showOld, setShowOld] = useState(false);

  const load = useCallback(async (query: string) => {
    try {
      setRows(await fetchPaymentProblems(query));
      setError('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load this page.');
    }
  }, []);

  useEffect(() => {
    void load('');
  }, [load]);

  const check = async (row: PaymentProblem) => {
    if (!row.reference) return;
    setBusy(row.reference);
    const res = await recheckPayment(row.reference);
    if (res.status === 'paid') {
      onNotify(`Paystack confirmed the money. ${row.orderNumber} is now an order.`, 'success');
      await onOrderPaid();
    } else if (res.status === 'review') onNotify('Money arrived but it needs you. See the note on this payment.', 'warning');
    else if (res.status === 'pending') onNotify('Paystack has not received this money yet.', 'info');
    else onNotify(res.error || 'This payment failed at Paystack. No money was received.', 'warning');
    await load(search);
    setBusy('');
  };

  const resolve = async (row: PaymentProblem) => {
    if (!row.reference || !window.confirm('Have you refunded or sorted out this payment? It will leave the list.')) return;
    const res = await resolvePaymentProblem(row.reference);
    onNotify(res.ok ? 'Closed.' : res.error || 'Could not close it.', res.ok ? 'success' : 'error');
    await load(search);
  };

  // While searching, show everything that matches.
  const visible = (rows || []).filter(
    (r) => search.trim() || showOld || (!r.resolvedAt && (r.status === 'review' || r.status === 'started' || r.status === 'pending'))
  );
  const hidden = (rows?.length ?? 0) - visible.length;

  return (
    <div className="space-y-5">
      <p className="text-[14px] text-ink-secondary max-w-2xl">
        If a customer says they paid but there is no order, search their phone number and press "Check with Paystack". Never
        accept a screenshot as proof.
      </p>

      <form
        className="flex gap-2 max-w-lg"
        onSubmit={(e) => {
          e.preventDefault();
          void load(search);
        }}
      >
        <Input
          aria-label="Search by phone, name or order number"
          placeholder="Phone, name or order number"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            if (!e.target.value) void load('');
          }}
        />
        <Button type="submit">
          <Search className="w-4 h-4" strokeWidth={1.75} />
          <span>Search</span>
        </Button>
      </form>

      {error && <p className="text-[14px] text-status-danger">{error}</p>}
      {rows === null && !error && <p className="text-[14px] text-ink-muted">Loading…</p>}
      {rows !== null && visible.length === 0 && (
        <StatePanel title="Nothing needs you" description="Payments that are stuck, wrong or paid twice appear here." />
      )}

      <div className="space-y-3">
        {visible.map((r) => {
          const label = r.resolvedAt ? { text: 'Closed', tone: 'neutral' as const } : LABELS[r.status];
          const whatsApp = getCustomerWhatsAppHref(r.customerPhone, `Hello ${r.customerName}, this is Food Basket about your order #${r.orderNumber}.`);
          return (
            <Card key={r.reference || r.orderId} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="min-w-0 space-y-1 text-[14px]">
                <p className="flex flex-wrap items-center gap-2">
                  <strong className="font-semibold text-ink">{r.customerName}</strong>
                  <Badge tone={label.tone}>{label.text}</Badge>
                </p>
                <p className="text-ink-secondary num">
                  {r.customerPhone} · #{r.orderNumber} · {naira(r.total)} ·{' '}
                  {new Date(r.createdAt).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}
                </p>
                {r.amountReceived !== null && <p className="text-ink num">Received: {naira(r.amountReceived)}</p>}
                {r.message && <p className="text-[13px] text-ink-muted break-words">{r.message}</p>}
              </div>
              <div className="flex flex-wrap gap-2 shrink-0">
                {r.reference && r.status !== 'review' && (
                  <Button size="sm" disabled={busy !== ''} onClick={() => void check(r)}>
                    {busy === r.reference ? 'Checking…' : 'Check with Paystack'}
                  </Button>
                )}
                {r.status === 'review' && !r.resolvedAt && (
                  <Button size="sm" variant="secondary" onClick={() => void resolve(r)}>
                    I have sorted this
                  </Button>
                )}
                {whatsApp && (
                  <a
                    href={whatsApp}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center min-h-[36px] px-3 text-[13px] font-medium text-brand hover:underline"
                  >
                    WhatsApp
                  </a>
                )}
              </div>
            </Card>
          );
        })}
      </div>

      {(hidden > 0 || showOld) && !search.trim() && (
        <Button variant="ghost" size="sm" onClick={() => setShowOld(!showOld)}>
          {showOld ? 'Hide old and failed attempts' : `Show ${hidden} old and failed attempts`}
        </Button>
      )}
    </div>
  );
};
