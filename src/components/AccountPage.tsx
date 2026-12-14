import React, { useState, useEffect } from 'react';
import { useApp } from '../context/AppContext';
import { getOrderDeliveryPin } from '../lib/deliveryPin';
import { getSupportWhatsAppHref } from '../lib/businessConfig';
import { Order, OrderStatus, CustomListStatus, CustomShoppingRequest } from '../types';
import {
  Package,
  ClipboardList,
  MapPin,
  CheckCircle2,
  Truck,
  ShoppingBag,
  Phone,
  MessageCircle,
  Eye,
  Search,
  RotateCcw,
  UserCheck,
  ChevronDown,
  ChevronUp,
  ArrowRight,
  Clock,
  Edit3,
  Plus,
  Trash2,
  X,
  RefreshCw,
  HelpCircle,
  Bell,
  BellOff,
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
    products,
    addToCart,
    setIsCartOpen,
    editCustomRequest,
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
    setAccountInitialTab,
    storefrontAlertsEnabled,
    toggleStorefrontAlerts,
  } = useApp();

  // Decide which tab is primary (appears FIRST on the switch & opens first) based on user's latest activity:
  // If user used Custom Lists most recently (or only has Lists / has a Quote Ready), Lists goes FIRST!
  const latestOrderTime = orders[0] ? new Date(orders[0].createdAt).getTime() : 0;
  const latestListTime = customRequests[0] ? new Date(customRequests[0].createdAt).getTime() : 0;
  const hasReadyQuote = customRequests.some(
    (r) => r.quotation && r.quotation.status === 'awaiting_customer_approval'
  );
  const listsFirst =
    (customRequests.length > 0 && orders.length === 0) ||
    (accountInitialTab === 'quotations' && customRequests.length > 0) ||
    (hasReadyQuote && latestListTime >= latestOrderTime) ||
    (latestListTime > latestOrderTime && customRequests.length > 0);

  const [activeAccountTab, setActiveAccountTab] = useState<'orders' | 'quotations' | 'addresses'>(
    accountInitialTab === 'addresses'
      ? 'addresses'
      : listsFirst
      ? 'quotations'
      : 'orders'
  );

  // Sync tab whenever another flow navigates directly to Orders or Lists
  useEffect(() => {
    if (accountInitialTab) {
      setActiveAccountTab(accountInitialTab);
    }
  }, [accountInitialTab]);

  // Unified Finder: Restore with Phone + Email ONLY shows when user is NOT yet on this device (no profile & no records)
  const hasAnyRecords = orders.length > 0 || customRequests.length > 0;
  const isRecognizedUser = Boolean(customerProfile || hasAnyRecords);
  const [isFinderOpen, setIsFinderOpen] = useState<boolean>(!isRecognizedUser);
  const [finderMode, setFinderMode] = useState<'code' | 'restore'>(
    isRecognizedUser ? 'code' : 'restore'
  );

  // Automatically hide Restore option once user is restored or has records on this device
  useEffect(() => {
    if (isRecognizedUser) {
      setFinderMode('code');
      setIsFinderOpen(false);
    }
  }, [isRecognizedUser]);

  // Track by reference code state
  const [trackingCodeInput, setTrackingCodeInput] = useState('');
  const [trackingFeedback, setTrackingFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [isLookingUp, setIsLookingUp] = useState(false);

  // Live Custom List Edit Modal state (customers can edit even while shopper is viewing)
  const [editingRequest, setEditingRequest] = useState<CustomShoppingRequest | null>(null);
  const [editListItems, setEditListItems] = useState<CustomShoppingRequest['items']>([]);
  const [editListInstructions, setEditListInstructions] = useState('');
  const [editListAddress, setEditListAddress] = useState('');
  const [editListDistrict, setEditListDistrict] = useState('');
  const [isSavingListEdit, setIsSavingListEdit] = useState(false);

  const openEditListModal = (req: CustomShoppingRequest) => {
    setEditingRequest(req);
    setEditListItems(req.items.map((it) => ({ ...it })));
    setEditListInstructions(req.additionalInstructions || '');
    setEditListAddress(req.deliveryAddress || '');
    setEditListDistrict(req.district || selectedDistrict.name);
  };

  const handleSaveListEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingRequest) return;
    const validItems = editListItems.filter((it) => it.foodstuffName.trim().length > 0);
    if (validItems.length === 0) {
      showToast('Please include at least one foodstuff item.', 'warning');
      return;
    }
    setIsSavingListEdit(true);
    const res = await editCustomRequest({
      requestId: editingRequest.id,
      items: validItems,
      additionalInstructions: editListInstructions,
      deliveryAddress: editListAddress,
      district: editListDistrict,
    });
    setIsSavingListEdit(false);
    if (res.ok) {
      setEditingRequest(null);
    }
  };

  // One-tap Reorder after successful delivery
  const handleReorderDeliveredOrder = (order: Order) => {
    if (order.isCustomListOrder) {
      setActiveTab('custom-list');
      showToast('Start a fresh custom list or edit your previous items.', 'info');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    let addedCount = 0;
    for (const item of order.items) {
      const matchedProduct =
        (item.productId && products.find((p) => p.id === item.productId)) ||
        products.find((p) => p.name.toLowerCase() === item.productName.toLowerCase());
      if (!matchedProduct || !matchedProduct.inStock) continue;
      const matchedVariant =
        matchedProduct.variants.find(
          (v) => v.name.toLowerCase() === item.variantName.toLowerCase() && v.inStock
        ) || matchedProduct.variants.find((v) => v.inStock);
      if (matchedVariant) {
        addToCart(matchedProduct, matchedVariant, item.quantity, item.instructions);
        addedCount += 1;
      }
    }

    if (addedCount > 0) {
      showToast(`Added ${addedCount} ${addedCount === 1 ? 'item' : 'items'} from ${order.orderNumber} back to your basket!`, 'success');
      setIsCartOpen(true);
    } else {
      showToast('Items from this past order are out of stock today — browse fresh alternatives in Shop.', 'info');
      setActiveTab('shop');
    }
  };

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

  // One-tap jump from a Custom List directly to its expanded live Order Tracker (zero second click!)
  const jumpDirectlyToOrderTracker = (order: Order) => {
    setSelectedOrderForTracking(order);
    setExpandedMobileOrderId(order.id);
    setActiveAccountTab('orders');
    setAccountInitialTab('orders');
    setTimeout(() => {
      const el = document.getElementById(`order-card-${order.id}`);
      el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 80);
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

          {/* Slim Visual Progress Bar with Live Glowing Tip */}
          <div className="space-y-1.5">
            <div className="h-2.5 w-full bg-stone-200 rounded-full overflow-hidden p-0.5">
              <div
                className={`h-full rounded-full transition-all duration-500 ${
                  order.orderStatus === 'delivered'
                    ? 'bg-[#0f3e2e]'
                    : 'bg-gradient-to-r from-[#0f3e2e] via-emerald-600 to-[#E67E22]'
                }`}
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

        {/* 1b. Pending Payment Banner (for newly approved custom list / checkout orders awaiting final confirmation) */}
        {order.paymentStatus === 'pending' && order.orderStatus !== 'cancelled' && order.orderStatus !== 'refunded' && (
          <div className="p-4 rounded-xl border border-amber-300 bg-amber-50 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
            <div className="space-y-0.5">
              <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#C85A17]">
                Payment Confirmation Pending · ₦{order.total.toLocaleString()}
              </p>
              <p className="text-stone-700 leading-relaxed">
                Your order <strong>#{order.orderNumber}</strong> is logged via{' '}
                <strong>{order.paymentMethod.replace('paystack_', '').toUpperCase()}</strong> and queued for payment confirmation.
              </p>
            </div>
            <a
              href={getSupportWhatsAppHref(
                `Hello Food Basket! I just approved & submitted payment for Order #${order.orderNumber} (₦${order.total.toLocaleString()}). Please confirm so shopping can start.`
              )}
              target="_blank"
              rel="noopener noreferrer"
              className="bg-[#0f3e2e] hover:bg-[#16533f] text-white font-bold px-3.5 py-2 rounded-lg inline-flex items-center justify-center gap-1.5 shrink-0 transition-colors"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              <span>Confirm on WhatsApp</span>
            </a>
          </div>
        )}

        {/* 2. Delivered Confirmation Card OR Active Dispatch Rider Card */}
        {order.orderStatus === 'delivered' ? (
          <div className="p-4 rounded-xl border border-emerald-200 bg-[#EBF4EE] space-y-3 text-xs">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <CheckCircle2 className="w-5 h-5 text-[#0f3e2e] shrink-0 mt-0.5" />
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-[#0f3e2e]">
                    Delivery Completed
                  </p>
                  <p className="font-bold text-stone-900 text-sm mt-0.5">
                    Safely delivered to {order.customer.district}
                  </p>
                  <p className="text-[11px] text-stone-600 mt-0.5">
                    {latestUpdate
                      ? `${new Date(latestUpdate.timestamp).toLocaleDateString()} at ${new Date(
                          latestUpdate.timestamp
                        ).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
                      : 'Thank you for shopping fresh with Food Basket.'}
                    {order.assignedRider?.name ? ` · Rider: ${order.assignedRider.name}` : ''}
                  </p>
                </div>
              </div>
            </div>
            <div className="flex flex-wrap gap-2 pt-1">
              <button
                type="button"
                onClick={() => handleReorderDeliveredOrder(order)}
                className="flex-1 sm:flex-none bg-[#0f3e2e] hover:bg-[#16533f] text-white font-bold px-3.5 py-2 rounded-lg inline-flex items-center justify-center gap-1.5 transition-colors"
              >
                <RefreshCw className="w-3.5 h-3.5 text-emerald-200" />
                <span>{order.isCustomListOrder ? 'New Custom List' : 'Order Again'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveTab('contact');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="flex-1 sm:flex-none bg-white hover:bg-stone-50 text-stone-700 border border-stone-300 font-semibold px-3.5 py-2 rounded-lg inline-flex items-center justify-center gap-1.5 transition-colors"
              >
                <HelpCircle className="w-3.5 h-3.5 text-stone-500" />
                <span>Need Help?</span>
              </button>
              <a
                href={getSupportWhatsAppHref(
                  `Hello Food Basket! I need help with my delivered order #${order.orderNumber}.`
                )}
                target="_blank"
                rel="noopener noreferrer"
                onClick={(e) => e.stopPropagation()}
                className="flex-1 sm:flex-none bg-[#EBF4EE] hover:bg-[#dceee2] text-[#0f3e2e] border border-emerald-200 font-bold px-3.5 py-2 rounded-lg inline-flex items-center justify-center gap-1.5 transition-colors"
              >
                <MessageCircle className="w-3.5 h-3.5 text-[#0f3e2e]" />
                <span>WhatsApp Desk</span>
              </a>
            </div>
          </div>
        ) : (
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

            {/* 4-Digit Proof-of-Delivery Confirmation PIN (Customer shares ONLY at physical handover) */}
            {!['cancelled', 'refunded'].includes(order.orderStatus) && (
              <div className="mt-3 pt-3 border-t border-stone-200/80 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-[#C85A17]">
                    Delivery Confirmation PIN
                  </p>
                  <p className="text-[11px] text-stone-600 leading-snug mt-0.5">
                    Share this 4-digit code with the rider <strong>only when your basket arrives</strong>.
                  </p>
                </div>
                <span className="font-mono text-base font-extrabold tracking-[0.22em] bg-[#0f3e2e] text-white px-3.5 py-1.5 rounded-lg shrink-0 select-all">
                  {getOrderDeliveryPin(order)}
                </span>
              </div>
            )}
          </div>
        )}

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
                    <p className="text-[11px] text-stone-600 mt-0.5 leading-relaxed whitespace-pre-wrap break-words">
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
                    <p className="text-[11px] text-amber-900 bg-amber-50 border border-amber-200 rounded px-2 py-1 mt-1 whitespace-pre-wrap break-words leading-relaxed">
                      Shopper Note: {item.instructions}
                    </p>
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
    const isActiveOrder = !['delivered', 'cancelled', 'refunded'].includes(o.orderStatus);
    const currentStep = ORDER_STEPS[Math.max(0, getStepIndex(o.orderStatus))] || ORDER_STEPS[0];

    return (
      <div
        id={`order-card-${o.id}`}
        key={o.id}
        className={`rounded-xl border overflow-hidden transition-all bg-white scroll-mt-24 ${
          isActiveOrder
            ? 'border-[#0f3e2e] active-activity-glow'
            : isSelected || isMobileExpanded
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
            <span className="font-mono text-xs font-bold text-stone-900 flex items-center gap-2">
              {isActiveOrder && (
                <span className="relative flex h-2.5 w-2.5 shrink-0">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                  <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-600" />
                </span>
              )}
              <span>{o.orderNumber}</span>
            </span>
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
    const linkedOrder = req.linkedOrderNumber
      ? orders.find((o) => o.orderNumber === req.linkedOrderNumber)
      : orders.find((o) => o.quotationId && o.quotationId === req.quotation?.id);

    const hasQuotation = Boolean(req.quotation);
    const isAwaitingApproval =
      hasQuotation &&
      req.quotation?.status === 'awaiting_customer_approval' &&
      !linkedOrder;
    const isApprovedAwaitingQuote =
      req.status === 'approved' && !hasQuotation && !linkedOrder;
    const isApproved =
      Boolean(linkedOrder) ||
      req.quotation?.status === 'approved_and_paid' ||
      (req.status === 'approved' && !isAwaitingApproval);
    const currentStageIdx = Math.max(0, CUSTOM_LIST_STEPS.findIndex((s) => s.key === req.status));
    const progressPct = Math.round(((currentStageIdx + 1) / CUSTOM_LIST_STEPS.length) * 100);
    const isExpanded = expandedListId === req.id;

    const isActiveList = req.status !== 'declined' && (!isApproved || Boolean(linkedOrder && linkedOrder.orderStatus !== 'delivered'));

    return (
      <div
        key={req.id}
        className={`rounded-xl border overflow-hidden bg-white transition-all ${
          isAwaitingApproval
            ? 'border-[#E67E22] active-action-glow'
            : isActiveList
            ? 'border-[#0f3e2e] active-activity-glow'
            : isExpanded
            ? 'border-[#0f3e2e]'
            : 'border-stone-200'
        }`}
      >
        {/* Summary Card Header — Tapping anywhere opens the Live List Tracker directly! */}
        <div className="p-4 sm:p-5 space-y-3">
          <button
            type="button"
            onClick={() => setExpandedListId(isExpanded ? null : req.id)}
            aria-expanded={isExpanded}
            className="w-full text-left flex items-start justify-between gap-3 focus:outline-none"
          >
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-xs font-bold text-stone-900 flex items-center gap-2">
                  {(isAwaitingApproval || isActiveList) && (
                    <span className="relative flex h-2.5 w-2.5 shrink-0">
                      <span
                        className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${
                          isAwaitingApproval ? 'bg-[#E67E22]' : 'bg-emerald-400'
                        }`}
                      />
                      <span
                        className={`relative inline-flex rounded-full h-2.5 w-2.5 ${
                          isAwaitingApproval ? 'bg-[#E67E22]' : 'bg-emerald-600'
                        }`}
                      />
                    </span>
                  )}
                  <span>{req.requestNumber}</span>
                </span>
                <span
                  className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded ${
                    isApproved && linkedOrder?.orderStatus === 'delivered'
                      ? 'bg-emerald-100 text-emerald-900'
                      : isApproved
                      ? 'bg-[#EBF4EE] text-[#0f3e2e]'
                      : isAwaitingApproval
                      ? 'bg-amber-100 text-[#C85A17]'
                      : req.status === 'declined'
                      ? 'bg-rose-50 text-rose-800'
                      : 'bg-stone-100 text-stone-700'
                  }`}
                >
                  {isApproved && linkedOrder?.orderStatus === 'delivered'
                    ? 'Delivered'
                    : formatCustomStatus(req.status)}
                </span>
                {Boolean(req.editCount && req.editCount > 0) && (
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-amber-50 text-[#C85A17] border border-amber-200">
                    Edited{req.hasUnreadEdit ? ' · Shopper Notified' : ''}
                  </span>
                )}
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

            <span
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold shrink-0 transition-colors ${
                isExpanded
                  ? 'bg-[#0f3e2e] text-white'
                  : 'bg-[#EBF4EE] text-[#0f3e2e]'
              }`}
            >
              <span>{isExpanded ? 'Hide' : 'Track Live'}</span>
              <ChevronDown
                className={`w-3.5 h-3.5 transition-transform ${isExpanded ? 'rotate-180' : ''}`}
              />
            </span>
          </button>

          {/* Clear Action Buttons Directly Visible (Edit List even while being viewed by shopper, Review & Pay Quote, or Jump to Live Order Tracker!) */}
          {(isAwaitingApproval ||
            isApprovedAwaitingQuote ||
            (isApproved && linkedOrder) ||
            ['submitted', 'under_review', 'market_survey', 'quotation_ready'].includes(req.status)) && (
            <div className="pt-1 flex flex-wrap gap-2">
              {hasQuotation && isAwaitingApproval && (
                <button
                  onClick={() => setActiveQuotationForModal(req.quotation!)}
                  className="w-full sm:w-auto bg-[#E67E22] hover:bg-[#D35400] text-white text-xs font-bold px-4 py-2.5 rounded-lg transition-colors flex items-center justify-center gap-2 num shadow-sm"
                >
                  <Eye className="w-4 h-4" />
                  <span>
                    {req.status === 'approved'
                      ? `Approved · Make Payment (₦${req.quotation?.totalPayable.toLocaleString()})`
                      : `Review, Approve & Pay (₦${req.quotation?.totalPayable.toLocaleString()})`}
                  </span>
                </button>
              )}

              {isApprovedAwaitingQuote && (
                <div className="w-full p-2.5 rounded-lg bg-amber-50 border border-amber-200 text-[11px] text-amber-950 flex items-center justify-between gap-2">
                  <span>
                    <strong>List Approved:</strong> Our Abuja desk is finalizing your itemized price total so you can make payment shortly.
                  </span>
                </div>
              )}

              {['submitted', 'under_review', 'market_survey', 'quotation_ready'].includes(req.status) && !linkedOrder && (
                <button
                  type="button"
                  onClick={() => openEditListModal(req)}
                  className="w-full sm:w-auto bg-white hover:bg-[#FAF8F4] text-[#0f3e2e] border border-[#0f3e2e]/30 text-xs font-bold px-3.5 py-2.5 rounded-lg transition-colors flex items-center justify-center gap-1.5"
                >
                  <Edit3 className="w-3.5 h-3.5 text-[#E67E22]" />
                  <span>Edit List</span>
                </button>
              )}

              {linkedOrder && (
                <button
                  onClick={() => jumpDirectlyToOrderTracker(linkedOrder)}
                  className="w-full sm:w-auto bg-[#0f3e2e] hover:bg-[#16533f] text-white text-xs font-bold px-4 py-2.5 rounded-lg flex items-center justify-center gap-1.5 transition-colors"
                >
                  <Truck className="w-3.5 h-3.5 text-emerald-200" />
                  <span>
                    {linkedOrder.orderStatus === 'delivered'
                      ? `View Delivered Receipt (${linkedOrder.orderNumber})`
                      : linkedOrder.paymentStatus === 'pending'
                      ? `Open Order & Payment Status (${linkedOrder.orderNumber})`
                      : `Open Live Order Tracker (${linkedOrder.orderNumber})`}
                  </span>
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

            {/* Attached Handwritten List Photo (ONLY shown if a genuine image was uploaded) */}
            {Boolean(
              req.attachedPhotoUrl &&
                (req.attachedPhotoUrl.trim().startsWith('data:image/') ||
                  req.attachedPhotoUrl.trim().startsWith('https://'))
            ) && (
              <div className="space-y-1.5">
                <p className="text-[10px] font-bold uppercase tracking-wider text-stone-500">
                  Attached List Photo
                </p>
                <div className="bg-white rounded-lg border border-stone-200 p-2.5 flex items-center gap-3">
                  <img
                    src={req.attachedPhotoUrl}
                    alt={`Uploaded shopping list for ${req.requestNumber}`}
                    className="w-20 h-20 rounded-lg object-cover border border-stone-200 shrink-0 bg-stone-100"
                  />
                  <div className="text-xs space-y-0.5 min-w-0">
                    <p className="font-bold text-[#0f3e2e]">Photo shared with shopper</p>
                    <p className="text-[11px] text-stone-500">
                      Our Abuja personal shopper can view this image directly while preparing your quote.
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* Full Shopper Instructions (Unclipped) */}
            {req.additionalInstructions && (
              <div className="space-y-1.5">
                <p className="text-[10px] font-bold uppercase tracking-wider text-[#C85A17]">
                  Shopper Instructions
                </p>
                <div className="bg-amber-50 rounded-lg border border-amber-200 p-3 text-xs text-amber-950 leading-relaxed whitespace-pre-wrap break-words">
                  {req.additionalInstructions}
                </div>
              </div>
            )}

            {/* Live Order Desk Updates */}
            {req.statusHistory && req.statusHistory.length > 0 && (
              <div className="space-y-1.5">
                <p className="text-[10px] font-bold uppercase tracking-wider text-stone-500">
                  Live Activity Updates ({req.statusHistory.length})
                </p>
                <div className="bg-white rounded-lg border border-stone-200 divide-y divide-stone-100 text-xs">
                  {[...req.statusHistory].reverse().map((update, idx) => (
                    <div key={idx} className="px-3 py-2.5 space-y-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-bold text-[#0f3e2e]">
                          {formatCustomStatus(update.status)}
                        </span>
                        <span className="text-[10px] text-stone-400 shrink-0 num">
                          {new Date(update.timestamp).toLocaleString()}
                        </span>
                      </div>
                      <p className="text-stone-700 leading-relaxed whitespace-pre-wrap break-words">
                        {update.note}
                      </p>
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

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={toggleStorefrontAlerts}
              title={
                storefrontAlertsEnabled
                  ? 'Live sound & vibration alerts are ON for updates from Food Basket'
                  : 'Live sound & vibration alerts are muted'
              }
              className={`text-xs font-bold px-3 py-2.5 rounded-lg border transition-colors inline-flex items-center justify-center gap-1.5 ${
                storefrontAlertsEnabled
                  ? 'bg-[#EBF4EE] text-[#0f3e2e] border-emerald-200 hover:bg-[#dceee2]'
                  : 'bg-stone-100 text-stone-600 border-stone-200 hover:bg-stone-200'
              }`}
            >
              {storefrontAlertsEnabled ? (
                <Bell className="w-3.5 h-3.5 text-[#0f3e2e]" />
              ) : (
                <BellOff className="w-3.5 h-3.5 text-stone-500" />
              )}
              <span>{storefrontAlertsEnabled ? 'Live Alerts On' : 'Alerts Muted'}</span>
            </button>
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
              <span>Review, Approve &amp; Pay</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* 3. Smart-Ordered 3-Tab Segmented Switcher (Lists goes FIRST if user used Lists; Orders goes FIRST if user used Orders!) */}
        <div
          role="tablist"
          className="grid grid-cols-3 bg-[#EFECE4] p-1 rounded-xl border border-stone-200/90 text-[11px] sm:text-xs font-bold gap-0.5"
        >
          {(listsFirst
            ? (['quotations', 'orders', 'addresses'] as const)
            : (['orders', 'quotations', 'addresses'] as const)
          ).map((tabKey) => {
            if (tabKey === 'orders') {
              return (
                <button
                  key="orders"
                  role="tab"
                  aria-selected={activeAccountTab === 'orders'}
                  onClick={() => {
                    setActiveAccountTab('orders');
                    setAccountInitialTab('orders');
                  }}
                  className={`relative min-w-0 py-2.5 px-1 sm:px-2 rounded-lg flex items-center justify-center gap-1 sm:gap-1.5 transition-all ${
                    activeAccountTab === 'orders'
                      ? 'bg-white text-[#0f3e2e] shadow-xs ring-1 ring-[#0f3e2e]/15'
                      : 'text-stone-600 hover:text-stone-900'
                  }`}
                >
                  <Package className="hidden min-[360px]:inline-block w-3.5 h-3.5 shrink-0" />
                  <span className="truncate num">Orders ({orders.length})</span>
                  {activeOrders.length > 0 && (
                    <span
                      aria-hidden="true"
                      className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"
                    />
                  )}
                </button>
              );
            }

            if (tabKey === 'quotations') {
              const hasActiveLists = customRequests.some((r) => {
                if (r.status === 'declined') return false;
                if (r.status !== 'approved' && r.quotation?.status !== 'approved_and_paid') return true;
                const linked = r.linkedOrderNumber
                  ? orders.find((o) => o.orderNumber === r.linkedOrderNumber)
                  : orders.find((o) => o.quotationId && o.quotationId === r.quotation?.id);
                return Boolean(linked && linked.orderStatus !== 'delivered');
              });
              return (
                <button
                  key="quotations"
                  role="tab"
                  aria-selected={activeAccountTab === 'quotations'}
                  onClick={() => {
                    setActiveAccountTab('quotations');
                    setAccountInitialTab('quotations');
                  }}
                  className={`relative min-w-0 py-2.5 px-1 sm:px-2 rounded-lg flex items-center justify-center gap-1 sm:gap-1.5 transition-all ${
                    activeAccountTab === 'quotations'
                      ? 'bg-white text-[#0f3e2e] shadow-xs ring-1 ring-[#0f3e2e]/15'
                      : 'text-stone-600 hover:text-stone-900'
                  }`}
                >
                  <ClipboardList className="hidden min-[360px]:inline-block w-3.5 h-3.5 shrink-0" />
                  <span className="truncate num">Lists ({customRequests.length})</span>
                  {readyQuoteRequests.length > 0 ? (
                    <span
                      aria-hidden="true"
                      className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-[#E67E22] animate-ping"
                    />
                  ) : hasActiveLists ? (
                    <span
                      aria-hidden="true"
                      className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"
                    />
                  ) : null}
                </button>
              );
            }

            return (
              <button
                key="addresses"
                role="tab"
                aria-selected={activeAccountTab === 'addresses'}
                onClick={() => setActiveAccountTab('addresses')}
                className={`min-w-0 py-2.5 px-1 sm:px-2 rounded-lg flex items-center justify-center gap-1 sm:gap-1.5 transition-all ${
                  activeAccountTab === 'addresses'
                    ? 'bg-white text-[#0f3e2e] shadow-xs ring-1 ring-[#0f3e2e]/15'
                    : 'text-stone-600 hover:text-stone-900'
                }`}
              >
                <MapPin className="hidden min-[360px]:inline-block w-3.5 h-3.5 shrink-0" />
                <span className="truncate">My Details</span>
              </button>
            );
          })}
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

        {/* LIVE EDIT CUSTOM LIST MODAL (Customers can edit even while shopper is viewing) */}
        {editingRequest && (
          <div className="fixed inset-0 z-50 overflow-y-auto bg-black/55 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-5">
            <form
              onSubmit={handleSaveListEdit}
              className="bg-white rounded-2xl w-full max-w-2xl border border-stone-200 shadow-2xl overflow-hidden"
            >
              <div className="px-5 py-4 border-b border-stone-200 bg-[#FCFAF6] flex items-center justify-between gap-3">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#C85A17]">
                    Live Edit · Shopper Notified Instantly
                  </p>
                  <h3 className="text-base font-extrabold text-[#0f3e2e] font-display">
                    Edit Shopping List {editingRequest.requestNumber}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setEditingRequest(null)}
                  className="p-1.5 rounded-full hover:bg-stone-200/70 text-stone-500"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-5 space-y-4 max-h-[75vh] overflow-y-auto text-xs">
                <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-950 leading-relaxed">
                  {editingRequest.status === 'quotation_ready'
                    ? 'A quotation was already sent for this list. Saving edits will immediately alert our shopper to send you a refreshed quote.'
                    : 'You can add, remove, or change items even while our shopper is viewing your list. They will get an instant "Edited" alert.'}
                </div>

                {/* Editable Items */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="font-bold uppercase tracking-wider text-stone-600 text-[11px]">
                      Foodstuff Items ({editListItems.length})
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setEditListItems((prev) => [
                          ...prev,
                          {
                            id: `ri-${Date.now()}-${prev.length}`,
                            foodstuffName: '',
                            quantity: '1',
                            unit: 'paint bucket',
                            qualityVariety: '',
                            notes: '',
                          },
                        ])
                      }
                      className="text-[#0f3e2e] hover:text-[#E67E22] font-bold inline-flex items-center gap-1"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add Item</span>
                    </button>
                  </div>

                  <div className="space-y-2.5">
                    {editListItems.map((item, idx) => (
                      <div
                        key={item.id}
                        className="p-3 rounded-xl border border-stone-200 bg-[#FAF8F4] space-y-2"
                      >
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            required
                            maxLength={120}
                            value={item.foodstuffName}
                            onChange={(e) =>
                              setEditListItems((prev) =>
                                prev.map((it, i) =>
                                  i === idx ? { ...it, foodstuffName: e.target.value } : it
                                )
                              )
                            }
                            placeholder="Foodstuff name (e.g. Benue Yam, Fresh Tomatoes)"
                            className="flex-1 px-3 py-2 rounded-lg border border-stone-300 bg-white font-semibold focus:outline-none focus:border-[#0f3e2e]"
                          />
                          {editListItems.length > 1 && (
                            <button
                              type="button"
                              onClick={() =>
                                setEditListItems((prev) => prev.filter((_, i) => i !== idx))
                              }
                              className="p-2 rounded-lg text-stone-400 hover:text-rose-600 hover:bg-rose-50"
                              title="Remove item"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                          <input
                            type="text"
                            required
                            maxLength={40}
                            value={item.quantity}
                            onChange={(e) =>
                              setEditListItems((prev) =>
                                prev.map((it, i) =>
                                  i === idx ? { ...it, quantity: e.target.value } : it
                                )
                              )
                            }
                            placeholder="Qty (e.g. 2)"
                            className="px-2.5 py-2 rounded-lg border border-stone-300 bg-white focus:outline-none focus:border-[#0f3e2e]"
                          />
                          <input
                            type="text"
                            required
                            maxLength={40}
                            value={item.unit}
                            onChange={(e) =>
                              setEditListItems((prev) =>
                                prev.map((it, i) =>
                                  i === idx ? { ...it, unit: e.target.value } : it
                                )
                              )
                            }
                            placeholder="Unit (e.g. tubers, derica)"
                            className="px-2.5 py-2 rounded-lg border border-stone-300 bg-white focus:outline-none focus:border-[#0f3e2e]"
                          />
                          <input
                            type="text"
                            maxLength={150}
                            value={item.qualityVariety || ''}
                            onChange={(e) =>
                              setEditListItems((prev) =>
                                prev.map((it, i) =>
                                  i === idx ? { ...it, qualityVariety: e.target.value } : it
                                )
                              )
                            }
                            placeholder="Preference (optional)"
                            className="col-span-2 sm:col-span-1 px-2.5 py-2 rounded-lg border border-stone-300 bg-white focus:outline-none focus:border-[#0f3e2e]"
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Delivery District, Address & Notes */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-stone-200">
                  <div>
                    <label className="block font-semibold text-stone-700 mb-1">Abuja District</label>
                    <select
                      value={editListDistrict}
                      onChange={(e) => setEditListDistrict(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-stone-300 bg-white focus:outline-none focus:border-[#0f3e2e]"
                    >
                      {districts.map((d) => (
                        <option key={d.id} value={d.name}>
                          {d.name} (₦{d.deliveryFee.toLocaleString()})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold text-stone-700 mb-1">Delivery Address</label>
                    <input
                      type="text"
                      maxLength={400}
                      value={editListAddress}
                      onChange={(e) => setEditListAddress(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-stone-300 bg-white focus:outline-none focus:border-[#0f3e2e]"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block font-semibold text-stone-700 mb-1">
                      Additional Shopper Instructions
                    </label>
                    <textarea
                      rows={2}
                      maxLength={1000}
                      value={editListInstructions}
                      onChange={(e) => setEditListInstructions(e.target.value)}
                      placeholder="Any special fresh-picking or packing notes..."
                      className="w-full px-3 py-2 rounded-lg border border-stone-300 bg-white focus:outline-none focus:border-[#0f3e2e]"
                    />
                  </div>
                </div>
              </div>

              <div className="px-5 py-3.5 border-t border-stone-200 bg-[#FCFAF6] flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingRequest(null)}
                  className="px-4 py-2 rounded-lg text-xs font-semibold text-stone-600 hover:bg-stone-200/70"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSavingListEdit}
                  className="bg-[#0f3e2e] hover:bg-[#16533f] text-white text-xs font-bold px-5 py-2.5 rounded-lg transition-colors inline-flex items-center gap-1.5 disabled:opacity-60"
                >
                  <CheckCircle2 className="w-4 h-4 text-emerald-200" />
                  <span>{isSavingListEdit ? 'Updating Shopper...' : 'Save Changes & Notify Shopper'}</span>
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    </div>
  );
};
