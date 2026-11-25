import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { CustomQuotation } from '../types';
import confetti from 'canvas-confetti';
import { 
  X, 
  CheckCircle2, 
  Clock, 
  ShieldCheck, 
  AlertCircle, 
  ArrowRight, 
  DollarSign,
  MapPin,
  MessageSquare
} from 'lucide-react';

export const QuotationReviewModal: React.FC = () => {
  const { 
    activeQuotationForModal, 
    setActiveQuotationForModal, 
    approveQuotationAndPay, 
    declineQuotation, 
    setActiveTab,
    showToast 
  } = useApp();

  const [paymentMethod, setPaymentMethod] = useState<'paystack_card' | 'paystack_transfer' | 'paystack_ussd'>('paystack_card');
  const [isProcessing, setIsProcessing] = useState(false);
  const [showAdjustmentInput, setShowAdjustmentInput] = useState(false);
  const [adjustmentNote, setAdjustmentNote] = useState('');

  if (!activeQuotationForModal) return null;

  const quotation = activeQuotationForModal;

  const handleApprove = () => {
    setIsProcessing(true);

    setTimeout(() => {
      try {
        const order = approveQuotationAndPay(quotation.id, paymentMethod);
        setIsProcessing(false);

        try {
          confetti({
            particleCount: 90,
            spread: 80,
            origin: { y: 0.6 }
          });
        } catch (e) {}

        showToast(`Quotation approved! Order #${order.orderNumber} placed into shopping queue.`, 'success');
        setActiveTab('account');
      } catch (err) {
        setIsProcessing(false);
        showToast('Error approving quotation', 'error');
      }
    }, 1200);
  };

  const handleDecline = () => {
    declineQuotation(quotation.id);
  };

  const handleSendAdjustment = () => {
    if (!adjustmentNote) return;
    showToast('Your adjustment request has been sent to our Abuja market desk', 'info');
    setShowAdjustmentInput(false);
    setActiveQuotationForModal(null);
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 sm:p-6 animate-fade-in">
      <div className="relative bg-white w-full max-w-3xl rounded-3xl shadow-2xl overflow-hidden border border-stone-200">
        
        {/* Header */}
        <div className="p-6 border-b border-stone-200 bg-[#FAF8F5] flex items-center justify-between">
          <div>
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase bg-amber-100 text-amber-900 border border-amber-300">
                Official Quotation
              </span>
              <span className="text-xs font-mono font-bold text-stone-500">
                #{quotation.quotationNumber}
              </span>
            </div>
            <h2 className="text-xl font-black text-[#0f3e2e] mt-1 font-display">
              Review Itemized Market Quotation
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
        <div className="p-6 sm:p-8 space-y-6 max-h-[75vh] overflow-y-auto">
          
          {/* Validity & Customer Details Bar */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 rounded-2xl bg-[#FCFAF6] border border-stone-200 text-xs">
            <div>
              <p className="text-stone-500 font-medium">Customer & Destination:</p>
              <p className="font-bold text-stone-900">{quotation.customer.name}</p>
              <p className="text-stone-600 line-clamp-1">{quotation.customer.deliveryAddress}</p>
              <p className="text-[#0f3e2e] font-semibold mt-0.5">📍 {quotation.customer.district}</p>
            </div>

            <div className="sm:text-right space-y-1">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-900 font-semibold text-[11px]">
                <Clock className="w-3.5 h-3.5 text-[#E67E22]" />
                <span>Quotation Valid Until: Today 6:00 PM</span>
              </div>
              <p className="text-[10px] text-stone-400">
                Prices tied to today's wholesale auction in Abuja
              </p>
            </div>
          </div>

          {/* Itemized Table */}
          <div>
            <h3 className="text-xs font-bold text-stone-800 uppercase tracking-wider mb-2">
              Itemized Foodstuff Breakdown
            </h3>
            
            <div className="border border-stone-200 rounded-2xl overflow-hidden shadow-xs">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-stone-100 text-stone-700 font-bold border-b border-stone-200">
                    <th className="p-3">Foodstuff Description</th>
                    <th className="p-3">Sourced Market</th>
                    <th className="p-3 text-right">Unit Price</th>
                    <th className="p-3 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {quotation.items.map((item) => (
                    <tr key={item.id} className="hover:bg-stone-50/80 transition-colors">
                      <td className="p-3">
                        <p className="font-bold text-stone-900">{item.foodstuffName}</p>
                        <p className="text-[11px] text-[#E67E22] font-medium">
                          Quoted: {item.quantityQuoted}
                        </p>
                        {item.staffComment && (
                          <p className="text-[10px] text-stone-500 italic mt-0.5">
                            Note: {item.staffComment}
                          </p>
                        )}
                      </td>
                      <td className="p-3 text-stone-600 font-medium">
                        {item.sourcingMarket}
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
                <span className="font-bold">Market Sourcing Desk Note:</span> {quotation.staffNotes}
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
                  onClick={handleSendAdjustment}
                  className="bg-[#0f3e2e] text-white px-4 py-2 rounded-lg font-bold"
                >
                  Submit Adjustment Request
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
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-stone-700">Select Payment Method:</span>
                <span className="text-stone-400">Paystack Verified</span>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => setPaymentMethod('paystack_card')}
                  className={`p-2.5 rounded-xl border text-xs font-bold transition-all ${
                    paymentMethod === 'paystack_card' ? 'border-[#0f3e2e] bg-[#EBF4EE] text-[#0f3e2e]' : 'border-stone-200 text-stone-600'
                  }`}
                >
                  Pay with Card
                </button>
                <button
                  type="button"
                  onClick={() => setPaymentMethod('paystack_transfer')}
                  className={`p-2.5 rounded-xl border text-xs font-bold transition-all ${
                    paymentMethod === 'paystack_transfer' ? 'border-[#0f3e2e] bg-[#EBF4EE] text-[#0f3e2e]' : 'border-stone-200 text-stone-600'
                  }`}
                >
                  Bank Transfer
                </button>
                <button
                  type="button"
                  onClick={() => setPaymentMethod('paystack_ussd')}
                  className={`p-2.5 rounded-xl border text-xs font-bold transition-all ${
                    paymentMethod === 'paystack_ussd' ? 'border-[#0f3e2e] bg-[#EBF4EE] text-[#0f3e2e]' : 'border-stone-200 text-stone-600'
                  }`}
                >
                  USSD Code
                </button>
              </div>

              {/* Main Actions */}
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
                  disabled={isProcessing}
                  onClick={handleApprove}
                  className="w-full sm:w-auto bg-[#0f3e2e] hover:bg-[#16533f] text-white font-bold text-sm px-7 py-3.5 rounded-xl shadow-lg transition-all flex items-center justify-center gap-2 active:scale-95 disabled:opacity-50"
                >
                  {isProcessing ? (
                    <span className="flex items-center gap-2">
                      <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      <span>Authorizing...</span>
                    </span>
                  ) : (
                    <>
                      <CheckCircle2 className="w-4 h-4 text-emerald-300" />
                      <span>Approve & Pay ₦{quotation.totalPayable.toLocaleString()}</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          )}

        </div>

      </div>
    </div>
  );
};
