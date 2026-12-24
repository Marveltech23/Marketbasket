import React, { useEffect, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import { AlertTriangle, CheckCircle2, Clock, Lock, MessageCircle } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { Badge, Button, Modal } from './ui';
import { openPaystackCheckout, verifyPaystackPayment } from '../lib/paystack';
import { openSupportChat } from '../lib/liveChat';
import { getDeliverySchedule } from '../lib/abujaHours';

// in_window: Paystack's own window is on screen.
// confirming: Paystack said "paid" and our server is confirming it.
// not_completed: the customer closed the window, or the payment failed.
// review: money arrived but it needs a person to look at it.
type Phase = 'opening' | 'in_window' | 'confirming' | 'not_completed' | 'paid' | 'review';

const CHECK_DELAYS_MS = [0, 4000, 6000, 8000, 10000, 15000, 20000, 30000, 30000, 60000];

// Opens Paystack for an order that is saved but unpaid. The order only counts
// as paid once our server has confirmed the money with Paystack.
export const OrderPaymentModal: React.FC = () => {
  const {
    orderAwaitingPayment: order,
    setOrderAwaitingPayment,
    markOrderPaidLocally,
    setAccountInitialTab,
    setActiveTab,
    syncFromSupabase,
  } = useApp();

  const [phase, setPhase] = useState<Phase>('opening');
  const [detail, setDetail] = useState('');
  const [testMode, setTestMode] = useState(false);
  // Changes with every attempt, so answers for an older attempt are ignored.
  const attempt = useRef(0);

  // Keeps asking for about three minutes. After that the server continues
  // checking by itself for 24 hours.
  const keepChecking = async (orderId: string, reference: string, id: number) => {
    for (const delay of CHECK_DELAYS_MS) {
      await new Promise((resolve) => setTimeout(resolve, delay));
      if (attempt.current !== id) return;
      const result = await verifyPaystackPayment(orderId, reference);
      if (attempt.current !== id) return;
      if (result.status === 'paid') {
        markOrderPaidLocally(orderId, reference);
        setPhase('paid');
        try {
          void confetti({ particleCount: 80, spread: 70, origin: { y: 0.6 } });
        } catch {
          /* decoration only */
        }
        return;
      }
      if (result.status === 'review') {
        setPhase('review');
        return;
      }
      if (result.status === 'failed') {
        setPhase('not_completed');
        return;
      }
    }
  };

  const startPayment = async () => {
    if (!order) return;
    const id = ++attempt.current;
    setPhase('opening');
    setDetail('');
    const settle = (next: Phase, reference: string, message = '') => {
      if (attempt.current !== id) return;
      setPhase(next);
      setDetail(message);
      void keepChecking(order.id, reference, id);
    };
    try {
      const { testMode: isTest } = await openPaystackCheckout(order, {
        onSuccess: (reference) => settle('confirming', reference),
        onClosed: (reference) => settle('not_completed', reference),
        onError: (reference, message) => settle('not_completed', reference, message),
      });
      if (attempt.current !== id) return;
      setTestMode(isTest);
      setPhase((prev) => (prev === 'opening' ? 'in_window' : prev));
    } catch (err) {
      if (attempt.current !== id) return;
      setPhase('not_completed');
      setDetail(err instanceof Error ? err.message : '');
      void syncFromSupabase(true, 'all', true); // something may have just sold out
    }
  };

  useEffect(() => {
    if (order) void startPayment();
    return () => {
      attempt.current++;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [order?.id]);

  if (!order || phase === 'in_window') return null;

  const amount = `₦${order.total.toLocaleString()}`;
  const close = () => setOrderAwaitingPayment(null);
  const goToOrders = () => {
    close();
    setAccountInitialTab('orders');
    setActiveTab('account');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const titles: Record<Phase, string> = {
    opening: 'Opening payment',
    in_window: '',
    confirming: 'Confirming your payment',
    not_completed: "Payment didn't go through",
    paid: 'Payment confirmed',
    review: 'We are checking your payment',
  };

  const chatButton = (
    <Button variant="secondary" size="lg" className="w-full" onClick={() => void openSupportChat(order.orderNumber)}>
      <MessageCircle className="w-4 h-4" strokeWidth={1.75} />
      <span>Chat with support</span>
    </Button>
  );

  return (
    <Modal open onClose={close} maxWidthClass="max-w-lg" title={titles[phase]} subtitle={`Order #${order.orderNumber}`}>
      <div className="space-y-5" aria-live="polite">
        <div className="bg-brand text-ink-inverse p-5 rounded-card flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[12px] font-medium text-white/75 flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5" strokeWidth={1.75} />
              <span>Secured by Paystack</span>
            </p>
            <p className="text-[22px] font-semibold mt-1 num tracking-[-0.02em]">{amount}</p>
            <p className="text-[13px] text-white/75">Free delivery included</p>
          </div>
          {testMode && (
            <Badge tone="warning" className="bg-surface border-transparent">
              Test mode
            </Badge>
          )}
        </div>

        {phase === 'opening' && (
          <p className="flex items-center gap-3 text-[14px] text-ink-secondary">
            <span className="w-5 h-5 border-2 border-brand border-t-transparent rounded-full animate-spin shrink-0" />
            Opening the secure payment window…
          </p>
        )}

        {phase === 'paid' && (
          <>
            <div className="p-4 rounded-card border border-status-success-border bg-status-success-bg flex gap-3 text-[14px]">
              <CheckCircle2 className="w-5 h-5 text-status-success shrink-0 mt-0.5" strokeWidth={1.75} />
              <p className="text-ink">
                We received <strong className="font-semibold num">{amount}</strong>. Your delivery day is{' '}
                <strong className="font-semibold">{getDeliverySchedule().nextLabel}</strong>.
              </p>
            </div>
            <Button size="lg" className="w-full" onClick={goToOrders}>
              Track my order
            </Button>
          </>
        )}

        {phase === 'confirming' && (
          <>
            <div className="p-4 rounded-card border border-line bg-subtle flex gap-3 text-[14px]">
              <Clock className="w-5 h-5 text-status-warning shrink-0 mt-0.5" strokeWidth={1.75} />
              <p className="text-ink-secondary">
                We're confirming your payment. If your bank has debited you, please don't pay again. We'll update this
                page once it's confirmed.
              </p>
            </div>
            {chatButton}
          </>
        )}

        {phase === 'review' && (
          <>
            <div className="p-4 rounded-card border border-status-warning-border bg-status-warning-bg flex gap-3 text-[14px]">
              <AlertTriangle className="w-5 h-5 text-status-warning shrink-0 mt-0.5" strokeWidth={1.75} />
              <p className="text-ink">
                We received a payment that needs checking. Please don't pay again. Chat with us and we'll sort it out.
              </p>
            </div>
            {chatButton}
          </>
        )}

        {phase === 'not_completed' && (
          <>
            <div className="p-4 rounded-card border border-status-danger-border bg-status-danger-bg flex gap-3 text-[14px]">
              <AlertTriangle className="w-5 h-5 text-status-danger shrink-0 mt-0.5" strokeWidth={1.75} />
              <div className="space-y-1 text-ink">
                <p>{detail || 'Your basket is saved, so you can try again.'}</p>
                <p className="text-[13px] text-ink-secondary">
                  If your bank has already debited you, please don't pay again. We keep checking, and your order updates
                  by itself when the money arrives.
                </p>
              </div>
            </div>
            <div className="space-y-3">
              <Button size="lg" className="w-full" onClick={() => void startPayment()}>
                Try again
              </Button>
              {chatButton}
            </div>
          </>
        )}
      </div>
    </Modal>
  );
};
