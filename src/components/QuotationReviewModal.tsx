import React, { useState, useEffect } from 'react';
import { useApp } from '../context/AppContext';
import confetti from 'canvas-confetti';
import { 
  X, 
  CheckCircle2, 
  Clock, 
  ArrowRight, 
  MessageSquare,
  CreditCard,
  Building2,
  Smartphone,
  Lock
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
    showToast 
  } = useApp();

  const [step, setStep] = useState<'review' | 'payment'>('review');
  const [paymentMethod, setPaymentMethod] = useState<'paystack_card' | 'paystack_transfer' | 'paystack_ussd'>('paystack_card');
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

    const res = await approveQuotationAndPay(quotation.id, paymentMethod);
    setIsProcessing(false);

    if (!res.ok || !res.order) {
      return;
    }

    try {
      confetti({
        particleCount: 90,
        spread: 80,
        origin: { y: 0.6 },
      });
    } catch {}

    showToast(
      `Payment submitted & quotation approved! Order #${res.order.orderNumber} (₦${res.order.total.toLocaleString()}) is now active.`,
      'success'
    );
    setAccountInitialTab('orders');
    setActiveTab('account');
    window.scrollTo({ top: 0, behavior: 'smooth' });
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
    <div className="fixed inset-0 z-50 overflow-y-auto bg-black/50 backdrop-blur-[2px] flex items-start sm:items-center justify-center p-2.5 sm:p-6 animate-fade-in">
      <div className="relative bg-white w-full max-w-3xl rounded-2xl shadow-2xl overflow-hidden border border-stone-200 my-auto">
        
        {/* Header */}
        <div className="p-4 sm:p-6 border-b border-stone-200 bg-[#FAF8F5] flex items-center justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase bg-amber-100 text-amber-900 border border-amber-300">
                {step === 'review' ? 'Step 1 of 2 · Review Quote' : 'Step 2 of 2 · Make Payment'}
              </span>
              <span className="text-xs font-mono font-bold text-stone-500">
                #{quotation.quotationNumber}
              </span>
            </div>
            <h2 className="text-xl font-black text-[#0f3e2e] mt-1 font-display">
              {step === 'review' ? 'Review Itemized Market Quotation' : 'Complete Payment for Approved List'}
            </h2>
          </div>

          <button
            onClick={() => setActiveQuotationForModal(null)}
            className="p-2 rounded-full hover:bg-stone-200 text-stone-500 hover:text-stone-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content Body */}
        {step === 'review' ? (
        <div className="p-4 sm:p-8 space-y-5 sm:space-y-6 max-h-[78vh] overflow-y-auto">
          
          {/* Validity & Customer Details Bar */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 rounded-2xl bg-[#FCFAF6] border border-stone-200 text-xs">
            <div>
              <p className="text-stone-500 font-medium">Customer & Destination:</p>
              <p className="font-bold text-stone-900">{quotation.customer.name}</p>
              <p className="text-stone-600 line-clamp-1">{quotation.customer.deliveryAddress}</p>
              <p className="text-[#0f3e2e] font-semibold mt-0.5">📍 {quotation.customer.district}</p>
            </div>

            <div className="sm:text-right space-y-1">
              <div
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border font-semibold text-[11px] ${
                  isExpired
                    ? 'bg-rose-50 border-rose-200 text-rose-800'
                    : 'bg-amber-50 border-amber-200 text-amber-900'
                }`}
              >
                <Clock className={`w-3.5 h-3.5 ${isExpired ? 'text-rose-600' : 'text-[#E67E22]'}`} />
                <span>
                  {isExpired ? `Expired (${formattedExpiry})` : `Valid Until: ${formattedExpiry}`}
                </span>
              </div>
              <p className="text-[10px] text-stone-400">
                {isExpired
                  ? 'Request an adjustment below to receive today’s refreshed pricing'
                  : 'Prices locked for your Abuja delivery window'}
              </p>
            </div>
          </div>

          {/* Itemized Table */}
          <div>
            <h3 className="text-xs font-bold text-stone-800 uppercase tracking-wider mb-2">
              Itemized Foodstuff Breakdown
            </h3>
            
            <div className="border border-stone-200 rounded-2xl overflow-x-auto shadow-xs">
              <table className="w-full min-w-[440px] text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-stone-100 text-stone-700 font-bold border-b border-stone-200">
                    <th className="p-3">Foodstuff Description</th>
                    <th className="p-3">Quantity</th>
                    <th className="p-3 text-right">Unit Price</th>
                    <th className="p-3 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {quotation.items.map((item) => (
                    <tr key={item.id} className="hover:bg-stone-50/80 transition-colors">
                      <td className="p-3">
                        <p className="font-bold text-stone-900">{item.foodstuffName}</p>
                        {item.staffComment && (
                          <p className="text-[10px] text-stone-500 italic mt-0.5">
                            Note: {item.staffComment}
                          </p>
                        )}
                      </td>
                      <td className="p-3 text-[#E67E22] font-semibold">
                        {item.quantityQuoted}
                      </td>
                      <td className="p-3 text-right font-medium text-stone-700">
                        ₦{item.unitPrice.toLocaleString()}
                      </td>
                      <td className="p-3 text-right font-bold text-[#0f3e2e]">
                        ₦{item.itemSubtotal.toLocaleString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Pricing Summary Box */}
          <div className="p-4 rounded-2xl bg-[#FCFAF6] border border-stone-200 space-y-2 text-xs">
            <div className="flex justify-between text-stone-600">
              <span>Foodstuffs Subtotal:</span>
              <span className="font-bold text-stone-900">₦{quotation.itemsSubtotal.toLocaleString()}</span>
            </div>
            <div className="flex justify-between text-stone-600">
              <span>Abuja Delivery Fee ({quotation.customer.district}):</span>
              <span className="font-bold text-stone-900">₦{quotation.deliveryFee.toLocaleString()}</span>
            </div>
            <div className="pt-2 border-t border-stone-200 flex justify-between text-sm font-black text-[#0f3e2e]">
              <span>Total Payable Upon Approval:</span>
              <span className="text-lg">₦{quotation.totalPayable.toLocaleString()}</span>
            </div>
          </div>

          {/* Staff notes */}
          {quotation.staffNotes && (
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-100 text-xs text-emerald-950 flex items-start gap-2">
              <MessageSquare className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
              <div>
                <span className="font-bold">Order Desk Note:</span> {quotation.staffNotes}
              </div>
            </div>
          )}

          {/* Request Adjustment Drawer if clicked */}
          {showAdjustmentInput ? (
            <div className="p-4 bg-amber-50 rounded-2xl border border-amber-200 space-y-3 animate-fade-in text-xs">
              <label className="block font-bold text-amber-950">
                What would you like adjusted in this quotation?
              </label>
              <textarea
                rows={2}
                value={adjustmentNote}
                onChange={(e) => setAdjustmentNote(e.target.value)}
                placeholder="e.g. Reduce snail quantity from 10 to 6; remove smoked fish..."
                className="w-full p-2.5 rounded-xl border border-amber-300 bg-white focus:outline-none focus:ring-2 focus:ring-[#0f3e2e]"
              />
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={isSendingAdjustment || !adjustmentNote.trim()}
                  onClick={handleSendAdjustment}
                  className="bg-[#0f3e2e] hover:bg-[#16533f] text-white px-4 py-2 rounded-lg font-bold disabled:opacity-50"
                >
                  {isSendingAdjustment ? 'Sending to Shopper...' : 'Submit Adjustment Request'}
                </button>
                <button
                  type="button"
                  onClick={() => setShowAdjustmentInput(false)}
                  className="text-stone-500 hover:text-stone-800 px-3 py-2"
                >
                  Cancel
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Main Actions — Approve moves smoothly to Step 2 Payment Screen */}
              <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-2">
                <div className="flex items-center gap-2 w-full sm:w-auto">
                  <button
                    type="button"
                    onClick={() => setShowAdjustmentInput(true)}
                    className="text-xs font-semibold text-stone-600 hover:text-[#0f3e2e] hover:underline"
                  >
                    Request Adjustment
                  </button>
                  <span className="text-stone-300">•</span>
                  <button
                    type="button"
                    onClick={handleDecline}
                    className="text-xs font-semibold text-rose-600 hover:text-rose-800"
                  >
                    Decline Quote
                  </button>
                </div>

                <button
                  type="button"
                  disabled={isExpired}
                  onClick={handleProceedToPaymentStep}
                  className="w-full sm:w-auto bg-[#0f3e2e] hover:bg-[#16533f] text-white font-bold text-sm px-7 py-3.5 rounded-xl shadow-lg transition-all flex items-center justify-center gap-2 active:scale-95 disabled:opacity-50"
                >
                  {isExpired ? (
                    <span>Quotation Expired</span>
                  ) : (
                    <>
                      <CheckCircle2 className="w-4 h-4 text-emerald-300" />
                      <span>Approve &amp; Proceed to Payment (₦{quotation.totalPayable.toLocaleString()})</span>
                      <ArrowRight className="w-4 h-4 text-emerald-300" />
                    </>
                  )}
                </button>
              </div>
            </div>
          )}

        </div>
        ) : (
          /* STEP 2: Secure Payment Screen for Approved Custom List Quotation */
          <div className="p-4 sm:p-8 space-y-5 sm:space-y-6 max-h-[78vh] overflow-y-auto">
            {/* Paystack Header */}
            <div className="bg-[#0b241b] text-white p-4 rounded-2xl flex flex-wrap items-center justify-between gap-2.5 shadow-xs">
              <div className="min-w-0">
                <p className="text-[10px] uppercase font-bold text-emerald-400 tracking-wider flex items-center gap-1.5">
                  <Lock className="w-3 h-3" />
                  <span>Food Basket Gateway · Quote #{quotation.quotationNumber}</span>
                </p>
                <p className="text-lg font-black mt-0.5 num">
                  Pay ₦{quotation.totalPayable.toLocaleString()}
                </p>
                <p className="text-[11px] text-emerald-200/70 truncate">
                  {quotation.customer.email} · {quotation.customer.district}
                </p>
              </div>
              <div className="shrink-0">
                <span className="inline-block whitespace-nowrap px-2.5 py-1 rounded-md text-[10px] font-extrabold uppercase bg-emerald-500 text-white">
                  Paystack Secured
                </span>
              </div>
            </div>

            {/* Compact Cost Confirmation */}
            <div className="p-3.5 rounded-xl bg-[#FCFAF6] border border-stone-200 text-xs flex flex-wrap items-center justify-between gap-2">
              <span className="text-stone-600">
                {quotation.items.length} priced {quotation.items.length === 1 ? 'item' : 'items'} (₦{quotation.itemsSubtotal.toLocaleString()}) + {quotation.customer.district} delivery (₦{quotation.deliveryFee.toLocaleString()})
              </span>
              <span className="font-extrabold text-[#0f3e2e] num">
                Total: ₦{quotation.totalPayable.toLocaleString()}
              </span>
            </div>

            {/* Payment Method Selector Tabs */}
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => setPaymentMethod('paystack_card')}
                className={`p-3 rounded-xl border text-xs font-bold flex flex-col items-center gap-1.5 transition-all ${
                  paymentMethod === 'paystack_card'
                    ? 'border-[#0f3e2e] bg-[#EBF4EE] text-[#0f3e2e]'
                    : 'border-stone-200 text-stone-600 hover:bg-stone-50'
                }`}
              >
                <CreditCard className="w-4 h-4" />
                <span>Card</span>
              </button>

              <button
                type="button"
                onClick={() => setPaymentMethod('paystack_transfer')}
                className={`p-3 rounded-xl border text-xs font-bold flex flex-col items-center gap-1.5 transition-all ${
                  paymentMethod === 'paystack_transfer'
                    ? 'border-[#0f3e2e] bg-[#EBF4EE] text-[#0f3e2e]'
                    : 'border-stone-200 text-stone-600 hover:bg-stone-50'
                }`}
              >
                <Building2 className="w-4 h-4" />
                <span>Transfer</span>
              </button>

              <button
                type="button"
                onClick={() => setPaymentMethod('paystack_ussd')}
                className={`p-3 rounded-xl border text-xs font-bold flex flex-col items-center gap-1.5 transition-all ${
                  paymentMethod === 'paystack_ussd'
                    ? 'border-[#0f3e2e] bg-[#EBF4EE] text-[#0f3e2e]'
                    : 'border-stone-200 text-stone-600 hover:bg-stone-50'
                }`}
              >
                <Smartphone className="w-4 h-4" />
                <span>USSD</span>
              </button>
            </div>

            {/* Method Details */}
            {paymentMethod === 'paystack_card' && (
              <div className="p-4 bg-stone-50 rounded-2xl border border-stone-200 text-xs space-y-3">
                <div className="flex items-center justify-between text-stone-500 font-medium">
                  <span>Card Number</span>
                  <span>4084 08 •••• •••• 1192</span>
                </div>
                <div className="flex items-center justify-between text-stone-500 font-medium">
                  <span>Expires</span>
                  <span>12 / 28</span>
                </div>
                <p className="text-[11px] text-stone-400 italic">
                  Simulating automated Paystack card authentication for Nigerian Mastercard/Visa/Verve.
                </p>
              </div>
            )}

            {paymentMethod === 'paystack_transfer' && (
              <div className="p-4 bg-stone-50 rounded-2xl border border-stone-200 text-xs space-y-2">
                <p className="font-bold text-stone-800">Simulated Dedicated Virtual Account:</p>
                <div className="bg-white p-3 rounded-xl border border-stone-200 flex items-center justify-between">
                  <div>
                    <p className="text-[10px] text-stone-400">Wema Bank / Titan</p>
                    <p className="text-sm font-bold font-mono text-stone-900">9938 1204 88</p>
                  </div>
                  <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded">
                    Active
                  </span>
                </div>
              </div>
            )}

            {paymentMethod === 'paystack_ussd' && (
              <div className="p-4 bg-stone-50 rounded-2xl border border-stone-200 text-xs space-y-2">
                <p className="font-bold text-stone-800">Simulated Bank USSD Code:</p>
                <div className="bg-white p-3 rounded-xl border border-stone-200 text-center font-mono font-bold text-sm text-[#0f3e2e]">
                  *737*000*4928#
                </div>
              </div>
            )}

            {/* Pay Action */}
            <div className="space-y-3">
              <button
                type="button"
                disabled={isProcessing || isExpired}
                onClick={handleCompletePayment}
                className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm py-4 rounded-xl shadow-lg transition-all flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {isProcessing ? (
                  <span className="flex items-center gap-2">
                    <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    <span>Confirming Payment &amp; Creating Order...</span>
                  </span>
                ) : (
                  <>
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Pay ₦{quotation.totalPayable.toLocaleString()} Securely</span>
                  </>
                )}
              </button>

              <button
                type="button"
                disabled={isProcessing}
                onClick={() => setStep('review')}
                className="w-full text-center text-xs font-semibold text-stone-500 hover:text-stone-800 py-1"
              >
                ← Back to Quotation Breakdown
              </button>
            </div>
          </div>
        )}

      </div>
    </div>
  );
};
