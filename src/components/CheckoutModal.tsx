import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { inferAbujaDistrictFromText } from '../lib/abujaLocation';
import { getAbujaOperatingStatus } from '../lib/abujaHours';
import confetti from 'canvas-confetti';
import { 
  X, 
  CreditCard, 
  Building2, 
  Smartphone, 
  ShieldCheck, 
  CheckCircle2, 
  MapPin, 
  ArrowRight,
  AlertCircle,
  Lock,
  Sparkles,
  LocateFixed,
  Loader2
} from 'lucide-react';

export const CheckoutModal: React.FC = () => {
  const { 
    isCheckoutOpen, 
    setIsCheckoutOpen, 
    cart, 
    cartSubtotal, 
    districts, 
    selectedDistrict, 
    setSelectedDistrict,
    isDetectingLocation,
    detectLocationDistrict,
    createOrderFromCart,
    customerProfile,
    restoreCustomerSession,
    setActiveTab,
    setAccountInitialTab,
    showToast 
  } = useApp();

  const [customerName, setCustomerName] = useState(customerProfile?.name || '');
  const [phone, setPhone] = useState(customerProfile?.phone || '');
  const [email, setEmail] = useState(customerProfile?.email || '');
  const [address, setAddress] = useState(customerProfile?.address || '');
  const [district, setDistrict] = useState(customerProfile?.district || selectedDistrict.name);
  const [landmark, setLandmark] = useState(customerProfile?.landmark || '');
  const abujaHours = getAbujaOperatingStatus();
  const [selectedDeliverySlot, setSelectedDeliverySlot] = useState<string>(
    abujaHours.availableSlots[0]?.label || 'Next Available Delivery Window'
  );
  const [deliveryInstructions, setDeliveryInstructions] = useState(customerProfile?.deliveryInstructions || '');
  const [marketingOptIn, setMarketingOptIn] = useState<boolean>(customerProfile?.marketingOptIn ?? true);

  // Returning customer quick-load (if browser cache was cleared or ordering on a new device)
  const [showRestoreBox, setShowRestoreBox] = useState(false);
  const [restorePhone, setRestorePhone] = useState('');
  const [restoreEmail, setRestoreEmail] = useState('');
  const [isRestoring, setIsRestoring] = useState(false);

  const [paymentMethod, setPaymentMethod] = useState<'paystack_card' | 'paystack_transfer' | 'paystack_ussd'>('paystack_card');
  const [isProcessing, setIsProcessing] = useState(false);
  const [step, setStep] = useState<'details' | 'paystack_simulator'>('details');

  React.useEffect(() => {
    if (isCheckoutOpen) {
      setStep('details');
      setDistrict(selectedDistrict.name);
      if (customerProfile) {
        setCustomerName(customerProfile.name);
        setPhone(customerProfile.phone);
        setEmail(customerProfile.email);
        setAddress(customerProfile.address);
        setLandmark(customerProfile.landmark || '');
        setDeliveryInstructions(customerProfile.deliveryInstructions || '');
        setMarketingOptIn(customerProfile.marketingOptIn ?? true);
      }
    }
  }, [isCheckoutOpen, selectedDistrict.name, customerProfile]);

  const handleQuickRestore = async () => {
    setIsRestoring(true);
    const res = await restoreCustomerSession(restorePhone, restoreEmail);
    setIsRestoring(false);
    if (res.ok) {
      setShowRestoreBox(false);
    } else {
      showToast(res.message, 'warning');
    }
  };

  if (!isCheckoutOpen) return null;

  const currentDistrictObj = districts.find(d => d.name === district) || selectedDistrict;
  const deliveryFee = currentDistrictObj.deliveryFee;
  const grandTotal = cartSubtotal + deliveryFee;

  const handleDistrictChange = (distName: string) => {
    setDistrict(distName);
    const found = districts.find(d => d.name === distName);
    if (found) setSelectedDistrict(found);
  };

  const handleProceedToPayment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customerName || !phone || !email || !address) {
      showToast('Please complete all required customer & delivery fields', 'warning');
      return;
    }
    setStep('paystack_simulator');
  };

  const handleSimulatePaymentSuccess = async () => {
    setIsProcessing(true);

    const trimmedNotes = deliveryInstructions.trim();
    const combinedDeliveryNotes = selectedDeliverySlot
      ? `[Delivery Window: ${selectedDeliverySlot}]${trimmedNotes ? ` — ${trimmedNotes}` : ''}`
      : trimmedNotes || undefined;

    const res = await createOrderFromCart(
      {
        name: customerName.trim(),
        phone: phone.trim(),
        email: email.trim(),
        address: address.trim(),
        district: currentDistrictObj.name,
        landmark: landmark.trim() || undefined,
        deliveryInstructions: combinedDeliveryNotes,
      },
      paymentMethod,
      marketingOptIn
    );

    setIsProcessing(false);

    if (!res.ok || !res.order) {
      return;
    }

    setIsCheckoutOpen(false);

    try {
      confetti({
        particleCount: 80,
        spread: 70,
        origin: { y: 0.6 },
      });
    } catch {
      // ignore
    }

    showToast(`Order #${res.order.orderNumber} verified & placed! Total: ₦${res.order.total.toLocaleString()}`, 'success');
    setAccountInitialTab('orders');
    setActiveTab('account');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-black/50 backdrop-blur-[2px] flex items-start sm:items-center justify-center p-2.5 sm:p-6 animate-fade-in">
      <div className="relative bg-white w-full max-w-2xl rounded-2xl shadow-2xl overflow-hidden border border-stone-200 my-auto">
        {/* Header */}
        <div className="px-4 sm:px-6 py-4 border-b border-stone-200 bg-[#FCFAF6] flex items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-[#0f3e2e] flex items-center justify-center text-white">
              <Lock className="w-4 h-4 text-emerald-200" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-stone-900">
                {step === 'details' ? 'Abuja Foodstuff Checkout' : 'Secure Paystack Payment'}
              </h2>
              <p className="text-xs text-stone-500">
                {step === 'details' ? 'Delivery address & order verification' : 'Fast payment via Paystack'}
              </p>
            </div>
          </div>

          <button
            onClick={() => setIsCheckoutOpen(false)}
            className="p-2 rounded-full hover:bg-stone-200/80 text-stone-500 hover:text-stone-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* STEP 1: Details & Address Form */}
        {step === 'details' ? (
          <form onSubmit={handleProceedToPayment} className="p-4 sm:p-8 space-y-5 sm:space-y-6">
            
            {/* Returning Customer Banner or Quick-Restore (Zero Signup) */}
            {customerProfile ? (
              <div className="p-3 bg-emerald-50 rounded-xl border border-emerald-200 flex items-center justify-between gap-2 text-xs text-emerald-950">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-[#E67E22] shrink-0" />
                  <span>
                    Welcome back, <strong>{customerProfile.name}</strong>! Your Abuja delivery details are pre-filled.
                  </span>
                </div>
              </div>
            ) : (
              <div className="p-3 bg-[#FAF8F5] rounded-xl border border-stone-200 text-xs space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-stone-600">
                    No account needed! Ordered with us before on another phone?
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowRestoreBox(!showRestoreBox)}
                    className="font-bold text-[#0f3e2e] hover:underline shrink-0"
                  >
                    {showRestoreBox ? 'Hide' : 'Load my details'}
                  </button>
                </div>
                {showRestoreBox && (
                  <div className="pt-2 border-t border-stone-200 grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <input
                      type="tel"
                      value={restorePhone}
                      onChange={(e) => setRestorePhone(e.target.value)}
                      placeholder="WhatsApp phone"
                      className="p-2 rounded-lg border border-stone-300 bg-white text-xs"
                    />
                    <input
                      type="email"
                      value={restoreEmail}
                      onChange={(e) => setRestoreEmail(e.target.value)}
                      placeholder="Email address"
                      className="p-2 rounded-lg border border-stone-300 bg-white text-xs"
                    />
                    <button
                      type="button"
                      disabled={isRestoring}
                      onClick={handleQuickRestore}
                      className="bg-[#0f3e2e] hover:bg-[#16533f] text-white font-bold rounded-lg px-3 py-2 text-xs disabled:opacity-50"
                    >
                      {isRestoring ? 'Loading...' : 'Auto-Fill'}
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Delivery & Paystack Info */}
            <div>
              <h3 className="text-xs font-bold text-stone-800 uppercase tracking-wider mb-3">
                1. Customer Information
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">Full Name *</label>
                  <input
                    type="text"
                    required
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="e.g. Chinedu Okafor"
                    className="w-full text-xs p-2.5 rounded-xl border border-stone-300 focus:ring-2 focus:ring-[#0f3e2e] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">Phone Number (WhatsApp) *</label>
                  <input
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="e.g. 0803 123 4567"
                    className="w-full text-xs p-2.5 rounded-xl border border-stone-300 focus:ring-2 focus:ring-[#0f3e2e] focus:outline-none"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-stone-700 mb-1">Email Address (for Receipt &amp; History Recovery) *</label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="e.g. you@example.com"
                    className="w-full text-xs p-2.5 rounded-xl border border-stone-300 focus:ring-2 focus:ring-[#0f3e2e] focus:outline-none"
                  />
                </div>
              </div>
            </div>

            {/* Delivery Details */}
            <div>
              <h3 className="text-xs font-bold text-stone-800 uppercase tracking-wider mb-3">
                2. Abuja Delivery Address
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-stone-700 mb-1">Street Address / House No. *</label>
                  <input
                    type="text"
                    required
                    value={address}
                    onChange={(e) => {
                      const val = e.target.value;
                      setAddress(val);
                      const matched = inferAbujaDistrictFromText(val, districts);
                      if (matched && matched.name !== district) {
                        setDistrict(matched.name);
                        setSelectedDistrict(matched, 'address');
                      }
                    }}
                    placeholder="e.g. Flat 3, 4th Avenue, Gwarinpa"
                    className="w-full text-xs p-2.5 rounded-xl border border-stone-300 focus:ring-2 focus:ring-[#0f3e2e] focus:outline-none"
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <label className="block text-xs font-semibold text-stone-700">District / Area in Abuja *</label>
                    <button
                      type="button"
                      disabled={isDetectingLocation}
                      onClick={async () => {
                        const detected = await detectLocationDistrict(false);
                        if (detected) setDistrict(detected.name);
                      }}
                      className="inline-flex items-center gap-1 text-[11px] font-bold text-[#0f3e2e] hover:text-[#E67E22] disabled:opacity-60"
                    >
                      {isDetectingLocation ? (
                        <Loader2 className="w-3 h-3 animate-spin" />
                      ) : (
                        <LocateFixed className="w-3 h-3 text-[#E67E22]" />
                      )}
                      <span>{isDetectingLocation ? 'Locating...' : 'Detect'}</span>
                    </button>
                  </div>
                  <select
                    value={district}
                    onChange={(e) => handleDistrictChange(e.target.value)}
                    className="w-full text-xs p-2.5 rounded-xl border border-stone-300 focus:ring-2 focus:ring-[#0f3e2e] focus:outline-none font-medium text-stone-800 bg-white"
                  >
                    {districts.map(d => (
                      <option key={d.id} value={d.name}>
                        {d.name} ({d.zone}) — ₦{d.deliveryFee.toLocaleString()}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">Nearby Landmark (Optional)</label>
                  <input
                    type="text"
                    value={landmark}
                    onChange={(e) => setLandmark(e.target.value)}
                    placeholder="e.g. Near Banex Plaza"
                    className="w-full text-xs p-2.5 rounded-xl border border-stone-300 focus:ring-2 focus:ring-[#0f3e2e] focus:outline-none"
                  />
                </div>
                <div className="sm:col-span-2 space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="block text-xs font-semibold text-stone-700">
                      Preferred Abuja Delivery Window *
                    </label>
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                        abujaHours.isSameDayAvailable
                          ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                          : 'bg-amber-50 text-[#C85A17] border border-amber-200'
                      }`}
                    >
                      {abujaHours.nextDeliveryLabel} ({abujaHours.watTimeFormatted})
                    </span>
                  </div>
                  <select
                    value={selectedDeliverySlot}
                    onChange={(e) => setSelectedDeliverySlot(e.target.value)}
                    className="w-full text-xs p-2.5 rounded-xl border border-stone-300 focus:ring-2 focus:ring-[#0f3e2e] focus:outline-none font-medium text-stone-800 bg-white"
                  >
                    {abujaHours.availableSlots.map((slot) => (
                      <option key={slot.id} value={slot.label}>
                        {slot.label} — {slot.sublabel}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-stone-700 mb-1">Rider / Delivery Instructions (Optional)</label>
                  <input
                    type="text"
                    value={deliveryInstructions}
                    onChange={(e) => setDeliveryInstructions(e.target.value)}
                    placeholder="e.g. Security will open gate; call on arrival"
                    className="w-full text-xs p-2.5 rounded-xl border border-stone-300 focus:ring-2 focus:ring-[#0f3e2e] focus:outline-none"
                  />
                </div>
              </div>
            </div>

            {/* Order Cost Breakdown */}
            <div className="p-4 rounded-2xl bg-[#FCFAF6] border border-stone-200/80 space-y-2 text-xs">
              <div className="flex justify-between text-stone-600">
                <span>Items Subtotal ({cart.length} items):</span>
                <span className="font-bold text-stone-900">₦{cartSubtotal.toLocaleString()}</span>
              </div>
              <div className="flex justify-between text-stone-600">
                <span className="flex items-center gap-1">
                  <span>Dispatch Fee ({currentDistrictObj.name}):</span>
                </span>
                <span className="font-bold text-stone-900">₦{deliveryFee.toLocaleString()}</span>
              </div>
              <div className="pt-2 border-t border-stone-200 flex justify-between text-sm font-black text-[#0f3e2e]">
                <span>Total Payable:</span>
                <span className="text-base">₦{grandTotal.toLocaleString()}</span>
              </div>
            </div>

            {/* NDPA Transparency & Market Price Alert Opt-in */}
            <div className="space-y-2 text-[11px] text-stone-600">
              <label className="flex items-start gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={marketingOptIn}
                  onChange={(e) => setMarketingOptIn(e.target.checked)}
                  className="mt-0.5 w-3.5 h-3.5 accent-[#0f3e2e] rounded"
                />
                <span>Send me weekly Abuja market price drops &amp; fresh seasonal harvest alerts.</span>
              </label>
              <p className="text-[10px] text-stone-400">
                We save your contact &amp; delivery details to fulfil your orders, send live rider updates, and pre-fill your future orders with no account signup required.
              </p>
            </div>

            {/* Submit to Payment Simulator */}
            <div className="pt-2 flex items-center justify-between gap-4">
              <button
                type="button"
                onClick={() => setIsCheckoutOpen(false)}
                className="text-xs font-semibold text-stone-500 hover:text-stone-800"
              >
                Cancel & Return
              </button>

              <button
                type="submit"
                className="bg-[#0f3e2e] hover:bg-[#16533f] text-white px-6 py-3.5 rounded-xl font-bold text-xs sm:text-sm shadow-md transition-all flex items-center gap-2"
              >
                <span>Continue to Pay ₦{grandTotal.toLocaleString()}</span>
                <ArrowRight className="w-4 h-4 text-emerald-300" />
              </button>
            </div>

          </form>
        ) : (
          /* STEP 2: Paystack Simulator Screen */
          <div className="p-4 sm:p-8 space-y-5 sm:space-y-6">
            
            {/* Paystack Header Mock */}
            <div className="bg-[#0b241b] text-white p-4 rounded-2xl flex flex-wrap items-center justify-between gap-2.5 shadow-xs">
              <div className="min-w-0">
                <p className="text-[10px] uppercase font-bold text-emerald-400 tracking-wider">MarketBasket Abuja Gateway</p>
                <p className="text-lg font-black mt-0.5 num">Pay ₦{grandTotal.toLocaleString()}</p>
                <p className="text-[11px] text-emerald-200/70 truncate">{email}</p>
              </div>
              <div className="shrink-0">
                <span className="inline-block whitespace-nowrap px-2.5 py-1 rounded-md text-[10px] font-extrabold uppercase bg-emerald-500 text-white">
                  Paystack Secured
                </span>
              </div>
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

            {/* Simulated Method Details */}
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

            {/* Simulated Action Button */}
            <div className="space-y-3">
              <button
                type="button"
                disabled={isProcessing}
                onClick={handleSimulatePaymentSuccess}
                className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm py-4 rounded-xl shadow-lg transition-all flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {isProcessing ? (
                  <span className="flex items-center gap-2">
                    <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    <span>Verifying Paystack Webhook...</span>
                  </span>
                ) : (
                  <>
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Pay ₦{grandTotal.toLocaleString()} Securely</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => setStep('details')}
                className="w-full text-center text-xs font-semibold text-stone-500 hover:text-stone-800 py-1"
              >
                ← Back to Delivery Details
              </button>
            </div>

          </div>
        )}

      </div>
    </div>
  );
};
