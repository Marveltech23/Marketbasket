import React, { useState, useEffect } from 'react';
import { useApp } from '../context/AppContext';
import { getOrderDeliveryPin } from '../lib/deliveryPin';
import { DELIVERY_POLICY, formatRiderFareLine, getSupportWhatsAppHref, isDeliveryPaidToRider } from '../lib/businessConfig';
import { isMonnifyConfigured } from '../lib/monnify';
import { sanitizeQuantityInput } from '../lib/securityUtils';
import { Order, OrderStatus, CustomListStatus, CustomShoppingRequest } from '../types';
import {
  Badge,
  Button,
  Card,
  FieldLabel,
  Input,
  Modal,
  Select,
  StatePanel,
  Textarea,
} from './ui';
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
    setOrderAwaitingPayment,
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
            ? 'border-t border-line bg-subtle/60 p-4 space-y-4 animate-fade-in'
            : 'bg-surface rounded-card p-6 border border-line shadow-card space-y-5'
        }
      >
        {/* 1. Current Status & Compact Progress Bar */}
        <div className="space-y-3">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <p className="text-[12px] font-medium text-ink-muted">
                Step {currentStepIdx + 1} of {ORDER_STEPS.length} &middot;{' '}
                {isLiveDatabase ? 'Live Updates' : 'Tracking'}
              </p>
              <h3 className="text-[18px] sm:text-[20px] font-semibold text-ink tracking-[-0.02em] mt-0.5">
                {currentStep.label}
              </h3>
              <p className="text-[14px] text-ink-secondary mt-0.5">
                {latestUpdate ? latestUpdate.note : currentStep.desc}
              </p>
            </div>
            <span className="font-mono text-[13px] font-medium text-ink bg-subtle border border-line px-2.5 py-1 rounded-control">
              {order.orderNumber}
            </span>
          </div>

          {/* Solid Tokenized Progress Bar */}
          <div className="space-y-1.5">
            <div className="h-2 w-full bg-subtle rounded-full overflow-hidden">
              <div
                className="h-full rounded-full bg-brand transition-all duration-500 ease-smooth"
                style={{ width: `${progressPct}%` }}
              />
            </div>
            <div className="flex justify-between text-[12px] text-ink-muted">
              <span>Order Paid</span>
              <span>Shopping</span>
              <span>On the Way</span>
              <span>Delivered</span>
            </div>
          </div>
        </div>

        {/* 1b. Pending Payment Banner (ONLY while order is still at order_received awaiting confirmation) */}
        {order.paymentStatus === 'pending' && order.orderStatus === 'order_received' && (
          <div className="p-4 rounded-card border border-status-warning-border bg-status-warning-bg flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-[14px]">
            <div className="space-y-1">
              <p className="text-[12px] font-semibold text-status-warning num">
                Awaiting Payment &middot; ₦{order.total.toLocaleString()}
              </p>
              <p className="text-ink-secondary leading-[1.5]">
                Order <strong className="font-semibold text-ink">#{order.orderNumber}</strong> is saved. We start
                shopping as soon as your payment is confirmed. Already paid by bank transfer? It will update here
                automatically within a few minutes.
              </p>
            </div>
            <div className="flex flex-col sm:items-end gap-2 shrink-0">
              {isMonnifyConfigured() && (
                <button
                  type="button"
                  onClick={() => setOrderAwaitingPayment(order)}
                  className="min-h-[40px] bg-brand hover:bg-brand-hover text-ink-inverse font-medium text-[13px] px-4 py-2 rounded-control inline-flex items-center justify-center gap-1.5 transition-colors num"
                >
                  Pay ₦{order.total.toLocaleString()} now
                </button>
              )}
              <a
                href={getSupportWhatsAppHref(
                  `Hello Food Basket! I need help paying for Order #${order.orderNumber} (₦${order.total.toLocaleString()}).`
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[36px] text-[13px] font-medium text-brand hover:underline inline-flex items-center justify-center gap-1.5"
              >
                <MessageCircle className="w-4 h-4" strokeWidth={1.75} />
                <span>Need help? WhatsApp us</span>
              </a>
            </div>
          </div>
        )}

        {/* 2. Delivered Confirmation Card OR Active Dispatch Rider Card */}
        {order.orderStatus === 'delivered' ? (
          <div className="p-4 rounded-card border border-status-success-border bg-status-success-bg space-y-3 text-[14px]">
            <div className="flex items-start gap-2.5">
              <CheckCircle2 className="w-5 h-5 text-status-success shrink-0 mt-0.5" strokeWidth={1.75} />
              <div>
                <p className="text-[12px] font-semibold text-status-success">Delivery Completed</p>
                <p className="font-semibold text-ink text-[15px] mt-0.5">
                  Safely delivered to {order.customer.district}
                </p>
                <p className="text-[13px] text-ink-secondary mt-0.5">
                  {latestUpdate
                    ? `${new Date(latestUpdate.timestamp).toLocaleDateString()} at ${new Date(
                        latestUpdate.timestamp
                      ).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
                    : 'Thank you for shopping fresh with Food Basket.'}
                  {order.assignedRider?.name ? ` · Rider: ${order.assignedRider.name}` : ''}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2 pt-1">
              <Button size="sm" onClick={() => handleReorderDeliveredOrder(order)}>
                <RefreshCw className="w-3.5 h-3.5" strokeWidth={1.75} />
                <span>{order.isCustomListOrder ? 'New Custom List' : 'Order Again'}</span>
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  setActiveTab('contact');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
              >
                <HelpCircle className="w-3.5 h-3.5 text-ink-muted" strokeWidth={1.75} />
                <span>Need Help?</span>
              </Button>
              <a
                href={getSupportWhatsAppHref(
                  `Hello Food Basket! I need help with my delivered order #${order.orderNumber}.`
                )}
                target="_blank"
                rel="noopener noreferrer"
                onClick={(e) => e.stopPropagation()}
                className="min-h-[40px] sm:min-h-[36px] bg-surface hover:bg-canvas text-ink border border-line-strong font-medium text-[13px] px-3.5 py-2 rounded-control inline-flex items-center justify-center gap-1.5 transition-colors"
              >
                <MessageCircle className="w-3.5 h-3.5 text-brand" strokeWidth={1.75} />
                <span>WhatsApp Desk</span>
              </a>
            </div>
          </div>
        ) : (
          <div
            className={`p-4 rounded-card border text-[14px] ${
              order.assignedRider
                ? 'bg-brand-soft border-brand-border'
                : 'bg-surface border-line'
            }`}
          >
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[12px] font-medium text-ink-muted flex items-center gap-1.5">
                  <Truck className="w-3.5 h-3.5 text-brand" strokeWidth={1.75} />
                  <span>Dispatch Rider</span>
                </p>
                {order.assignedRider ? (
                  <div className="mt-1 space-y-0.5">
                    <p className="font-semibold text-ink text-[15px]">{order.assignedRider.name}</p>
                    <p className="text-[13px] text-ink-secondary">
                      {[
                        order.assignedRider.vehicleType,
                        order.assignedRider.vehiclePlate,
                        order.assignedRider.eta ? `ETA ${order.assignedRider.eta}` : null,
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </p>
                    {formatRiderFareLine(order) && (
                      <p className="text-[13px] font-semibold text-ink pt-0.5">
                        {formatRiderFareLine(order)}
                      </p>
                    )}
                    {order.assignedRider.dispatchNote && (
                      <p className="text-[13px] text-ink pt-0.5">
                        {order.assignedRider.dispatchNote}
                      </p>
                    )}
                  </div>
                ) : (
                  <p className="text-[13px] text-ink-muted mt-1">
                    Rider will be assigned as soon as your basket is packed.
                    {isDeliveryPaidToRider(order) ? ` ${DELIVERY_POLICY.shortNote}` : ''}
                  </p>
                )}
              </div>

              {order.assignedRider?.phone && (
                <a
                  href={`tel:${order.assignedRider.phone}`}
                  onClick={(e) => e.stopPropagation()}
                  className="min-h-[40px] bg-brand hover:bg-brand-hover text-ink-inverse text-[13px] font-medium px-3.5 py-2 rounded-control inline-flex items-center gap-1.5 shrink-0 transition-colors"
                >
                  <Phone className="w-3.5 h-3.5" strokeWidth={1.75} />
                  <span>Call Rider</span>
                </a>
              )}
            </div>

            {/* 4-Digit Proof-of-Delivery Confirmation PIN */}
            {!['cancelled', 'refunded'].includes(order.orderStatus) && (
              <div className="mt-3.5 pt-3.5 border-t border-line flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[12px] font-semibold text-ink">Delivery Confirmation PIN</p>
                  <p className="text-[13px] text-ink-secondary leading-[1.45] mt-0.5">
                    Share this 4-digit code with the rider{' '}
                    <strong className="font-semibold text-ink">only when your basket arrives</strong>.
                  </p>
                </div>
                <span className="font-mono text-[16px] font-semibold tracking-[0.2em] bg-brand text-ink-inverse px-3.5 py-2 rounded-control shrink-0 select-all">
                  {getOrderDeliveryPin(order)}
                </span>
              </div>
            )}
          </div>
        )}

        {/* 3. Full 7-Step Timeline */}
        <div className="border-t border-line pt-3.5">
          {isMobileInline && (
            <button
              type="button"
              onClick={() => toggleTimeline(order.id)}
              className="w-full min-h-[40px] flex items-center justify-between text-[13px] font-medium text-ink py-1"
            >
              <span>
                {isTimelineExpanded ? 'Hide full step timeline' : 'View full 7-step timeline'}
              </span>
              <ChevronDown
                className={`w-4 h-4 text-ink-muted transition-transform ${
                  isTimelineExpanded ? 'rotate-180' : ''
                }`}
                strokeWidth={1.75}
              />
            </button>
          )}

          {isTimelineExpanded && (
            <div className="relative pl-5 space-y-3.5 mt-3 before:content-[''] before:absolute before:left-[6px] before:top-2 before:bottom-2 before:w-px before:bg-line">
              {ORDER_STEPS.map((s, idx) => {
                const isDone = currentStepIdx >= idx;
                const isCurrent = currentStepIdx === idx;
                const stepEvent = order.statusHistory?.filter((h) => h.status === s.key).slice(-1)[0];

                return (
                  <div key={s.key} className="relative text-[13px]">
                    <span
                      className={`absolute -left-5 top-1 w-3 h-3 rounded-full border-2 ${
                        isCurrent
                          ? 'bg-brand border-brand ring-4 ring-brand/15'
                          : isDone
                          ? 'bg-brand border-brand'
                          : 'bg-surface border-line-strong'
                      }`}
                    />
                    <div className="flex items-baseline justify-between gap-2">
                      <p className={`font-medium ${isDone ? 'text-ink' : 'text-ink-muted'}`}>
                        {s.label}
                      </p>
                      {stepEvent && (
                        <span className="text-[12px] text-ink-muted num shrink-0">
                          {new Date(stepEvent.timestamp).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                      )}
                    </div>
                    <p className="text-[13px] text-ink-secondary mt-0.5 leading-[1.45] whitespace-pre-wrap break-words">
                      {stepEvent ? stepEvent.note : s.desc}
                    </p>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* 4. Ordered Foodstuffs & Delivery Summary */}
        <div className="border-t border-line pt-3.5 space-y-3 text-[14px]">
          <p className="text-[13px] font-semibold text-ink-secondary">
            Items ({order.items.length})
          </p>
          <div className="bg-surface border border-line rounded-card divide-y divide-line">
            {order.items.map((item) => (
              <div key={item.id} className="px-4 py-3 flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-medium text-ink">{item.productName}</p>
                  <p className="text-[13px] text-ink-muted">
                    {item.variantName} &times; {item.quantity}
                  </p>
                  {item.instructions && (
                    <p className="text-[12px] text-ink-secondary bg-subtle border border-line rounded-control px-2.5 py-1.5 mt-1.5 whitespace-pre-wrap break-words leading-[1.45]">
                      Shopper Note: {item.instructions}
                    </p>
                  )}
                </div>
                <span className="font-semibold text-ink num shrink-0">
                  ₦{item.subtotal.toLocaleString()}
                </span>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[13px] text-ink-secondary">
            <span className="num">
              {isDeliveryPaidToRider(order)
                ? `Items ₦${order.subtotal.toLocaleString()} · Delivery (${order.customer.district}): ${DELIVERY_POLICY.lineLabel.toLowerCase()}`
                : `Items ₦${order.subtotal.toLocaleString()} + Delivery (${order.customer.district}) ₦${order.deliveryFee.toLocaleString()}`}
            </span>
            <span className="font-semibold text-[16px] text-ink num">
              Total: ₦{order.total.toLocaleString()}
            </span>
          </div>

          <p className="text-[13px] text-ink-muted pt-1">
            <strong className="font-medium text-ink">Deliver to:</strong> {order.customer.address},{' '}
            {order.customer.district}, Abuja
            {order.customer.landmark ? ` (${order.customer.landmark})` : ''}
          </p>
        </div>

        {isMobileInline && (
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setExpandedMobileOrderId(null)}
            className="w-full"
          >
            <ChevronUp className="w-4 h-4" strokeWidth={1.75} />
            <span>Hide Tracker</span>
          </Button>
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
        className={`rounded-card border overflow-hidden transition-all bg-surface shadow-card scroll-mt-24 ${
          isActiveOrder
            ? 'border-brand active-activity-glow'
            : isSelected || isMobileExpanded
            ? 'border-brand'
            : 'border-line hover:border-line-strong'
        }`}
      >
        <button
          type="button"
          onClick={() => handleOrderCardClick(o)}
          aria-expanded={isMobileExpanded}
          className="w-full text-left p-4 hover:bg-subtle/40 transition-colors"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-[13px] font-semibold text-ink flex items-center gap-2">
              {isActiveOrder && (
                <span className="w-2 h-2 rounded-full bg-status-success shrink-0" aria-hidden="true" />
              )}
              <span>{o.orderNumber}</span>
            </span>
            <Badge
              tone={
                isDelivered
                  ? 'success'
                  : o.orderStatus === 'out_for_delivery'
                  ? 'info'
                  : 'warning'
              }
            >
              {currentStep.shortLabel}
            </Badge>
          </div>

          <div className="mt-2 text-[14px] text-ink-secondary flex items-center justify-between gap-2">
            <span className="truncate">
              {o.items.length} {o.items.length === 1 ? 'item' : 'items'} &middot; {o.customer.district}
            </span>
            <span className="font-semibold text-ink text-[15px] num shrink-0">
              ₦{o.total.toLocaleString()}
            </span>
          </div>

          <div className="mt-2.5 pt-2.5 border-t border-line text-[12px] text-ink-muted flex items-center justify-between gap-2">
            <span>{new Date(o.createdAt).toLocaleDateString()}</span>

            <span
              className={`lg:hidden inline-flex items-center gap-1 px-2.5 py-1 rounded-control text-[12px] font-medium shrink-0 transition-colors ${
                isMobileExpanded
                  ? 'bg-brand text-ink-inverse'
                  : 'bg-brand-soft text-brand'
              }`}
            >
              <span>{isMobileExpanded ? 'Hide' : 'Track Live'}</span>
              <ChevronDown
                className={`w-3.5 h-3.5 transition-transform duration-200 ${
                  isMobileExpanded ? 'rotate-180' : ''
                }`}
                strokeWidth={1.75}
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
        className={`rounded-card border overflow-hidden bg-surface shadow-card transition-all ${
          isAwaitingApproval
            ? 'border-status-warning active-action-glow'
            : isActiveList
            ? 'border-brand active-activity-glow'
            : isExpanded
            ? 'border-brand'
            : 'border-line'
        }`}
      >
        <div className="p-4 sm:p-5 space-y-3.5">
          <button
            type="button"
            onClick={() => setExpandedListId(isExpanded ? null : req.id)}
            aria-expanded={isExpanded}
            className="w-full text-left flex items-start justify-between gap-3"
          >
            <div className="min-w-0 space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-[13px] font-semibold text-ink flex items-center gap-2">
                  {(isAwaitingApproval || isActiveList) && (
                    <span
                      className={`w-2 h-2 rounded-full shrink-0 ${
                        isAwaitingApproval ? 'bg-status-warning' : 'bg-status-success'
                      }`}
                      aria-hidden="true"
                    />
                  )}
                  <span>{req.requestNumber}</span>
                </span>
                <Badge
                  tone={
                    isApproved && linkedOrder?.orderStatus === 'delivered'
                      ? 'success'
                      : isApproved
                      ? 'brand'
                      : isAwaitingApproval
                      ? 'warning'
                      : req.status === 'declined'
                      ? 'danger'
                      : 'neutral'
                  }
                >
                  {isApproved && linkedOrder?.orderStatus === 'delivered'
                    ? 'Delivered'
                    : formatCustomStatus(req.status)}
                </Badge>
                {Boolean(req.editCount && req.editCount > 0) && (
                  <Badge tone="warning">
                    Edited{req.hasUnreadEdit ? ' · Shopper Notified' : ''}
                  </Badge>
                )}
              </div>

              <p className="text-[14px] text-ink font-medium line-clamp-1">
                {req.items.length} {req.items.length === 1 ? 'item' : 'items'}:{' '}
                {req.items.map((i) => i.foodstuffName).slice(0, 3).join(', ')}
                {req.items.length > 3 ? ` +${req.items.length - 3} more` : ''}
              </p>

              <p className="text-[13px] text-ink-muted">
                {new Date(req.createdAt).toLocaleDateString()} &middot; {req.district}
              </p>
            </div>

            <span
              className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-control text-[12px] font-medium shrink-0 transition-colors ${
                isExpanded ? 'bg-brand text-ink-inverse' : 'bg-brand-soft text-brand'
              }`}
            >
              <span>{isExpanded ? 'Hide' : 'Track Live'}</span>
              <ChevronDown
                className={`w-3.5 h-3.5 transition-transform ${isExpanded ? 'rotate-180' : ''}`}
                strokeWidth={1.75}
              />
            </span>
          </button>

          {(isAwaitingApproval ||
            isApprovedAwaitingQuote ||
            (isApproved && linkedOrder) ||
            ['submitted', 'under_review', 'market_survey', 'quotation_ready'].includes(
              req.status
            )) && (
            <div className="pt-1 flex flex-wrap gap-2.5">
              {hasQuotation && isAwaitingApproval && (
                <Button
                  size="sm"
                  fullWidthOnMobile
                  onClick={() => setActiveQuotationForModal(req.quotation!)}
                  className="num"
                >
                  <Eye className="w-4 h-4" strokeWidth={1.75} />
                  <span>
                    {req.status === 'approved'
                      ? `Approved · Make Payment (₦${req.quotation?.totalPayable.toLocaleString()})`
                      : `Review, Approve & Pay (₦${req.quotation?.totalPayable.toLocaleString()})`}
                  </span>
                </Button>
              )}

              {isApprovedAwaitingQuote && (
                <div className="w-full p-3 rounded-control bg-status-warning-bg border border-status-warning-border text-[13px] text-ink">
                  <strong className="font-semibold">List Approved:</strong> Our Abuja desk is finalizing your itemized price total so you can make payment shortly.
                </div>
              )}

              {['submitted', 'under_review', 'market_survey', 'quotation_ready'].includes(
                req.status
              ) &&
                !linkedOrder && (
                  <Button
                    variant="secondary"
                    size="sm"
                    fullWidthOnMobile
                    onClick={() => openEditListModal(req)}
                  >
                    <Edit3 className="w-3.5 h-3.5 text-brand" strokeWidth={1.75} />
                    <span>Edit List</span>
                  </Button>
                )}

              {linkedOrder && (
                <Button
                  size="sm"
                  fullWidthOnMobile
                  onClick={() => jumpDirectlyToOrderTracker(linkedOrder)}
                >
                  <Truck className="w-4 h-4" strokeWidth={1.75} />
                  <span>
                    {linkedOrder.orderStatus === 'delivered'
                      ? `View Delivered Receipt (${linkedOrder.orderNumber})`
                      : linkedOrder.paymentStatus === 'pending'
                      ? `Open Order & Payment Status (${linkedOrder.orderNumber})`
                      : `Open Live Order Tracker (${linkedOrder.orderNumber})`}
                  </span>
                </Button>
              )}
            </div>
          )}
        </div>

        {/* Expanded Linear Progress & Updates */}
        {isExpanded && (
          <div className="border-t border-line bg-subtle/60 p-4 sm:p-5 space-y-4 animate-fade-in">
            {req.status !== 'declined' && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[13px]">
                  <span className="font-medium text-ink">
                    Stage {currentStageIdx + 1} of {CUSTOM_LIST_STEPS.length}:{' '}
                    {CUSTOM_LIST_STEPS[currentStageIdx]?.label}
                  </span>
                  <span className="text-ink-muted num">{progressPct}%</span>
                </div>
                <div className="h-2 w-full bg-muted rounded-full overflow-hidden">
                  <div
                    className="h-full bg-brand rounded-full transition-all duration-500"
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
              </div>
            )}

            {/* Requested Items */}
            <div className="space-y-2">
              <p className="text-[13px] font-semibold text-ink-secondary">
                Requested Foodstuffs ({req.items.length})
              </p>
              <div className="bg-surface rounded-card border border-line divide-y divide-line text-[14px]">
                {req.items.map((item) => (
                  <div key={item.id} className="px-3.5 py-2.5 flex items-center justify-between gap-2">
                    <span className="font-medium text-ink">{item.foodstuffName}</span>
                    <span className="text-[13px] text-ink-muted shrink-0">
                      {item.quantity} {item.unit}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Attached Handwritten List Photo */}
            {Boolean(
              req.attachedPhotoUrl &&
                (req.attachedPhotoUrl.trim().startsWith('data:image/') ||
                  req.attachedPhotoUrl.trim().startsWith('https://'))
            ) && (
              <div className="space-y-2">
                <p className="text-[13px] font-semibold text-ink-secondary">Attached List Photo</p>
                <div className="bg-surface rounded-card border border-line p-3 flex items-center gap-3">
                  <img
                    src={req.attachedPhotoUrl}
                    alt={`Uploaded shopping list for ${req.requestNumber}`}
                    className="w-20 h-20 rounded-control object-cover border border-line shrink-0 bg-subtle"
                  />
                  <div className="text-[13px] space-y-0.5 min-w-0">
                    <p className="font-semibold text-ink">Photo shared with shopper</p>
                    <p className="text-ink-muted">
                      Our Abuja personal shopper can view this image directly while preparing your quote.
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* Full Shopper Instructions */}
            {req.additionalInstructions && (
              <div className="space-y-1.5">
                <p className="text-[13px] font-semibold text-ink-secondary">
                  Shopper Instructions
                </p>
                <div className="bg-surface rounded-card border border-line p-3.5 text-[14px] text-ink-secondary leading-[1.5] whitespace-pre-wrap break-words">
                  {req.additionalInstructions}
                </div>
              </div>
            )}

            {/* Live Order Desk Updates */}
            {req.statusHistory && req.statusHistory.length > 0 && (
              <div className="space-y-2">
                <p className="text-[13px] font-semibold text-ink-secondary">
                  Live Activity Updates ({req.statusHistory.length})
                </p>
                <div className="bg-surface rounded-card border border-line divide-y divide-line text-[13px]">
                  {[...req.statusHistory].reverse().map((update, idx) => (
                    <div key={idx} className="px-3.5 py-3 space-y-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-semibold text-ink">
                          {formatCustomStatus(update.status)}
                        </span>
                        <span className="text-[12px] text-ink-muted shrink-0 num">
                          {new Date(update.timestamp).toLocaleString()}
                        </span>
                      </div>
                      <p className="text-ink-secondary leading-[1.5] whitespace-pre-wrap break-words">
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
    <div className="py-10 sm:py-14 bg-canvas min-h-screen">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        {/* 1. Page Header */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-line">
          <div>
            <p className="text-[13px] font-medium text-ink-muted">
              {customerProfile
                ? `Welcome back, ${customerProfile.name.split(' ')[0]}`
                : 'Live Tracking · No Signup Required'}
            </p>
            <h1 className="text-[24px] sm:text-[28px] font-semibold text-ink tracking-[-0.02em] mt-1">
              My Orders &amp; Market Lists
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Button
              variant="secondary"
              size="sm"
              onClick={toggleStorefrontAlerts}
              title={
                storefrontAlertsEnabled
                  ? 'Live sound & vibration alerts are ON for updates from Food Basket'
                  : 'Live sound & vibration alerts are muted'
              }
              className={storefrontAlertsEnabled ? 'border-brand-border bg-brand-soft text-brand' : ''}
            >
              {storefrontAlertsEnabled ? (
                <Bell className="w-4 h-4" strokeWidth={1.75} />
              ) : (
                <BellOff className="w-4 h-4 text-ink-muted" strokeWidth={1.75} />
              )}
              <span>{storefrontAlertsEnabled ? 'Live Alerts On' : 'Alerts Muted'}</span>
            </Button>
            <Button variant="secondary" size="sm" onClick={() => setActiveTab('custom-list')}>
              <ClipboardList className="w-4 h-4 text-brand" strokeWidth={1.75} />
              <span>New Custom List</span>
            </Button>
            <Button size="sm" onClick={() => setActiveTab('shop')}>
              <ShoppingBag className="w-4 h-4" strokeWidth={1.75} />
              <span>Shop</span>
            </Button>
          </div>
        </div>

        {/* 2. Top Action-Needed Banner */}
        {readyQuoteRequests.length > 0 && (
          <div className="bg-brand text-ink-inverse rounded-card p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <Clock className="w-5 h-5 text-white/80 shrink-0 mt-0.5" strokeWidth={1.75} />
              <div>
                <p className="text-[12px] font-medium text-white/75">
                  Action Needed &middot; Quotation Ready
                </p>
                <p className="text-[15px] font-semibold mt-0.5">
                  List {readyQuoteRequests[0].requestNumber} is priced at{' '}
                  <span className="num">
                    ₦{readyQuoteRequests[0].quotation?.totalPayable.toLocaleString()}
                  </span>{' '}
                  (foodstuffs; delivery paid to rider)
                </p>
              </div>
            </div>
            <Button
              variant="secondary"
              fullWidthOnMobile
              onClick={() => setActiveQuotationForModal(readyQuoteRequests[0].quotation!)}
              className="bg-surface text-ink border-transparent hover:bg-subtle shrink-0"
            >
              <span>Review, Approve &amp; Pay</span>
              <ArrowRight className="w-4 h-4" strokeWidth={1.75} />
            </Button>
          </div>
        )}

        {/* 3. Smart-Ordered 3-Tab Switcher */}
        <div
          role="tablist"
          className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1 border-b border-line"
        >
          {(listsFirst
            ? (['quotations', 'orders', 'addresses'] as const)
            : (['orders', 'quotations', 'addresses'] as const)
          ).map((tabKey) => {
            if (tabKey === 'orders') {
              const active = activeAccountTab === 'orders';
              return (
                <button
                  key="orders"
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => {
                    setActiveAccountTab('orders');
                    setAccountInitialTab('orders');
                  }}
                  className={`relative min-h-[44px] px-4 py-2.5 text-[14px] whitespace-nowrap shrink-0 flex items-center gap-2 border-b-2 -mb-px transition-colors ${
                    active
                      ? 'border-brand text-ink font-semibold'
                      : 'border-transparent text-ink-muted hover:text-ink font-medium'
                  }`}
                >
                  <Package className="w-4 h-4 shrink-0" strokeWidth={1.75} />
                  <span className="num">Orders ({orders.length})</span>
                  {activeOrders.length > 0 && (
                    <span
                      aria-hidden="true"
                      className="w-1.5 h-1.5 rounded-full bg-status-success shrink-0"
                    />
                  )}
                </button>
              );
            }

            if (tabKey === 'quotations') {
              const active = activeAccountTab === 'quotations';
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
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => {
                    setActiveAccountTab('quotations');
                    setAccountInitialTab('quotations');
                  }}
                  className={`relative min-h-[44px] px-4 py-2.5 text-[14px] whitespace-nowrap shrink-0 flex items-center gap-2 border-b-2 -mb-px transition-colors ${
                    active
                      ? 'border-brand text-ink font-semibold'
                      : 'border-transparent text-ink-muted hover:text-ink font-medium'
                  }`}
                >
                  <ClipboardList className="w-4 h-4 shrink-0" strokeWidth={1.75} />
                  <span className="num">Lists ({customRequests.length})</span>
                  {readyQuoteRequests.length > 0 ? (
                    <span
                      aria-hidden="true"
                      className="w-2 h-2 rounded-full bg-status-warning shrink-0"
                    />
                  ) : hasActiveLists ? (
                    <span
                      aria-hidden="true"
                      className="w-1.5 h-1.5 rounded-full bg-status-success shrink-0"
                    />
                  ) : null}
                </button>
              );
            }

            const active = activeAccountTab === 'addresses';
            return (
              <button
                key="addresses"
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveAccountTab('addresses')}
                className={`min-h-[44px] px-4 py-2.5 text-[14px] whitespace-nowrap shrink-0 flex items-center gap-2 border-b-2 -mb-px transition-colors ${
                  active
                    ? 'border-brand text-ink font-semibold'
                    : 'border-transparent text-ink-muted hover:text-ink font-medium'
                }`}
              >
                <MapPin className="w-4 h-4 shrink-0" strokeWidth={1.75} />
                <span>My Details</span>
              </button>
            );
          })}
        </div>

        {/* 4. Order Lookup Bar */}
        <Card className="overflow-hidden">
          <button
            type="button"
            onClick={() => setIsFinderOpen(!isFinderOpen)}
            aria-expanded={isFinderOpen}
            className="w-full min-h-[48px] px-4 py-3 flex items-center justify-between gap-3 text-[14px] hover:bg-subtle/50 transition-colors"
          >
            <span className="flex items-center gap-2 font-medium text-ink">
              <Search className="w-4 h-4 text-brand shrink-0" strokeWidth={1.75} />
              <span>
                {isRecognizedUser
                  ? 'Track an order or list by reference code'
                  : 'Find an order by code or restore past records'}
              </span>
            </span>
            <ChevronDown
              className={`w-4 h-4 text-ink-muted shrink-0 transition-transform ${
                isFinderOpen ? 'rotate-180' : ''
              }`}
              strokeWidth={1.75}
            />
          </button>

          {isFinderOpen && (
            <div className="border-t border-line p-4 bg-subtle/60 space-y-3.5 animate-fade-in">
              {!isRecognizedUser && (
                <div className="inline-flex bg-surface p-1 rounded-control border border-line text-[13px] font-medium">
                  <button
                    type="button"
                    onClick={() => setFinderMode('restore')}
                    className={`px-3 py-1.5 rounded-control transition-colors ${
                      finderMode === 'restore'
                        ? 'bg-brand text-ink-inverse'
                        : 'text-ink-secondary hover:text-ink'
                    }`}
                  >
                    Restore with Phone + Email
                  </button>
                  <button
                    type="button"
                    onClick={() => setFinderMode('code')}
                    className={`px-3 py-1.5 rounded-control transition-colors ${
                      finderMode === 'code'
                        ? 'bg-brand text-ink-inverse'
                        : 'text-ink-secondary hover:text-ink'
                    }`}
                  >
                    Track by Reference Code
                  </button>
                </div>
              )}

              {isRecognizedUser || finderMode === 'code' ? (
                <form onSubmit={handleTrackLookup} className="flex flex-col sm:flex-row gap-2.5">
                  <Input
                    type="text"
                    value={trackingCodeInput}
                    onChange={(e) => setTrackingCodeInput(e.target.value)}
                    placeholder="Enter MB-ABJ-... or REQ-ABJ-..."
                    className="flex-1 font-mono"
                  />
                  <Button type="submit" disabled={isLookingUp} fullWidthOnMobile>
                    {isLookingUp ? 'Checking...' : 'Track Now'}
                  </Button>
                </form>
              ) : (
                <form onSubmit={handleRestoreHistory} className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                  <Input
                    type="tel"
                    required
                    value={restorePhone}
                    onChange={(e) => setRestorePhone(e.target.value)}
                    placeholder="WhatsApp Phone (e.g. 0803 123 4567)"
                    className="sm:col-span-4"
                  />
                  <Input
                    type="email"
                    required
                    value={restoreEmail}
                    onChange={(e) => setRestoreEmail(e.target.value)}
                    placeholder="Email used on previous order"
                    className="sm:col-span-5"
                  />
                  <Button
                    type="submit"
                    disabled={isRestoring}
                    className="sm:col-span-3 w-full"
                  >
                    <UserCheck className="w-4 h-4" strokeWidth={1.75} />
                    <span>{isRestoring ? 'Restoring...' : 'Restore'}</span>
                  </Button>
                </form>
              )}

              {(isRecognizedUser || finderMode === 'code') && trackingFeedback && (
                <p
                  className={`text-[13px] font-medium ${
                    trackingFeedback.ok ? 'text-status-success' : 'text-status-warning'
                  }`}
                >
                  {trackingFeedback.text}
                </p>
              )}

              {!isRecognizedUser && finderMode === 'restore' && restoreFeedback && (
                <p
                  className={`text-[13px] font-medium ${
                    restoreFeedback.ok ? 'text-status-success' : 'text-status-warning'
                  }`}
                >
                  {restoreFeedback.text}
                </p>
              )}
            </div>
          )}
        </Card>

        {/* TAB 1: ORDERS */}
        {activeAccountTab === 'orders' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-5 space-y-5">
              {orders.length === 0 ? (
                <StatePanel
                  icon={<Package className="w-5 h-5" strokeWidth={1.75} />}
                  title="No orders on this device yet"
                  description="Place a fresh order from our catalogue, or use the finder above to restore past orders."
                  action={
                    <Button onClick={() => setActiveTab('shop')}>Browse Abuja Foodstuffs</Button>
                  }
                />
              ) : (
                <>
                  {activeOrders.length > 0 && (
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <h2 className="text-[13px] font-semibold text-ink">
                          Active Orders ({activeOrders.length})
                        </h2>
                        <span className="lg:hidden text-[12px] text-ink-muted">
                          Tap to track live
                        </span>
                      </div>
                      {activeOrders.map(renderOrderCard)}
                    </div>
                  )}

                  {pastOrders.length > 0 && (
                    <div className="space-y-3">
                      <h2 className="text-[13px] font-semibold text-ink-muted">
                        Past Orders ({pastOrders.length})
                      </h2>
                      {pastOrders.map(renderOrderCard)}
                    </div>
                  )}
                </>
              )}
            </div>

            <div className="hidden lg:block lg:col-span-7">
              {selectedOrder ? (
                renderOrderTrackerContent(selectedOrder, false)
              ) : (
                <StatePanel
                  title="Select an order"
                  description="Select an order on the left to view live progress and dispatch rider details."
                />
              )}
            </div>
          </div>
        )}

        {/* TAB 2: CUSTOM LISTS & QUOTATIONS */}
        {activeAccountTab === 'quotations' && (
          <div className="space-y-4">
            {customRequests.length === 0 ? (
              <StatePanel
                icon={<ClipboardList className="w-5 h-5" strokeWidth={1.75} />}
                title="No custom shopping lists yet"
                description="Send us your list of foodstuffs and we will return an itemized quotation for your approval before you pay anything."
                action={
                  <Button onClick={() => setActiveTab('custom-list')}>
                    Create Custom Shopping List
                  </Button>
                }
              />
            ) : (
              customRequests.map(renderCustomListCard)
            )}
          </div>
        )}

        {/* TAB 3: SAVED DELIVERY DETAILS */}
        {activeAccountTab === 'addresses' && (
          <Card className="p-6 sm:p-8 max-w-3xl space-y-5">
            <div>
              <h2 className="text-[20px] font-semibold text-ink tracking-[-0.02em]">
                Saved Abuja Delivery Details
              </h2>
              <p className="text-[14px] text-ink-muted mt-1">
                Save your contact and address once — future checkouts pre-fill automatically with zero signup.
              </p>
            </div>

            <form
              onSubmit={handleSaveDeliveryDetails}
              className="grid grid-cols-1 sm:grid-cols-2 gap-4"
            >
              <div>
                <FieldLabel htmlFor="acct-name">Full Name *</FieldLabel>
                <Input
                  id="acct-name"
                  type="text"
                  required
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  placeholder="e.g. Chinedu Okafor"
                />
              </div>
              <div>
                <FieldLabel htmlFor="acct-phone">WhatsApp Phone *</FieldLabel>
                <Input
                  id="acct-phone"
                  type="tel"
                  required
                  value={editPhone}
                  onChange={(e) => setEditPhone(e.target.value)}
                  placeholder="e.g. 0803 123 4567"
                />
              </div>
              <div>
                <FieldLabel htmlFor="acct-email">Email Address *</FieldLabel>
                <Input
                  id="acct-email"
                  type="email"
                  required
                  value={editEmail}
                  onChange={(e) => setEditEmail(e.target.value)}
                  placeholder="e.g. you@example.com"
                />
              </div>
              <div>
                <FieldLabel htmlFor="acct-district">Abuja District *</FieldLabel>
                <Select
                  id="acct-district"
                  value={editDistrict}
                  onChange={(e) => setEditDistrict(e.target.value)}
                >
                  {districts.map((d) => (
                    <option key={d.id} value={d.name}>
                      {d.name} ({d.zone} &middot; {d.estimatedHours})
                    </option>
                  ))}
                </Select>
              </div>
              <div className="sm:col-span-2">
                <FieldLabel htmlFor="acct-address">Street Address / Estate *</FieldLabel>
                <Input
                  id="acct-address"
                  type="text"
                  required
                  value={editAddress}
                  onChange={(e) => setEditAddress(e.target.value)}
                  placeholder="e.g. House 14, 3rd Avenue, Gwarinpa Estate"
                />
              </div>
              <div className="sm:col-span-2">
                <FieldLabel htmlFor="acct-landmark">Nearby Landmark (Optional)</FieldLabel>
                <Input
                  id="acct-landmark"
                  type="text"
                  value={editLandmark}
                  onChange={(e) => setEditLandmark(e.target.value)}
                  placeholder="e.g. Behind Sahad Stores or Near Banex Plaza"
                />
              </div>

              <div className="sm:col-span-2 pt-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-t border-line">
                {customerProfile ? (
                  <button
                    type="button"
                    onClick={clearCustomerProfile}
                    className="text-[13px] text-ink-muted hover:text-status-danger inline-flex items-center gap-1.5 transition-colors"
                  >
                    <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.75} />
                    <span>Clear saved profile on this device</span>
                  </button>
                ) : (
                  <span />
                )}

                <Button type="submit" fullWidthOnMobile>
                  <CheckCircle2 className="w-4 h-4" strokeWidth={1.75} />
                  <span>Save Delivery Details</span>
                </Button>
              </div>
            </form>
          </Card>
        )}

        {/* LIVE EDIT CUSTOM LIST MODAL */}
        <Modal
          open={Boolean(editingRequest)}
          onClose={() => setEditingRequest(null)}
          maxWidthClass="max-w-2xl"
          title={editingRequest ? `Edit Shopping List ${editingRequest.requestNumber}` : ''}
          subtitle="Live Edit · Shopper Notified Instantly"
        >
          {editingRequest && (
            <form onSubmit={handleSaveListEdit} className="space-y-4">
              <div className="p-3.5 rounded-card bg-status-warning-bg border border-status-warning-border text-[13px] text-ink leading-[1.5]">
                {editingRequest.status === 'quotation_ready'
                  ? 'A quotation was already sent for this list. Saving edits will immediately alert our shopper to send you a refreshed quote.'
                  : 'You can add, remove, or change items even while our shopper is viewing your list. They will get an instant "Edited" alert.'}
              </div>

              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-[13px] font-semibold text-ink-secondary">
                    Foodstuff Items ({editListItems.length})
                  </span>
                  <Button
                    variant="ghost"
                    size="sm"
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
                  >
                    <Plus className="w-4 h-4 text-brand" strokeWidth={1.75} />
                    <span>Add Item</span>
                  </Button>
                </div>

                <div className="space-y-3">
                  {editListItems.map((item, idx) => (
                    <div
                      key={item.id}
                      className="p-3.5 rounded-card border border-line bg-subtle/60 space-y-2.5"
                    >
                      <div className="flex items-center gap-2">
                        <Input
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
                          className="flex-1 font-medium"
                        />
                        {editListItems.length > 1 && (
                          <button
                            type="button"
                            onClick={() =>
                              setEditListItems((prev) => prev.filter((_, i) => i !== idx))
                            }
                            className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-control text-ink-muted hover:text-status-danger hover:bg-status-danger-bg"
                            title="Remove item"
                            aria-label="Remove item"
                          >
                            <Trash2 className="w-4 h-4" strokeWidth={1.75} />
                          </button>
                        )}
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                        <Input
                          type="text"
                          inputMode="decimal"
                          required
                          maxLength={10}
                          value={item.quantity}
                          onChange={(e) =>
                            setEditListItems((prev) =>
                              prev.map((it, i) =>
                                i === idx ? { ...it, quantity: sanitizeQuantityInput(e.target.value) } : it
                              )
                            )
                          }
                          placeholder="Qty (e.g. 2)"
                        />
                        <Input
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
                        />
                        <Input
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
                          className="col-span-2 sm:col-span-1"
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-3 border-t border-line">
                <div>
                  <FieldLabel htmlFor="edit-list-district">Abuja District</FieldLabel>
                  <Select
                    id="edit-list-district"
                    value={editListDistrict}
                    onChange={(e) => setEditListDistrict(e.target.value)}
                  >
                    {districts.map((d) => (
                      <option key={d.id} value={d.name}>
                        {d.name} ({d.zone})
                      </option>
                    ))}
                  </Select>
                </div>
                <div>
                  <FieldLabel htmlFor="edit-list-address">Delivery Address</FieldLabel>
                  <Input
                    id="edit-list-address"
                    type="text"
                    maxLength={400}
                    value={editListAddress}
                    onChange={(e) => setEditListAddress(e.target.value)}
                  />
                </div>
                <div className="sm:col-span-2">
                  <FieldLabel htmlFor="edit-list-notes">Additional Shopper Instructions</FieldLabel>
                  <Textarea
                    id="edit-list-notes"
                    rows={2}
                    maxLength={1000}
                    value={editListInstructions}
                    onChange={(e) => setEditListInstructions(e.target.value)}
                    placeholder="Any special fresh-picking or packing notes..."
                  />
                </div>
              </div>

              <div className="pt-4 border-t border-line flex flex-col-reverse sm:flex-row sm:items-center justify-end gap-2.5">
                <Button variant="ghost" fullWidthOnMobile onClick={() => setEditingRequest(null)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={isSavingListEdit} fullWidthOnMobile>
                  <CheckCircle2 className="w-4 h-4" strokeWidth={1.75} />
                  <span>
                    {isSavingListEdit ? 'Updating Shopper...' : 'Save Changes & Notify Shopper'}
                  </span>
                </Button>
              </div>
            </form>
          )}
        </Modal>
      </div>
    </div>
  );
};
