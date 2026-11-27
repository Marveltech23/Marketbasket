import React, { useState, useEffect } from 'react';
import { useApp } from '../context/AppContext';
import { Order, OrderStatus, CustomListStatus, CustomShoppingRequest } from '../types';
import {
  Package,
  ClipboardList,
  MapPin,
  CheckCircle2,
  Truck,
  ShoppingBag,
  Phone,
  Eye,
  Search,
  RotateCcw,
  UserCheck,
  ChevronDown,
  ChevronUp,
  ArrowRight,
  Clock,
} from 'lucide-react';

const ORDER_STEPS: { key: OrderStatus; label: string; shortLabel: string; desc: string }[] = [
  { key: 'order_received', label: 'Order Received', shortLabel: 'Received', desc: 'Order logged at Abuja order desk' },
  { key: 'payment_confirmed', label: 'Payment Confirmed', shortLabel: 'Paid', desc: 'Payment verified on server' },
  { key: 'shopping_in_progress', label: 'Shopping in Progress', shortLabel: 'Shopping', desc: 'Personal shopper selecting fresh items' },
  { key: 'checked_and_packed', label: 'Checked & Packed', shortLabel: 'Packed', desc: 'Quality checked & packed hygienically' },
  { key: 'awaiting_dispatch', label: 'Awaiting Dispatch', shortLabel: 'Dispatching', desc: 'Queued for Abuja dispatch rider' },
  { key: 'out_for_delivery', label: 'Out for Delivery', shortLabel: 'On the Way', desc: 'Rider en route to your address' },
  { key: 'delivered', label: 'Delivered', shortLabel: 'Delivered', desc: 'Handed over safely' },
];

const CUSTOM_LIST_STEPS: { key: CustomListStatus; label: string }[] = [
  { key: 'submitted', label: 'List Received' },
  { key: 'under_review', label: 'Reviewing' },
  { key: 'market_survey', label: 'Checking Prices' },
  { key: 'quotation_ready', label: 'Quote Ready' },
  { key: 'approved', label: 'Approved' },
];

const formatCustomStatus = (status: CustomListStatus): string => {
  const map: Record<CustomListStatus, string> = {
    submitted: 'List Received',
    under_review: 'Reviewing Items',
    market_survey: 'Checking Prices',
    quotation_ready: 'Quote Ready',
    approved: 'Approved & Active',
    declined: 'Needs Revision',
  };
  return map[status] || status.replace(/_/g, ' ');
};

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
    setActiveTab,
    accountInitialTab,
  } = useApp();

  const [activeAccountTab, setActiveAccountTab] = useState<'orders' | 'quotations' | 'addresses'>(
    accountInitialTab || 'orders'
  );

  // Sync tab whenever another flow navigates directly to Orders or Lists
  useEffect(() => {
    if (accountInitialTab) {
      setActiveAccountTab(accountInitialTab);
    }
  }, [accountInitialTab]);

  // Unified Finder: Restore with Phone + Email ONLY shows when user is NOT yet recognized/restored
  const isRecognizedUser = Boolean(customerProfile);
  const hasAnyRecords = orders.length > 0 || customRequests.length > 0;
  const [isFinderOpen, setIsFinderOpen] = useState<boolean>(!isRecognizedUser && !hasAnyRecords);
  const [finderMode, setFinderMode] = useState<'code' | 'restore'>(
    isRecognizedUser ? 'code' : 'restore'
  );

  // Automatically hide Restore option once user is restored or recognized on this device
  useEffect(() => {
    if (customerProfile) {
      setFinderMode('code');
      setIsFinderOpen(false);
    }
  }, [customerProfile]);

  // Track by reference code state
  const [trackingCodeInput, setTrackingCodeInput] = useState('');
  const [trackingFeedback, setTrackingFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [isLookingUp, setIsLookingUp] = useState(false);

  // Restore history (Phone + Email) state
  const [restorePhone, setRestorePhone] = useState('');
  const [restoreEmail, setRestoreEmail] = useState('');
  const [isRestoring, setIsRestoring] = useState(false);
  const [restoreFeedback, setRestoreFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  // Saved Delivery Details form
  const [editName, setEditName] = useState(customerProfile?.name || '');
  const [editPhone, setEditPhone] = useState(customerProfile?.phone || '');
  const [editEmail, setEditEmail] = useState(customerProfile?.email || '');
  const [editDistrict, setEditDistrict] = useState(customerProfile?.district || selectedDistrict.name);
  const [editAddress, setEditAddress] = useState(customerProfile?.address || '');
  const [editLandmark, setEditLandmark] = useState(customerProfile?.landmark || '');

  useEffect(() => {
    if (customerProfile) {
      setEditName(customerProfile.name);
      setEditPhone(customerProfile.phone);
      setEditEmail(customerProfile.email);
      setEditDistrict(customerProfile.district || selectedDistrict.name);
      setEditAddress(customerProfile.address);
      setEditLandmark(customerProfile.landmark || '');
    }
  }, [customerProfile, selectedDistrict.name]);

  // Expandable state for Orders (mobile accordion + desktop split pane) & Custom Lists
  const [expandedMobileOrderId, setExpandedMobileOrderId] = useState<string | null>(
    selectedOrderForTracking?.id || orders[0]?.id || null
  );
  const [expandedTimelineIds, setExpandedTimelineIds] = useState<Record<string, boolean>>({});
  const [expandedListId, setExpandedListId] = useState<string | null>(customRequests[0]?.id || null);

  useEffect(() => {
    if (selectedOrderForTracking?.id) {
      setExpandedMobileOrderId(selectedOrderForTracking.id);
    }
  }, [selectedOrderForTracking?.id]);

  useEffect(() => {
    if (customRequests.length > 0 && !expandedListId) {
      setExpandedListId(customRequests[0].id);
    }
  }, [customRequests.length]);

  const handleTrackLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!trackingCodeInput.trim()) return;
    setIsLookingUp(true);
    setTrackingFeedback(null);
    const res = await trackByReference(trackingCodeInput);
    setIsLookingUp(false);
    setTrackingFeedback({ ok: res.ok, text: res.message });
    if (res.ok) {
      setIsFinderOpen(false);
      if (res.type === 'custom_request') {
        setActiveAccountTab('quotations');
      } else if (res.type === 'order') {
        setActiveAccountTab('orders');
      }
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
      setIsFinderOpen(false);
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

  const getStepIndex = (status: OrderStatus) => ORDER_STEPS.findIndex((s) => s.key === status);

  const selectedOrder = selectedOrderForTracking || orders[0] || null;
  const activeOrders = orders.filter((o) => !['delivered', 'cancelled', 'refunded'].includes(o.orderStatus));
  const pastOrders = orders.filter((o) => ['delivered', 'cancelled', 'refunded'].includes(o.orderStatus));

  const readyQuoteRequests = customRequests.filter(
    (r) => r.quotation && r.quotation.status === 'awaiting_customer_approval'
  );

  const handleOrderCardClick = (o: Order) => {
    setSelectedOrderForTracking(o);
    setExpandedMobileOrderId((prev) => (prev === o.id ? null : o.id));
  };

  const toggleTimeline = (orderId: string) => {
    setExpandedTimelineIds((prev) => ({ ...prev, [orderId]: !prev[orderId] }));
  };

  // Priority-First Order Tracker (Status + Progress Bar -> Rider Call Card -> Optional Full Timeline -> Items)
  const renderOrderTrackerContent = (order: Order, isMobileInline: boolean) => {
    const currentStepIdx = Math.max(0, getStepIndex(order.orderStatus));
    const currentStep = ORDER_STEPS[currentStepIdx] || ORDER_STEPS[0];
    const progressPct = Math.round(((currentStepIdx + 1) / ORDER_STEPS.length) * 100);
    const latestUpdate =
      order.statusHistory && order.statusHistory.length > 0
        ? order.statusHistory[order.statusHistory.length - 1]
        : null;
    const isTimelineExpanded = Boolean(expandedTimelineIds[order.id]) || !isMobileInline;

    return (
      <div
        className={
          isMobileInline
            ? 'border-t border-stone-200 bg-[#FAF8F4] p-4 space-y-4 animate-fade-in'
            : 'bg-white rounded-xl p-6 border border-stone-200 space-y-5'
        }
      >
        {/* 1. Current Status & Compact Progress Bar */}
        <div className="space-y-3">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#C85A17]">
                Step {currentStepIdx + 1} of {ORDER_STEPS.length} &middot; {isLiveDatabase ? 'Live Updates' : 'Tracking'}
              </p>
              <h3 className="text-base sm:text-lg font-extrabold text-[#0f3e2e] mt-0.5">
                {currentStep.label}
              </h3>
              <p className="text-xs text-stone-600 mt-0.5">
                {latestUpdate ? latestUpdate.note : currentStep.desc}
              </p>
            </div>
            <span className="font-mono text-xs font-bold text-stone-700 bg-white border border-stone-200 px-2.5 py-1 rounded-lg">
              {order.orderNumber}
            </span>
          </div>

          {/* Slim Visual Progress Bar */}
          <div className="space-y-1.5">
            <div className="h-2 w-full bg-stone-200 rounded-full overflow-hidden">
              <div
                className="h-full bg-[#0f3e2e] rounded-full transition-all duration-500"
                style={{ width: `${progressPct}%` }}
              />
            </div>
            <div className="flex justify-between text-[10px] font-medium text-stone-400">
              <span>Order Paid</span>
              <span>Shopping</span>
              <span>On the Way</span>
              <span>Delivered</span>
            </div>
          </div>
        </div>

        {/* 2. Dispatch Rider Card (Elevated right under status for instant 1-tap Call!) */}
        <div
          className={`p-3.5 rounded-xl border text-xs ${
            order.assignedRider
              ? 'bg-[#EBF4EE] border-emerald-200'
              : 'bg-white border-stone-200'
          }`}
        >
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-900 flex items-center gap-1.5">
                <Truck className="w-3.5 h-3.5 text-[#E67E22]" />
                <span>Dispatch Rider</span>
              </p>
              {order.assignedRider ? (
                <div className="mt-1 space-y-0.5">
                  <p className="font-bold text-stone-900 text-sm">{order.assignedRider.name}</p>
                  <p className="text-[11px] text-stone-600">
                    {[order.assignedRider.vehicleType, order.assignedRider.vehiclePlate, order.assignedRider.eta ? `ETA ${order.assignedRider.eta}` : null]
                      .filter(Boolean)
                      .join(' · ')}
                  </p>
                  {order.assignedRider.dispatchNote && (
                    <p className="text-[11px] text-emerald-900 pt-0.5">
                      {order.assignedRider.dispatchNote}
                    </p>
                  )}
                </div>
              ) : (
                <p className="text-stone-500 mt-1">
                  Rider will be assigned as soon as your basket is packed.
                </p>
              )}
            </div>

            {order.assignedRider?.phone && (
              <a
                href={`tel:${order.assignedRider.phone}`}
                onClick={(e) => e.stopPropagation()}
                className="bg-[#0f3e2e] hover:bg-[#16533f] text-white text-xs font-bold px-3.5 py-2.5 rounded-lg inline-flex items-center gap-1.5 shrink-0 transition-colors"
              >
                <Phone className="w-3.5 h-3.5 text-emerald-200" />
                <span>Call Rider</span>
              </a>
            )}
          </div>
        </div>

        {/* 3. Full 7-Step Timeline (Collapsible on Mobile to avoid vertical clutter) */}
        <div className="border-t border-stone-200/80 pt-3">
          {isMobileInline && (
            <button
              type="button"
              onClick={() => toggleTimeline(order.id)}
              className="w-full flex items-center justify-between text-xs font-bold text-stone-700 py-1"
            >
              <span>{isTimelineExpanded ? 'Hide full step timeline' : 'View full 7-step timeline'}</span>
              <ChevronDown
                className={`w-4 h-4 text-stone-400 transition-transform ${
                  isTimelineExpanded ? 'rotate-180' : ''
                }`}
              />
            </button>
          )}

          {isTimelineExpanded && (
            <div className="relative pl-5 space-y-3.5 mt-3 before:content-[''] before:absolute before:left-[7px] before:top-2 before:bottom-2 before:w-px before:bg-stone-200">
              {ORDER_STEPS.map((s, idx) => {
                const isDone = currentStepIdx >= idx;
                const isCurrent = currentStepIdx === idx;
                const stepEvent = order.statusHistory?.filter((h) => h.status === s.key).slice(-1)[0];

                return (
                  <div key={s.key} className="relative text-xs">
                    <span
                      className={`absolute -left-5 top-1 w-3.5 h-3.5 rounded-full border-2 ${
                        isCurrent
                          ? 'bg-[#E67E22] border-[#E67E22]'
                          : isDone
                          ? 'bg-[#0f3e2e] border-[#0f3e2e]'
                          : 'bg-white border-stone-300'
                      }`}
                    />
                    <div className="flex items-baseline justify-between gap-2">
                      <p className={`font-bold ${isDone ? 'text-stone-900' : 'text-stone-400'}`}>
                        {s.label}
                      </p>
                      {stepEvent && (
                        <span className="text-[10px] text-stone-400 num shrink-0">
                          {new Date(stepEvent.timestamp).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-stone-500 mt-0.5">
                      {stepEvent ? stepEvent.note : s.desc}
                    </p>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* 4. Ordered Foodstuffs & Delivery Summary */}
        <div className="border-t border-stone-200/80 pt-3 space-y-2.5 text-xs">
          <p className="text-[11px] font-bold uppercase tracking-wider text-stone-500">
            Items ({order.items.length})
          </p>
          <div className="bg-white border border-stone-200 rounded-xl divide-y divide-stone-100">
            {order.items.map((item) => (
              <div key={item.id} className="px-3.5 py-2.5 flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-bold text-stone-900">{item.productName}</p>
                  <p className="text-[11px] text-[#C85A17]">
                    {item.variantName} &times; {item.quantity}
                  </p>
                  {item.instructions && (
                    <p className="text-[10px] text-stone-500 italic mt-0.5">Note: {item.instructions}</p>
                  )}
                </div>
                <span className="font-bold text-[#0f3e2e] num shrink-0">
                  ₦{item.subtotal.toLocaleString()}
                </span>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px] text-stone-600">
            <span className="num">
              Items ₦{order.subtotal.toLocaleString()} + Delivery ({order.customer.district}) ₦
              {order.deliveryFee.toLocaleString()}
            </span>
            <span className="font-extrabold text-sm text-[#0f3e2e] num">
              Total: ₦{order.total.toLocaleString()}
            </span>
          </div>

          <p className="text-[11px] text-stone-500 pt-1">
            <strong className="text-stone-700">Deliver to:</strong> {order.customer.address},{' '}
            {order.customer.district}, Abuja
            {order.customer.landmark ? ` (${order.customer.landmark})` : ''}
          </p>
        </div>

        {isMobileInline && (
          <button
            type="button"
            onClick={() => setExpandedMobileOrderId(null)}
            className="w-full py-2.5 rounded-lg bg-white hover:bg-stone-100 border border-stone-300 text-xs font-bold text-stone-700 flex items-center justify-center gap-1.5 transition-colors"
          >
            <ChevronUp className="w-4 h-4 text-[#0f3e2e]" />
            <span>Hide Tracker</span>
          </button>
        )}
      </div>
    );
  };

  const renderOrderCard = (o: Order) => {
    const isSelected = selectedOrder?.id === o.id;
    const isMobileExpanded = expandedMobileOrderId === o.id;
    const isDelivered = o.orderStatus === 'delivered';
    const currentStep = ORDER_STEPS[Math.max(0, getStepIndex(o.orderStatus))] || ORDER_STEPS[0];

    return (
      <div
        key={o.id}
        className={`rounded-xl border overflow-hidden transition-colors bg-white ${
          isSelected || isMobileExpanded
            ? 'border-[#0f3e2e] ring-1 ring-[#0f3e2e]/20'
            : 'border-stone-200 hover:border-stone-300'
        }`}
      >
        <button
          type="button"
          onClick={() => handleOrderCardClick(o)}
          aria-expanded={isMobileExpanded}
          className="w-full text-left p-4 hover:bg-[#FAF8F4]/70 focus:outline-none transition-colors"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-xs font-bold text-stone-900">{o.orderNumber}</span>
            <span
              className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded shrink-0 ${
                isDelivered
                  ? 'bg-[#EBF4EE] text-[#0f3e2e]'
                  : o.orderStatus === 'out_for_delivery'
                  ? 'bg-blue-50 text-blue-800'
                  : 'bg-amber-50 text-[#C85A17]'
              }`}
            >
              {currentStep.shortLabel}
            </span>
          </div>

          <div className="mt-2 text-xs text-stone-600 flex items-center justify-between gap-2">
            <span className="truncate">
              {o.items.length} {o.items.length === 1 ? 'item' : 'items'} &middot; {o.customer.district}
            </span>
            <span className="font-extrabold text-[#0f3e2e] text-sm num shrink-0">
              ₦{o.total.toLocaleString()}
            </span>
          </div>

          <div className="mt-2.5 pt-2.5 border-t border-stone-100 text-[11px] text-stone-400 flex items-center justify-between gap-2">
            <span>{new Date(o.createdAt).toLocaleDateString()}</span>

            <span
              className={`lg:hidden inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold shrink-0 transition-colors ${
                isMobileExpanded
                  ? 'bg-[#0f3e2e] text-white'
                  : 'bg-[#EBF4EE] text-[#0f3e2e]'
              }`}
            >
              <span>{isMobileExpanded ? 'Hide' : 'Track Live'}</span>
              <ChevronDown
                className={`w-3.5 h-3.5 transition-transform duration-200 ${
                  isMobileExpanded ? 'rotate-180' : ''
                }`}
              />
            </span>
          </div>
        </button>

        {isMobileExpanded && <div className="lg:hidden">{renderOrderTrackerContent(o, true)}</div>}
      </div>
    );
  };

  const renderCustomListCard = (req: CustomShoppingRequest) => {
    const hasQuotation = Boolean(req.quotation);
    const isAwaitingApproval = req.quotation?.status === 'awaiting_customer_approval';
    const isApproved = req.status === 'approved' || req.quotation?.status === 'approved_and_paid';
    const currentStageIdx = Math.max(0, CUSTOM_LIST_STEPS.findIndex((s) => s.key === req.status));
    const progressPct = Math.round(((currentStageIdx + 1) / CUSTOM_LIST_STEPS.length) * 100);
    const isExpanded = expandedListId === req.id;

    const linkedOrder = req.linkedOrderNumber
      ? orders.find((o) => o.orderNumber === req.linkedOrderNumber)
      : orders.find((o) => o.quotationId && o.quotationId === req.quotation?.id);

    return (
      <div
        key={req.id}
        className={`rounded-xl border overflow-hidden bg-white transition-colors ${
          isAwaitingApproval
            ? 'border-[#E67E22] ring-1 ring-[#E67E22]/25'
            : isExpanded
            ? 'border-[#0f3e2e]'
            : 'border-stone-200'
        }`}
      >
        {/* Summary Card Header */}
        <div className="p-4 sm:p-5 space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-xs font-bold text-stone-900">
                  {req.requestNumber}
                </span>
                <span
                  className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded ${
                    isApproved
                      ? 'bg-[#EBF4EE] text-[#0f3e2e]'
                      : isAwaitingApproval
                      ? 'bg-amber-100 text-[#C85A17]'
                      : req.status === 'declined'
                      ? 'bg-rose-50 text-rose-800'
                      : 'bg-stone-100 text-stone-700'
                  }`}
                >
                  {formatCustomStatus(req.status)}
                </span>
              </div>

              <p className="text-xs text-stone-800 font-medium line-clamp-1">
                {req.items.length} {req.items.length === 1 ? 'item' : 'items'}:{' '}
                {req.items.map((i) => i.foodstuffName).slice(0, 3).join(', ')}
                {req.items.length > 3 ? ` +${req.items.length - 3} more` : ''}
              </p>

              <p className="text-[11px] text-stone-400">
                {new Date(req.createdAt).toLocaleDateString()} &middot; {req.district}
              </p>
            </div>

            <button
              type="button"
              onClick={() => setExpandedListId(isExpanded ? null : req.id)}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold shrink-0 transition-colors ${
                isExpanded
                  ? 'bg-[#0f3e2e] text-white'
                  : 'bg-[#F4EFE6] text-stone-800 hover:bg-stone-200'
              }`}
            >
              <span>{isExpanded ? 'Hide' : 'Details'}</span>
              <ChevronDown
                className={`w-3.5 h-3.5 transition-transform ${isExpanded ? 'rotate-180' : ''}`}
              />
            </button>
          </div>

          {/* One Clear Action Button Directly Visible */}
          {(isAwaitingApproval || (isApproved && linkedOrder)) && (
            <div className="pt-1 flex flex-wrap gap-2">
              {hasQuotation && isAwaitingApproval && (
                <button
                  onClick={() => setActiveQuotationForModal(req.quotation!)}
                  className="w-full sm:w-auto bg-[#E67E22] hover:bg-[#D35400] text-white text-xs font-bold px-4 py-2.5 rounded-lg transition-colors flex items-center justify-center gap-2 num"
                >
                  <Eye className="w-4 h-4" />
                  <span>Review &amp; Approve Quote (₦{req.quotation?.totalPayable.toLocaleString()})</span>
                </button>
              )}

              {isApproved && linkedOrder && (
                <button
                  onClick={() => {
                    setSelectedOrderForTracking(linkedOrder);
                    setExpandedMobileOrderId(linkedOrder.id);
                    setActiveAccountTab('orders');
                  }}
                  className="w-full sm:w-auto bg-[#0f3e2e] hover:bg-[#16533f] text-white text-xs font-bold px-4 py-2.5 rounded-lg flex items-center justify-center gap-1.5 transition-colors"
                >
                  <Truck className="w-3.5 h-3.5 text-emerald-200" />
                  <span>Track Live Order ({linkedOrder.orderNumber})</span>
                </button>
              )}
            </div>
          )}
        </div>

        {/* Expanded Linear Progress & Updates */}
        {isExpanded && (
          <div className="border-t border-stone-200 bg-[#FAF8F4] p-4 sm:p-5 space-y-4 animate-fade-in">
            {req.status !== 'declined' && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-bold text-[#0f3e2e]">
                    Stage {currentStageIdx + 1} of {CUSTOM_LIST_STEPS.length}:{' '}
                    {CUSTOM_LIST_STEPS[currentStageIdx]?.label}
                  </span>
                  <span className="text-stone-400 num">{progressPct}%</span>
                </div>
                <div className="h-2 w-full bg-stone-200 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-[#0f3e2e] rounded-full transition-all duration-500"
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
              </div>
            )}

            {/* Requested Items */}
            <div className="space-y-1.5">
              <p className="text-[10px] font-bold uppercase tracking-wider text-stone-500">
                Requested Foodstuffs ({req.items.length})
              </p>
              <div className="bg-white rounded-lg border border-stone-200 divide-y divide-stone-100 text-xs">
                {req.items.map((item) => (
                  <div key={item.id} className="px-3 py-2 flex items-center justify-between gap-2">
                    <span className="font-semibold text-stone-900">{item.foodstuffName}</span>
                    <span className="text-[11px] text-stone-500 shrink-0">
                      {item.quantity} {item.unit}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Live Order Desk Updates */}
            {req.statusHistory && req.statusHistory.length > 0 && (
              <div className="space-y-1.5">
                <p className="text-[10px] font-bold uppercase tracking-wider text-stone-500">
                  Live Updates
                </p>
                <div className="bg-white rounded-lg border border-stone-200 divide-y divide-stone-100 text-xs">
                  {[...req.statusHistory].reverse().map((update, idx) => (
                    <div key={idx} className="px-3 py-2.5 flex items-start justify-between gap-3">
                      <p className="text-stone-700 leading-relaxed">
                        <span className="font-bold text-[#0f3e2e] mr-1.5">
                          {formatCustomStatus(update.status)}:
                        </span>
                        {update.note}
                      </p>
                      <span className="text-[10px] text-stone-400 shrink-0 num">
                        {new Date(update.timestamp).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="py-8 sm:py-12 bg-[#FCFAF6] min-h-screen">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-5">
        {/* 1. Compact Header */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-stone-200">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#C85A17]">
              {customerProfile ? `Welcome back, ${customerProfile.name.split(' ')[0]}` : 'Live Tracking · No Signup Required'}
            </p>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#0f3e2e] font-display tracking-tight mt-0.5">
              My Orders &amp; Market Lists
            </h1>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setActiveTab('custom-list')}
              className="flex-1 sm:flex-none bg-[#E67E22] hover:bg-[#D35400] text-white text-xs font-bold px-4 py-2.5 rounded-lg transition-colors inline-flex items-center justify-center gap-1.5"
            >
              <ClipboardList className="w-3.5 h-3.5" />
              <span>New Custom List</span>
            </button>
            <button
              onClick={() => setActiveTab('shop')}
              className="flex-1 sm:flex-none bg-[#0f3e2e] hover:bg-[#16533f] text-white text-xs font-bold px-4 py-2.5 rounded-lg transition-colors inline-flex items-center justify-center gap-1.5"
            >
              <ShoppingBag className="w-3.5 h-3.5 text-emerald-200" />
              <span>Shop</span>
            </button>
          </div>
        </div>

        {/* 2. Top Action-Needed Banner (Only appears if a Quotation is Ready to Approve!) */}
        {readyQuoteRequests.length > 0 && (
          <div className="bg-[#0f3e2e] text-white rounded-xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <Clock className="w-5 h-5 text-[#F39C4F] shrink-0 mt-0.5" />
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#F39C4F]">
                  Action Needed &middot; Quotation Ready
                </p>
                <p className="text-sm font-bold mt-0.5">
                  List {readyQuoteRequests[0].requestNumber} is priced at{' '}
                  <span className="num">
                    ₦{readyQuoteRequests[0].quotation?.totalPayable.toLocaleString()}
                  </span>{' '}
                  (incl. delivery)
                </p>
              </div>
            </div>
            <button
              onClick={() => setActiveQuotationForModal(readyQuoteRequests[0].quotation!)}
              className="bg-[#E67E22] hover:bg-[#D35400] text-white text-xs font-bold px-4 py-2.5 rounded-lg transition-colors inline-flex items-center justify-center gap-1.5 shrink-0"
            >
              <span>Review &amp; Approve</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* 3. Full-Width 3-Tab Segmented Switcher (Fits 100% on Every Phone Screen — Zero Horizontal Scrolling) */}
        <div
          role="tablist"
          className="grid grid-cols-3 bg-[#EFECE4] p-1 rounded-xl border border-stone-200/90 text-xs font-bold"
        >
          <button
            role="tab"
            aria-selected={activeAccountTab === 'orders'}
            onClick={() => setActiveAccountTab('orders')}
            className={`py-2.5 px-2 rounded-lg flex items-center justify-center gap-1.5 transition-colors ${
              activeAccountTab === 'orders'
                ? 'bg-white text-[#0f3e2e] shadow-xs'
                : 'text-stone-600 hover:text-stone-900'
            }`}
          >
            <Package className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate num">Orders ({orders.length})</span>
          </button>

          <button
            role="tab"
            aria-selected={activeAccountTab === 'quotations'}
            onClick={() => setActiveAccountTab('quotations')}
            className={`relative py-2.5 px-2 rounded-lg flex items-center justify-center gap-1.5 transition-colors ${
              activeAccountTab === 'quotations'
                ? 'bg-white text-[#0f3e2e] shadow-xs'
                : 'text-stone-600 hover:text-stone-900'
            }`}
          >
            <ClipboardList className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate num">Lists ({customRequests.length})</span>
            {readyQuoteRequests.length > 0 && (
              <span className="w-2 h-2 rounded-full bg-[#E67E22] shrink-0" />
            )}
          </button>

          <button
            role="tab"
            aria-selected={activeAccountTab === 'addresses'}
            onClick={() => setActiveAccountTab('addresses')}
            className={`py-2.5 px-2 rounded-lg flex items-center justify-center gap-1.5 transition-colors ${
              activeAccountTab === 'addresses'
                ? 'bg-white text-[#0f3e2e] shadow-xs'
                : 'text-stone-600 hover:text-stone-900'
            }`}
          >
            <MapPin className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">My Details</span>
          </button>
        </div>

        {/* 4. Order Lookup Bar (Shows "Restore with Phone + Email" ONLY if user is not yet recognized/restored) */}
        <div className="bg-white rounded-xl border border-stone-200 overflow-hidden">
          <button
            type="button"
            onClick={() => setIsFinderOpen(!isFinderOpen)}
            aria-expanded={isFinderOpen}
            className="w-full px-4 py-3 flex items-center justify-between gap-3 text-xs hover:bg-[#FAF8F4] transition-colors"
          >
            <span className="flex items-center gap-2 font-semibold text-stone-700">
              <Search className="w-3.5 h-3.5 text-[#0f3e2e] shrink-0" />
              <span>
                {isRecognizedUser
                  ? 'Track an order or list by reference code'
                  : 'Find an order by code or restore past records'}
              </span>
            </span>
            <ChevronDown
              className={`w-4 h-4 text-stone-400 shrink-0 transition-transform ${
                isFinderOpen ? 'rotate-180' : ''
              }`}
            />
          </button>

          {isFinderOpen && (
            <div className="border-t border-stone-200 p-4 bg-[#FAF8F4] space-y-3.5 animate-fade-in">
              {/* Show 2-option toggle ONLY when user is NOT yet restored/recognized */}
              {!isRecognizedUser && (
                <div className="inline-flex bg-white p-0.5 rounded-lg border border-stone-200 text-xs font-semibold">
                  <button
                    type="button"
                    onClick={() => setFinderMode('restore')}
                    className={`px-3 py-1.5 rounded-md transition-colors ${
                      finderMode === 'restore'
                        ? 'bg-[#0f3e2e] text-white'
                        : 'text-stone-600 hover:text-stone-900'
                    }`}
                  >
                    Restore with Phone + Email
                  </button>
                  <button
                    type="button"
                    onClick={() => setFinderMode('code')}
                    className={`px-3 py-1.5 rounded-md transition-colors ${
                      finderMode === 'code'
                        ? 'bg-[#0f3e2e] text-white'
                        : 'text-stone-600 hover:text-stone-900'
                    }`}
                  >
                    Track by Reference Code
                  </button>
                </div>
              )}

              {isRecognizedUser || finderMode === 'code' ? (
                <form onSubmit={handleTrackLookup} className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    value={trackingCodeInput}
                    onChange={(e) => setTrackingCodeInput(e.target.value)}
                    placeholder="Enter MB-ABJ-... or REQ-ABJ-..."
                    className="flex-1 px-3 py-2.5 text-xs font-mono rounded-lg border border-stone-300 bg-white focus:outline-none focus:border-[#0f3e2e]"
                  />
                  <button
                    type="submit"
                    disabled={isLookingUp}
                    className="bg-[#0f3e2e] hover:bg-[#16533f] text-white text-xs font-bold px-5 py-2.5 rounded-lg transition-colors disabled:opacity-50"
                  >
                    {isLookingUp ? 'Checking...' : 'Track Now'}
                  </button>
                </form>
              ) : (
                <form onSubmit={handleRestoreHistory} className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                  <input
                    type="tel"
                    required
                    value={restorePhone}
                    onChange={(e) => setRestorePhone(e.target.value)}
                    placeholder="WhatsApp Phone (e.g. 0803 123 4567)"
                    className="sm:col-span-4 px-3 py-2.5 rounded-lg text-xs bg-white border border-stone-300 focus:outline-none focus:border-[#0f3e2e]"
                  />
                  <input
                    type="email"
                    required
                    value={restoreEmail}
                    onChange={(e) => setRestoreEmail(e.target.value)}
                    placeholder="Email used on previous order"
                    className="sm:col-span-5 px-3 py-2.5 rounded-lg text-xs bg-white border border-stone-300 focus:outline-none focus:border-[#0f3e2e]"
                  />
                  <button
                    type="submit"
                    disabled={isRestoring}
                    className="sm:col-span-3 bg-[#E67E22] hover:bg-[#D35400] text-white font-bold text-xs px-4 py-2.5 rounded-lg transition-colors flex items-center justify-center gap-1.5 disabled:opacity-60"
                  >
                    <UserCheck className="w-3.5 h-3.5" />
                    <span>{isRestoring ? 'Restoring...' : 'Restore'}</span>
                  </button>
                </form>
              )}

              {(isRecognizedUser || finderMode === 'code') && trackingFeedback && (
                <p
                  className={`text-xs font-medium ${
                    trackingFeedback.ok ? 'text-emerald-800' : 'text-amber-800'
                  }`}
                >
                  {trackingFeedback.text}
                </p>
              )}

              {!isRecognizedUser && finderMode === 'restore' && restoreFeedback && (
                <p
                  className={`text-xs font-medium ${
                    restoreFeedback.ok ? 'text-emerald-800' : 'text-amber-800'
                  }`}
                >
                  {restoreFeedback.text}
                </p>
              )}
            </div>
          )}
        </div>

        {/* TAB 1: ORDERS (Active First -> Past Below; Inline Mobile Dropdown + Desktop Split Pane) */}
        {activeAccountTab === 'orders' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-5 space-y-5">
              {orders.length === 0 ? (
                <div className="p-8 bg-white rounded-xl border border-stone-200 text-center space-y-3">
                  <p className="text-sm font-bold text-stone-900">No orders on this device yet</p>
                  <p className="text-xs text-stone-500 max-w-xs mx-auto">
                    Place a fresh order from our catalogue, or use the finder above to restore past orders.
                  </p>
                  <button
                    onClick={() => setActiveTab('shop')}
                    className="bg-[#0f3e2e] hover:bg-[#16533f] text-white text-xs font-bold px-5 py-2.5 rounded-lg transition-colors"
                  >
                    Browse Abuja Foodstuffs
                  </button>
                </div>
              ) : (
                <>
                  {activeOrders.length > 0 && (
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <h2 className="text-[11px] font-bold uppercase tracking-wider text-[#0f3e2e]">
                          Active Orders ({activeOrders.length})
                        </h2>
                        <span className="lg:hidden text-[11px] text-stone-400">Tap to track live</span>
                      </div>
                      {activeOrders.map(renderOrderCard)}
                    </div>
                  )}

                  {pastOrders.length > 0 && (
                    <div className="space-y-3">
                      <h2 className="text-[11px] font-bold uppercase tracking-wider text-stone-400">
                        Past Orders ({pastOrders.length})
                      </h2>
                      {pastOrders.map(renderOrderCard)}
                    </div>
                  )}
                </>
              )}
            </div>

            {/* Desktop Split Tracking Pane */}
            <div className="hidden lg:block lg:col-span-7">
              {selectedOrder ? (
                renderOrderTrackerContent(selectedOrder, false)
              ) : (
                <div className="bg-white rounded-xl p-10 text-center text-stone-400 border border-stone-200 text-xs">
                  Select an order on the left to view live progress and dispatch rider details.
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 2: CUSTOM LISTS & QUOTATIONS (Matching Clean Tap-to-Expand Cards) */}
        {activeAccountTab === 'quotations' && (
          <div className="space-y-4 max-w-4xl">
            {customRequests.length === 0 ? (
              <div className="p-8 bg-white rounded-xl border border-stone-200 text-center space-y-3">
                <p className="text-sm font-bold text-stone-900">No custom shopping lists yet</p>
                <p className="text-xs text-stone-500 max-w-sm mx-auto">
                  Send us your list of foodstuffs and we will return an itemized quotation for your approval before you pay anything.
                </p>
                <button
                  onClick={() => setActiveTab('custom-list')}
                  className="bg-[#E67E22] hover:bg-[#D35400] text-white text-xs font-bold px-5 py-2.5 rounded-lg transition-colors"
                >
                  Create Custom Shopping List
                </button>
              </div>
            ) : (
              customRequests.map(renderCustomListCard)
            )}
          </div>
        )}

        {/* TAB 3: SAVED DELIVERY DETAILS */}
        {activeAccountTab === 'addresses' && (
          <div className="bg-white rounded-xl border border-stone-200 p-5 sm:p-8 max-w-3xl space-y-5">
            <div>
              <h2 className="text-base font-extrabold text-[#0f3e2e]">Saved Abuja Delivery Details</h2>
              <p className="text-xs text-stone-500 mt-0.5">
                Save your contact and address once — future checkouts pre-fill automatically with zero signup.
              </p>
            </div>

            <form onSubmit={handleSaveDeliveryDetails} className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div>
                <label className="block font-semibold text-stone-700 mb-1.5">Full Name *</label>
                <input
                  type="text"
                  required
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  placeholder="e.g. Chinedu Okafor"
                  className="w-full px-3 py-2.5 rounded-lg border border-stone-300 focus:outline-none focus:border-[#0f3e2e]"
                />
              </div>
              <div>
                <label className="block font-semibold text-stone-700 mb-1.5">WhatsApp Phone *</label>
                <input
                  type="tel"
                  required
                  value={editPhone}
                  onChange={(e) => setEditPhone(e.target.value)}
                  placeholder="e.g. 0803 123 4567"
                  className="w-full px-3 py-2.5 rounded-lg border border-stone-300 focus:outline-none focus:border-[#0f3e2e]"
                />
              </div>
              <div>
                <label className="block font-semibold text-stone-700 mb-1.5">Email Address *</label>
                <input
                  type="email"
                  required
                  value={editEmail}
                  onChange={(e) => setEditEmail(e.target.value)}
                  placeholder="e.g. you@example.com"
                  className="w-full px-3 py-2.5 rounded-lg border border-stone-300 focus:outline-none focus:border-[#0f3e2e]"
                />
              </div>
              <div>
                <label className="block font-semibold text-stone-700 mb-1.5">Abuja District *</label>
                <select
                  value={editDistrict}
                  onChange={(e) => setEditDistrict(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-lg border border-stone-300 bg-white font-medium focus:outline-none focus:border-[#0f3e2e]"
                >
                  {districts.map((d) => (
                    <option key={d.id} value={d.name}>
                      {d.name} ({d.zone}) — ₦{d.deliveryFee.toLocaleString()}
                    </option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="block font-semibold text-stone-700 mb-1.5">Street Address / Estate *</label>
                <input
                  type="text"
                  required
                  value={editAddress}
                  onChange={(e) => setEditAddress(e.target.value)}
                  placeholder="e.g. House 14, 3rd Avenue, Gwarinpa Estate"
                  className="w-full px-3 py-2.5 rounded-lg border border-stone-300 focus:outline-none focus:border-[#0f3e2e]"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block font-semibold text-stone-700 mb-1.5">Nearby Landmark (Optional)</label>
                <input
                  type="text"
                  value={editLandmark}
                  onChange={(e) => setEditLandmark(e.target.value)}
                  placeholder="e.g. Behind Sahad Stores or Near Banex Plaza"
                  className="w-full px-3 py-2.5 rounded-lg border border-stone-300 focus:outline-none focus:border-[#0f3e2e]"
                />
              </div>

              <div className="sm:col-span-2 pt-2 flex flex-wrap items-center justify-between gap-3 border-t border-stone-100">
                {customerProfile ? (
                  <button
                    type="button"
                    onClick={clearCustomerProfile}
                    className="text-xs text-stone-400 hover:text-rose-600 inline-flex items-center gap-1 transition-colors"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Clear saved profile on this device</span>
                  </button>
                ) : (
                  <span />
                )}

                <button
                  type="submit"
                  className="bg-[#0f3e2e] hover:bg-[#16533f] text-white font-bold px-6 py-2.5 rounded-lg transition-colors inline-flex items-center gap-1.5"
                >
                  <CheckCircle2 className="w-4 h-4 text-emerald-200" />
                  <span>Save Delivery Details</span>
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    </div>
  );
};
