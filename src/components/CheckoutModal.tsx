import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { inferAbujaDistrictFromText } from '../lib/abujaLocation';
import { getAbujaOperatingStatus } from '../lib/abujaHours';
import { DELIVERY_POLICY } from '../lib/businessConfig';
import { Badge, Button, FieldLabel, Input, Modal, Select } from './ui';
import { CheckCircle2, ArrowRight, Lock, LocateFixed, Loader2 } from 'lucide-react';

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
    setOrderAwaitingPayment,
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
  const [riderPaymentAgreed, setRiderPaymentAgreed] = useState<boolean>(false);

  const [showRestoreBox, setShowRestoreBox] = useState(false);
  const [restorePhone, setRestorePhone] = useState('');
  const [restoreEmail, setRestoreEmail] = useState('');
  const [isRestoring, setIsRestoring] = useState(false);

  const [isProcessing, setIsProcessing] = useState(false);

  React.useEffect(() => {
    if (isCheckoutOpen) {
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
  // Delivery is paid by the customer directly to the rider on arrival, so the
  // online total is the foodstuffs subtotal only (the server enforces this).
  const grandTotal = cartSubtotal;

  const handleDistrictChange = (distName: string) => {
    setDistrict(distName);
    const found = districts.find((d) => d.name === distName);
    if (found) setSelectedDistrict(found);
  };

  // 1. The server creates the order from database prices (payment: pending).
  // 2. The Monnify payment window opens for that order (OrderPaymentModal).
  // 3. The order only becomes paid once Monnify confirms it server-side.
  const handleProceedToPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isProcessing) return;
    if (!customerName || !phone || !email || !address) {
      showToast('Please complete all required customer & delivery fields', 'warning');
      return;
    }
    if (!riderPaymentAgreed) {
      showToast('Please confirm that you will pay the rider for delivery on arrival', 'warning');
      return;
    }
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
      'monnify',
      marketingOptIn
    );

    setIsProcessing(false);

    if (!res.ok || !res.order) {
      return;
    }

    setIsCheckoutOpen(false);

    if (res.order.paymentStatus === 'paid') {
      // Offline demo mode (no Supabase): nothing to pay online.
      showToast(`Order #${res.order.orderNumber} placed!`, 'success');
      setActiveTab('account');
      return;
    }
    setOrderAwaitingPayment(res.order);
  };

  return (
    <Modal
      open={isCheckoutOpen}
      onClose={() => setIsCheckoutOpen(false)}
      maxWidthClass="max-w-2xl"
      title="Abuja Foodstuff Checkout"
      subtitle="Delivery address & order verification"
    >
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
            <div className="flex justify-between gap-3 text-ink-secondary">
              <span>Delivery ({currentDistrictObj.name}):</span>
              <span className="font-medium text-ink text-right">{DELIVERY_POLICY.lineLabel}</span>
            </div>
            <div className="pt-3 border-t border-line flex justify-between items-baseline">
              <span className="text-[15px] font-semibold text-ink">Pay Now (foodstuffs):</span>
              <span className="text-[20px] font-semibold text-ink num tracking-[-0.02em]">
                ₦{grandTotal.toLocaleString()}
              </span>
            </div>
          </div>

          {/* Delivery is paid to the rider on arrival */}
          <div className="p-3 rounded-control bg-amber-50 border border-amber-200 text-[13px] text-ink space-y-2">
            <p>
              <strong className="font-semibold">{DELIVERY_POLICY.shortNote}</strong>{' '}
              {DELIVERY_POLICY.estimate} We'll send you the rider's name, phone number and exact fare
              before they arrive.
            </p>
            <label className="flex items-start gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                required
                checked={riderPaymentAgreed}
                onChange={(e) => setRiderPaymentAgreed(e.target.checked)}
                className="w-4 h-4 mt-0.5 accent-brand shrink-0"
              />
              <span>{DELIVERY_POLICY.consent}</span>
            </label>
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

            <Button type="submit" size="lg" fullWidthOnMobile disabled={isProcessing}>
              {isProcessing ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" strokeWidth={1.75} />
                  <span>Saving your order…</span>
                </>
              ) : (
                <>
                  <Lock className="w-4 h-4" strokeWidth={1.75} />
                  <span className="num">Continue to Pay ₦{grandTotal.toLocaleString()}</span>
                  <ArrowRight className="w-4 h-4" strokeWidth={1.75} />
                </>
              )}
            </Button>
          </div>
        </form>
    </Modal>
  );
};
