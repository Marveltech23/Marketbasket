import React, { useEffect, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import { CheckCircle2, Clock, CreditCard, Building2, Smartphone, Lock, AlertTriangle } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { Badge, Button, Modal } from './ui';
import {
  isMonnifyConfigured,
  isMonnifySandbox,
  openMonnifyCheckout,
  verifyMonnifyPayment,
} from '../lib/monnify';

type Phase = 'ready' | 'opening' | 'in_monnify' | 'verifying' | 'paid' | 'pending' | 'failed';

const PENDING_RETRY_DELAYS_MS = [4000, 6000, 8000, 10000, 15000];

// Shown after an order is created on the server (status: payment pending).
// Opens Monnify's checkout, then asks our verify-monnify edge function to
// confirm the payment with Monnify before telling the customer it is paid.
export const OrderPaymentModal: React.FC = () => {
  const {
    orderAwaitingPayment: order,
    setOrderAwaitingPayment,
    markOrderPaidLocally,
    setAccountInitialTab,
    setActiveTab,
    showToast,
  } = useApp();

  const [phase, setPhase] = useState<Phase>('ready');
  const [message, setMessage] = useState('');
  const autoOpenedFor = useRef<string | null>(null);
  const cancelled = useRef(false);

  useEffect(() => {
    cancelled.current = false;
    setPhase('ready');
    setMessage('');
    return () => {
      cancelled.current = true;
    };
  }, [order?.id]);

  const close = () => {
    cancelled.current = true;
    setOrderAwaitingPayment(null);
  };

  const goToOrders = () => {
    close();
    setAccountInitialTab('orders');
    setActiveTab('account');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handlePaid = (reference: string) => {
    if (!order) return;
    markOrderPaidLocally(order.id, reference);
    setPhase('paid');
    try {
      confetti({ particleCount: 80, spread: 70, origin: { y: 0.6 } });
    } catch {
      /* ignore */
    }
    showToast(`Payment confirmed for order #${order.orderNumber}. We're getting your basket ready!`, 'success');
  };

  const verifyWithRetries = async (reference: string) => {
    if (!order) return;
    setPhase('verifying');
    let result = await verifyMonnifyPayment(order.id, reference);
    for (const delay of PENDING_RETRY_DELAYS_MS) {
      if (result.status !== 'pending' || cancelled.current) break;
      setPhase('pending');
      await new Promise((r) => setTimeout(r, delay));
      if (cancelled.current) return;
      result = await verifyMonnifyPayment(order.id, reference);
    }
    if (cancelled.current) return;
    if (result.status === 'paid') {
      handlePaid(reference);
    } else if (result.status === 'pending') {
      setPhase('pending');
      setMessage(
        'Monnify has not confirmed the money yet. If you paid by bank transfer this can take a few minutes. Your order will update automatically once it arrives.'
      );
    } else {
      setPhase('failed');
      setMessage(result.error);
    }
  };

  const startPayment = async () => {
    if (!order) return;
    setPhase('opening');
    setMessage('');
    try {
      await openMonnifyCheckout({
        orderId: order.id,
        orderNumber: order.orderNumber,
        amountNaira: order.total,
        customerName: order.customer.name,
        customerEmail: order.customer.email,
        onComplete: (reference) => {
          void verifyWithRetries(reference);
        },
        onClose: (data) => {
          // onClose also fires after a completed payment; only reset if the
          // customer actually backed out.
          setPhase((prev) => (prev === 'in_monnify' || prev === 'opening' ? 'ready' : prev));
          if (data?.paymentStatus === 'USER_CANCELLED') {
            setMessage('Payment window closed. Your order is saved; you can pay whenever you are ready.');
          }
        },
      });
      setPhase((prev) => (prev === 'opening' ? 'in_monnify' : prev));
    } catch (err) {
      setPhase('failed');
      setMessage(err instanceof Error ? err.message : 'Could not open the payment window.');
    }
  };

  // Open Monnify straight away the first time this order is shown.
  useEffect(() => {
    if (order && isMonnifyConfigured() && autoOpenedFor.current !== order.id) {
      autoOpenedFor.current = order.id;
      void startPayment();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [order?.id]);

  if (!order) return null;
  // While Monnify's own window is on screen, step out of its way.
  if (phase === 'in_monnify' || phase === 'opening') return null;

  const amount = `₦${order.total.toLocaleString()}`;
  const configured = isMonnifyConfigured();

  return (
    <Modal
      open
      onClose={phase === 'verifying' ? () => undefined : close}
      maxWidthClass="max-w-lg"
      title={phase === 'paid' ? 'Payment confirmed' : 'Pay for your order'}
      subtitle={`Order #${order.orderNumber}`}
    >
      <div className="space-y-5">
        <div className="bg-brand text-ink-inverse p-5 rounded-card flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[12px] font-medium text-white/75 flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5" strokeWidth={1.75} />
              <span>Secured by Monnify</span>
            </p>
            <p className="text-[22px] font-semibold mt-1 num tracking-[-0.02em]">{amount}</p>
            <p className="text-[13px] text-white/75 truncate">{order.customer.email}</p>
          </div>
          {isMonnifySandbox() && (
            <Badge tone="warning" className="bg-surface border-transparent">
              Test mode
            </Badge>
          )}
        </div>

        {phase === 'paid' ? (
          <div className="p-4 rounded-card border border-status-success-border bg-status-success-bg flex gap-3 text-[14px]">
            <CheckCircle2 className="w-5 h-5 text-status-success shrink-0 mt-0.5" strokeWidth={1.75} />
            <p className="text-ink">
              We received <strong className="font-semibold num">{amount}</strong>. Your order is confirmed and
              our shoppers will start on it shortly.
            </p>
          </div>
        ) : phase === 'verifying' || phase === 'pending' ? (
          <div className="p-4 rounded-card border border-line bg-subtle flex gap-3 text-[14px]">
            {phase === 'verifying' ? (
              <span className="w-5 h-5 mt-0.5 border-2 border-brand border-t-transparent rounded-full animate-spin shrink-0" />
            ) : (
              <Clock className="w-5 h-5 text-status-warning shrink-0 mt-0.5" strokeWidth={1.75} />
            )}
            <p className="text-ink-secondary">
              {message || 'Confirming your payment with Monnify…'}
            </p>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-3 gap-2.5 text-[13px] font-medium text-ink-secondary">
              {[
                { label: 'Card', icon: CreditCard },
                { label: 'Transfer', icon: Building2 },
                { label: 'USSD', icon: Smartphone },
              ].map(({ label, icon: Icon }) => (
                <div
                  key={label}
                  className="min-h-[60px] p-3 rounded-card border border-line bg-surface flex flex-col items-center justify-center gap-1.5"
                >
                  <Icon className="w-4 h-4" strokeWidth={1.75} />
                  <span>{label}</span>
                </div>
              ))}
            </div>
            <p className="text-[13px] text-ink-muted">
              Choose card, bank transfer or USSD in the Monnify window. Your order is confirmed as soon as
              Monnify tells us the money has arrived.
            </p>
            {(message || !configured) && (
              <div
                className={`p-3.5 rounded-card border text-[13px] flex gap-2.5 ${
                  phase === 'failed' || !configured
                    ? 'border-status-danger-border bg-status-danger-bg text-status-danger'
                    : 'border-line bg-subtle text-ink-secondary'
                }`}
              >
                {(phase === 'failed' || !configured) && (
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" strokeWidth={1.75} />
                )}
                <span>
                  {configured
                    ? message
                    : 'Online payment is not switched on yet. Your order is saved; please contact support to complete payment.'}
                </span>
              </div>
            )}
          </>
        )}

        <div className="space-y-3 pt-1">
          {phase === 'paid' ? (
            <Button size="lg" className="w-full" onClick={goToOrders}>
              Track my order
            </Button>
          ) : phase === 'pending' && message ? (
            <Button size="lg" className="w-full" onClick={goToOrders}>
              Go to my orders
            </Button>
          ) : phase === 'verifying' || phase === 'pending' ? null : (
            <Button size="lg" className="w-full" disabled={!configured} onClick={() => void startPayment()}>
              <span className="num">{phase === 'failed' || message ? 'Try again' : 'Pay'} {amount}</span>
            </Button>
          )}
          {phase !== 'paid' && phase !== 'verifying' && (
            <button
              type="button"
              onClick={goToOrders}
              className="w-full min-h-[40px] text-center text-[13px] font-medium text-ink-muted hover:text-ink transition-colors"
            >
              Pay later from My Orders
            </button>
          )}
        </div>
      </div>
    </Modal>
  );
};
