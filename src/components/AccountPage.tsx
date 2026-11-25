import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { Order, OrderStatus, CustomListStatus } from '../types';
import { 
  Package, 
  ClipboardList, 
  MapPin, 
  CheckCircle2, 
  Clock, 
  Truck, 
  ShoppingBag, 
  Phone,
  Eye,
  Search,
  RotateCcw,
  UserCheck,
  ChevronDown,
  ChevronUp
} from 'lucide-react';

const CUSTOM_LIST_STEPS: { key: CustomListStatus; label: string }[] = [
  { key: 'submitted', label: 'List Received' },
  { key: 'under_review', label: 'Reviewing Items' },
  { key: 'market_survey', label: 'Market Survey' },
  { key: 'quotation_ready', label: 'Quotation Ready' },
  { key: 'approved', label: 'Approved & Active' },
];

export const AccountPage: React.FC = () => {
  const { 
    orders, 
    customRequests, 
    setActiveQuotationForModal, 
    selectedOrderForTracking, 
    setSelectedOrderForTracking,
    trackByReference,
    customerProfile,
    saveCustomerProfile,
    clearCustomerProfile,
    restoreCustomerSession,
    districts,
    selectedDistrict,
    isLiveDatabase,
    showToast,
    setActiveTab 
  } = useApp();

  const [activeAccountTab, setActiveAccountTab] = useState<'orders' | 'quotations' | 'addresses'>('orders');
  const [trackingCodeInput, setTrackingCodeInput] = useState('');
  const [trackingFeedback, setTrackingFeedback] = useState<string | null>(null);
  const [isLookingUp, setIsLookingUp] = useState(false);

  // Zero-Password History Recovery (if browser cache cleared or new device)
  const [showRestorePanel, setShowRestorePanel] = useState(!customerProfile);
  const [restorePhone, setRestorePhone] = useState('');
  const [restoreEmail, setRestoreEmail] = useState('');
  const [isRestoring, setIsRestoring] = useState(false);
  const [restoreFeedback, setRestoreFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  // Editable Saved Delivery Details (Tab 3)
  const [editName, setEditName] = useState(customerProfile?.name || '');
  const [editPhone, setEditPhone] = useState(customerProfile?.phone || '');
  const [editEmail, setEditEmail] = useState(customerProfile?.email || '');
  const [editDistrict, setEditDistrict] = useState(customerProfile?.district || selectedDistrict.name);
  const [editAddress, setEditAddress] = useState(customerProfile?.address || '');
  const [editLandmark, setEditLandmark] = useState(customerProfile?.landmark || '');

  React.useEffect(() => {
    if (customerProfile) {
      setEditName(customerProfile.name);
      setEditPhone(customerProfile.phone);
      setEditEmail(customerProfile.email);
      setEditDistrict(customerProfile.district || selectedDistrict.name);
      setEditAddress(customerProfile.address);
      setEditLandmark(customerProfile.landmark || '');
    }
  }, [customerProfile, selectedDistrict.name]);

  const handleTrackLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!trackingCodeInput.trim()) return;
    setIsLookingUp(true);
    setTrackingFeedback(null);
    const res = await trackByReference(trackingCodeInput);
    setIsLookingUp(false);
    setTrackingFeedback(res.message);
    if (res.ok && res.type === 'custom_request') {
      setActiveAccountTab('quotations');
    } else if (res.ok && res.type === 'order') {
      setActiveAccountTab('orders');
    }
  };

  const handleRestoreHistory = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsRestoring(true);
    setRestoreFeedback(null);
    const res = await restoreCustomerSession(restorePhone, restoreEmail);
    setIsRestoring(false);
    setRestoreFeedback({ ok: res.ok, text: res.message });
    if (res.ok) {
      setShowRestorePanel(false);
      if (res.ordersCount === 0 && res.requestsCount > 0) {
        setActiveAccountTab('quotations');
      }
    }
  };

  const handleSaveDeliveryDetails = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editName.trim() || !editPhone.trim() || !editEmail.trim() || !editAddress.trim()) {
      showToast('Please complete your name, phone, email, and Abuja address', 'warning');
      return;
    }
    saveCustomerProfile({
      name: editName.trim(),
      phone: editPhone.trim(),
      email: editEmail.trim(),
      district: editDistrict,
      address: editAddress.trim(),
      landmark: editLandmark.trim() || undefined,
      marketingOptIn: customerProfile?.marketingOptIn ?? true,
    });
    showToast('Saved your Abuja delivery details for faster future checkouts!', 'success');
  };

  const initials = customerProfile?.name
    ? customerProfile.name
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .map((n) => n[0]?.toUpperCase())
        .join('')
    : 'MB';

  const statusSteps: { key: OrderStatus; label: string; desc: string }[] = [
    { key: 'order_received', label: 'Order Received', desc: 'Order details recorded in system' },
    { key: 'payment_confirmed', label: 'Payment Confirmed', desc: 'Paystack transaction verified' },
    { key: 'shopping_in_progress', label: 'Shopping in Progress', desc: 'Market shoppers inspecting foodstuffs' },
    { key: 'checked_and_packed', label: 'Items Checked & Packed', desc: 'Quality inspection & crate packing passed' },
    { key: 'awaiting_dispatch', label: 'Awaiting Dispatch', desc: 'Assigned to dispatch rider' },
    { key: 'out_for_delivery', label: 'Out for Delivery', desc: 'Rider en route to your address' },
    { key: 'delivered', label: 'Delivered', desc: 'Successfully handed over' },
  ];

  const getStepIndex = (status: OrderStatus) => {
    return statusSteps.findIndex(s => s.key === status);
  };

  const selectedOrder = selectedOrderForTracking || orders[0];

  // Mobile drop-down accordion state (tapping an order expands tracker inline; tapping again closes it)
  const [expandedMobileOrderId, setExpandedMobileOrderId] = useState<string | null>(
    selectedOrderForTracking?.id || null
  );

  React.useEffect(() => {
    if (selectedOrderForTracking?.id) {
      setExpandedMobileOrderId(selectedOrderForTracking.id);
    }
  }, [selectedOrderForTracking?.id]);

  const handleOrderCardClick = (o: Order) => {
    setSelectedOrderForTracking(o);
    setExpandedMobileOrderId((prev) => (prev === o.id ? null : o.id));
  };

  const renderOrderTrackerContent = (order: Order, isMobileInline: boolean) => (
    <div className={isMobileInline ? 'p-4 sm:p-5 border-t border-stone-200 bg-[#FCFAF6]/60 space-y-6 animate-fade-in' : 'bg-white rounded-3xl border border-stone-200 shadow-card p-6 sm:p-8 space-y-8'}>
      {/* Tracking Header */}
      <div className={`flex flex-wrap items-start justify-between gap-3 ${isMobileInline ? 'pb-4' : 'pb-6'} border-b border-stone-200`}>
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className={`${isMobileInline ? 'text-base' : 'text-xl'} font-black text-stone-900 font-display`}>
              {order.orderNumber}
            </h2>
            {order.isCustomListOrder && (
              <span className="text-[10px] font-bold uppercase bg-amber-100 text-amber-900 px-2 py-0.5 rounded">
                Custom Run
              </span>
            )}
          </div>
          <p className="text-xs text-stone-500 mt-0.5">
            Placed on {new Date(order.createdAt).toLocaleDateString()} at {new Date(order.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
          </p>
        </div>

        <div className="text-left sm:text-right">
          <div className="flex items-center gap-1.5">
            <span className="text-xs font-semibold text-stone-500">Payment:</span>
            <span className="text-[11px] font-bold text-emerald-700 uppercase bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
              {order.paymentStatus}
            </span>
          </div>
          <p className="text-[11px] text-stone-400 mt-1">
            Method: {order.paymentMethod.replace(/_/g, ' ').toUpperCase()}
          </p>
        </div>
      </div>

      {/* Visual 7-Stage Stepper Tracker */}
      <div>
        <h3 className="text-xs font-bold text-stone-800 uppercase tracking-wider mb-5 flex items-center gap-1.5">
          <Truck className="w-4 h-4 text-[#E67E22]" />
          <span>Live Order Progress</span>
        </h3>

        <div className="relative pl-6 space-y-5 before:absolute before:left-2.5 before:top-2 before:bottom-2 before:w-0.5 before:bg-stone-200">
          {statusSteps.map((s, idx) => {
            const currentIdx = getStepIndex(order.orderStatus);
            const isDone = idx <= currentIdx;
            const isCurrent = idx === currentIdx;
            const stepEvents = (order.statusHistory || []).filter((h) => h.status === s.key);
            const latestStepEvent = stepEvents[stepEvents.length - 1];

            return (
              <div key={s.key} className="relative flex items-start gap-3 text-xs">
                <div className={`absolute -left-6 mt-0.5 w-5 h-5 rounded-full flex items-center justify-center text-white ring-4 ${isMobileInline ? 'ring-[#FCFAF6]' : 'ring-white'} ${
                  isDone ? 'bg-[#0f3e2e]' : 'bg-stone-300'
                } ${isCurrent ? 'ring-[#0f3e2e]/20 scale-110' : ''}`}>
                  {isDone ? (
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-300" />
                  ) : (
                    <span className="w-1.5 h-1.5 rounded-full bg-white" />
                  )}
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <p className={`font-bold ${isCurrent ? 'text-[#0f3e2e] text-sm' : isDone ? 'text-stone-800' : 'text-stone-400'}`}>
                      {s.label}
                      {isCurrent && (
                        <span className="ml-2 inline-block text-[10px] font-bold uppercase tracking-wider text-amber-700 bg-amber-50 px-2 py-0.5 rounded-full border border-amber-200">
                          Current Stage
                        </span>
                      )}
                    </p>
                    {latestStepEvent && (
                      <span className="text-[10px] text-stone-400 flex items-center gap-1 shrink-0">
                        <Clock className="w-3 h-3" />
                        {new Date(latestStepEvent.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-stone-500 mt-0.5 leading-relaxed">
                    {latestStepEvent ? latestStepEvent.note : s.desc}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Fulfilment Team & Assigned Dispatch Rider */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 p-4 rounded-2xl bg-white border border-stone-200 text-xs">
        <div>
          <p className="font-bold text-emerald-900 flex items-center gap-1.5 mb-1.5">
            <ShoppingBag className="w-3.5 h-3.5 text-emerald-700" />
            <span>Fulfilment Team</span>
          </p>
          <p className="text-stone-600">
            Hub: <strong>MarketBasket Abuja Order Desk</strong>
          </p>
          <p className="text-stone-500 mt-0.5">
            Shopper: {order.sourcing?.shopperName || 'Assigned Personal Shopper'}
          </p>
        </div>

        <div className="pt-3 sm:pt-0 border-t sm:border-t-0 sm:border-l border-stone-100 sm:pl-3.5">
          <p className="font-bold text-emerald-900 flex items-center gap-1.5 mb-1.5">
            <Truck className="w-3.5 h-3.5 text-[#E67E22]" />
            <span>Assigned Dispatch Rider</span>
          </p>
          {order.assignedRider ? (
            <div className="space-y-1">
              <p className="text-stone-900 font-bold text-sm">{order.assignedRider.name}</p>
              <a
                href={`tel:${order.assignedRider.phone}`}
                onClick={(e) => e.stopPropagation()}
                className="inline-flex items-center gap-1.5 text-[#0f3e2e] hover:underline font-mono font-semibold"
              >
                <Phone className="w-3 h-3 text-[#E67E22]" />
                <span>{order.assignedRider.phone}</span>
              </a>
              <div className="flex flex-wrap gap-1.5 pt-0.5">
                {order.assignedRider.vehicleType && (
                  <span className="text-[10px] bg-emerald-50 text-emerald-900 border border-emerald-200 px-2 py-0.5 rounded font-semibold">
                    {order.assignedRider.vehicleType}
                  </span>
                )}
                {order.assignedRider.vehiclePlate && (
                  <span className="text-[10px] bg-stone-200/80 text-stone-800 px-2 py-0.5 rounded font-mono font-bold">
                    Plate: {order.assignedRider.vehiclePlate}
                  </span>
                )}
                {order.assignedRider.eta && (
                  <span className="text-[10px] bg-amber-100 text-amber-900 px-2 py-0.5 rounded font-bold">
                    ETA: {order.assignedRider.eta}
                  </span>
                )}
              </div>
              {order.assignedRider.dispatchNote && (
                <p className="text-[11px] text-stone-600 italic pt-1">
                  “{order.assignedRider.dispatchNote}”
                </p>
              )}
            </div>
          ) : (
            <p className="text-stone-500 italic">Rider will be assigned as soon as your basket is packed.</p>
          )}
        </div>
      </div>

      {/* Items Summary Table */}
      <div>
        <h3 className="text-xs font-bold text-stone-800 uppercase tracking-wider mb-2">
          Order Foodstuffs ({order.items.length})
        </h3>
        <div className="bg-white border border-stone-200 rounded-2xl overflow-hidden divide-y divide-stone-100 text-xs">
          {order.items.map((item) => (
            <div key={item.id} className="p-3 sm:p-3.5 flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="font-bold text-stone-900">{item.productName}</p>
                <p className="text-[11px] text-[#E67E22]">{item.variantName} × {item.quantity}</p>
                {item.instructions && (
                  <p className="text-[10px] text-stone-500 italic mt-0.5">
                    Note: {item.instructions}
                  </p>
                )}
              </div>
              <span className="font-bold text-[#0f3e2e] shrink-0">
                ₦{item.subtotal.toLocaleString()}
              </span>
            </div>
          ))}
        </div>

        <div className="mt-3 p-3 bg-stone-100/80 rounded-xl flex flex-col sm:flex-row sm:justify-between sm:items-center gap-1.5 text-xs text-stone-600">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
            <span>Subtotal: ₦{order.subtotal.toLocaleString()}</span>
            <span>•</span>
            <span>Delivery ({order.customer.district}): ₦{order.deliveryFee.toLocaleString()}</span>
          </div>
          <span className="font-black text-sm text-[#0f3e2e]">
            Total: ₦{order.total.toLocaleString()}
          </span>
        </div>
      </div>

      {/* Delivery Location */}
      <div className="text-xs text-stone-600 pt-2 border-t border-stone-200">
        <p className="font-bold text-stone-800">Delivering To:</p>
        <p>{order.customer.address}, {order.customer.district}, Abuja</p>
        {order.customer.landmark && (
          <p className="text-stone-500 mt-0.5">Landmark: {order.customer.landmark}</p>
        )}
      </div>

      {/* Quick Collapse Button on Mobile */}
      {isMobileInline && (
        <button
          type="button"
          onClick={() => setExpandedMobileOrderId(null)}
          className="w-full py-2.5 rounded-xl bg-white hover:bg-stone-100 border border-stone-300 text-xs font-bold text-stone-700 flex items-center justify-center gap-1.5 transition-colors"
        >
          <ChevronUp className="w-4 h-4 text-[#0f3e2e]" />
          <span>Hide Order Tracker</span>
        </button>
      )}
    </div>
  );

  return (
    <div className="py-10 sm:py-14 bg-[#FCFAF6] min-h-screen">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Editorial Customer Header Bar (Hairline-separated, no puffy card) */}
        <div className="pb-6 mb-6 border-b border-stone-200 flex flex-col md:flex-row items-start md:items-end justify-between gap-5">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-[#0f3e2e] text-white flex items-center justify-center font-bold text-lg shrink-0">
              {initials}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-2xl sm:text-3xl font-extrabold text-[#0f3e2e] font-display tracking-tight">
                  {customerProfile ? `Welcome back, ${customerProfile.name}` : 'My Orders & Market Lists'}
                </h1>
                <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-[#EBF4EE] text-[#0f3e2e]">
                  {customerProfile ? 'Returning Buyer' : 'No Signup Needed'}
                </span>
              </div>
              {customerProfile ? (
                <div className="flex flex-wrap items-center gap-2 text-xs text-stone-500 mt-1">
                  <span>{customerProfile.email} &middot; {customerProfile.phone} &middot; {customerProfile.district}</span>
                  <button
                    type="button"
                    onClick={() => setShowRestorePanel(!showRestorePanel)}
                    className="text-[#0f3e2e] font-semibold underline hover:text-[#16533f]"
                  >
                    Restore older records
                  </button>
                  <span>&middot;</span>
                  <button
                    type="button"
                    onClick={clearCustomerProfile}
                    className="text-stone-400 hover:text-rose-600 underline"
                  >
                    Clear device profile
                  </button>
                </div>
              ) : (
                <p className="text-xs sm:text-sm text-stone-500 mt-1">
                  Track your Abuja foodstuff orders, dispatch riders, and custom quotations — no password required.
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => setActiveTab('custom-list')}
              className="bg-[#E67E22] hover:bg-[#D35400] text-white text-xs font-bold px-4 py-2.5 rounded-lg transition-colors flex items-center gap-1.5"
            >
              <ClipboardList className="w-3.5 h-3.5" />
              <span>Send Custom List</span>
            </button>
            <button
              onClick={() => setActiveTab('shop')}
              className="bg-[#0f3e2e] hover:bg-[#16533f] text-white text-xs font-bold px-4 py-2.5 rounded-lg transition-colors flex items-center gap-1.5"
            >
              <ShoppingBag className="w-3.5 h-3.5 text-emerald-200" />
              <span>Shop Foodstuffs</span>
            </button>
          </div>
        </div>

        {/* Zero-Password History Recovery Strip */}
        {showRestorePanel && (
          <div className="bg-[#0f3e2e] text-white rounded-xl p-5 sm:p-6 mb-6 space-y-4">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-start gap-3">
                <RotateCcw className="w-5 h-5 text-[#F39C4F] shrink-0 mt-0.5" />
                <div>
                  <h2 className="text-sm sm:text-base font-bold text-white">
                    Ordered before or cleared your browser? Restore your records
                  </h2>
                  <p className="text-xs text-emerald-200/85 mt-0.5">
                    Enter the WhatsApp phone number &amp; email used on a previous order to restore your saved Abuja address, past orders, and custom lists.
                  </p>
                </div>
              </div>
              {customerProfile && (
                <button
                  type="button"
                  onClick={() => setShowRestorePanel(false)}
                  className="text-xs text-emerald-300 hover:text-white shrink-0"
                >
                  Close
                </button>
              )}
            </div>

            <form onSubmit={handleRestoreHistory} className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
              <input
                type="tel"
                required
                value={restorePhone}
                onChange={(e) => setRestorePhone(e.target.value)}
                placeholder="WhatsApp Phone (e.g. 0803 123 4567)"
                className="sm:col-span-4 px-3.5 py-2.5 rounded-xl text-xs bg-white text-stone-900 placeholder-stone-400 focus:outline-none focus:ring-2 focus:ring-amber-400"
              />
              <input
                type="email"
                required
                value={restoreEmail}
                onChange={(e) => setRestoreEmail(e.target.value)}
                placeholder="Email used on previous order"
                className="sm:col-span-5 px-3.5 py-2.5 rounded-xl text-xs bg-white text-stone-900 placeholder-stone-400 focus:outline-none focus:ring-2 focus:ring-amber-400"
              />
              <button
                type="submit"
                disabled={isRestoring}
                className="sm:col-span-3 bg-amber-400 hover:bg-amber-300 text-stone-950 font-black text-xs px-4 py-2.5 rounded-xl transition-all flex items-center justify-center gap-1.5 disabled:opacity-60"
              >
                <UserCheck className="w-4 h-4" />
                <span>{isRestoring ? 'Restoring...' : 'Restore My Records'}</span>
              </button>
            </form>

            {restoreFeedback && (
              <div className={`text-xs px-3.5 py-2 rounded-xl border ${
                restoreFeedback.ok
                  ? 'bg-emerald-900/60 border-emerald-500/50 text-emerald-100'
                  : 'bg-amber-950/60 border-amber-400/50 text-amber-200'
              }`}>
                {restoreFeedback.text}
              </div>
            )}
          </div>
        )}

        {/* Live Order / Custom List Lookup Bar */}
        <div className="bg-white rounded-2xl p-4 sm:p-5 border border-stone-200/80 shadow-xs mb-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 text-xs">
            <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${isLiveDatabase ? 'bg-emerald-500 animate-pulse' : 'bg-amber-500'}`} />
            <div>
              <p className="font-bold text-stone-900">
                {isLiveDatabase ? 'Live Order & Custom List Tracking Active' : 'Order & Custom List Tracker'}
              </p>
              <p className="text-[11px] text-stone-500">
                Fulfilment stages, rider details &amp; quotations update automatically — or track by reference code:
              </p>
            </div>
          </div>

          <form onSubmit={handleTrackLookup} className="flex items-center gap-2 w-full md:w-auto">
            <div className="relative flex-1 md:w-64">
              <Search className="w-3.5 h-3.5 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={trackingCodeInput}
                onChange={(e) => setTrackingCodeInput(e.target.value)}
                placeholder="MB-ABJ-... or REQ-ABJ-..."
                className="w-full pl-8 pr-3 py-2 text-xs font-mono rounded-xl border border-stone-300 focus:ring-2 focus:ring-[#0f3e2e] focus:outline-none bg-stone-50"
              />
            </div>
            <button
              type="submit"
              disabled={isLookingUp}
              className="bg-[#0f3e2e] hover:bg-[#16533f] text-white text-xs font-bold px-4 py-2 rounded-xl transition-all shrink-0 disabled:opacity-50"
            >
              {isLookingUp ? 'Checking...' : 'Track'}
            </button>
          </form>
        </div>

        {trackingFeedback && (
          <div className="mb-6 px-4 py-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 font-medium">
            {trackingFeedback}
          </div>
        )}

        {/* Navigation Tabs (Horizontally scrollable & crisp on mobile) */}
        <div className="flex overflow-x-auto border-b border-stone-200 mb-6 sm:mb-8 gap-4 sm:gap-6 text-xs sm:text-sm font-bold -mx-1 px-1">
          <button
            onClick={() => setActiveAccountTab('orders')}
            className={`pb-3 border-b-2 flex items-center gap-2 whitespace-nowrap shrink-0 transition-all ${
              activeAccountTab === 'orders'
                ? 'border-[#0f3e2e] text-[#0f3e2e]'
                : 'border-transparent text-stone-500 hover:text-stone-800'
            }`}
          >
            <Package className="w-4 h-4 shrink-0" />
            <span>Order History &amp; Tracking ({orders.length})</span>
          </button>

          <button
            onClick={() => setActiveAccountTab('quotations')}
            className={`pb-3 border-b-2 flex items-center gap-2 whitespace-nowrap shrink-0 transition-all relative ${
              activeAccountTab === 'quotations'
                ? 'border-[#0f3e2e] text-[#0f3e2e]'
                : 'border-transparent text-stone-500 hover:text-stone-800'
            }`}
          >
            <ClipboardList className="w-4 h-4 shrink-0" />
            <span>Custom Lists &amp; Quotations ({customRequests.length})</span>
            {customRequests.some(r => r.status === 'quotation_ready') && (
              <span className="w-2 h-2 rounded-full bg-[#E67E22] ml-0.5 animate-ping" />
            )}
          </button>

          <button
            onClick={() => setActiveAccountTab('addresses')}
            className={`pb-3 border-b-2 flex items-center gap-2 whitespace-nowrap shrink-0 transition-all ${
              activeAccountTab === 'addresses'
                ? 'border-[#0f3e2e] text-[#0f3e2e]'
                : 'border-transparent text-stone-500 hover:text-stone-800'
            }`}
          >
            <MapPin className="w-4 h-4 shrink-0" />
            <span>Saved Abuja Addresses</span>
          </button>
        </div>

        {/* TAB 1: Orders and Live Stepper Tracker (Mobile Inline Dropdown + Desktop Split Pane) */}
        {activeAccountTab === 'orders' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
            
            {/* Orders List (Full-width expandable dropdown cards on mobile; 5-col sidebar on desktop) */}
            <div className="lg:col-span-5 space-y-3">
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-xs font-bold text-stone-700 uppercase tracking-wider">
                  Your Orders ({orders.length})
                </h3>
                <span className="lg:hidden text-[11px] text-stone-400">
                  Tap an order to view live tracker
                </span>
              </div>

              {orders.length === 0 ? (
                <div className="p-8 bg-white rounded-2xl border border-stone-200 text-center space-y-3">
                  <p className="text-xs text-stone-500">
                    No orders found on this device yet.
                  </p>
                  <button
                    onClick={() => setActiveTab('shop')}
                    className="bg-[#0f3e2e] hover:bg-[#16533f] text-white text-xs font-bold px-4 py-2 rounded-xl"
                  >
                    Browse Abuja Foodstuffs
                  </button>
                </div>
              ) : (
                orders.map((o) => {
                  const isSelected = selectedOrder?.id === o.id;
                  const isMobileExpanded = expandedMobileOrderId === o.id;
                  const isDelivered = o.orderStatus === 'delivered';

                  return (
                    <div
                      key={o.id}
                      className={`rounded-2xl border overflow-hidden transition-all bg-white ${
                        isSelected || isMobileExpanded
                          ? 'border-[#0f3e2e] ring-2 ring-[#0f3e2e]/15 shadow-md'
                          : 'border-stone-200 hover:border-stone-300 shadow-xs'
                      }`}
                    >
                      {/* Clickable Order Header (Toggles dropdown on mobile, selects pane on desktop) */}
                      <button
                        type="button"
                        onClick={() => handleOrderCardClick(o)}
                        aria-expanded={isMobileExpanded}
                        className="w-full text-left p-4 transition-colors hover:bg-stone-50/70 focus:outline-none"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-xs font-bold text-stone-900">
                            {o.orderNumber}
                          </span>
                          <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full shrink-0 ${
                            isDelivered
                              ? 'bg-emerald-100 text-emerald-900'
                              : o.orderStatus === 'out_for_delivery'
                              ? 'bg-blue-100 text-blue-900'
                              : 'bg-amber-100 text-amber-900'
                          }`}>
                            {o.orderStatus.replace(/_/g, ' ')}
                          </span>
                        </div>

                        <div className="mt-2 text-xs text-stone-600 flex items-center justify-between gap-2">
                          <span>{o.items.length} foodstuff item{o.items.length === 1 ? '' : 's'}</span>
                          <span className="font-bold text-[#0f3e2e] text-sm">₦{o.total.toLocaleString()}</span>
                        </div>

                        <div className="mt-2.5 pt-2.5 border-t border-stone-100 text-[11px] text-stone-400 flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="shrink-0">{new Date(o.createdAt).toLocaleDateString()}</span>
                            <span>•</span>
                            <span className="text-emerald-700 font-medium truncate">📍 {o.customer.district}</span>
                          </div>

                          {/* Clear Mobile Dropdown Toggle Pill */}
                          <span className={`lg:hidden inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold shrink-0 transition-colors ${
                            isMobileExpanded
                              ? 'bg-[#0f3e2e] text-white'
                              : 'bg-emerald-50 text-[#0f3e2e] border border-emerald-200'
                          }`}>
                            <span>{isMobileExpanded ? 'Hide Track' : 'Track Live'}</span>
                            <ChevronDown className={`w-3.5 h-3.5 transition-transform duration-200 ${isMobileExpanded ? 'rotate-180' : ''}`} />
                          </span>
                        </div>
                      </button>

                      {/* Mobile Inline Drop-Down Order Tracker (Zero scrolling down required!) */}
                      {isMobileExpanded && (
                        <div className="lg:hidden">
                          {renderOrderTrackerContent(o, true)}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>

            {/* Desktop Order Tracking & Details Pane (7 cols — hidden on mobile since mobile drops down inline!) */}
            <div className="hidden lg:block lg:col-span-7">
              {selectedOrder ? (
                renderOrderTrackerContent(selectedOrder, false)
              ) : (
                <div className="bg-white rounded-3xl p-10 text-center text-stone-400 border border-stone-200 text-xs">
                  Select an order on the left to view live progress and dispatch rider details.
                </div>
              )}
            </div>

          </div>
        )}

        {/* TAB 2: Custom Lists & Quotations */}
        {activeAccountTab === 'quotations' && (
          <div className="space-y-6">
            <div className="bg-white rounded-3xl border border-stone-200 shadow-xs p-6 sm:p-8">
              <h3 className="text-base font-bold text-stone-900 mb-1">
                Your Custom Shopping Requests & Quotations
              </h3>
              <p className="text-xs text-stone-500 mb-6">
                Review prepared market quotes, inspect item prices, and approve or request adjustments.
              </p>

              {customRequests.length === 0 ? (
                <div className="p-8 text-center text-xs text-stone-500">
                  No custom lists submitted yet.
                </div>
              ) : (
                <div className="space-y-5">
                  {customRequests.map((req) => {
                    const hasQuotation = !!req.quotation;
                    const isAwaitingApproval = req.quotation?.status === 'awaiting_customer_approval';
                    const isApproved = req.status === 'approved' || req.quotation?.status === 'approved_and_paid';
                    const currentStageIdx = CUSTOM_LIST_STEPS.findIndex((s) => s.key === req.status);
                    const linkedOrder = req.linkedOrderNumber
                      ? orders.find((o) => o.orderNumber === req.linkedOrderNumber)
                      : orders.find((o) => o.quotationId && o.quotationId === req.quotation?.id);

                    return (
                      <div 
                        key={req.id}
                        className="p-5 sm:p-6 rounded-2xl bg-[#FCFAF6] border border-stone-200 hover:border-emerald-300 transition-all space-y-4"
                      >
                        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-mono text-xs font-bold text-stone-900">
                                {req.requestNumber}
                              </span>
                              <span className={`text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full ${
                                isApproved 
                                  ? 'bg-emerald-100 text-emerald-900' 
                                  : isAwaitingApproval
                                  ? 'bg-amber-100 text-amber-900 ring-1 ring-amber-300'
                                  : req.status === 'market_survey'
                                  ? 'bg-blue-100 text-blue-900'
                                  : req.status === 'declined'
                                  ? 'bg-rose-100 text-rose-900'
                                  : 'bg-stone-200 text-stone-800'
                              }`}>
                                {req.status.replace(/_/g, ' ')}
                              </span>
                            </div>

                            <p className="text-xs text-stone-700 font-medium">
                              {req.items.length} requested items ({req.items.map(i => i.foodstuffName).slice(0, 4).join(', ')}{req.items.length > 4 ? '...' : ''})
                            </p>

                            <p className="text-[11px] text-stone-500">
                              Submitted on {new Date(req.createdAt).toLocaleDateString()} for 📍 {req.district}
                            </p>
                          </div>

                          {/* Primary Actions */}
                          <div className="flex flex-wrap items-center gap-2">
                            {hasQuotation && isAwaitingApproval && (
                              <button
                                onClick={() => setActiveQuotationForModal(req.quotation!)}
                                className="bg-[#0f3e2e] hover:bg-[#16533f] text-white text-xs font-bold px-4 py-2.5 rounded-xl transition-all flex items-center gap-2 shadow-sm animate-pulse"
                              >
                                <Eye className="w-4 h-4 text-emerald-300" />
                                <span>Review &amp; Approve Quote (₦{req.quotation?.totalPayable.toLocaleString()})</span>
                              </button>
                            )}

                            {isApproved && linkedOrder && (
                              <button
                                onClick={() => {
                                  setSelectedOrderForTracking(linkedOrder);
                                  setActiveAccountTab('orders');
                                }}
                                className="bg-[#0f3e2e] hover:bg-[#16533f] text-white text-xs font-bold px-4 py-2 rounded-xl flex items-center gap-1.5 shadow-xs"
                              >
                                <Truck className="w-3.5 h-3.5 text-emerald-300" />
                                <span>Track Live Order ({linkedOrder.orderNumber})</span>
                              </button>
                            )}

                            {isApproved && !linkedOrder && (
                              <span className="text-xs font-bold text-emerald-800 bg-emerald-50 px-3 py-1.5 rounded-xl border border-emerald-200 flex items-center gap-1.5">
                                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                                <span>Approved &amp; In Shopping Queue</span>
                              </span>
                            )}
                          </div>
                        </div>

                        {/* 5-Stage Custom List Fulfilment Progress Bar */}
                        {req.status !== 'declined' && (
                          <div className="pt-2 border-t border-stone-200/80">
                            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                              {CUSTOM_LIST_STEPS.map((step, idx) => {
                                const done = currentStageIdx >= idx;
                                const active = currentStageIdx === idx;
                                return (
                                  <div
                                    key={step.key}
                                    className={`p-2 rounded-xl border text-[11px] flex items-center gap-1.5 ${
                                      active
                                        ? 'bg-[#0f3e2e] text-white border-[#0f3e2e] font-bold shadow-xs'
                                        : done
                                        ? 'bg-emerald-50 text-emerald-900 border-emerald-200 font-semibold'
                                        : 'bg-white text-stone-400 border-stone-200'
                                    }`}
                                  >
                                    <span className={`w-4 h-4 rounded-full text-[9px] flex items-center justify-center shrink-0 font-bold ${
                                      active ? 'bg-amber-400 text-stone-950' : done ? 'bg-emerald-600 text-white' : 'bg-stone-200 text-stone-500'
                                    }`}>
                                      {idx + 1}
                                    </span>
                                    <span className="truncate">{step.label}</span>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        )}

                        {/* Live Staff Progress Updates Feed */}
                        {req.statusHistory && req.statusHistory.length > 0 && (
                          <div className="bg-white rounded-xl border border-stone-200/80 p-3 space-y-1.5">
                            <p className="text-[10px] font-bold uppercase tracking-wider text-stone-500">
                              Live Market Desk Updates
                            </p>
                            <div className="space-y-1.5">
                              {[...req.statusHistory].reverse().map((update, uIdx) => (
                                <div key={uIdx} className="text-xs flex items-start justify-between gap-3">
                                  <div className="flex items-start gap-2">
                                    <span className="w-1.5 h-1.5 rounded-full bg-[#E67E22] mt-1.5 shrink-0" />
                                    <p className="text-stone-700 leading-relaxed">
                                      <span className="font-bold text-[#0f3e2e] uppercase text-[10px] mr-1.5">
                                        {update.status.replace(/_/g, ' ')}:
                                      </span>
                                      {update.note}
                                    </p>
                                  </div>
                                  <span className="text-[10px] text-stone-400 shrink-0 whitespace-nowrap">
                                    {new Date(update.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                  </span>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 3: Saved Delivery Details (Editable & Synced with Zero Signup) */}
        {activeAccountTab === 'addresses' && (
          <div className="bg-white rounded-3xl border border-stone-200 shadow-xs p-6 sm:p-8 space-y-5">
            <div>
              <h3 className="text-base font-bold text-stone-900">
                My Saved Abuja Delivery Details
              </h3>
              <p className="text-xs text-stone-500 mt-0.5">
                Save your contact and address once — we remember your name and pre-fill future checkouts automatically without requiring an account password.
              </p>
            </div>

            <form onSubmit={handleSaveDeliveryDetails} className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div>
                <label className="block font-semibold text-stone-700 mb-1">Full Name *</label>
                <input
                  type="text"
                  required
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  placeholder="e.g. Chinedu Okafor"
                  className="w-full p-2.5 rounded-xl border border-stone-300 focus:ring-2 focus:ring-[#0f3e2e] focus:outline-none"
                />
              </div>
              <div>
                <label className="block font-semibold text-stone-700 mb-1">WhatsApp Phone Number *</label>
                <input
                  type="tel"
                  required
                  value={editPhone}
                  onChange={(e) => setEditPhone(e.target.value)}
                  placeholder="e.g. 0803 123 4567"
                  className="w-full p-2.5 rounded-xl border border-stone-300 focus:ring-2 focus:ring-[#0f3e2e] focus:outline-none"
                />
              </div>
              <div>
                <label className="block font-semibold text-stone-700 mb-1">Email Address *</label>
                <input
                  type="email"
                  required
                  value={editEmail}
                  onChange={(e) => setEditEmail(e.target.value)}
                  placeholder="e.g. you@example.com"
                  className="w-full p-2.5 rounded-xl border border-stone-300 focus:ring-2 focus:ring-[#0f3e2e] focus:outline-none"
                />
              </div>
              <div>
                <label className="block font-semibold text-stone-700 mb-1">Abuja District *</label>
                <select
                  value={editDistrict}
                  onChange={(e) => setEditDistrict(e.target.value)}
                  className="w-full p-2.5 rounded-xl border border-stone-300 bg-white font-medium"
                >
                  {districts.map((d) => (
                    <option key={d.id} value={d.name}>
                      {d.name} ({d.zone}) — ₦{d.deliveryFee.toLocaleString()}
                    </option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="block font-semibold text-stone-700 mb-1">Abuja Street Address / Estate *</label>
                <input
                  type="text"
                  required
                  value={editAddress}
                  onChange={(e) => setEditAddress(e.target.value)}
                  placeholder="e.g. House 14, 3rd Avenue, Gwarinpa Estate"
                  className="w-full p-2.5 rounded-xl border border-stone-300 focus:ring-2 focus:ring-[#0f3e2e] focus:outline-none"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block font-semibold text-stone-700 mb-1">Nearby Landmark (Optional)</label>
                <input
                  type="text"
                  value={editLandmark}
                  onChange={(e) => setEditLandmark(e.target.value)}
                  placeholder="e.g. Behind Sahad Stores or Near Banex Plaza"
                  className="w-full p-2.5 rounded-xl border border-stone-300 focus:ring-2 focus:ring-[#0f3e2e] focus:outline-none"
                />
              </div>
              <div className="sm:col-span-2 flex justify-end pt-2">
                <button
                  type="submit"
                  className="bg-[#0f3e2e] hover:bg-[#16533f] text-white font-bold px-6 py-3 rounded-xl shadow-sm transition-all"
                >
                  Save My Delivery Details
                </button>
              </div>
            </form>
          </div>
        )}

      </div>
    </div>
  );
};
