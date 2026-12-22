import React, { useState, useEffect } from 'react';
import { useApp } from '../context/AppContext';
import { DELIVERY_POLICY } from '../lib/businessConfig';
import {
  Badge,
  Button,
  Modal,
  TableContainer,
  Table,
  TableHead,
  TableBody,
  TableRow,
  TableHeaderCell,
  TableCell,
  Textarea,
  FieldLabel,
} from './ui';
import {
  CheckCircle2,
  Clock,
  ArrowRight,
  MessageSquare,
  Lock,
  MapPin,
} from 'lucide-react';

export const QuotationReviewModal: React.FC = () => {
  const {
    activeQuotationForModal,
    setActiveQuotationForModal,
    customRequests,
    editCustomRequest,
    approveQuotationAndPay,
    declineQuotation,
    setActiveTab,
    setAccountInitialTab,
    setOrderAwaitingPayment,
    showToast,
    minOrder,
  } = useApp();

  const [step, setStep] = useState<'review' | 'payment'>('review');
  const [isProcessing, setIsProcessing] = useState(false);
  const [isSendingAdjustment, setIsSendingAdjustment] = useState(false);
  const [showAdjustmentInput, setShowAdjustmentInput] = useState(false);
  const [adjustmentNote, setAdjustmentNote] = useState('');

  useEffect(() => {
    setStep('review');
    setShowAdjustmentInput(false);
    setAdjustmentNote('');
    setIsProcessing(false);
  }, [activeQuotationForModal?.id]);

  if (!activeQuotationForModal) return null;

  const quotation = activeQuotationForModal;
  const expiresDate = new Date(quotation.expiresAt);
  const isValidExpiry = !Number.isNaN(expiresDate.getTime());
  const isExpired = isValidExpiry && expiresDate.getTime() < Date.now();
  const formattedExpiry = isValidExpiry
    ? expiresDate.toLocaleString([], {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    : '24 hours from issue';

  const shortfall = Math.max(0, minOrder - quotation.totalPayable);

  const handleProceedToPaymentStep = () => {
    if (isExpired) {
      showToast('This quotation has expired. Please request a refreshed quote.', 'warning');
      return;
    }
    setShowAdjustmentInput(false);
    setStep('payment');
  };

  const handleCompletePayment = async () => {
    if (isExpired) {
      showToast('This quotation has expired. Please request a refreshed quote.', 'warning');
      return;
    }
    setIsProcessing(true);

    // The server turns the quote into an order (payment: pending), then the
    // Paystack window opens for it. The order is only marked paid after Paystack
    // confirms the money on the server.
    const res = await approveQuotationAndPay(quotation.id, 'paystack');
    setIsProcessing(false);

    if (!res.ok || !res.order) {
      return;
    }

    if (res.order.paymentStatus === 'paid') {
      // Offline demo mode (no Supabase): nothing to pay online.
      showToast(`Quotation approved! Order #${res.order.orderNumber} is now active.`, 'success');
      setAccountInitialTab('orders');
      setActiveTab('account');
      return;
    }
    setOrderAwaitingPayment(res.order);
  };

  const handleDecline = () => {
    declineQuotation(quotation.id);
  };

  const handleSendAdjustment = async () => {
    const cleanNote = adjustmentNote.trim();
    if (!cleanNote) return;

    const linkedReq = customRequests.find(
      (r) => r.id === quotation.requestId || r.quotation?.id === quotation.id
    );

    if (!linkedReq) {
      showToast('Could not locate your original list to attach this adjustment.', 'warning');
      return;
    }

    setIsSendingAdjustment(true);
    const mergedInstructions = linkedReq.additionalInstructions
      ? `${linkedReq.additionalInstructions}\n[Quote Adjustment]: ${cleanNote}`
      : `[Quote Adjustment]: ${cleanNote}`;

    const res = await editCustomRequest({
      requestId: linkedReq.id,
      items: linkedReq.items,
      additionalInstructions: mergedInstructions,
      deliveryAddress: linkedReq.deliveryAddress,
      district: linkedReq.district,
    });
    setIsSendingAdjustment(false);

    if (res.ok) {
      setAdjustmentNote('');
      setShowAdjustmentInput(false);
      setActiveQuotationForModal(null);
      setAccountInitialTab('quotations');
      setActiveTab('account');
    }
  };

  return (
    <Modal
      open={Boolean(activeQuotationForModal)}
      onClose={() => setActiveQuotationForModal(null)}
      maxWidthClass="max-w-3xl"
      title={
        step === 'review'
          ? 'Review Itemized Market Quotation'
          : 'Complete Payment for Approved List'
      }
      subtitle={
        <span className="inline-flex flex-wrap items-center gap-2 mt-0.5">
          <Badge tone={step === 'review' ? 'warning' : 'brand'}>
            {step === 'review' ? 'Step 1 of 2 · Review Quote' : 'Step 2 of 2 · Make Payment'}
          </Badge>
          <span className="font-mono text-[13px] font-medium text-ink-muted">
            #{quotation.quotationNumber}
          </span>
        </span>
      }
    >
      {step === 'review' ? (
        <div className="space-y-5">
          {/* Validity & Customer Details Bar */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 rounded-card bg-subtle border border-line text-[14px]">
            <div className="space-y-0.5">
              <p className="text-[12px] font-medium text-ink-muted">Customer &amp; Destination:</p>
              <p className="font-semibold text-ink">{quotation.customer.name}</p>
              <p className="text-[13px] text-ink-secondary line-clamp-1">
                {quotation.customer.deliveryAddress}
              </p>
              <p className="text-[13px] text-ink font-medium inline-flex items-center gap-1 pt-0.5">
                <MapPin className="w-3.5 h-3.5 text-brand shrink-0" strokeWidth={1.75} />
                <span>{quotation.customer.district}</span>
              </p>
            </div>

            <div className="sm:text-right space-y-1.5">
              <Badge tone={isExpired ? 'danger' : 'warning'}>
                <Clock className="w-3.5 h-3.5" strokeWidth={1.75} />
                <span>
                  {isExpired ? `Expired (${formattedExpiry})` : `Valid Until: ${formattedExpiry}`}
                </span>
              </Badge>
              <p className="text-[12px] text-ink-muted">
                {isExpired
                  ? 'Request an adjustment below to receive today’s refreshed pricing'
                  : 'Prices locked for your Abuja delivery window'}
              </p>
            </div>
          </div>

          {/* Itemized Table */}
          <div>
            <h3 className="text-[13px] font-semibold text-ink-secondary mb-2.5">
              Itemized Foodstuff Breakdown
            </h3>

            <TableContainer>
              <Table className="min-w-[460px]">
                <TableHead>
                  <tr>
                    <TableHeaderCell>Foodstuff Description</TableHeaderCell>
                    <TableHeaderCell>Quantity</TableHeaderCell>
                    <TableHeaderCell className="text-right">Unit Price</TableHeaderCell>
                    <TableHeaderCell className="text-right">Amount</TableHeaderCell>
                  </tr>
                </TableHead>
                <TableBody>
                  {quotation.items.map((item) => (
                    <TableRow key={item.id}>
                      <TableCell>
                        <p className="font-medium text-ink">{item.foodstuffName}</p>
                        {item.staffComment && (
                          <p className="text-[12px] text-ink-muted mt-0.5">
                            Note: {item.staffComment}
                          </p>
                        )}
                      </TableCell>
                      <TableCell className="text-ink-secondary font-medium">
                        {item.quantityQuoted}
                      </TableCell>
                      <TableCell className="text-right text-ink-secondary num">
                        ₦{item.unitPrice.toLocaleString()}
                      </TableCell>
                      <TableCell className="text-right font-semibold text-ink num">
                        ₦{item.itemSubtotal.toLocaleString()}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          </div>

          {/* Pricing Summary Box */}
          <div className="p-4 rounded-card bg-subtle border border-line space-y-2 text-[14px]">
            <div className="flex justify-between text-ink-secondary">
              <span>Foodstuffs Subtotal:</span>
              <span className="font-medium text-ink num">
                ₦{quotation.itemsSubtotal.toLocaleString()}
              </span>
            </div>
            <div className="flex justify-between text-ink-secondary">
              <span>Delivery ({quotation.customer.district}):</span>
              <span className="font-medium text-ink text-right">
                {quotation.deliveryFee > 0
                  ? `₦${quotation.deliveryFee.toLocaleString()}`
                  : DELIVERY_POLICY.lineLabel}
              </span>
            </div>
            <div className="pt-3 border-t border-line flex justify-between items-baseline">
              <span className="text-[15px] font-semibold text-ink">
                Total Payable Upon Approval:
              </span>
              <span className="text-[20px] font-semibold text-ink num tracking-[-0.02em]">
                ₦{quotation.totalPayable.toLocaleString()}
              </span>
            </div>
          </div>

          {/* Staff notes */}
          {quotation.staffNotes && (
            <div className="p-4 rounded-card bg-brand-soft border border-brand-border text-[14px] text-ink flex items-start gap-2.5">
              <MessageSquare className="w-4 h-4 text-brand shrink-0 mt-0.5" strokeWidth={1.75} />
              <div>
                <span className="font-semibold">Order Desk Note:</span> {quotation.staffNotes}
              </div>
            </div>
          )}

          {/* Request Adjustment Drawer if clicked */}
          {showAdjustmentInput ? (
            <div className="p-4 bg-status-warning-bg rounded-card border border-status-warning-border space-y-3 animate-fade-in">
              <FieldLabel htmlFor="quote-adjustment-note" className="text-ink">
                What would you like adjusted in this quotation?
              </FieldLabel>
              <Textarea
                id="quote-adjustment-note"
                rows={2}
                value={adjustmentNote}
                onChange={(e) => setAdjustmentNote(e.target.value)}
                placeholder="e.g. Reduce snail quantity from 10 to 6; remove smoked fish..."
              />
              <div className="flex flex-wrap gap-2">
                <Button
                  size="sm"
                  disabled={isSendingAdjustment || !adjustmentNote.trim()}
                  onClick={handleSendAdjustment}
                >
                  {isSendingAdjustment ? 'Sending to Shopper...' : 'Submit Adjustment Request'}
                </Button>
                <Button variant="ghost" size="sm" onClick={() => setShowAdjustmentInput(false)}>
                  Cancel
                </Button>
              </div>
            </div>
          ) : (
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-2">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setShowAdjustmentInput(true)}
                  className="min-h-[40px] text-[13px] font-medium text-ink-secondary hover:text-ink hover:underline"
                >
                  Request Adjustment
                </button>
                <span className="text-line-strong" aria-hidden="true">
                  &middot;
                </span>
                <button
                  type="button"
                  onClick={handleDecline}
                  className="min-h-[40px] text-[13px] font-medium text-status-danger hover:underline"
                >
                  Decline Quote
                </button>
              </div>

              <Button
                size="lg"
                fullWidthOnMobile
                disabled={isExpired}
                onClick={handleProceedToPaymentStep}
              >
                {isExpired ? (
                  <span>Quotation Expired</span>
                ) : (
                  <>
                    <CheckCircle2 className="w-4 h-4" strokeWidth={1.75} />
                    <span className="num">
                      Approve &amp; Proceed to Payment (₦{quotation.totalPayable.toLocaleString()})
                    </span>
                    <ArrowRight className="w-4 h-4" strokeWidth={1.75} />
                  </>
                )}
              </Button>
            </div>
          )}
        </div>
      ) : (
        /* STEP 2: Secure Payment Screen for Approved Custom List Quotation */
        <div className="space-y-5">
          {/* Payment Header */}
          <div className="bg-brand text-ink-inverse p-5 rounded-card flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[12px] font-medium text-white/75 flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5" strokeWidth={1.75} />
                <span>Food Basket Gateway &middot; Quote #{quotation.quotationNumber}</span>
              </p>
              <p className="text-[22px] font-semibold mt-1 num tracking-[-0.02em]">
                Pay ₦{quotation.totalPayable.toLocaleString()}
              </p>
              <p className="text-[13px] text-white/75 truncate">
                {quotation.customer.email} &middot; {quotation.customer.district}
              </p>
            </div>
            <Badge tone="success" className="bg-surface text-brand border-transparent">
              Secured by Paystack
            </Badge>
          </div>

          {/* Compact Cost Confirmation */}
          <div className="p-4 rounded-card bg-subtle border border-line text-[14px] flex flex-wrap items-center justify-between gap-2">
            <span className="text-ink-secondary">
              {quotation.items.length} priced {quotation.items.length === 1 ? 'item' : 'items'} (₦
              {quotation.itemsSubtotal.toLocaleString()})
              {quotation.deliveryFee > 0
                ? ` + ${quotation.customer.district} delivery (₦${quotation.deliveryFee.toLocaleString()})`
                : ` · free delivery`}
            </span>
            <span className="font-semibold text-ink num">
              Total: ₦{quotation.totalPayable.toLocaleString()}
            </span>
          </div>

          <p className="text-[13px] text-ink-muted">
            Approving creates your order and opens Paystack&apos;s secure payment window. Pay by card, bank
            transfer or USSD; your order is confirmed as soon as the money has arrived.
          </p>

          {shortfall > 0 && (
            <p className="p-3 rounded-control bg-status-warning-bg border border-status-warning-border text-[13px] text-ink">
              The minimum order is ₦{minOrder.toLocaleString()}. Please go back and ask us to add ₦
              {shortfall.toLocaleString()} more to this list.
            </p>
          )}

          {/* Pay Action */}
          <div className="space-y-3 pt-1">
            <Button
              size="lg"
              disabled={isProcessing || isExpired || shortfall > 0}
              onClick={handleCompletePayment}
              className="w-full"
            >
              {isProcessing ? (
                <span className="flex items-center gap-2">
                  <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  <span>Creating your order…</span>
                </span>
              ) : (
                <>
                  <CheckCircle2 className="w-4 h-4" strokeWidth={1.75} />
                  <span className="num">Approve &amp; Pay ₦{quotation.totalPayable.toLocaleString()}</span>
                </>
              )}
            </Button>

            <button
              type="button"
              disabled={isProcessing}
              onClick={() => setStep('review')}
              className="w-full min-h-[40px] text-center text-[13px] font-medium text-ink-muted hover:text-ink transition-colors"
            >
              ← Back to Quotation Breakdown
            </button>
          </div>
        </div>
      )}
    </Modal>
  );
};
