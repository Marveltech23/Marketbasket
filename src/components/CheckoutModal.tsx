import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { inferAbujaDistrictFromText } from '../lib/abujaLocation';
import { getAbujaOperatingStatus } from '../lib/abujaHours';
import confetti from 'canvas-confetti';
import { Badge, Button, FieldLabel, Input, Modal, Select } from './ui';
import {
  CreditCard,
  Building2,
  Smartphone,
  CheckCircle2,
  ArrowRight,
  Lock,
  LocateFixed,
  Loader2,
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
    showToast,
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
  const [deliveryInstructions, setDeliveryInstructions] = useState(
    customerProfile?.deliveryInstructions || ''
  );
  const [marketingOptIn, setMarketingOptIn] = useState<boolean>(
    customerProfile?.marketingOptIn ?? true
  );
  const [locationConfirmed, setLocationConfirmed] = useState<boolean>(false);

  const [showRestoreBox, setShowRestoreBox] = useState(false);
  const [restorePhone, setRestorePhone] = useState('');
  const [restoreEmail, setRestoreEmail] = useState('');
  const [isRestoring, setIsRestoring] = useState(false);

  const [paymentMethod, setPaymentMethod] = useState<
    'paystack_card' | 'paystack_transfer' | 'paystack_ussd'
  >('paystack_card');
  const [isProcessing, setIsProcessing] = useState(false);
  const [step, setStep] = useState<'details' | 'paystack_simulator'>('details');

  React.useEffect(() => {
    if (isCheckoutOpen) {
      setStep('details');
      setLocationConfirmed(false);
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

  const currentDistrictObj = districts.find((d) => d.name === district) || selectedDistrict;
  const deliveryFee = currentDistrictObj.deliveryFee;
  const grandTotal = cartSubtotal + deliveryFee;

  const handleDistrictChange = (distName: string) => {
    setDistrict(distName);
    const found = districts.find((d) => d.name === distName);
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

    showToast(
      `Order #${res.order.orderNumber} verified & placed! Total: ₦${res.order.total.toLocaleString()}`,
      'success'
    );
    setAccountInitialTab('orders');
    setActiveTab('account');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <Modal
      open={isCheckoutOpen}
      onClose={() => setIsCheckoutOpen(false)}
      maxWidthClass="max-w-2xl"
      title={step === 'details' ? 'Abuja Foodstuff Checkout' : 'Secure Paystack Payment'}
      subtitle={
        step === 'details'
          ? 'Delivery address & order verification'
          : 'Fast payment via Paystack'
      }
    >
      {step === 'details' ? (
        <form onSubmit={handleProceedToPayment} className="space-y-6">
          {/* Returning Customer Banner or Quick-Restore */}
          {customerProfile ? (
            <div className="p-3.5 bg-brand-soft rounded-card border border-brand-border flex items-center gap-2.5 text-[14px] text-ink">
              <CheckCircle2 className="w-4 h-4 text-brand shrink-0" strokeWidth={1.75} />
              <span>
                Welcome back, <strong className="font-semibold">{customerProfile.name}</strong>! Your Abuja delivery details are pre-filled.
              </span>
            </div>
          ) : (
            <div className="p-4 bg-subtle rounded-card border border-line text-[14px] space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-ink-secondary">
                  No account needed! Ordered with us before on another phone?
                </span>
                <button
                  type="button"
                  onClick={() => setShowRestoreBox(!showRestoreBox)}
                  className="font-medium text-brand hover:underline shrink-0"
                >
                  {showRestoreBox ? 'Hide' : 'Load my details'}
                </button>
              </div>
              {showRestoreBox && (
                <div className="pt-3 border-t border-line grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <Input
                    type="tel"
                    value={restorePhone}
                    onChange={(e) => setRestorePhone(e.target.value)}
                    placeholder="WhatsApp phone"
                  />
                  <Input
                    type="email"
                    value={restoreEmail}
                    onChange={(e) => setRestoreEmail(e.target.value)}
                    placeholder="Email address"
                  />
                  <Button
                    size="md"
                    disabled={isRestoring}
                    onClick={handleQuickRestore}
                    className="w-full"
                  >
                    {isRestoring ? 'Loading...' : 'Auto-Fill'}
                  </Button>
                </div>
              )}
            </div>
          )}

          {/* 1. Customer Information */}
          <div>
            <h3 className="text-[14px] font-semibold text-ink mb-3">1. Customer Information</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <FieldLabel htmlFor="co-name">Full Name *</FieldLabel>
                <Input
                  id="co-name"
                  type="text"
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="e.g. Chinedu Okafor"
                />
              </div>
              <div>
                <FieldLabel htmlFor="co-phone">Phone Number (WhatsApp) *</FieldLabel>
                <Input
                  id="co-phone"
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="e.g. 0803 123 4567"
                />
              </div>
              <div className="sm:col-span-2">
                <FieldLabel htmlFor="co-email">
                  Email Address (for Receipt &amp; History Recovery) *
                </FieldLabel>
                <Input
                  id="co-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="e.g. you@example.com"
                />
              </div>
            </div>
          </div>

          {/* 2. Abuja Delivery Address */}
          <div>
            <h3 className="text-[14px] font-semibold text-ink mb-3">2. Abuja Delivery Address</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="sm:col-span-2">
                <FieldLabel htmlFor="co-address">Street Address / House No. *</FieldLabel>
                <Input
                  id="co-address"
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
                />
              </div>
              <div>
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <label
                    htmlFor="co-district"
                    className="block text-[13px] font-medium text-ink-secondary"
                  >
                    District / Area in Abuja *
                  </label>
                  <button
                    type="button"
                    disabled={isDetectingLocation}
                    onClick={async () => {
                      const detected = await detectLocationDistrict(false);
                      if (detected) setDistrict(detected.name);
                    }}
                    className="inline-flex items-center gap-1 text-[12px] font-medium text-brand hover:text-brand-hover disabled:opacity-60"
                  >
                    {isDetectingLocation ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" strokeWidth={1.75} />
                    ) : (
                      <LocateFixed className="w-3.5 h-3.5" strokeWidth={1.75} />
                    )}
                    <span>{isDetectingLocation ? 'Locating...' : 'Detect'}</span>
                  </button>
                </div>
                <Select
                  id="co-district"
                  value={district}
                  onChange={(e) => handleDistrictChange(e.target.value)}
                >
                  {districts.map((d) => (
                    <option key={d.id} value={d.name}>
                      {d.name} ({d.zone} &middot; {d.estimatedHours})
                    </option>
                  ))}
                </Select>
              </div>
              <div>
                <FieldLabel htmlFor="co-landmark">Nearby Landmark (Optional)</FieldLabel>
                <Input
                  id="co-landmark"
                  type="text"
                  value={landmark}
                  onChange={(e) => setLandmark(e.target.value)}
                  placeholder="e.g. Near Banex Plaza"
                />
              </div>
              <div className="sm:col-span-2 space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label
                    htmlFor="co-window"
                    className="block text-[13px] font-medium text-ink-secondary"
                  >
                    Preferred Abuja Delivery Window *
                  </label>
                  <Badge tone={abujaHours.isSameDayAvailable ? 'success' : 'warning'}>
                    {abujaHours.nextDeliveryLabel} ({abujaHours.watTimeFormatted})
                  </Badge>
                </div>
                <Select
                  id="co-window"
                  value={selectedDeliverySlot}
                  onChange={(e) => setSelectedDeliverySlot(e.target.value)}
                >
                  {abujaHours.availableSlots.map((slot) => (
                    <option key={slot.id} value={slot.label}>
                      {slot.label} — {slot.sublabel}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="sm:col-span-2">
                <FieldLabel htmlFor="co-instructions">
                  Rider / Delivery Instructions (Optional)
                </FieldLabel>
                <Input
                  id="co-instructions"
                  type="text"
                  value={deliveryInstructions}
                  onChange={(e) => setDeliveryInstructions(e.target.value)}
                  placeholder="e.g. Security will open gate; call on arrival"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="flex items-start gap-2.5 p-3 rounded-control bg-subtle border border-line cursor-pointer text-[13px] text-ink">
                  <input
                    type="checkbox"
                    required
                    checked={locationConfirmed}
                    onChange={(e) => setLocationConfirmed(e.target.checked)}
                    className="w-4 h-4 mt-0.5 accent-brand shrink-0"
                  />
                  <span>
                    I confirm my Abuja delivery location is{' '}
                    <strong className="font-semibold">{currentDistrictObj.name}</strong> and the
                    street address above is accurate for dispatch delivery.
                  </span>
                </label>
              </div>
            </div>
          </div>

          {/* Order Cost Breakdown */}
          <div className="p-4 rounded-card bg-subtle border border-line space-y-2 text-[14px]">
            <div className="flex justify-between text-ink-secondary">
              <span>Items Subtotal ({cart.length} items):</span>
              <span className="font-medium text-ink num">₦{cartSubtotal.toLocaleString()}</span>
            </div>
            <div className="flex justify-between text-ink-secondary">
              <span>Dispatch Fee ({currentDistrictObj.name}):</span>
              <span className="font-medium text-ink num">₦{deliveryFee.toLocaleString()}</span>
            </div>
            <div className="pt-3 border-t border-line flex justify-between items-baseline">
              <span className="text-[15px] font-semibold text-ink">Total Payable:</span>
              <span className="text-[20px] font-semibold text-ink num tracking-[-0.02em]">
                ₦{grandTotal.toLocaleString()}
              </span>
            </div>
          </div>

          {/* NDPA Transparency & Market Price Alert Opt-in */}
          <div className="space-y-2 text-[13px] text-ink-secondary">
            <label className="flex items-start gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={marketingOptIn}
                onChange={(e) => setMarketingOptIn(e.target.checked)}
                className="mt-1 w-4 h-4 accent-brand rounded"
              />
              <span>
                Send me weekly Abuja market price drops &amp; fresh seasonal harvest alerts.
              </span>
            </label>
            <p className="text-[12px] text-ink-muted leading-[1.45]">
              We save your contact &amp; delivery details to fulfil your orders, send live rider updates, and pre-fill your future orders with no account signup required.
            </p>
          </div>

          {/* Actions */}
          <div className="pt-2 flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-3">
            <Button variant="ghost" fullWidthOnMobile onClick={() => setIsCheckoutOpen(false)}>
              Cancel &amp; Return
            </Button>

            <Button type="submit" size="lg" fullWidthOnMobile>
              <span className="num">Continue to Pay ₦{grandTotal.toLocaleString()}</span>
              <ArrowRight className="w-4 h-4" strokeWidth={1.75} />
            </Button>
          </div>
        </form>
      ) : (
        /* STEP 2: Paystack Simulator Screen */
        <div className="space-y-5">
          {/* Paystack Header */}
          <div className="bg-brand text-ink-inverse p-5 rounded-card flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[12px] font-medium text-white/75 flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5" strokeWidth={1.75} />
                <span>Food Basket Gateway</span>
              </p>
              <p className="text-[22px] font-semibold mt-1 num tracking-[-0.02em]">
                Pay ₦{grandTotal.toLocaleString()}
              </p>
              <p className="text-[13px] text-white/75 truncate">{email}</p>
            </div>
            <Badge tone="success" className="bg-surface text-brand border-transparent">
              Paystack Secured
            </Badge>
          </div>

          {/* Payment Method Selector */}
          <div className="grid grid-cols-3 gap-2.5">
            {(
              [
                { id: 'paystack_card', label: 'Card', icon: CreditCard },
                { id: 'paystack_transfer', label: 'Transfer', icon: Building2 },
                { id: 'paystack_ussd', label: 'USSD', icon: Smartphone },
              ] as const
            ).map((m) => {
              const Icon = m.icon;
              const active = paymentMethod === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setPaymentMethod(m.id)}
                  className={`min-h-[68px] p-3 rounded-card border text-[13px] font-medium flex flex-col items-center justify-center gap-1.5 transition-colors ${
                    active
                      ? 'border-brand bg-brand-soft text-brand'
                      : 'border-line bg-surface text-ink-secondary hover:border-line-strong hover:text-ink'
                  }`}
                >
                  <Icon className="w-4 h-4" strokeWidth={1.75} />
                  <span>{m.label}</span>
                </button>
              );
            })}
          </div>

          {/* Simulated Method Details */}
          {paymentMethod === 'paystack_card' && (
            <div className="p-4 bg-subtle rounded-card border border-line text-[14px] space-y-2.5">
              <div className="flex items-center justify-between text-ink-secondary">
                <span>Card Number</span>
                <span className="font-mono text-ink">4084 08 •••• •••• 1192</span>
              </div>
              <div className="flex items-center justify-between text-ink-secondary">
                <span>Expires</span>
                <span className="font-mono text-ink">12 / 28</span>
              </div>
              <p className="text-[12px] text-ink-muted">
                Simulating automated Paystack card authentication for Nigerian Mastercard/Visa/Verve.
              </p>
            </div>
          )}

          {paymentMethod === 'paystack_transfer' && (
            <div className="p-4 bg-subtle rounded-card border border-line text-[14px] space-y-2.5">
              <p className="font-medium text-ink">Simulated Dedicated Virtual Account:</p>
              <div className="bg-surface p-3.5 rounded-control border border-line flex items-center justify-between">
                <div>
                  <p className="text-[12px] text-ink-muted">Wema Bank / Titan</p>
                  <p className="text-[15px] font-semibold font-mono text-ink">9938 1204 88</p>
                </div>
                <Badge tone="success">Active</Badge>
              </div>
            </div>
          )}

          {paymentMethod === 'paystack_ussd' && (
            <div className="p-4 bg-subtle rounded-card border border-line text-[14px] space-y-2.5">
              <p className="font-medium text-ink">Simulated Bank USSD Code:</p>
              <div className="bg-surface p-3.5 rounded-control border border-line text-center font-mono font-semibold text-[15px] text-ink">
                *737*000*4928#
              </div>
            </div>
          )}

          {/* Pay Action */}
          <div className="space-y-3 pt-1">
            <Button
              size="lg"
              disabled={isProcessing}
              onClick={handleSimulatePaymentSuccess}
              className="w-full"
            >
              {isProcessing ? (
                <span className="flex items-center gap-2">
                  <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  <span>Verifying Paystack Webhook...</span>
                </span>
              ) : (
                <>
                  <CheckCircle2 className="w-4 h-4" strokeWidth={1.75} />
                  <span className="num">Pay ₦{grandTotal.toLocaleString()} Securely</span>
                </>
              )}
            </Button>

            <button
              type="button"
              onClick={() => setStep('details')}
              className="w-full min-h-[40px] text-center text-[13px] font-medium text-ink-muted hover:text-ink transition-colors"
            >
              ← Back to Delivery Details
            </button>
          </div>
        </div>
      )}
    </Modal>
  );
};
