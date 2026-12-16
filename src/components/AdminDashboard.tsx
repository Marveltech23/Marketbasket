import React, { useState, useEffect, useRef } from 'react';
import { useApp } from '../context/AppContext';
import { uploadCatalogImage } from '../services/supabaseService';
import { getOrderDeliveryPin } from '../lib/deliveryPin';
import { AdminErrorLogPanel } from './AdminErrorLogPanel';
import {
  getCustomerWhatsAppHref,
  buildOrderWhatsAppMessage,
  buildCustomListWhatsAppMessage,
} from '../lib/businessConfig';
import { sanitizeCsvCell, isSafeCustomListPhotoUrl } from '../lib/securityUtils';
import { playLiveAlertFeedback } from '../lib/liveAlerts';
import { parseActivityHistoryLines } from '../lib/editDiff';
import {
  Product,
  ProductVariant,
  Category,
  MeasurementUnit,
  Order,
  OrderStatus,
  CustomShoppingRequest,
  CustomListStatus,
  QuotationLineItem,
} from '../types';
import { 
  ShieldCheck, 
  Package, 
  ShoppingBag, 
  ClipboardList, 
  TrendingUp, 
  Truck, 
  DollarSign, 
  CheckCircle2, 
  AlertCircle, 
  Plus, 
  Edit3, 
  Trash2, 
  Clock, 
  MapPin, 
  User, 
  Send,
  Eye,
  Filter,
  X,
  Phone,
  RotateCcw,
  Building2,
  FileText,
  BadgeAlert,
  LogOut,
  Database,
  MessageSquare,
  MessageCircle,
  Bell,
  BellOff,
  Users,
  Download,
  Mail,
  Search,
  Upload,
  Image as ImageIcon,
  FolderPlus,
  Star,
  ChevronDown,
  ArrowRight
} from 'lucide-react';

const renderDetailedActivityNote = (note: string) => {
  const lines = parseActivityHistoryLines(note);
  if (lines.length <= 1) {
    return <p className="text-stone-700 leading-relaxed whitespace-pre-wrap break-words">{note}</p>;
  }
  return (
    <div className="space-y-1.5 mt-1">
      {lines.map((line, i) => {
        if (line.kind === 'header') {
          return (
            <p key={i} className="font-semibold text-stone-900 leading-snug whitespace-pre-wrap break-words">
              {line.text}
            </p>
          );
        }
        if (line.kind === 'added') {
          return (
            <div key={i} className="flex items-start gap-1.5 text-[11px] bg-emerald-50 border border-emerald-200/80 text-emerald-950 rounded-lg px-2.5 py-1.5">
              <span className="font-extrabold uppercase text-[9px] bg-emerald-700 text-white px-1.5 py-0.5 rounded shrink-0 mt-0.5">
                Added
              </span>
              <span className="leading-relaxed whitespace-pre-wrap break-words">{line.text}</span>
            </div>
          );
        }
        if (line.kind === 'removed') {
          return (
            <div key={i} className="flex items-start gap-1.5 text-[11px] bg-rose-50 border border-rose-200/80 text-rose-950 rounded-lg px-2.5 py-1.5">
              <span className="font-extrabold uppercase text-[9px] bg-rose-700 text-white px-1.5 py-0.5 rounded shrink-0 mt-0.5">
                Removed
              </span>
              <span className="leading-relaxed whitespace-pre-wrap break-words">{line.text}</span>
            </div>
          );
        }
        if (line.kind === 'instruction') {
          return (
            <div key={i} className="flex items-start gap-1.5 text-[11px] bg-amber-50 border border-amber-300/80 text-amber-950 rounded-lg px-2.5 py-1.5">
              <span className="font-extrabold uppercase text-[9px] bg-[#C85A17] text-white px-1.5 py-0.5 rounded shrink-0 mt-0.5">
                Instructions
              </span>
              <span className="leading-relaxed whitespace-pre-wrap break-words">{line.text}</span>
            </div>
          );
        }
        if (line.kind === 'updated') {
          return (
            <div key={i} className="flex items-start gap-1.5 text-[11px] bg-blue-50 border border-blue-200/80 text-blue-950 rounded-lg px-2.5 py-1.5">
              <span className="font-extrabold uppercase text-[9px] bg-blue-700 text-white px-1.5 py-0.5 rounded shrink-0 mt-0.5">
                Changed
              </span>
              <span className="leading-relaxed whitespace-pre-wrap break-words">{line.text}</span>
            </div>
          );
        }
        return (
          <p key={i} className="text-stone-700 leading-relaxed whitespace-pre-wrap break-words">
            {line.text}
          </p>
        );
      })}
    </div>
  );
};

const MEASUREMENT_UNITS: MeasurementUnit[] = [
  'paint bucket',
  'derica',
  'kg',
  'bag',
  'tuber',
  'pieces',
  'basket',
  'litre',
  'bottle',
  'bunch',
  'pack',
];

const hasAttachedPhoto = (url?: string): boolean => isSafeCustomListPhotoUrl(url);

const CUSTOM_LIST_STAGES: { key: CustomListStatus; label: string; desc: string }[] = [
  { key: 'submitted', label: 'List Received', desc: 'Customer request logged in Abuja queue' },
  { key: 'under_review', label: 'Reviewing Items', desc: 'Staff verifying quantities & preferred varieties' },
  { key: 'market_survey', label: 'Price & Stock Check', desc: 'Shopper verifying live availability & fresh prices' },
  { key: 'quotation_ready', label: 'Quotation Ready (Pay Now)', desc: 'Itemized quote sent — customer can approve & pay' },
  { key: 'approved', label: 'Approved & Active', desc: 'Paid & moved into active Order Fulfilment' },
  { key: 'declined', label: 'Declined / Revision', desc: 'Customer requested adjustments or declined' },
];

export const AdminDashboard: React.FC = () => {
  const { 
    products, 
    categories,
    updateProduct, 
    addProduct, 
    deleteProduct,
    addCategory,
    updateCategory,
    deleteCategory,
    orders, 
    updateOrderStatus, 
    verifyDeliveryPinAndDeliver,
    processOrderRefund,
    updateOrderSourcing, 
    assignRider, 
    customRequests, 
    updateCustomRequestStage,
    acknowledgeCustomRequestEdit,
    createQuotation, 
    districts,
    customers,
    newsletterSubscribers,
    contactInquiries,
    errorLogs,
    refreshErrorLogs,
    adminUser,
    exitAdminToStorefront,
    logoutAdmin,
    isLiveDatabase,
    lastSyncedAt,
    isFullHistoryLoaded,
    loadFullAdminHistory,
    optimizeDatabaseStorage,
    showToast 
  } = useApp();

  const [isOptimizingStorage, setIsOptimizingStorage] = useState(false);
  const [isLoadingFullHistory, setIsLoadingFullHistory] = useState(false);
  const [highlightedOrderId, setHighlightedOrderId] = useState<string | null>(null);

  const [activeSection, setActiveSection] = useState<'overview' | 'orders' | 'custom-requests' | 'products' | 'sourcing-margins' | 'delivery' | 'customers' | 'error-logs'>('overview');

  // Catalogue & Categories Manager state
  const [catalogueSubTab, setCatalogueSubTab] = useState<'products' | 'categories'>('products');
  const [catalogueSearch, setCatalogueSearch] = useState('');
  const [catalogueCategoryFilter, setCatalogueCategoryFilter] = useState('all');
  const [foodEditorMode, setFoodEditorMode] = useState<'add' | 'edit' | null>(null);
  const [foodDraft, setFoodDraft] = useState<Product | null>(null);
  const [categoryEditorMode, setCategoryEditorMode] = useState<'add' | 'edit' | null>(null);
  const [categoryDraft, setCategoryDraft] = useState<{
    id?: string;
    slug?: string;
    name: string;
    description: string;
    image: string;
    itemCount?: number;
  } | null>(null);
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const [isSavingCatalog, setIsSavingCatalog] = useState(false);
  const [catalogModalError, setCatalogModalError] = useState<string | null>(null);
  const [catalogTabError, setCatalogTabError] = useState<string | null>(null);

  const openAddFoodModal = () => {
    setCatalogModalError(null);
    setCatalogTabError(null);
    setFoodEditorMode('add');
    setFoodDraft({
      id: `prod-${Date.now()}`,
      name: '',
      localName: '',
      category: categories[0]?.id || 'fresh-vegetables',
      description: '',
      storageTips: '',
      sourcingOrigin: undefined,
      image: 'https://images.unsplash.com/photo-1540420773420-3366772f4999?auto=format&fit=crop&w=800&q=80',
      inStock: true,
      isPopular: true,
      lastPriceUpdated: new Date().toISOString(),
      variants: [
        {
          id: `v-${Date.now()}`,
          name: '1 Paint Bucket',
          unit: 'paint bucket',
          unitAmount: 1,
          price: 3500,
          marketPurchaseEstCost: 2700,
          inStock: true,
        },
      ],
    });
  };

  const openEditFoodModal = (p: Product) => {
    setCatalogModalError(null);
    setCatalogTabError(null);
    setFoodEditorMode('edit');
    setFoodDraft({
      ...p,
      variants: p.variants.map((v) => ({ ...v })),
    });
  };

  const handleFoodImageUpload = async (file: File | undefined) => {
    if (!file || !foodDraft) return;
    setIsUploadingImage(true);
    const res = await uploadCatalogImage(file, 'products');
    setIsUploadingImage(false);
    if (res.ok && res.url) {
      setFoodDraft({ ...foodDraft, image: res.url });
      showToast('Foodstuff image updated! Click Save to publish.', 'success');
    } else {
      showToast(res.error || 'Could not process image file', 'error');
    }
  };

  const handleCategoryImageUpload = async (file: File | undefined) => {
    if (!file || !categoryDraft) return;
    setIsUploadingImage(true);
    const res = await uploadCatalogImage(file, 'categories');
    setIsUploadingImage(false);
    if (res.ok && res.url) {
      setCategoryDraft({ ...categoryDraft, image: res.url });
      showToast('Category cover image updated! Click Save to publish.', 'success');
    } else {
      showToast(res.error || 'Could not process image file', 'error');
    }
  };

  const openAddCategoryModal = () => {
    setCatalogModalError(null);
    setCatalogTabError(null);
    setCategoryEditorMode('add');
    setCategoryDraft({
      name: '',
      description: '',
      image: 'https://images.unsplash.com/photo-1540420773420-3366772f4999?auto=format&fit=crop&w=800&q=80',
    });
  };

  const openEditCategoryModal = (cat: Category) => {
    setCatalogModalError(null);
    setCatalogTabError(null);
    setCategoryEditorMode('edit');
    setCategoryDraft({ ...cat });
  };

  const filteredAdminProducts = products.filter((p) => {
    const matchesSearch =
      !catalogueSearch.trim() ||
      p.name.toLowerCase().includes(catalogueSearch.toLowerCase()) ||
      (p.localName || '').toLowerCase().includes(catalogueSearch.toLowerCase()) ||
      p.description.toLowerCase().includes(catalogueSearch.toLowerCase());
    const matchesCat =
      catalogueCategoryFilter === 'all' || p.category === catalogueCategoryFilter;
    return matchesSearch && matchesCat;
  });

  // Customers CRM Filter & Sub-tab state
  const [crmSubTab, setCrmSubTab] = useState<'directory' | 'subscribers' | 'inquiries'>('directory');
  const [crmSearch, setCrmSearch] = useState('');
  const [crmDistrictFilter, setCrmDistrictFilter] = useState('all');

  const filteredCustomers = customers.filter((c) => {
    const matchesSearch =
      !crmSearch.trim() ||
      c.name.toLowerCase().includes(crmSearch.toLowerCase()) ||
      c.phone.toLowerCase().includes(crmSearch.toLowerCase()) ||
      c.email.toLowerCase().includes(crmSearch.toLowerCase()) ||
      c.address.toLowerCase().includes(crmSearch.toLowerCase());
    const matchesDistrict = crmDistrictFilter === 'all' || c.district === crmDistrictFilter;
    return matchesSearch && matchesDistrict;
  });

  const exportCustomersCsv = () => {
    const headers = [
      'Name',
      'WhatsApp Phone',
      'Email',
      'Abuja District',
      'Address',
      'Landmark',
      'Total Orders',
      'Total Spent (NGN)',
      'Custom Lists',
      'Marketing Opt-In',
      'Last Active',
    ];
    const escapeCell = (val: string | number | boolean | undefined) => sanitizeCsvCell(val);

    const rows = filteredCustomers.map((c) => [
      c.name,
      c.phone,
      c.email,
      c.district,
      c.address,
      c.landmark || '',
      c.totalOrders,
      c.totalSpent,
      c.customListsCount,
      c.marketingOptIn ? 'Yes' : 'No',
      new Date(c.lastActivityAt).toISOString(),
    ]);

    const csv = [headers.map(escapeCell).join(','), ...rows.map((r) => r.map(escapeCell).join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `foodbasket-customers-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    showToast(`Exported ${filteredCustomers.length} customer records to CSV`, 'success');
  };

  // Staff Persona state (enforces per-user Supabase role lock for shopper/dispatcher accounts)
  const isOwnerAdmin = !adminUser || adminUser.role === 'admin';
  const defaultPersona: 'lead' | 'shopper' | 'dispatcher' =
    adminUser?.role === 'shopper'
      ? 'shopper'
      : adminUser?.role === 'dispatcher'
      ? 'dispatcher'
      : 'lead';
  const [staffRole, setStaffRole] = useState<'lead' | 'shopper' | 'dispatcher'>(defaultPersona);

  useEffect(() => {
    if (adminUser?.role === 'shopper') setStaffRole('shopper');
    else if (adminUser?.role === 'dispatcher') setStaffRole('dispatcher');
  }, [adminUser?.role]);

  // 4-Digit Proof-of-Delivery PIN Confirmation Modal state
  const [orderForPinDelivery, setOrderForPinDelivery] = useState<Order | null>(null);
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState<string | null>(null);
  const [pinOverrideMode, setPinOverrideMode] = useState(false);
  const [pinOverrideReason, setPinOverrideReason] = useState('');

  // Lazy-load Error Logs ONLY when Lead Admin opens the Error Logs tab (saves Supabase egress)
  useEffect(() => {
    if (activeSection === 'error-logs' && staffRole === 'lead' && isOwnerAdmin) {
      refreshErrorLogs();
    }
  }, [activeSection, staffRole, isOwnerAdmin]);

  // Live Staff Sound & Browser Notification Alerts for Incoming Orders / Custom Lists / Live Edits
  const [soundAlertsEnabled, setSoundAlertsEnabled] = useState<boolean>(() => {
    try {
      return localStorage.getItem('mb_admin_sound_alerts') !== 'off';
    } catch {
      return true;
    }
  });
  const seenOrderIdsRef = useRef<Set<string> | null>(null);
  const seenRequestSignaturesRef = useRef<Map<string, number> | null>(null);

  const playStaffChime = () => {
    playLiveAlertFeedback('staff_alert', { force: true });
  };

  const triggerDesktopAlert = (title: string, body: string) => {
    if (soundAlertsEnabled) {
      playStaffChime();
    }
    showToast(`${title} — ${body}`, 'info');
    if (
      soundAlertsEnabled &&
      typeof window !== 'undefined' &&
      'Notification' in window &&
      Notification.permission === 'granted' &&
      document.hidden
    ) {
      try {
        new Notification(title, { body, icon: '/icon-192.png' });
      } catch {
        // Ignore browser notification restrictions
      }
    }
  };

  const toggleSoundAlerts = () => {
    const next = !soundAlertsEnabled;
    setSoundAlertsEnabled(next);
    try {
      localStorage.setItem('mb_admin_sound_alerts', next ? 'on' : 'off');
    } catch {
      // ignore
    }
    if (next) {
      playStaffChime();
      if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'default') {
        Notification.requestPermission().catch(() => {});
      }
      showToast('Live order & custom list sound alerts enabled', 'success');
    } else {
      showToast('Live sound alerts muted', 'info');
    }
  };

  useEffect(() => {
    const currentIds = new Set(orders.map((o) => o.id));
    if (seenOrderIdsRef.current === null) {
      seenOrderIdsRef.current = currentIds;
      return;
    }
    const newlyArrived = orders.filter((o) => !seenOrderIdsRef.current!.has(o.id));
    seenOrderIdsRef.current = currentIds;
    if (newlyArrived.length > 0) {
      const latest = newlyArrived[0];
      triggerDesktopAlert(
        `New Order #${latest.orderNumber}`,
        `${latest.customer.name} (${latest.customer.district}) · ₦${latest.total.toLocaleString()}`
      );
    }
  }, [orders]);

  useEffect(() => {
    const nextMap = new Map<string, number>();
    customRequests.forEach((r) => nextMap.set(r.id, r.editCount || 0));

    if (seenRequestSignaturesRef.current === null) {
      seenRequestSignaturesRef.current = nextMap;
      return;
    }

    const prevMap = seenRequestSignaturesRef.current;
    const brandNew = customRequests.find((r) => !prevMap.has(r.id));
    const newlyEdited = customRequests.find(
      (r) => prevMap.has(r.id) && (r.editCount || 0) > (prevMap.get(r.id) || 0)
    );
    seenRequestSignaturesRef.current = nextMap;

    if (brandNew) {
      triggerDesktopAlert(
        `New Custom List #${brandNew.requestNumber}`,
        `${brandNew.customerName} (${brandNew.district}) · ${brandNew.items.length} items`
      );
    } else if (newlyEdited) {
      const latestNote =
        newlyEdited.statusHistory && newlyEdited.statusHistory.length > 0
          ? newlyEdited.statusHistory[newlyEdited.statusHistory.length - 1].note
          : `${newlyEdited.customerName} updated their list (${newlyEdited.items.length} items)`;
      triggerDesktopAlert(
        `Customer Edited #${newlyEdited.requestNumber}`,
        latestNote.replace(/\n+/g, ' · ')
      );
    }
  }, [customRequests]);

  const openDeliveryPinModal = (o: Order) => {
    setOrderForPinDelivery(o);
    setPinInput('');
    setPinError(null);
    setPinOverrideMode(false);
    setPinOverrideReason('');
  };

  const handleConfirmPinDelivery = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!orderForPinDelivery) return;
    const entered = pinInput.trim();

    if (pinOverrideMode && isOwnerAdmin) {
      if (!pinOverrideReason.trim()) {
        setPinError('Please enter a brief confirmation note for manual override.');
        return;
      }
      const res = await verifyDeliveryPinAndDeliver(
        orderForPinDelivery.id,
        undefined,
        pinOverrideReason.trim()
      );
      if (!res.ok) {
        setPinError(res.error || 'Unable to verify delivery override.');
        return;
      }
      setOrderForPinDelivery(null);
      return;
    }

    if (!/^\d{4}$/.test(entered)) {
      setPinError('Enter the 4-digit Delivery Confirmation PIN shown on the customer tracker.');
      return;
    }

    const res = await verifyDeliveryPinAndDeliver(orderForPinDelivery.id, entered);
    if (!res.ok) {
      setPinError(
        res.error ||
          'Incorrect 4-digit PIN. Ask the customer for the Delivery Confirmation PIN shown on their order tracker.'
      );
      return;
    }
    setOrderForPinDelivery(null);
  };

  // Admin Orders & Custom Lists search + quick filter UX + expandable dropdown rows
  const [orderSearch, setOrderSearch] = useState('');
  const [orderFilter, setOrderFilter] = useState<'all' | 'active' | 'delivered'>('all');
  const [listSearch, setListSearch] = useState('');
  const [listFilter, setListFilter] = useState<'all' | 'edited' | 'pending' | 'quoted' | 'approved'>('all');
  const [expandedOrderIds, setExpandedOrderIds] = useState<Record<string, boolean>>({});
  const [expandedListIds, setExpandedListIds] = useState<Record<string, boolean>>({});
  const autoExpandedFirstOrderRef = useRef(false);

  const toggleOrderDropdown = (orderId: string) => {
    setExpandedOrderIds((prev) => ({ ...prev, [orderId]: !prev[orderId] }));
  };

  const toggleCustomListDropdown = (requestId: string) => {
    setExpandedListIds((prev) => ({ ...prev, [requestId]: !prev[requestId] }));
  };

  // Auto-open the top order dropdown first so staff immediately see full order details before taking action
  useEffect(() => {
    if (!autoExpandedFirstOrderRef.current && orders.length > 0) {
      autoExpandedFirstOrderRef.current = true;
      setExpandedOrderIds({ [orders[0].id]: true });
    }
  }, [orders]);

  const FRIENDLY_ORDER_NOTES: Record<OrderStatus, string> = {
    order_received: 'Your order has been received at our Abuja order desk.',
    payment_confirmed: 'Payment confirmed — your basket is queued for our personal shopper.',
    shopping_in_progress: 'Our personal shopper is hand-picking your fresh foodstuffs right now.',
    checked_and_packed: 'All foodstuffs have been quality-checked and hygienically packed.',
    awaiting_dispatch: 'Your packed basket is queued for our Abuja dispatch rider.',
    out_for_delivery: 'Your order is on the way with our dispatch rider.',
    delivered: 'Order delivered safely. Thank you for shopping fresh with Food Basket!',
    cancelled: 'Order was cancelled by operations desk.',
    refunded: 'Order refund has been processed.',
  };

  // Custom request quotation builder modal state
  const [activeRequestForQuoting, setActiveRequestForQuoting] = useState<CustomShoppingRequest | null>(null);
  const [quoteItems, setQuoteItems] = useState<QuotationLineItem[]>([]);
  const [quoteDeliveryFee, setQuoteDeliveryFee] = useState<number>(1500);
  const [quoteStaffNote, setQuoteStaffNote] = useState<string>('Fresh daily prices verified for your list. Valid 24 hours.');

  // Custom request fulfilment stage & live customer update modal state
  const [activeRequestForStageUpdate, setActiveRequestForStageUpdate] = useState<CustomShoppingRequest | null>(null);
  const [stageUpdateStatus, setStageUpdateStatus] = useState<CustomListStatus>('under_review');
  const [stageUpdateNote, setStageUpdateNote] = useState<string>('');

  // Full-screen lightbox for viewing customer-uploaded handwritten custom list photos
  const [previewPhotoModal, setPreviewPhotoModal] = useState<{
    url: string;
    requestNumber: string;
    customerName: string;
    district: string;
  } | null>(null);

  // Live watcher: instantly alert shopper even while viewing/quoting if customer edits a list!
  const prevListEditSignatureRef = useRef<Record<string, string>>({});
  const [liveEditedModalNotice, setLiveEditedModalNotice] = useState<string | null>(null);

  useEffect(() => {
    const prevMap = prevListEditSignatureRef.current;
    const isInitialLoad = Object.keys(prevMap).length === 0;
    const nextMap: Record<string, string> = {};

    for (const req of customRequests) {
      const sig = `${req.editCount || 0}:${req.lastEditedAt || ''}`;
      nextMap[req.id] = sig;

      if (!isInitialLoad && prevMap[req.id] && prevMap[req.id] !== sig && req.hasUnreadEdit) {
        showToast(
          `Customer just edited Custom List ${req.requestNumber} (Edit #${req.editCount || 1}) — review changes before quoting!`,
          'warning'
        );
        if (activeRequestForQuoting?.id === req.id || activeRequestForStageUpdate?.id === req.id) {
          setLiveEditedModalNotice(
            `Customer just edited ${req.requestNumber} (Edit #${req.editCount || 1} at ${new Date(
              req.lastEditedAt || Date.now()
            ).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })})!`
          );
        }
      }
    }

    prevListEditSignatureRef.current = nextMap;
  }, [customRequests, activeRequestForQuoting?.id, activeRequestForStageUpdate?.id]);

  // Live references to the currently opened modal's latest version from state
  const latestQuotingReq = activeRequestForQuoting
    ? customRequests.find((r) => r.id === activeRequestForQuoting.id) || activeRequestForQuoting
    : null;
  const latestStageReq = activeRequestForStageUpdate
    ? customRequests.find((r) => r.id === activeRequestForStageUpdate.id) || activeRequestForStageUpdate
    : null;

  // Order detail, sourcing & dispatch rider modal state (works across Orders AND Delivery tabs)
  const [selectedAdminOrder, setSelectedAdminOrder] = useState<Order | null>(null);
  const [marketCostInput, setMarketCostInput] = useState<number>(0);
  const [packagingCostInput, setPackagingCostInput] = useState<number>(500);
  const [riderFeePaidInput, setRiderFeePaidInput] = useState<number>(0);
  const [riderNameInput, setRiderNameInput] = useState('');
  const [riderPhoneInput, setRiderPhoneInput] = useState('');
  const [riderVehicleTypeInput, setRiderVehicleTypeInput] = useState('Dispatch Bike');
  const [riderPlateInput, setRiderPlateInput] = useState('');
  const [riderEtaInput, setRiderEtaInput] = useState('35 - 45 mins');
  const [riderDispatchNoteInput, setRiderDispatchNoteInput] = useState('');
  const [dispatchOutImmediately, setDispatchOutImmediately] = useState<boolean>(false);

  const openRiderAndSourcingModal = (o: Order) => {
    setSelectedAdminOrder(o);
    setMarketCostInput(o.sourcing?.actualMarketTotalCost || Math.round(o.subtotal * 0.78));
    setPackagingCostInput(o.sourcing?.packagingCost || 500);
    setRiderFeePaidInput(o.sourcing?.riderDeliveryFeePaid || Math.max(1000, o.deliveryFee - 200));
    setRiderNameInput(o.assignedRider?.name || '');
    setRiderPhoneInput(o.assignedRider?.phone || '');
    setRiderVehicleTypeInput(o.assignedRider?.vehicleType || 'Dispatch Bike');
    setRiderPlateInput(o.assignedRider?.vehiclePlate || '');
    setRiderEtaInput(o.assignedRider?.eta || '35 - 45 mins');
    setRiderDispatchNoteInput(o.assignedRider?.dispatchNote || '');
    setDispatchOutImmediately(o.orderStatus === 'out_for_delivery');
  };

  const openCustomStageModal = (req: CustomShoppingRequest) => {
    setActiveRequestForStageUpdate(req);
    const nextSuggested: CustomListStatus =
      req.status === 'submitted'
        ? 'under_review'
        : req.status === 'under_review'
        ? 'market_survey'
        : req.status;
    setStageUpdateStatus(nextSuggested);
    setStageUpdateNote('');
  };

  // Substitution & Refund Modal state
  const [orderForSubstitution, setOrderForSubstitution] = useState<Order | null>(null);
  const [substituteItemName, setSubstituteItemName] = useState('');
  const [substitutionAction, setSubstitutionAction] = useState<'substitute' | 'refund'>('substitute');
  const [refundAmount, setRefundAmount] = useState<number>(3500);
  const [substitutionNote, setSubstitutionNote] = useState('Customer contacted and approved change via phone.');

  // Calculations for Overview & Role Queues (uses real refund-adjusted revenue & contribution)
  const totalRevenue = orders.reduce(
    (sum, o) =>
      sum +
      (o.paymentStatus === 'paid'
        ? o.sourcing?.productRevenue !== undefined
          ? o.sourcing.productRevenue
          : o.subtotal
        : 0),
    0
  );
  const totalDeliveryCollected = orders.reduce((sum, o) => sum + (o.paymentStatus === 'paid' ? o.deliveryFee : 0), 0);
  const totalMarketCost = orders.reduce((sum, o) => sum + (o.sourcing?.actualMarketTotalCost || 0), 0);
  const totalPackaging = orders.reduce((sum, o) => sum + (o.sourcing?.packagingCost || 0), 0);
  const totalGrossContribution = orders.reduce((sum, o) => sum + (o.sourcing?.netContribution || 0), 0);

  const newOrdersCount = orders.filter(
    (o) => o.orderStatus === 'order_received' || o.orderStatus === 'payment_confirmed'
  ).length;
  const shoppingInProgressCount = orders.filter(
    (o) => o.orderStatus === 'shopping_in_progress'
  ).length;
  const packedAwaitingDispatchCount = orders.filter(
    (o) => o.orderStatus === 'checked_and_packed' || o.orderStatus === 'awaiting_dispatch'
  ).length;
  const outForDeliveryCount = orders.filter(
    (o) => o.orderStatus === 'out_for_delivery'
  ).length;
  const deliveredOrdersCount = orders.filter((o) => o.orderStatus === 'delivered').length;
  const activeOrders = orders.filter(
    (o) => !['delivered', 'cancelled', 'refunded'].includes(o.orderStatus)
  );
  const activeFulfilmentCount = activeOrders.length;
  const unassignedActiveRidersCount = activeOrders.filter((o) => !o.assignedRider).length;

  const customRequestsPendingQuote = customRequests.filter(
    (r) => r.status === 'submitted' || r.status === 'under_review' || r.status === 'market_survey'
  ).length;
  const customRequestsAwaitingApproval = customRequests.filter(
    (r) => r.status === 'quotation_ready'
  ).length;
  const customRequestsApprovedCount = customRequests.filter(
    (r) => r.status === 'approved'
  ).length;
  const editedCustomRequestsCount = customRequests.filter((r) => Boolean(r.hasUnreadEdit)).length;

  const filteredAdminOrders = orders.filter((o) => {
    const q = orderSearch.trim().toLowerCase();
    const matchesSearch =
      !q ||
      o.orderNumber.toLowerCase().includes(q) ||
      o.customer.name.toLowerCase().includes(q) ||
      o.customer.phone.toLowerCase().includes(q) ||
      o.customer.district.toLowerCase().includes(q);
    const isActive = !['delivered', 'cancelled', 'refunded'].includes(o.orderStatus);
    const matchesFilter =
      orderFilter === 'all' ||
      (orderFilter === 'active' && isActive) ||
      (orderFilter === 'delivered' && o.orderStatus === 'delivered');
    return matchesSearch && matchesFilter;
  });

  const filteredCustomRequests = customRequests.filter((r) => {
    const q = listSearch.trim().toLowerCase();
    const matchesSearch =
      !q ||
      r.requestNumber.toLowerCase().includes(q) ||
      r.customerName.toLowerCase().includes(q) ||
      r.phone.toLowerCase().includes(q) ||
      r.district.toLowerCase().includes(q) ||
      r.items.some((i) => i.foodstuffName.toLowerCase().includes(q));
    const matchesFilter =
      listFilter === 'all' ||
      (listFilter === 'edited' && Boolean(r.hasUnreadEdit)) ||
      (listFilter === 'pending' && ['submitted', 'under_review', 'market_survey'].includes(r.status)) ||
      (listFilter === 'quoted' && r.status === 'quotation_ready') ||
      (listFilter === 'approved' && r.status === 'approved');
    return matchesSearch && matchesFilter;
  });

  const shopperQueueOrders = orders.filter((o) =>
    ['order_received', 'payment_confirmed', 'shopping_in_progress', 'checked_and_packed'].includes(
      o.orderStatus
    )
  );
  const dispatchQueueOrders = orders.filter((o) =>
    ['checked_and_packed', 'awaiting_dispatch', 'out_for_delivery'].includes(o.orderStatus)
  );

  // Seamless 1-click handoff from an Approved Custom List straight to its live Order in Order Fulfilment
  const openOrderInFulfilment = (orderOrNumber: Order | string) => {
    const targetOrder =
      typeof orderOrNumber === 'string'
        ? orders.find((o) => o.orderNumber === orderOrNumber || o.id === orderOrNumber)
        : orderOrNumber;

    setActiveRequestForStageUpdate(null);
    setActiveRequestForQuoting(null);
    setLiveEditedModalNotice(null);
    setOrderFilter('all');
    setOrderSearch('');
    setActiveSection('orders');

    if (targetOrder) {
      setExpandedOrderIds((prev) => ({ ...prev, [targetOrder.id]: true }));
      setHighlightedOrderId(targetOrder.id);
      setTimeout(() => {
        const el =
          document.getElementById(`admin-order-row-${targetOrder.id}`) ||
          document.getElementById(`admin-order-card-${targetOrder.id}`);
        el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 120);
      setTimeout(() => {
        setHighlightedOrderId((prev) => (prev === targetOrder.id ? null : prev));
      }, 4500);
      showToast(`Opened Order #${targetOrder.orderNumber} in Order Fulfilment — update Shopping / Dispatch stage here.`, 'info');
    } else if (typeof orderOrNumber === 'string') {
      setOrderSearch(orderOrNumber);
      showToast(`Searching Order Fulfilment for ${orderOrNumber}...`, 'info');
    }
  };

  // Guided "What To Do Next" 1-click progression for every active order
  const getOrderNextStepAction = (
    o: Order
  ): { label: string; onClick: () => void; tone: 'emerald' | 'amber' } | null => {
    switch (o.orderStatus) {
      case 'order_received':
        return {
          label: 'Next: Confirm Payment',
          tone: 'emerald',
          onClick: () =>
            updateOrderStatus(
              o.id,
              'payment_confirmed',
              FRIENDLY_ORDER_NOTES.payment_confirmed || 'Payment confirmed — ready for shopping.'
            ),
        };
      case 'payment_confirmed':
        return {
          label: 'Next: Start Shopping',
          tone: 'emerald',
          onClick: () =>
            updateOrderStatus(
              o.id,
              'shopping_in_progress',
              FRIENDLY_ORDER_NOTES.shopping_in_progress || 'Personal shopper is now selecting fresh foodstuffs.'
            ),
        };
      case 'shopping_in_progress':
        return {
          label: 'Next: Mark Checked & Packed',
          tone: 'emerald',
          onClick: () =>
            updateOrderStatus(
              o.id,
              'checked_and_packed',
              FRIENDLY_ORDER_NOTES.checked_and_packed || 'Items quality-checked and hygienically packed.'
            ),
        };
      case 'checked_and_packed':
        return {
          label: 'Next: Ready for Dispatch',
          tone: 'amber',
          onClick: () =>
            updateOrderStatus(
              o.id,
              'awaiting_dispatch',
              FRIENDLY_ORDER_NOTES.awaiting_dispatch || 'Packed and queued for an Abuja dispatch rider.'
            ),
        };
      case 'awaiting_dispatch':
        return {
          label: 'Next: Assign & Dispatch Rider',
          tone: 'amber',
          onClick: () => {
            openRiderAndSourcingModal(o);
            setDispatchOutImmediately(true);
          },
        };
      case 'out_for_delivery':
        return {
          label: 'Next: Verify PIN & Deliver',
          tone: 'emerald',
          onClick: () => openDeliveryPinModal(o),
        };
      default:
        return null;
    }
  };

  // Handle open quotation builder (ensures Custom Lists tab is active so modal opens cleanly from Overview too!)
  const openQuotationBuilder = (req: CustomShoppingRequest) => {
    setLiveEditedModalNotice(null);
    setActiveSection('custom-requests');
    setActiveRequestForQuoting(req);
    const districtObj = districts.find(d => d.name === req.district) || districts[0];

    // If editing an existing quote with no unread customer changes, preserve already-entered prices
    if (req.quotation && req.quotation.items.length > 0 && !req.hasUnreadEdit) {
      setQuoteDeliveryFee(req.quotation.deliveryFee ?? districtObj.deliveryFee);
      setQuoteItems(req.quotation.items.map((item) => ({ ...item })));
      setQuoteStaffNote(
        req.quotation.staffNotes || `Fresh daily pricing verified for ${req.customerName}. Valid 24 hours.`
      );
      return;
    }

    setQuoteDeliveryFee(districtObj.deliveryFee);

    // Seed quotation line items from customer's latest list (carrying over any previously quoted unit prices)
    const prevPriceByItemId = new Map(
      (req.quotation?.items || []).map((qi) => [qi.originalRequestItemId, qi.unitPrice])
    );
    const initialLineItems: QuotationLineItem[] = req.items.map((item, idx) => {
      let estPrice = prevPriceByItemId.get(item.id) ?? 3000;
      if (!prevPriceByItemId.has(item.id)) {
        if (item.foodstuffName.toLowerCase().includes('yam')) estPrice = 3500;
        if (item.foodstuffName.toLowerCase().includes('garri')) estPrice = 4500;
        if (item.foodstuffName.toLowerCase().includes('snail')) estPrice = 2200;
        if (item.foodstuffName.toLowerCase().includes('fish')) estPrice = 3800;
        if (item.foodstuffName.toLowerCase().includes('rice')) estPrice = 6800;
      }
      
      const qtyNumber = parseFloat(item.quantity) || 1;

      return {
        id: `qi-${idx}-${Date.now()}`,
        originalRequestItemId: item.id,
        foodstuffName: `${item.foodstuffName} ${item.qualityVariety ? `(${item.qualityVariety})` : ''}`.trim(),
        quantityRequested: `${item.quantity} ${item.unit}`,
        quantityQuoted: `${item.quantity} ${item.unit}`,
        unit: item.unit,
        unitPrice: estPrice,
        itemSubtotal: estPrice * qtyNumber,
        availability: 'available',
        sourcingMarket: 'Food Basket Network',
        staffComment: 'Inspected and priced from today\'s fresh supply',
      };
    });

    setQuoteItems(initialLineItems);
    setQuoteStaffNote(`Fresh daily pricing verified for ${req.customerName}. Valid 24 hours.`);
  };

  const handleUpdateQuoteItemPrice = (id: string, newUnitPrice: number) => {
    setQuoteItems(prev => prev.map(item => {
      if (item.id === id) {
        const qtyNum = parseFloat(item.quantityQuoted) || 1;
        return {
          ...item,
          unitPrice: newUnitPrice,
          itemSubtotal: newUnitPrice * qtyNum,
        };
      }
      return item;
    }));
  };

  const handleSendQuotationToCustomer = () => {
    if (!activeRequestForQuoting) return;
    const validItems = quoteItems
      .map((item) => ({
        ...item,
        foodstuffName: item.foodstuffName.trim(),
      }))
      .filter((item) => item.foodstuffName.length > 0);

    if (validItems.length === 0) {
      showToast('Add at least one foodstuff item with a name before sending the quotation.', 'warning');
      return;
    }

    const zeroPriced = validItems.find((item) => !Number.isFinite(item.itemSubtotal) || item.itemSubtotal <= 0);
    if (zeroPriced) {
      showToast(`Please enter a price greater than ₦0 for "${zeroPriced.foodstuffName}" before sending.`, 'warning');
      return;
    }

    createQuotation(activeRequestForQuoting.id, validItems, Math.max(0, Number(quoteDeliveryFee) || 0), quoteStaffNote);
    setActiveRequestForQuoting(null);
  };

  const handleProcessSubstitution = () => {
    if (!orderForSubstitution) return;

    if (substitutionAction === 'refund') {
      processOrderRefund(
        orderForSubstitution.id,
        refundAmount,
        substitutionNote || 'Item unavailable / quality adjustment refund',
        refundAmount >= orderForSubstitution.subtotal
      );
    } else {
      updateOrderStatus(
        orderForSubstitution.id,
        orderForSubstitution.orderStatus,
        `Approved substitution processed: ${substituteItemName}. ${substitutionNote}`
      );
      showToast(`Approved substitution logged for ${orderForSubstitution.orderNumber}`, 'success');
    }

    setOrderForSubstitution(null);
  };

  const openErrorLogsCount = errorLogs.filter((l) => (l.status || 'open') !== 'resolved').length;

  const allNavItems: {
    id: 'overview' | 'orders' | 'custom-requests' | 'delivery' | 'customers' | 'products' | 'sourcing-margins' | 'error-logs';
    label: string;
    count?: number;
    roles: ('lead' | 'shopper' | 'dispatcher')[];
    icon: React.ReactNode;
  }[] = [
    { id: 'overview', label: 'Overview', roles: ['lead', 'shopper', 'dispatcher'], icon: <TrendingUp className="w-4 h-4" /> },
    { id: 'orders', label: 'Order Fulfilment', count: activeFulfilmentCount || orders.length, roles: ['lead', 'shopper', 'dispatcher'], icon: <Package className="w-4 h-4" /> },
    { id: 'custom-requests', label: 'Custom Lists', count: customRequests.length, roles: ['lead', 'shopper'], icon: <ClipboardList className="w-4 h-4" /> },
    { id: 'delivery', label: 'Delivery & Dispatch', count: dispatchQueueOrders.length || orders.length, roles: ['lead', 'dispatcher'], icon: <Truck className="w-4 h-4" /> },
    { id: 'customers', label: 'Customers CRM', count: customers.length, roles: ['lead'], icon: <Users className="w-4 h-4" /> },
    { id: 'products', label: 'Catalogue & Categories', count: products.length, roles: ['lead', 'shopper'], icon: <ShoppingBag className="w-4 h-4" /> },
    { id: 'sourcing-margins', label: 'Margins & Costs', roles: ['lead'], icon: <DollarSign className="w-4 h-4" /> },
    { id: 'error-logs', label: 'Error Logs', count: openErrorLogsCount, roles: ['lead'], icon: <BadgeAlert className="w-4 h-4" /> },
  ];

  const navItems = allNavItems.filter((item) => item.roles.includes(staffRole));

  const roleMeta = {
    lead: {
      title: 'Lead Manager',
      subtitle: 'Full access — revenue, margins, CRM, catalogue, picking & dispatch',
    },
    shopper: {
      title: 'Shopper Desk',
      subtitle: 'Order picking, quality packing, custom-list quotes & stock availability',
    },
    dispatcher: {
      title: 'Dispatch Desk',
      subtitle: 'Rider assignment, dispatch handoff & delivery confirmation across Abuja',
    },
  }[staffRole];

  const handleSwitchRole = (nextRole: 'lead' | 'shopper' | 'dispatcher') => {
    setStaffRole(nextRole);
    const allowed = allNavItems.filter((item) => item.roles.includes(nextRole)).map((i) => i.id);
    if (!allowed.includes(activeSection)) {
      setActiveSection('overview');
    }
  };

  const activeNavMeta = navItems.find((n) => n.id === activeSection) || navItems[0];

  return (
    <div className="min-h-screen bg-[#F6F3EC] flex flex-col lg:flex-row overflow-x-clip max-w-full">
      {/* Desktop Left Sidebar Rail (Deep Forest #0f3e2e) */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 bg-[#0f3e2e] text-white border-r border-emerald-950 lg:sticky lg:top-0 lg:h-screen">
        {/* Brand Header */}
        <div className="px-5 py-5 border-b border-white/10">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#E67E22] text-white flex items-center justify-center shrink-0">
              <ShieldCheck className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-extrabold font-display tracking-tight truncate">
                Food Basket
              </p>
              <p className="text-[10px] text-emerald-300/80 uppercase tracking-[0.14em] font-semibold">
                Operations Desk
              </p>
            </div>
          </div>

          <div
            className="mt-4 flex items-center justify-between gap-2 text-[11px] text-emerald-200/90 bg-white/5 border border-white/10 rounded-lg px-2.5 py-1.5"
            title={lastSyncedAt ? `Auto-synced at ${new Date(lastSyncedAt).toLocaleTimeString()}` : 'Automatic live sync'}
          >
            <span className="flex items-center gap-2 min-w-0">
              <span className={`w-2 h-2 rounded-full shrink-0 ${isLiveDatabase ? 'bg-emerald-400' : 'bg-stone-400'}`} />
              <span className="font-medium truncate">
                {isLiveDatabase ? 'Supabase Live Sync' : 'Local Mode'}
              </span>
            </span>
            <button
              type="button"
              onClick={toggleSoundAlerts}
              title={soundAlertsEnabled ? 'Sound alerts ON — click to mute' : 'Sound alerts OFF — click to enable'}
              className={`p-1 rounded transition-colors shrink-0 ${
                soundAlertsEnabled
                  ? 'bg-emerald-500/20 text-emerald-300 hover:bg-emerald-500/30'
                  : 'bg-white/5 text-stone-400 hover:text-white'
              }`}
            >
              {soundAlertsEnabled ? <Bell className="w-3.5 h-3.5" /> : <BellOff className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>

        {/* Vertical Navigation */}
        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {navItems.map((item) => {
            const isActive = activeSection === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveSection(item.id)}
                className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg text-xs font-semibold transition-colors ${
                  isActive
                    ? 'bg-white text-[#0f3e2e] font-bold'
                    : 'text-emerald-100/80 hover:bg-white/10 hover:text-white'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <span className={isActive ? 'text-[#E67E22]' : 'text-emerald-300/80'}>
                    {item.icon}
                  </span>
                  <span className="truncate">{item.label}</span>
                </span>
                {typeof item.count === 'number' && (
                  <span className="flex items-center gap-1 shrink-0">
                    {item.id === 'custom-requests' && editedCustomRequestsCount > 0 && (
                      <span className="text-[9px] font-extrabold uppercase px-1.5 py-0.5 rounded bg-[#E67E22] text-white animate-pulse">
                        {editedCustomRequestsCount} edited
                      </span>
                    )}
                    <span
                      className={`text-[10px] font-bold px-1.5 py-0.5 rounded num ${
                        item.id === 'error-logs' && item.count > 0
                          ? 'bg-rose-600 text-white'
                          : isActive
                          ? 'bg-[#EBF4EE] text-[#0f3e2e]'
                          : 'bg-white/10 text-emerald-200'
                      }`}
                    >
                      {item.count}
                    </span>
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Signed-In Staff & Quick Actions */}
        <div className="p-4 border-t border-white/10 space-y-3 text-xs">
          <div className="px-1">
            <p className="font-bold text-white truncate">{adminUser?.name || 'Operations Owner'}</p>
            {adminUser?.email && (
              <p className="text-[11px] text-emerald-300/75 truncate">{adminUser.email}</p>
            )}
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={exitAdminToStorefront}
              className="bg-white/10 hover:bg-white/15 text-emerald-100 text-[11px] font-semibold px-2.5 py-2 rounded-lg transition-colors flex items-center justify-center gap-1.5"
            >
              <Eye className="w-3.5 h-3.5" />
              <span>Storefront</span>
            </button>
            <button
              onClick={logoutAdmin}
              className="bg-rose-500/20 hover:bg-rose-500/30 text-rose-100 text-[11px] font-semibold px-2.5 py-2 rounded-lg transition-colors flex items-center justify-center gap-1.5"
              title="Sign out of Admin Operations Desk"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      </aside>

      {/* Main Workspace Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Mobile/Tablet Top Bar */}
        <div className="lg:hidden bg-[#0f3e2e] text-white px-4 py-3.5 border-b border-emerald-950">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <div className="w-8 h-8 rounded-lg bg-[#E67E22] text-white flex items-center justify-center shrink-0">
                <ShieldCheck className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-extrabold font-display truncate">Food Basket Ops</p>
                <p className="text-[10px] text-emerald-300/80 flex items-center gap-1">
                  <span className={`w-1.5 h-1.5 rounded-full ${isLiveDatabase ? 'bg-emerald-400' : 'bg-stone-400'}`} />
                  <span>{isLiveDatabase ? 'Live Sync' : 'Local Mode'}</span>
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={toggleSoundAlerts}
                className={`p-1.5 rounded-lg transition-colors ${
                  soundAlertsEnabled ? 'bg-emerald-500/25 text-emerald-200' : 'bg-white/10 text-stone-300'
                }`}
                title={soundAlertsEnabled ? 'Live Alerts ON' : 'Live Alerts Muted'}
                aria-label="Toggle live order sound alerts"
              >
                {soundAlertsEnabled ? <Bell className="w-3.5 h-3.5" /> : <BellOff className="w-3.5 h-3.5" />}
              </button>
              <button
                onClick={exitAdminToStorefront}
                className="bg-white/10 hover:bg-white/20 text-white text-[11px] font-semibold px-2.5 py-1.5 rounded-lg flex items-center gap-1"
              >
                <Eye className="w-3.5 h-3.5" />
                <span>Store</span>
              </button>
              <button
                onClick={logoutAdmin}
                className="bg-rose-500/25 text-rose-100 text-[11px] font-semibold px-2.5 py-1.5 rounded-lg"
                title="Sign out"
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Mobile Horizontal Nav */}
          <div className="mt-3 flex gap-1.5 overflow-x-auto pb-1">
            {navItems.map((item) => (
              <button
                key={item.id}
                onClick={() => setActiveSection(item.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold shrink-0 flex items-center gap-1.5 transition-colors ${
                  activeSection === item.id
                    ? 'bg-white text-[#0f3e2e] font-bold'
                    : 'bg-white/10 text-emerald-100'
                }`}
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Crisp Workspace Top Header Bar */}
        <header className="bg-white border-b border-stone-200 px-4 sm:px-8 py-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#C85A17]">
              {roleMeta.title} &middot; {roleMeta.subtitle}
            </p>
            <h1 className="text-lg sm:text-xl font-extrabold text-[#0f3e2e] font-display tracking-tight">
              {activeNavMeta.label}
            </h1>
          </div>

          {isOwnerAdmin ? (
            <div className="flex flex-wrap items-center gap-2 text-xs">
              {isLiveDatabase && !isFullHistoryLoaded && (orders.length >= 120 || customRequests.length >= 80) && (
                <button
                  type="button"
                  disabled={isLoadingFullHistory}
                  onClick={async () => {
                    setIsLoadingFullHistory(true);
                    await loadFullAdminHistory();
                    setIsLoadingFullHistory(false);
                  }}
                  className="px-2.5 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 text-[#C85A17] border border-amber-200 text-[11px] font-bold transition-colors disabled:opacity-50"
                  title="Currently showing the latest 120 orders & 80 lists to keep egress low. Click to load full lifetime history."
                >
                  {isLoadingFullHistory ? 'Loading All...' : 'Load All History'}
                </button>
              )}
              {isLiveDatabase && staffRole === 'lead' && (
                <button
                  type="button"
                  disabled={isOptimizingStorage}
                  onClick={async () => {
                    setIsOptimizingStorage(true);
                    await optimizeDatabaseStorage(30);
                    setIsOptimizingStorage(false);
                  }}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#EBF4EE] hover:bg-[#dceee2] text-[#0f3e2e] border border-emerald-200 text-[11px] font-bold transition-colors disabled:opacity-50"
                  title="Safely clear 30+ day old completed paper-list photos, old rate limits & resolved error logs (keeps all orders, totals & text records forever)"
                >
                  <Database className="w-3.5 h-3.5" />
                  <span>{isOptimizingStorage ? 'Optimizing...' : 'Optimize Storage'}</span>
                </button>
              )}
              <span className="text-[11px] font-medium text-stone-400 hidden sm:inline">Workspace view:</span>
              <div className="flex items-center bg-[#F6F3EC] p-0.5 rounded-lg border border-stone-200">
                {(
                  [
                    { id: 'lead', label: 'Lead' },
                    { id: 'shopper', label: 'Shopper' },
                    { id: 'dispatcher', label: 'Dispatch' },
                  ] as const
                ).map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => handleSwitchRole(r.id)}
                    className={`px-3 py-1 rounded-md text-[11px] font-semibold transition-colors ${
                      staffRole === r.id
                        ? 'bg-[#0f3e2e] text-white'
                        : 'text-stone-600 hover:text-stone-900'
                    }`}
                  >
                    {r.label}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <span className="text-[11px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-lg bg-[#EBF4EE] text-[#0f3e2e] border border-emerald-200">
              Assigned Role: {roleMeta.title}
            </span>
          )}
        </header>

        {/* Main Workspace Canvas */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1400px] w-full mx-auto">

        {/* SECTION 1: OVERVIEW METRICS (Adapts Live to Lead / Shopper / Dispatch Role) */}
        {activeSection === 'overview' && (
          <div className="space-y-6">
            {/* Architectural Hairline-Divided 4-Metric KPI Strip */}
            {staffRole === 'lead' && (
              <>
                <div className="bg-white rounded-xl border border-stone-200 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-stone-200">
                <button
                  type="button"
                  onClick={() => setActiveSection('sourcing-margins')}
                  className="p-5 text-left hover:bg-[#FAF8F4] transition-colors"
                >
                  <span className="text-[11px] font-bold text-stone-400 uppercase tracking-wider block">
                    Product Revenue
                  </span>
                  <span className="text-2xl font-extrabold text-[#0f3e2e] mt-1.5 block num">
                    ₦{totalRevenue.toLocaleString()}
                  </span>
                  <span className="text-[11px] text-stone-500 mt-1 block num">
                    From {orders.length} {orders.length === 1 ? 'order' : 'orders'} &middot; {deliveredOrdersCount} delivered
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveSection('sourcing-margins')}
                  className="p-5 text-left hover:bg-[#FAF8F4] transition-colors"
                >
                  <span className="text-[11px] font-bold text-stone-400 uppercase tracking-wider block">
                    Gross Contribution
                  </span>
                  <span className="text-2xl font-extrabold text-emerald-700 mt-1.5 block num">
                    ₦{totalGrossContribution.toLocaleString()}
                  </span>
                  <span className="text-[11px] text-stone-500 mt-1 block">
                    After procurement &amp; packaging
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveSection('orders')}
                  className="p-5 text-left hover:bg-[#FAF8F4] transition-colors"
                >
                  <span className="text-[11px] font-bold text-stone-400 uppercase tracking-wider block">
                    Active Fulfilment
                  </span>
                  <span className="text-2xl font-extrabold text-[#E67E22] mt-1.5 block num">
                    {activeFulfilmentCount}
                  </span>
                  <span className="text-[11px] text-stone-500 mt-1 block num">
                    {newOrdersCount + shoppingInProgressCount} picking &middot; {packedAwaitingDispatchCount} packed &middot; {outForDeliveryCount} in transit
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveSection('custom-requests')}
                  className="p-5 text-left hover:bg-[#FAF8F4] transition-colors"
                >
                  <span className="text-[11px] font-bold text-stone-400 uppercase tracking-wider block">
                    Lists Awaiting Quote
                  </span>
                  <span className="text-2xl font-extrabold text-stone-900 mt-1.5 block num">
                    {customRequestsPendingQuote}
                  </span>
                    <span className="text-[11px] text-stone-500 mt-1 block num">
                      {customRequestsAwaitingApproval} quoted &middot; {customRequestsApprovedCount} approved ({customRequests.length} total)
                    </span>
                  </button>
                </div>

                {openErrorLogsCount > 0 && (
                  <div className="bg-rose-50 border border-rose-200 rounded-xl px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2 text-rose-900">
                      <BadgeAlert className="w-4 h-4 text-rose-600 shrink-0" />
                      <span>
                        <strong>{openErrorLogsCount} open system {openErrorLogsCount === 1 ? 'error' : 'errors'}</strong> logged in your diagnostics queue.
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveSection('error-logs')}
                      className="bg-rose-700 hover:bg-rose-800 text-white font-bold px-3 py-1.5 rounded-lg text-[11px] self-start sm:self-auto transition-colors"
                    >
                      Open Error Logs &rarr;
                    </button>
                  </div>
                )}
              </>
            )}

            {staffRole === 'shopper' && (
              <div className="bg-white rounded-xl border border-stone-200 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-stone-200">
                <button type="button" onClick={() => setActiveSection('orders')} className="p-5 text-left hover:bg-[#FAF8F4] transition-colors">
                  <span className="text-[11px] font-bold text-stone-400 uppercase tracking-wider block">New Orders to Pick</span>
                  <span className="text-2xl font-extrabold text-[#E67E22] mt-1.5 block num">{newOrdersCount}</span>
                  <span className="text-[11px] text-stone-500 mt-1 block">Paid &amp; awaiting shopper start</span>
                </button>
                <button type="button" onClick={() => setActiveSection('orders')} className="p-5 text-left hover:bg-[#FAF8F4] transition-colors">
                  <span className="text-[11px] font-bold text-stone-400 uppercase tracking-wider block">Shopping in Progress</span>
                  <span className="text-2xl font-extrabold text-[#0f3e2e] mt-1.5 block num">{shoppingInProgressCount}</span>
                  <span className="text-[11px] text-stone-500 mt-1 block">Currently being hand-picked</span>
                </button>
                <button type="button" onClick={() => setActiveSection('orders')} className="p-5 text-left hover:bg-[#FAF8F4] transition-colors">
                  <span className="text-[11px] font-bold text-stone-400 uppercase tracking-wider block">Packed for Dispatch</span>
                  <span className="text-2xl font-extrabold text-emerald-700 mt-1.5 block num">{packedAwaitingDispatchCount}</span>
                  <span className="text-[11px] text-stone-500 mt-1 block">Ready for rider handoff</span>
                </button>
                <button type="button" onClick={() => setActiveSection('custom-requests')} className="p-5 text-left hover:bg-[#FAF8F4] transition-colors">
                  <span className="text-[11px] font-bold text-stone-400 uppercase tracking-wider block">Custom Lists to Price</span>
                  <span className="text-2xl font-extrabold text-stone-900 mt-1.5 block num">{customRequestsPendingQuote}</span>
                  <span className="text-[11px] text-stone-500 mt-1 block num">{customRequests.length} total lists in desk</span>
                </button>
              </div>
            )}

            {staffRole === 'dispatcher' && (
              <div className="bg-white rounded-xl border border-stone-200 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-stone-200">
                <button type="button" onClick={() => setActiveSection('delivery')} className="p-5 text-left hover:bg-[#FAF8F4] transition-colors">
                  <span className="text-[11px] font-bold text-stone-400 uppercase tracking-wider block">Ready for Pickup</span>
                  <span className="text-2xl font-extrabold text-[#E67E22] mt-1.5 block num">{packedAwaitingDispatchCount}</span>
                  <span className="text-[11px] text-stone-500 mt-1 block">Packed &amp; waiting for rider</span>
                </button>
                <button type="button" onClick={() => setActiveSection('delivery')} className="p-5 text-left hover:bg-[#FAF8F4] transition-colors">
                  <span className="text-[11px] font-bold text-stone-400 uppercase tracking-wider block">Out for Delivery</span>
                  <span className="text-2xl font-extrabold text-blue-700 mt-1.5 block num">{outForDeliveryCount}</span>
                  <span className="text-[11px] text-stone-500 mt-1 block">Riders currently in transit</span>
                </button>
                <button type="button" onClick={() => setActiveSection('delivery')} className="p-5 text-left hover:bg-[#FAF8F4] transition-colors">
                  <span className="text-[11px] font-bold text-stone-400 uppercase tracking-wider block">Needs Rider Assigned</span>
                  <span className="text-2xl font-extrabold text-rose-700 mt-1.5 block num">{unassignedActiveRidersCount}</span>
                  <span className="text-[11px] text-stone-500 mt-1 block">Active orders without rider</span>
                </button>
                <button type="button" onClick={() => setActiveSection('delivery')} className="p-5 text-left hover:bg-[#FAF8F4] transition-colors">
                  <span className="text-[11px] font-bold text-stone-400 uppercase tracking-wider block">Delivered Orders</span>
                  <span className="text-2xl font-extrabold text-emerald-700 mt-1.5 block num">{deliveredOrdersCount}</span>
                  <span className="text-[11px] text-stone-500 mt-1 block">Completed drop-offs</span>
                </button>
              </div>
            )}

            {/* ROLE-FOCUSED LIVE ACTION QUEUE (Shopper or Dispatch) */}
            {staffRole === 'shopper' && (
              <div className="bg-white rounded-xl p-6 border border-stone-200 space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-stone-100">
                  <div>
                    <h3 className="font-bold text-sm text-stone-900">Shopper Picking &amp; Packing Queue</h3>
                    <p className="text-xs text-stone-500">Advance orders step-by-step from picking to dispatch handoff</p>
                  </div>
                  <button onClick={() => setActiveSection('orders')} className="text-xs font-bold text-[#0f3e2e] hover:text-[#E67E22]">
                    All Orders &rarr;
                  </button>
                </div>

                {shopperQueueOrders.length === 0 ? (
                  <p className="text-xs text-stone-500 py-4">
                    All current orders are already handed to dispatch or delivered. Check <strong>Custom Lists</strong> for any new price requests.
                  </p>
                ) : (
                  <div className="divide-y divide-stone-100 text-xs">
                    {shopperQueueOrders.map((o) => (
                      <div key={o.id} className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-mono font-bold text-stone-900">{o.orderNumber}</span>
                            <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-amber-50 text-[#C85A17]">
                              {o.orderStatus.replace(/_/g, ' ')}
                            </span>
                          </div>
                          <p className="text-stone-600 mt-1">
                            {o.items.map((it) => `${it.quantity}× ${it.productName} (${it.variantName})`).join(', ')}
                          </p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          {(o.orderStatus === 'order_received' || o.orderStatus === 'payment_confirmed') && (
                            <button
                              onClick={() => updateOrderStatus(o.id, 'shopping_in_progress', 'Personal shopper started hand-picking foodstuffs')}
                              className="bg-[#0f3e2e] hover:bg-[#16533f] text-white px-3 py-1.5 rounded-lg font-bold"
                            >
                              Start Shopping
                            </button>
                          )}
                          {o.orderStatus === 'shopping_in_progress' && (
                            <button
                              onClick={() => updateOrderStatus(o.id, 'checked_and_packed', 'All foodstuffs quality-checked and packed in sanitized crates')}
                              className="bg-[#E67E22] hover:bg-[#D35400] text-white px-3 py-1.5 rounded-lg font-bold"
                            >
                              Mark Checked &amp; Packed
                            </button>
                          )}
                          {o.orderStatus === 'checked_and_packed' && (
                            <button
                              onClick={() => updateOrderStatus(o.id, 'awaiting_dispatch', 'Order packed and queued for Abuja dispatch rider')}
                              className="bg-emerald-700 hover:bg-emerald-800 text-white px-3 py-1.5 rounded-lg font-bold"
                            >
                              Hand Off to Dispatch
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {staffRole === 'dispatcher' && (
              <div className="bg-white rounded-xl p-6 border border-stone-200 space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-stone-100">
                  <div>
                    <h3 className="font-bold text-sm text-stone-900">Active Abuja Dispatch Queue</h3>
                    <p className="text-xs text-stone-500">Assign riders, dispatch packed baskets, and confirm doorstep delivery</p>
                  </div>
                  <button onClick={() => setActiveSection('delivery')} className="text-xs font-bold text-[#0f3e2e] hover:text-[#E67E22]">
                    Full Dispatch Board &rarr;
                  </button>
                </div>

                {dispatchQueueOrders.length === 0 ? (
                  <p className="text-xs text-stone-500 py-4">
                    No active orders waiting for pickup or in transit right now.
                  </p>
                ) : (
                  <div className="divide-y divide-stone-100 text-xs">
                    {dispatchQueueOrders.map((o) => (
                      <div key={o.id} className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono font-bold text-stone-900">{o.orderNumber}</span>
                            <span className="text-[10px] font-semibold bg-[#EBF4EE] text-[#0f3e2e] px-2 py-0.5 rounded">
                              {o.customer.district}
                            </span>
                            <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-blue-50 text-blue-800">
                              {o.orderStatus.replace(/_/g, ' ')}
                            </span>
                          </div>
                          <p className="text-stone-600 mt-1">
                            {o.customer.name} &middot; {o.customer.address}
                          </p>
                          <p className="text-[11px] text-stone-500 mt-0.5">
                            {o.assignedRider
                              ? `Rider: ${o.assignedRider.name} (${o.assignedRider.phone})`
                              : 'No rider assigned yet'}
                          </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          <button
                            onClick={() => openRiderAndSourcingModal(o)}
                            className="bg-white hover:bg-stone-100 text-stone-800 border border-stone-300 px-3 py-1.5 rounded-lg font-bold"
                          >
                            {o.assignedRider ? 'Edit Rider' : 'Assign Rider'}
                          </button>
                          {o.assignedRider && o.orderStatus !== 'out_for_delivery' && (
                            <button
                              onClick={() =>
                                updateOrderStatus(
                                  o.id,
                                  'out_for_delivery',
                                  `Rider ${o.assignedRider!.name} (${o.assignedRider!.phone}) departed hub with order`
                                )
                              }
                              className="bg-blue-600 hover:bg-blue-700 text-white px-3 py-1.5 rounded-lg font-bold"
                            >
                              Dispatch Now
                            </button>
                          )}
                          {o.orderStatus === 'out_for_delivery' && (
                            <button
                              onClick={() => openDeliveryPinModal(o)}
                              className="bg-[#0f3e2e] hover:bg-[#16533f] text-white px-3 py-1.5 rounded-lg font-bold"
                            >
                              Verify PIN &amp; Deliver
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Quick Overview Tables */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Recent Orders Overview (7 cols) */}
              <div className="lg:col-span-7 bg-white rounded-xl p-6 border border-stone-200 space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-stone-100">
                  <h3 className="font-bold text-sm text-stone-900">Recent Customer Orders</h3>
                  <button onClick={() => setActiveSection('orders')} className="text-xs font-bold text-[#0f3e2e] hover:text-[#E67E22] transition-colors">
                    Manage Orders &rarr;
                  </button>
                </div>

                <div className="divide-y divide-stone-100 text-xs">
                  {orders.slice(0, 4).map(o => (
                    <button
                      key={o.id}
                      type="button"
                      onClick={() => openOrderInFulfilment(o)}
                      className="w-full text-left py-3 px-2 -mx-2 rounded-lg hover:bg-[#FAF8F4] flex items-center justify-between gap-3 transition-colors"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-bold text-stone-900">{o.orderNumber}</span>
                          <span className="text-[10px] font-semibold text-emerald-900 bg-[#EBF4EE] px-2 py-0.5 rounded">
                            {o.customer.district}
                          </span>
                        </div>
                        <p className="text-stone-500 text-[11px] mt-0.5 num">
                          {o.customer.name} &middot; {o.items.length} {o.items.length === 1 ? 'item' : 'items'}
                        </p>
                      </div>

                      <div className="text-right">
                        <span className="font-extrabold text-[#0f3e2e] num">₦{o.total.toLocaleString()}</span>
                        <span className="block text-[10px] uppercase font-bold text-[#C85A17] mt-0.5">
                          {o.orderStatus.replace(/_/g, ' ')} →
                        </span>
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Custom Shopping Requests Awaiting Action (5 cols) */}
              <div className="lg:col-span-5 bg-white rounded-xl p-6 border border-stone-200 space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-stone-100">
                  <h3 className="font-bold text-sm text-stone-900">Incoming Custom Lists</h3>
                  <button onClick={() => setActiveSection('custom-requests')} className="text-xs font-bold text-[#C85A17] hover:underline">
                    Prepare Quotes →
                  </button>
                </div>

                <div className="divide-y divide-stone-100 text-xs">
                  {customRequests.slice(0, 3).map(req => (
                    <div key={req.id} className="py-3 flex items-center justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono font-bold text-stone-900">{req.requestNumber}</span>
                          <span className="text-[10px] font-bold text-purple-700 bg-purple-50 px-2 py-0.5 rounded">
                            {req.status}
                          </span>
                          {req.hasUnreadEdit && (
                            <span className="text-[9px] font-extrabold uppercase px-1.5 py-0.5 rounded bg-[#E67E22] text-white animate-pulse">
                              EDITED
                            </span>
                          )}
                          {hasAttachedPhoto(req.attachedPhotoUrl) && (
                            <button
                              type="button"
                              onClick={() =>
                                setPreviewPhotoModal({
                                  url: req.attachedPhotoUrl!,
                                  requestNumber: req.requestNumber,
                                  customerName: req.customerName,
                                  district: req.district,
                                })
                              }
                              className="inline-flex items-center gap-1 text-[10px] font-bold text-[#0f3e2e] bg-[#EBF4EE] hover:bg-[#dceee2] px-2 py-0.5 rounded border border-emerald-200"
                            >
                              <ImageIcon className="w-3 h-3 text-[#E67E22]" />
                              <span>Photo</span>
                            </button>
                          )}
                        </div>
                        <p className="text-stone-500 text-[11px] mt-0.5">
                          {req.customerName} ({req.district})
                        </p>
                        <p className="text-[11px] text-stone-700 font-medium">
                          {req.items.length} items ({req.items.map(i => i.foodstuffName).slice(0, 2).join(', ')}...)
                        </p>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            setExpandedListIds((prev) => ({ ...prev, [req.id]: true }));
                            setActiveSection('custom-requests');
                          }}
                          className="bg-stone-100 hover:bg-stone-200 text-stone-800 text-[11px] font-bold px-2.5 py-1.5 rounded-lg"
                        >
                          View List
                        </button>
                        {req.status === 'approved' && (req.linkedOrderNumber || orders.some((o) => o.quotationId && o.quotationId === req.quotation?.id)) ? (
                          <button
                            type="button"
                            onClick={() => {
                              const match =
                                (req.linkedOrderNumber && orders.find((o) => o.orderNumber === req.linkedOrderNumber)) ||
                                orders.find((o) => o.quotationId && o.quotationId === req.quotation?.id);
                              openOrderInFulfilment(match || req.linkedOrderNumber!);
                            }}
                            className="bg-[#0f3e2e] hover:bg-[#16533f] text-white text-[11px] font-bold px-3 py-1.5 rounded-lg shrink-0 inline-flex items-center gap-1"
                          >
                            <span>Fulfil Order</span>
                            <ArrowRight className="w-3 h-3" />
                          </button>
                        ) : (
                          <button
                            onClick={() => openQuotationBuilder(req)}
                            className="bg-[#0f3e2e] hover:bg-[#16533f] text-white text-[11px] font-bold px-3 py-1.5 rounded-lg shrink-0"
                          >
                            {req.quotation ? 'Edit Quote' : 'Quote Items'}
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

            </div>
          </div>
        )}

        {/* SECTION 2: ORDER MANAGEMENT */}
        {activeSection === 'orders' && (
          <div className="space-y-6">
            <div className="bg-white rounded-xl border border-stone-200 p-6 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h2 className="text-lg font-bold text-stone-900">Order Management &amp; Fulfilment</h2>
                  <p className="text-xs text-stone-500">Track order stages, update shopper notes, manage substitutions &amp; refunds</p>
                </div>

                {/* Search & Quick Filter Pills */}
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <div className="relative w-full sm:w-auto">
                    <Search className="w-3.5 h-3.5 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={orderSearch}
                      onChange={(e) => setOrderSearch(e.target.value)}
                      placeholder="Search order, name, district..."
                      className="pl-8 pr-3 py-1.5 rounded-lg border border-stone-300 text-xs w-full sm:w-52 focus:outline-none focus:border-[#0f3e2e]"
                    />
                  </div>
                  {(
                    [
                      { id: 'all', label: `All (${orders.length})` },
                      { id: 'active', label: `Active (${activeFulfilmentCount})` },
                      { id: 'delivered', label: `Delivered (${deliveredOrdersCount})` },
                    ] as const
                  ).map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setOrderFilter(f.id)}
                      className={`px-2.5 py-1.5 rounded-lg font-bold transition-colors ${
                        orderFilter === f.id
                          ? 'bg-[#0f3e2e] text-white'
                          : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Mobile Field Cards for Shoppers & Riders on Phones (Zero Horizontal Scroll!) */}
              <div className="md:hidden space-y-3 text-xs">
                {filteredAdminOrders.length === 0 ? (
                  <p className="text-center text-stone-400 py-6">No orders match your current search or filter.</p>
                ) : (
                  filteredAdminOrders.map((o) => {
                    const isOrderExpanded = Boolean(expandedOrderIds[o.id]);
                    const nextStep = getOrderNextStepAction(o);
                    return (
                      <div
                        key={o.id}
                        id={`admin-order-card-${o.id}`}
                        className={`rounded-xl border bg-white overflow-hidden transition-all ${
                          highlightedOrderId === o.id
                            ? 'border-[#E67E22] ring-2 ring-[#E67E22]/40'
                            : 'border-stone-200'
                        }`}
                      >
                        <div className="p-3.5 space-y-2.5">
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <p className="font-mono font-bold text-stone-900">{o.orderNumber}</p>
                              <p className="font-semibold text-stone-700">{o.customer.name} &middot; {o.customer.district}</p>
                              <p className="text-[11px] text-stone-500">{o.items.length} items &middot; ₦{o.total.toLocaleString()}</p>
                            </div>
                            <button
                              type="button"
                              onClick={() => toggleOrderDropdown(o.id)}
                              className="bg-[#EBF4EE] text-[#0f3e2e] font-bold px-2.5 py-1.5 rounded-lg text-[11px] inline-flex items-center gap-1 shrink-0"
                            >
                              <span>{isOrderExpanded ? 'Hide' : 'Details'}</span>
                              <ChevronDown className={`w-3.5 h-3.5 transition-transform ${isOrderExpanded ? 'rotate-180' : ''}`} />
                            </button>
                          </div>

                          {nextStep && (
                            <button
                              type="button"
                              onClick={nextStep.onClick}
                              className={`w-full py-2.5 px-3 rounded-lg font-bold text-xs text-white flex items-center justify-center gap-1.5 shadow-sm transition-colors ${
                                nextStep.tone === 'amber'
                                  ? 'bg-[#E67E22] hover:bg-[#D35400]'
                                  : 'bg-[#0f3e2e] hover:bg-[#16533f]'
                              }`}
                            >
                              <span>{nextStep.label}</span>
                              <ArrowRight className="w-3.5 h-3.5" />
                            </button>
                          )}

                          <select
                            value={o.orderStatus}
                            onChange={(e) => {
                              const next = e.target.value as OrderStatus;
                              if (next === 'delivered') {
                                openDeliveryPinModal(o);
                                return;
                              }
                              updateOrderStatus(o.id, next, FRIENDLY_ORDER_NOTES[next] || 'Order status updated.');
                            }}
                            className="w-full text-xs p-2 rounded-lg border border-stone-300 font-bold text-stone-800 bg-[#FAF8F4]"
                          >
                            <option value="order_received">Order Received</option>
                            <option value="payment_confirmed">Payment Confirmed</option>
                            <option value="shopping_in_progress">Shopping in Progress</option>
                            <option value="checked_and_packed">Checked &amp; Packed</option>
                            <option value="awaiting_dispatch">Awaiting Dispatch</option>
                            <option value="out_for_delivery">Out for Delivery</option>
                            <option value="delivered">Delivered (Verify PIN)</option>
                            <option value="cancelled">Cancelled</option>
                          </select>

                          <div className="grid grid-cols-2 gap-2">
                            <button
                              type="button"
                              onClick={() => openRiderAndSourcingModal(o)}
                              className="bg-[#0f3e2e] text-white font-bold py-2 rounded-lg text-[11px]"
                            >
                              {o.assignedRider ? 'Edit Rider' : 'Assign Rider'}
                            </button>
                            <a
                              href={`tel:${o.customer.phone}`}
                              className="bg-stone-100 text-stone-800 font-bold py-2 rounded-lg text-[11px] text-center inline-flex items-center justify-center gap-1"
                            >
                              <Phone className="w-3 h-3 text-[#0f3e2e]" />
                              <span>Call Customer</span>
                            </a>
                            {(() => {
                              const waHref = getCustomerWhatsAppHref(o.customer.phone, buildOrderWhatsAppMessage(o));
                              return waHref ? (
                                <a
                                  href={waHref}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="col-span-2 bg-[#EBF4EE] hover:bg-[#dceee2] text-[#0f3e2e] border border-emerald-200 font-bold py-2 rounded-lg text-[11px] text-center inline-flex items-center justify-center gap-1.5"
                                >
                                  <MessageCircle className="w-3.5 h-3.5 text-[#0f3e2e]" />
                                  <span>
                                    {o.orderStatus === 'out_for_delivery'
                                      ? 'Send Rider & PIN on WhatsApp'
                                      : 'Send Status Update on WhatsApp'}
                                  </span>
                                </a>
                              ) : null;
                            })()}
                          </div>
                        </div>

                        {isOrderExpanded && (
                          <div className="border-t border-stone-200 bg-[#FAF8F4] p-3.5 space-y-2.5 text-[11px]">
                            <p className="font-bold text-[#0f3e2e] uppercase text-[10px]">Items ({o.items.length})</p>
                            <div className="bg-white rounded-lg border border-stone-200 divide-y divide-stone-100">
                              {o.items.map((it) => (
                                <div key={it.id} className="px-2.5 py-2 flex justify-between gap-2">
                                  <span><strong>{it.productName}</strong> ({it.variantName} × {it.quantity})</span>
                                  <span className="font-bold text-[#0f3e2e] shrink-0 num">₦{it.subtotal.toLocaleString()}</span>
                                </div>
                              ))}
                            </div>
                            <p className="text-stone-700">
                              <strong>Address:</strong> {o.customer.address}, {o.customer.district}
                            </p>
                            {o.customer.deliveryInstructions && (
                              <p className="p-2 rounded bg-amber-50 border border-amber-200 text-amber-950">
                                <strong>Instructions:</strong> {o.customer.deliveryInstructions}
                              </p>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>

              {/* Desktop Orders Table with Full Expandable Dropdown Pattern */}
              <div className="hidden md:block border border-stone-200 rounded-2xl overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-stone-100 text-stone-700 font-bold border-b border-stone-200">
                      <th className="p-3">Order Number &amp; Customer</th>
                      <th className="p-3">Abuja District</th>
                      <th className="p-3">Order Total</th>
                      <th className="p-3">Payment</th>
                      <th className="p-3">Fulfilment Stage</th>
                      <th className="p-3 text-right">View / Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100">
                    {filteredAdminOrders.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="p-8 text-center text-stone-400">
                          No orders match your current search or filter.
                        </td>
                      </tr>
                    ) : filteredAdminOrders.map((o) => {
                      const isOrderExpanded = Boolean(expandedOrderIds[o.id]);
                      const nextStep = getOrderNextStepAction(o);
                      return (
                      <React.Fragment key={o.id}>
                      <tr
                        id={`admin-order-row-${o.id}`}
                        onClick={() => toggleOrderDropdown(o.id)}
                        className={`cursor-pointer transition-colors ${
                          highlightedOrderId === o.id
                            ? 'bg-amber-50/90 ring-2 ring-inset ring-[#E67E22]'
                            : isOrderExpanded
                            ? 'bg-[#EBF4EE]/50'
                            : 'hover:bg-stone-50'
                        }`}
                      >
                        <td className="p-3">
                          <div className="flex items-center gap-2">
                            <ChevronDown
                              className={`w-4 h-4 text-[#0f3e2e] shrink-0 transition-transform ${
                                isOrderExpanded ? 'rotate-180' : ''
                              }`}
                            />
                            <div>
                              <div className="flex items-center gap-1.5">
                                <p className="font-mono font-bold text-stone-900">{o.orderNumber}</p>
                                {o.isCustomListOrder && (
                                  <span className="text-[9px] font-bold uppercase px-1.5 py-0.5 rounded bg-purple-50 text-purple-800 border border-purple-200">
                                    Custom List
                                  </span>
                                )}
                              </div>
                              <p className="text-[11px] font-semibold text-stone-700">{o.customer.name}</p>
                              <p className="text-[10px] text-stone-400">
                                {o.customer.phone} &middot; {o.items.length} {o.items.length === 1 ? 'item' : 'items'}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="p-3">
                          <span className="font-semibold text-emerald-900">📍 {o.customer.district}</span>
                          <p className="text-[10px] text-stone-500 line-clamp-1">{o.customer.address}</p>
                        </td>
                        <td className="p-3">
                          <p className="font-bold text-[#0f3e2e] num">₦{o.total.toLocaleString()}</p>
                          <p className="text-[10px] text-stone-400 num">Items: ₦{o.subtotal.toLocaleString()} + Del: ₦{o.deliveryFee.toLocaleString()}</p>
                        </td>
                        <td className="p-3">
                          {(() => {
                            const isPaymentCleared =
                              o.paymentStatus === 'paid' ||
                              [
                                'payment_confirmed',
                                'shopping_in_progress',
                                'checked_and_packed',
                                'awaiting_dispatch',
                                'out_for_delivery',
                                'delivered',
                              ].includes(o.orderStatus);
                            const badgeLabel =
                              o.paymentStatus === 'refunded'
                                ? 'REFUNDED'
                                : o.paymentStatus === 'failed'
                                  ? 'FAILED'
                                  : o.paymentStatus === 'paid'
                                    ? 'PAID'
                                    : isPaymentCleared
                                      ? 'CONFIRMED'
                                      : 'PENDING';
                            const badgeClass =
                              o.paymentStatus === 'refunded' || o.paymentStatus === 'failed'
                                ? 'bg-rose-100 text-rose-900'
                                : isPaymentCleared
                                  ? 'bg-emerald-100 text-emerald-900'
                                  : 'bg-amber-100 text-amber-900';
                            return (
                              <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${badgeClass}`}>
                                {badgeLabel}
                              </span>
                            );
                          })()}
                        </td>
                        <td className="p-3" onClick={(e) => e.stopPropagation()}>
                          <div className="space-y-1.5">
                            {nextStep && (
                              <button
                                type="button"
                                onClick={nextStep.onClick}
                                className={`w-full px-2.5 py-1.5 rounded-lg font-bold text-[11px] text-white inline-flex items-center justify-center gap-1 shadow-xs transition-colors ${
                                  nextStep.tone === 'amber'
                                    ? 'bg-[#E67E22] hover:bg-[#D35400]'
                                    : 'bg-[#0f3e2e] hover:bg-[#16533f]'
                                }`}
                              >
                                <span>{nextStep.label}</span>
                                <ArrowRight className="w-3 h-3 shrink-0" />
                              </button>
                            )}
                            {/* Full Order Status Selector */}
                            <select
                              value={o.orderStatus}
                              onChange={(e) => {
                                const next = e.target.value as OrderStatus;
                                if (next === 'delivered') {
                                  openDeliveryPinModal(o);
                                  return;
                                }
                                updateOrderStatus(o.id, next, FRIENDLY_ORDER_NOTES[next] || 'Order status updated.');
                              }}
                              className="w-full text-[11px] p-1.5 rounded-lg border border-stone-300 font-bold text-stone-700 bg-white"
                            >
                              <option value="order_received">Order Received</option>
                              <option value="payment_confirmed">Payment Confirmed</option>
                              <option value="shopping_in_progress">Shopping in Progress</option>
                              <option value="checked_and_packed">Checked &amp; Packed</option>
                              <option value="awaiting_dispatch">Awaiting Dispatch</option>
                              <option value="out_for_delivery">Out for Delivery</option>
                              <option value="delivered">Delivered (Verify PIN)</option>
                              <option value="cancelled">Cancelled</option>
                            </select>
                          </div>
                        </td>
                        <td className="p-3 text-right" onClick={(e) => e.stopPropagation()}>
                          <div className="flex flex-wrap justify-end items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => toggleOrderDropdown(o.id)}
                              className={`text-[11px] font-bold px-2.5 py-1.5 rounded-lg inline-flex items-center gap-1 border transition-colors ${
                                isOrderExpanded
                                  ? 'bg-[#0f3e2e] text-white border-[#0f3e2e]'
                                  : 'bg-[#EBF4EE] hover:bg-[#dceee2] text-[#0f3e2e] border-emerald-200'
                              }`}
                            >
                              <span>{isOrderExpanded ? 'Hide Details' : 'View Order'}</span>
                              <ChevronDown className={`w-3.5 h-3.5 transition-transform ${isOrderExpanded ? 'rotate-180' : ''}`} />
                            </button>
                            <button
                              onClick={() => {
                                setOrderForSubstitution(o);
                                setSubstituteItemName(o.items[0]?.productName || 'Yam tuber');
                              }}
                              className="bg-amber-100 hover:bg-amber-200 text-amber-900 text-[11px] font-bold px-2.5 py-1.5 rounded-lg border border-amber-300"
                              title="Handle substitution or refund"
                            >
                              Sub / Refund
                            </button>
                            <button
                              onClick={() => openRiderAndSourcingModal(o)}
                              className="bg-[#0f3e2e] hover:bg-[#16533f] text-white text-[11px] font-bold px-3 py-1.5 rounded-lg"
                            >
                              {o.assignedRider ? 'Edit Rider / Cost' : 'Assign Rider & Cost'}
                            </button>
                          </div>
                        </td>
                      </tr>

                      {/* EXPANDED ORDER DETAILS DROPDOWN — View Everything First */}
                      {isOrderExpanded && (
                        <tr className="bg-[#FAF8F4]">
                          <td colSpan={6} className="p-4 sm:p-5 border-t border-emerald-200/70">
                            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 text-xs">
                              {/* 1. Complete Ordered Foodstuffs Breakdown (5 cols) */}
                              <div className="lg:col-span-5 bg-white rounded-xl border border-stone-200 p-4 space-y-2.5">
                                <div className="flex items-center justify-between border-b border-stone-100 pb-2">
                                  <p className="font-bold text-[#0f3e2e] uppercase tracking-wider text-[11px]">
                                    Ordered Foodstuffs ({o.items.length})
                                  </p>
                                  <span className="text-[10px] text-stone-400">
                                    Placed {new Date(o.createdAt).toLocaleString()}
                                  </span>
                                </div>
                                <div className="divide-y divide-stone-100">
                                  {o.items.map((item, idx) => (
                                    <div key={item.id} className="py-2 flex items-start justify-between gap-3">
                                      <div className="min-w-0">
                                        <p className="font-bold text-stone-900">
                                          {idx + 1}. {item.productName}
                                        </p>
                                        <p className="text-[11px] text-[#C85A17] font-medium">
                                          {item.variantName} &times; {item.quantity} (₦{item.unitPrice.toLocaleString()} each)
                                        </p>
                                        {item.instructions && (
                                          <div className="text-[11px] text-amber-950 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5 mt-1.5 space-y-0.5">
                                            <span className="font-bold uppercase text-[9px] tracking-wider text-[#C85A17] block">
                                              Shopper Instruction
                                            </span>
                                            <p className="whitespace-pre-wrap break-words leading-relaxed">
                                              {item.instructions}
                                            </p>
                                          </div>
                                        )}
                                      </div>
                                      <span className="font-extrabold text-[#0f3e2e] num shrink-0">
                                        ₦{item.subtotal.toLocaleString()}
                                      </span>
                                    </div>
                                  ))}
                                </div>
                                <div className="pt-2 border-t border-stone-200 space-y-1 text-[11px]">
                                  <div className="flex justify-between text-stone-600">
                                    <span>Items Subtotal</span>
                                    <span className="font-bold num">₦{o.subtotal.toLocaleString()}</span>
                                  </div>
                                  <div className="flex justify-between text-stone-600">
                                    <span>Dispatch Fee ({o.customer.district})</span>
                                    <span className="font-bold num">₦{o.deliveryFee.toLocaleString()}</span>
                                  </div>
                                  <div className="flex justify-between text-sm font-extrabold text-[#0f3e2e] pt-1 border-t border-stone-100">
                                    <span>Total Paid ({o.paymentMethod.replace(/_/g, ' ').toUpperCase()})</span>
                                    <span className="num">₦{o.total.toLocaleString()}</span>
                                  </div>
                                </div>
                                {(() => {
                                  const linkedReq = o.isCustomListOrder
                                    ? customRequests.find(
                                        (r) =>
                                          r.linkedOrderNumber === o.orderNumber ||
                                          (o.quotationId && r.quotation?.id === o.quotationId)
                                      )
                                    : undefined;
                                  if (!linkedReq || !hasAttachedPhoto(linkedReq.attachedPhotoUrl)) return null;
                                  return (
                                    <div className="pt-2.5 border-t border-stone-200 flex items-center justify-between gap-2">
                                      <div className="flex items-center gap-2 min-w-0">
                                        <img
                                          src={linkedReq.attachedPhotoUrl}
                                          alt={`Custom list photo for ${o.orderNumber}`}
                                          onClick={() =>
                                            setPreviewPhotoModal({
                                              url: linkedReq.attachedPhotoUrl!,
                                              requestNumber: linkedReq.requestNumber,
                                              customerName: linkedReq.customerName,
                                              district: linkedReq.district,
                                            })
                                          }
                                          className="w-11 h-11 rounded-lg object-cover border border-stone-200 cursor-zoom-in shrink-0"
                                        />
                                        <span className="text-[11px] font-bold text-[#0f3e2e]">
                                          Original List Photo ({linkedReq.requestNumber})
                                        </span>
                                      </div>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setPreviewPhotoModal({
                                            url: linkedReq.attachedPhotoUrl!,
                                            requestNumber: linkedReq.requestNumber,
                                            customerName: linkedReq.customerName,
                                            district: linkedReq.district,
                                          })
                                        }
                                        className="bg-[#EBF4EE] hover:bg-[#dceee2] text-[#0f3e2e] font-bold px-2.5 py-1.5 rounded-lg text-[11px] shrink-0"
                                      >
                                        Zoom Photo
                                      </button>
                                    </div>
                                  );
                                })()}
                              </div>

                              {/* 2. Customer, Full Address & Dispatch Rider (4 cols) */}
                              <div className="lg:col-span-4 space-y-3">
                                <div className="bg-white rounded-xl border border-stone-200 p-4 space-y-2">
                                  <p className="font-bold text-[#0f3e2e] uppercase tracking-wider text-[11px] border-b border-stone-100 pb-2">
                                    Customer &amp; Delivery Destination
                                  </p>
                                  <p className="font-bold text-stone-900 text-sm">{o.customer.name}</p>
                                  <div className="flex flex-wrap gap-2 text-[11px]">
                                    <a
                                      href={`tel:${o.customer.phone}`}
                                      className="inline-flex items-center gap-1 font-bold text-[#0f3e2e] bg-[#EBF4EE] px-2.5 py-1 rounded-lg hover:bg-[#dceee2]"
                                    >
                                      <Phone className="w-3 h-3" />
                                      <span>{o.customer.phone}</span>
                                    </a>
                                    {(() => {
                                      const waHref = getCustomerWhatsAppHref(o.customer.phone, buildOrderWhatsAppMessage(o));
                                      return waHref ? (
                                        <a
                                          href={waHref}
                                          target="_blank"
                                          rel="noopener noreferrer"
                                          className="inline-flex items-center gap-1 font-bold text-white bg-emerald-700 hover:bg-emerald-800 px-2.5 py-1 rounded-lg transition-colors"
                                          title="Open pre-filled WhatsApp order status / PIN message"
                                        >
                                          <MessageCircle className="w-3 h-3" />
                                          <span>WhatsApp Update</span>
                                        </a>
                                      ) : null;
                                    })()}
                                    <span className="inline-flex items-center gap-1 text-stone-600 bg-stone-100 px-2.5 py-1 rounded-lg">
                                      <Mail className="w-3 h-3" />
                                      <span>{o.customer.email}</span>
                                    </span>
                                  </div>
                                  <div className="pt-1 space-y-1 text-[11px] text-stone-700">
                                    <p>
                                      <strong className="text-stone-900">District:</strong> {o.customer.district}
                                    </p>
                                    <p>
                                      <strong className="text-stone-900">Address:</strong> {o.customer.address}
                                    </p>
                                    {o.customer.landmark && (
                                      <p>
                                        <strong className="text-stone-900">Landmark:</strong> {o.customer.landmark}
                                      </p>
                                    )}
                                    {o.customer.deliveryInstructions && (
                                      <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-950 mt-1.5 space-y-1">
                                        <p className="font-bold uppercase tracking-wider text-[10px] text-[#C85A17]">
                                          Shopper &amp; Delivery Instructions
                                        </p>
                                        <p className="text-[11px] leading-relaxed whitespace-pre-wrap break-words">
                                          {o.customer.deliveryInstructions}
                                        </p>
                                      </div>
                                    )}
                                  </div>
                                </div>

                                <div className="bg-white rounded-xl border border-stone-200 p-4 space-y-1.5">
                                  <div className="flex items-center justify-between">
                                    <p className="font-bold text-[#0f3e2e] uppercase tracking-wider text-[11px]">
                                      Assigned Dispatch Rider
                                    </p>
                                    <button
                                      type="button"
                                      onClick={() => openRiderAndSourcingModal(o)}
                                      className="text-[11px] font-bold text-[#C85A17] hover:underline"
                                    >
                                      {o.assignedRider ? 'Edit' : '+ Assign'}
                                    </button>
                                  </div>
                                  {o.assignedRider ? (
                                    <div className="text-[11px] text-stone-700 space-y-0.5">
                                      <p className="font-bold text-stone-900">
                                        {o.assignedRider.name} ({o.assignedRider.phone})
                                      </p>
                                      <p className="text-stone-500">
                                        {[o.assignedRider.vehicleType, o.assignedRider.vehiclePlate, o.assignedRider.eta ? `ETA ${o.assignedRider.eta}` : null]
                                          .filter(Boolean)
                                          .join(' · ')}
                                      </p>
                                      {o.assignedRider.dispatchNote && (
                                        <p className="italic text-emerald-900">&ldquo;{o.assignedRider.dispatchNote}&rdquo;</p>
                                      )}
                                    </div>
                                  ) : (
                                    <p className="text-[11px] text-stone-400 italic">No rider assigned yet.</p>
                                  )}
                                </div>
                              </div>

                              {/* 3. Live Timeline & Margin Summary (3 cols) */}
                              <div className="lg:col-span-3 space-y-3">
                                <div className="bg-white rounded-xl border border-stone-200 p-4 space-y-2">
                                  <p className="font-bold text-[#0f3e2e] uppercase tracking-wider text-[11px] border-b border-stone-100 pb-2">
                                    Live Order Activity History ({o.statusHistory?.length || 0})
                                  </p>
                                  <div className="space-y-2.5">
                                    {[...(o.statusHistory || [])].reverse().map((h, idx) => (
                                      <div key={idx} className="text-[11px] border-l-2 border-[#0f3e2e]/40 pl-3 py-1 space-y-1 bg-[#FAF8F4]/70 rounded-r-lg pr-2">
                                        <div className="flex flex-wrap items-center justify-between gap-1.5">
                                          <span className="font-bold text-[#0f3e2e] uppercase text-[10px]">
                                            {h.status.replace(/_/g, ' ')}
                                          </span>
                                          <span className="text-[10px] text-stone-400 num">
                                            {new Date(h.timestamp).toLocaleString()}
                                          </span>
                                        </div>
                                        {renderDetailedActivityNote(h.note)}
                                      </div>
                                    ))}
                                  </div>
                                </div>

                                {staffRole === 'lead' && o.sourcing && (
                                  <div className="bg-[#EBF4EE] rounded-xl border border-emerald-200 p-3 text-[11px] space-y-1">
                                    <p className="font-bold text-[#0f3e2e] uppercase text-[10px]">
                                      Internal Margin Snapshot
                                    </p>
                                    <div className="flex justify-between text-stone-700">
                                      <span>Market + Pack Cost:</span>
                                      <span className="font-bold num">
                                        ₦{(o.sourcing.actualMarketTotalCost + o.sourcing.packagingCost).toLocaleString()}
                                      </span>
                                    </div>
                                    <div className="flex justify-between font-extrabold text-emerald-900">
                                      <span>Net Contribution:</span>
                                      <span className="num">₦{o.sourcing.netContribution.toLocaleString()}</span>
                                    </div>
                                  </div>
                                )}
                              </div>
                            </div>
                          </td>
                        </tr>
                      )}
                      </React.Fragment>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Substitution & Refund Modal */}
            {orderForSubstitution && (
              <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5">
                <div className="bg-white rounded-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto p-5 sm:p-7 space-y-5 border border-stone-200 shadow-2xl text-xs">
                  <div className="flex items-center justify-between pb-3 border-b border-stone-200">
                    <div>
                      <h3 className="font-bold text-stone-900 text-base">
                        Substitution & Refund: {orderForSubstitution.orderNumber}
                      </h3>
                      <p className="text-stone-500">Customer: {orderForSubstitution.customer.name}</p>
                    </div>
                    <button onClick={() => setOrderForSubstitution(null)} className="p-1 rounded-full hover:bg-stone-100">
                      <X className="w-5 h-5 text-stone-500" />
                    </button>
                  </div>

                  {/* Mode Selector */}
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setSubstitutionAction('substitute')}
                      className={`p-2.5 rounded-xl border font-bold text-center transition-all ${
                        substitutionAction === 'substitute' ? 'bg-[#0f3e2e] text-white border-[#0f3e2e]' : 'bg-stone-50 border-stone-200 text-stone-700'
                      }`}
                    >
                      Propose Approved Substitute
                    </button>
                    <button
                      type="button"
                      onClick={() => setSubstitutionAction('refund')}
                      className={`p-2.5 rounded-xl border font-bold text-center transition-all ${
                        substitutionAction === 'refund' ? 'bg-rose-700 text-white border-rose-700' : 'bg-stone-50 border-stone-200 text-stone-700'
                      }`}
                    >
                      Item Unavailable: Refund Credit
                    </button>
                  </div>

                  {substitutionAction === 'substitute' ? (
                    <div className="space-y-3">
                      <div>
                        <label className="block text-stone-700 font-semibold mb-1">Approved Replacement Foodstuff:</label>
                        <input
                          type="text"
                          value={substituteItemName}
                          onChange={(e) => setSubstituteItemName(e.target.value)}
                          placeholder="e.g. Benue White Yam substituted with Yellow Yam"
                          className="w-full p-2.5 rounded-xl border border-stone-300 font-medium"
                        />
                      </div>
                      <div>
                        <label className="block text-stone-700 font-semibold mb-1">Customer Approval Confirmation Note:</label>
                        <input
                          type="text"
                          value={substitutionNote}
                          onChange={(e) => setSubstitutionNote(e.target.value)}
                          className="w-full p-2.5 rounded-xl border border-stone-300"
                        />
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <div>
                        <label className="block text-stone-700 font-semibold mb-1">Refund Amount to Credit Customer (₦):</label>
                        <input
                          type="number"
                          value={refundAmount}
                          onChange={(e) => setRefundAmount(Number(e.target.value))}
                          className="w-full p-2.5 rounded-xl border border-stone-300 font-bold text-rose-700 text-base"
                        />
                      </div>
                      <div>
                        <label className="block text-stone-700 font-semibold mb-1">Reason for Refund:</label>
                        <input
                          type="text"
                          value={substitutionNote}
                          onChange={(e) => setSubstitutionNote(e.target.value)}
                          placeholder="e.g. Today's batch did not meet our freshness standard; item refunded."
                          className="w-full p-2.5 rounded-xl border border-stone-300"
                        />
                      </div>
                    </div>
                  )}

                  <div className="pt-3 border-t border-stone-200 flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setOrderForSubstitution(null)}
                      className="px-4 py-2 text-stone-600 hover:bg-stone-100 rounded-xl"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={handleProcessSubstitution}
                      className="bg-[#0f3e2e] text-white px-5 py-2.5 rounded-xl font-bold hover:bg-[#16533f]"
                    >
                      Save & Notify Customer
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* SECTION 3: CUSTOM SHOPPING REQUESTS DESK */}
        {activeSection === 'custom-requests' && (
          <div className="space-y-6">
            {editedCustomRequestsCount > 0 && (
              <div className="bg-amber-50 border-2 border-[#E67E22] active-action-glow rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                <div className="flex items-start gap-2.5">
                  <BadgeAlert className="w-5 h-5 text-[#E67E22] shrink-0 mt-0.5 animate-pulse" />
                  <div>
                    <p className="font-extrabold text-[#C85A17] uppercase tracking-wider text-[11px]">
                      Live Shopper Alert · {editedCustomRequestsCount}{' '}
                      {editedCustomRequestsCount === 1 ? 'List Edited by Customer' : 'Lists Edited by Customers'}
                    </p>
                    <p className="text-stone-700 mt-0.5">
                      Review the updated foodstuff items highlighted in orange below before confirming prices or sending a quotation.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setListFilter('edited')}
                  className="bg-[#E67E22] hover:bg-[#D35400] text-white font-bold px-3.5 py-2 rounded-lg shrink-0"
                >
                  Show Edited ({editedCustomRequestsCount})
                </button>
              </div>
            )}

            <div className="bg-white rounded-xl border border-stone-200 p-6 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h2 className="text-lg font-bold text-stone-900">Custom Shopping List Desk</h2>
                  <p className="text-xs text-stone-500">
                    Update customer fulfilment stages live, spot instant customer list edits, and issue itemized quotations.
                  </p>
                </div>

                {/* Search & Quick Filters */}
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <div className="relative w-full sm:w-auto">
                    <Search className="w-3.5 h-3.5 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={listSearch}
                      onChange={(e) => setListSearch(e.target.value)}
                      placeholder="Search list, customer, item..."
                      className="pl-8 pr-3 py-1.5 rounded-lg border border-stone-300 text-xs w-full sm:w-48 focus:outline-none focus:border-[#0f3e2e]"
                    />
                  </div>
                  {(
                    [
                      { id: 'all', label: `All (${customRequests.length})` },
                      { id: 'edited', label: `Edited (${editedCustomRequestsCount})` },
                      { id: 'pending', label: `Needs Quote (${customRequestsPendingQuote})` },
                      { id: 'quoted', label: `Quoted (${customRequestsAwaitingApproval})` },
                      { id: 'approved', label: `Approved (${customRequestsApprovedCount})` },
                    ] as const
                  ).map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setListFilter(f.id)}
                      className={`px-2.5 py-1.5 rounded-lg font-bold transition-colors ${
                        listFilter === f.id
                          ? f.id === 'edited'
                            ? 'bg-[#E67E22] text-white'
                            : 'bg-[#0f3e2e] text-white'
                          : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Mobile Field Cards for Shoppers Pricing Custom Lists on Phones */}
              <div className="md:hidden space-y-3 text-xs">
                {filteredCustomRequests.length === 0 ? (
                  <p className="text-center text-stone-400 py-6">No custom shopping lists match your filter.</p>
                ) : (
                  filteredCustomRequests.map((req) => {
                    const isListExpanded = Boolean(expandedListIds[req.id]);
                    return (
                      <div
                        key={req.id}
                        className={`rounded-xl border overflow-hidden ${
                          req.hasUnreadEdit
                            ? 'border-[#E67E22] bg-amber-50/40'
                            : 'border-stone-200 bg-white'
                        }`}
                      >
                        <div className="p-3.5 space-y-2.5">
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="font-mono font-bold text-stone-900">{req.requestNumber}</span>
                                {req.hasUnreadEdit && (
                                  <span className="px-1.5 py-0.5 rounded bg-[#E67E22] text-white text-[9px] font-extrabold uppercase animate-pulse">
                                    Edited #{req.editCount || 1}
                                  </span>
                                )}
                              </div>
                              <p className="font-semibold text-stone-700 mt-0.5">{req.customerName} &middot; {req.district}</p>
                              <p className="text-[11px] text-stone-500">{req.items.length} items &middot; {req.status.replace(/_/g, ' ')}</p>
                            </div>
                            <button
                              type="button"
                              onClick={() => toggleCustomListDropdown(req.id)}
                              className="bg-[#EBF4EE] text-[#0f3e2e] font-bold px-2.5 py-1.5 rounded-lg text-[11px] inline-flex items-center gap-1 shrink-0"
                            >
                              <span>{isListExpanded ? 'Hide' : 'View List'}</span>
                              <ChevronDown className={`w-3.5 h-3.5 transition-transform ${isListExpanded ? 'rotate-180' : ''}`} />
                            </button>
                          </div>

                          <div className="grid grid-cols-2 gap-2">
                            {req.status === 'approved' && (req.linkedOrderNumber || orders.some((o) => o.quotationId && o.quotationId === req.quotation?.id)) ? (
                              <button
                                type="button"
                                onClick={() => {
                                  const match =
                                    (req.linkedOrderNumber && orders.find((o) => o.orderNumber === req.linkedOrderNumber)) ||
                                    orders.find((o) => o.quotationId && o.quotationId === req.quotation?.id);
                                  openOrderInFulfilment(match || req.linkedOrderNumber!);
                                }}
                                className="col-span-2 bg-[#0f3e2e] hover:bg-[#16533f] text-white font-bold py-2.5 px-3 rounded-lg text-xs flex items-center justify-center gap-1.5 shadow-sm"
                              >
                                <Truck className="w-3.5 h-3.5 text-emerald-200" />
                                <span>Fulfil Order ({req.linkedOrderNumber || 'Open in Orders'})</span>
                                <ArrowRight className="w-3.5 h-3.5" />
                              </button>
                            ) : (
                              <>
                                <button
                                  type="button"
                                  onClick={() => openCustomStageModal(req)}
                                  className="bg-amber-100 text-amber-950 border border-amber-300 font-bold py-2 rounded-lg text-[11px]"
                                >
                                  Update Stage
                                </button>
                                <button
                                  type="button"
                                  onClick={() => openQuotationBuilder(req)}
                                  className="bg-[#0f3e2e] text-white font-bold py-2 rounded-lg text-[11px]"
                                >
                                  {req.quotation ? 'Edit Quote' : 'Prepare Quote'}
                                </button>
                              </>
                            )}
                            {(() => {
                              const waHref = getCustomerWhatsAppHref(req.phone, buildCustomListWhatsAppMessage(req));
                              return waHref ? (
                                <a
                                  href={waHref}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="col-span-2 bg-[#EBF4EE] hover:bg-[#dceee2] text-[#0f3e2e] border border-emerald-200 font-bold py-2 rounded-lg text-[11px] text-center inline-flex items-center justify-center gap-1.5"
                                >
                                  <MessageCircle className="w-3.5 h-3.5 text-[#0f3e2e]" />
                                  <span>{req.quotation ? 'Send Quote via WhatsApp' : 'WhatsApp Customer'}</span>
                                </a>
                              ) : null;
                            })()}
                          </div>
                        </div>

                        {isListExpanded && (
                          <div className="border-t border-stone-200 bg-[#FAF8F4] p-3.5 space-y-2.5 text-[11px]">
                            <div className="bg-white rounded-lg border border-stone-200 divide-y divide-stone-100">
                              {req.items.map((it, idx) => (
                                <div key={it.id} className="px-2.5 py-2 flex justify-between gap-2">
                                  <span>
                                    <strong>{idx + 1}. {it.foodstuffName}</strong>
                                    {it.qualityVariety ? ` (${it.qualityVariety})` : ''}
                                  </span>
                                  <span className="font-bold text-[#0f3e2e] shrink-0">{it.quantity} {it.unit}</span>
                                </div>
                              ))}
                            </div>
                            {hasAttachedPhoto(req.attachedPhotoUrl) && (
                              <button
                                type="button"
                                onClick={() =>
                                  setPreviewPhotoModal({
                                    url: req.attachedPhotoUrl!,
                                    requestNumber: req.requestNumber,
                                    customerName: req.customerName,
                                    district: req.district,
                                  })
                                }
                                className="w-full py-2 rounded-lg bg-[#EBF4EE] text-[#0f3e2e] font-bold border border-emerald-200"
                              >
                                View Attached Handwritten Photo
                              </button>
                            )}
                            <p className="text-stone-700">
                              <strong>Deliver to:</strong> {req.deliveryAddress}, {req.district} ({req.phone})
                            </p>
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>

              <div className="hidden md:block border border-stone-200 rounded-2xl overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-stone-100 text-stone-700 font-bold border-b border-stone-200">
                      <th className="p-3">Request & Date</th>
                      <th className="p-3">Customer & Abuja Address</th>
                      <th className="p-3">Requested Items</th>
                      <th className="p-3">Fulfilment Stage & Live Note</th>
                      <th className="p-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100">
                    {filteredCustomRequests.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="p-8 text-center text-stone-400">
                          No custom shopping lists match your current filter.
                        </td>
                      </tr>
                    ) : filteredCustomRequests.map((req) => {
                      const latestUpdate = req.statusHistory && req.statusHistory.length > 0
                        ? req.statusHistory[req.statusHistory.length - 1]
                        : null;
                      const stageMeta = CUSTOM_LIST_STAGES.find((s) => s.key === req.status);
                      const linkedOrder = req.linkedOrderNumber
                        ? orders.find((o) => o.orderNumber === req.linkedOrderNumber)
                        : orders.find((o) => o.quotationId && o.quotationId === req.quotation?.id);
                      const isListExpanded = Boolean(expandedListIds[req.id]);

                      return (
                      <React.Fragment key={req.id}>
                      <tr
                        onClick={() => toggleCustomListDropdown(req.id)}
                        className={`cursor-pointer transition-colors ${
                          req.hasUnreadEdit
                            ? 'bg-amber-50/75 hover:bg-amber-50 border-l-4 border-l-[#E67E22]'
                            : isListExpanded
                            ? 'bg-[#EBF4EE]/50'
                            : 'hover:bg-stone-50'
                        }`}
                      >
                        <td className="p-3">
                          <div className="flex items-start gap-2">
                            <ChevronDown
                              className={`w-4 h-4 text-[#0f3e2e] shrink-0 mt-0.5 transition-transform ${
                                isListExpanded ? 'rotate-180' : ''
                              }`}
                            />
                            <div>
                              <div className="flex flex-wrap items-center gap-1.5">
                                <p className="font-mono font-bold text-stone-900">{req.requestNumber}</p>
                                {req.hasUnreadEdit && (
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#E67E22] text-white text-[9px] font-extrabold uppercase animate-pulse">
                                    <BadgeAlert className="w-3 h-3" />
                                    <span>Edited #{req.editCount || 1}</span>
                                  </span>
                                )}
                              </div>
                              <p className="text-[10px] text-stone-400">{new Date(req.createdAt).toLocaleString()}</p>
                              {req.lastEditedAt && (
                                <p className="text-[10px] font-bold text-[#C85A17] mt-0.5">
                                  Updated {new Date(req.lastEditedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                </p>
                              )}
                              {req.linkedOrderNumber && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    openOrderInFulfilment(linkedOrder || req.linkedOrderNumber!);
                                  }}
                                  className="inline-flex items-center gap-1 mt-1 px-2 py-0.5 rounded bg-emerald-100 hover:bg-emerald-200 text-emerald-900 font-mono text-[10px] font-bold transition-colors"
                                  title="Open this order in Order Fulfilment"
                                >
                                  <span>
                                    {linkedOrder?.orderStatus === 'delivered'
                                      ? `Delivered ✓ (${req.linkedOrderNumber})`
                                      : `Order: ${req.linkedOrderNumber}`}
                                  </span>
                                  <ArrowRight className="w-2.5 h-2.5" />
                                </button>
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="p-3">
                          <p className="font-bold text-stone-900">{req.customerName}</p>
                          <p className="text-stone-500">{req.phone}</p>
                          <p className="text-[#0f3e2e] font-semibold">📍 {req.district}</p>
                        </td>
                        <td className="p-3 min-w-[200px] max-w-sm space-y-2">
                          <div>
                            <p className="font-bold text-stone-800">{req.items.length} {req.items.length === 1 ? 'item' : 'items'}</p>
                            <p className="text-[11px] text-stone-600 leading-relaxed break-words">
                              {req.items.map(i => `${i.foodstuffName} (${i.quantity} ${i.unit})`).join(', ')}
                            </p>
                          </div>
                          {req.additionalInstructions && (
                            <div className="p-2 rounded-lg bg-amber-50 border border-amber-200 text-[11px] text-amber-950 space-y-0.5">
                              <span className="font-bold uppercase text-[9px] tracking-wider text-[#C85A17] block">
                                Shopper Instructions
                              </span>
                              <p className="whitespace-pre-wrap break-words leading-relaxed">
                                {req.additionalInstructions}
                              </p>
                            </div>
                          )}
                          {hasAttachedPhoto(req.attachedPhotoUrl) && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setPreviewPhotoModal({
                                  url: req.attachedPhotoUrl!,
                                  requestNumber: req.requestNumber,
                                  customerName: req.customerName,
                                  district: req.district,
                                });
                              }}
                              className="inline-flex items-center gap-2 p-1.5 pr-2.5 rounded-xl bg-[#EBF4EE] hover:bg-[#dceee2] border border-emerald-200 text-[#0f3e2e] transition-colors text-left"
                            >
                              <img
                                src={req.attachedPhotoUrl}
                                alt={`List photo for ${req.requestNumber}`}
                                className="w-9 h-9 rounded-lg object-cover border border-emerald-300 shrink-0 bg-white"
                              />
                              <span className="text-[11px] font-bold leading-tight">
                                View List Photo
                                <span className="block text-[9px] font-medium text-emerald-800">Click to zoom</span>
                              </span>
                            </button>
                          )}
                        </td>
                        <td className="p-3 min-w-[220px] max-w-md">
                          <span className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                            req.status === 'approved' 
                              ? 'bg-emerald-100 text-emerald-900' 
                              : req.status === 'quotation_ready'
                              ? 'bg-amber-100 text-amber-900'
                              : req.status === 'market_survey'
                              ? 'bg-blue-100 text-blue-900'
                              : req.status === 'declined'
                              ? 'bg-rose-100 text-rose-900'
                              : 'bg-purple-100 text-purple-900'
                          }`}>
                            {stageMeta?.label || req.status.replace(/_/g, ' ')}
                          </span>
                          {req.status === 'approved' && (linkedOrder || req.linkedOrderNumber) ? (
                            <p className="text-[11px] font-bold text-[#0f3e2e] mt-1">
                              {linkedOrder?.orderStatus === 'delivered'
                                ? `Order ${linkedOrder.orderNumber} delivered ✓`
                                : `Next: Open ${linkedOrder?.orderNumber || req.linkedOrderNumber} in Order Fulfilment (${(linkedOrder?.orderStatus || 'order_received').replace(/_/g, ' ')})`}
                            </p>
                          ) : req.status === 'quotation_ready' ? (
                            <p className="text-[10px] font-semibold text-[#C85A17] mt-1">
                              Next: Waiting for customer to approve &amp; pay
                            </p>
                          ) : req.status !== 'declined' ? (
                            <p className="text-[10px] font-semibold text-stone-500 mt-1">
                              Next: Confirm prices &amp; click &ldquo;Prepare Quote&rdquo;
                            </p>
                          ) : null}
                          {latestUpdate && (
                            <div className="text-[11px] text-stone-700 mt-1.5">
                              {renderDetailedActivityNote(latestUpdate.note)}
                            </div>
                          )}
                        </td>
                        <td className="p-3 text-right" onClick={(e) => e.stopPropagation()}>
                          <div className="flex flex-wrap justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => toggleCustomListDropdown(req.id)}
                              className={`text-[11px] font-bold px-2.5 py-2 rounded-xl inline-flex items-center gap-1 border transition-colors ${
                                isListExpanded
                                  ? 'bg-[#0f3e2e] text-white border-[#0f3e2e]'
                                  : 'bg-[#EBF4EE] hover:bg-[#dceee2] text-[#0f3e2e] border-emerald-200'
                              }`}
                            >
                              <span>{isListExpanded ? 'Hide List' : 'View List'}</span>
                              <ChevronDown className={`w-3.5 h-3.5 transition-transform ${isListExpanded ? 'rotate-180' : ''}`} />
                            </button>
                            {req.hasUnreadEdit && (
                              <button
                                type="button"
                                onClick={() => {
                                  acknowledgeCustomRequestEdit(req.id);
                                  showToast(`Marked edit on ${req.requestNumber} as seen`, 'info');
                                }}
                                className="bg-white hover:bg-amber-100 text-[#C85A17] border border-[#E67E22] text-[11px] font-bold px-2.5 py-2 rounded-xl transition-all"
                              >
                                Mark Seen
                              </button>
                            )}
                            {req.status === 'approved' && (linkedOrder || req.linkedOrderNumber) ? (
                              <button
                                type="button"
                                onClick={() => openOrderInFulfilment(linkedOrder || req.linkedOrderNumber!)}
                                className="bg-[#0f3e2e] hover:bg-[#16533f] text-white text-[11px] font-bold px-3.5 py-2 rounded-xl transition-all inline-flex items-center gap-1.5 shadow-sm"
                                title="Jump directly to this order in Order Fulfilment to update Shopping, Packing, Rider Dispatch & Delivery"
                              >
                                <Truck className="w-3.5 h-3.5 text-emerald-200" />
                                <span>
                                  {linkedOrder?.orderStatus === 'delivered'
                                    ? 'View Delivered Order'
                                    : 'Fulfil Order'}
                                </span>
                                <ArrowRight className="w-3.5 h-3.5" />
                              </button>
                            ) : (
                              <>
                                <button
                                  onClick={() => openCustomStageModal(req)}
                                  className="bg-amber-100 hover:bg-amber-200 text-amber-950 border border-amber-300 text-[11px] font-bold px-3 py-2 rounded-xl transition-all inline-flex items-center gap-1"
                                  title="Update fulfilment stage and notify customer live"
                                >
                                  <MessageSquare className="w-3.5 h-3.5" />
                                  <span>Update Stage</span>
                                </button>
                                <button
                                  onClick={() => openQuotationBuilder(req)}
                                  className="bg-[#0f3e2e] hover:bg-[#16533f] text-white text-[11px] font-bold px-3.5 py-2 rounded-xl transition-all"
                                >
                                  {req.quotation ? 'Edit Quote' : 'Prepare Quote'}
                                </button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>

                      {/* EXPANDED CUSTOM LIST DROPDOWN — View Full List, Photo, Address & Quote */}
                      {isListExpanded && (
                        <tr className="bg-[#FAF8F4]">
                          <td colSpan={5} className="p-4 sm:p-5 border-t border-emerald-200/70">
                            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 text-xs">
                              {/* 1. Complete Requested Foodstuffs List (6 cols) */}
                              <div className="lg:col-span-6 bg-white rounded-xl border border-stone-200 p-4 space-y-3">
                                <div className="flex items-center justify-between border-b border-stone-100 pb-2">
                                  <p className="font-bold text-[#0f3e2e] uppercase tracking-wider text-[11px]">
                                    Full Shopping List ({req.items.length} {req.items.length === 1 ? 'Item' : 'Items'})
                                  </p>
                                  {req.editCount && req.editCount > 0 ? (
                                    <span className="text-[10px] font-bold text-[#C85A17] bg-amber-50 border border-amber-200 px-2 py-0.5 rounded">
                                      Edited {req.editCount}×
                                    </span>
                                  ) : null}
                                </div>
                                <div className="divide-y divide-stone-100">
                                  {req.items.map((item, idx) => (
                                    <div key={item.id} className="py-2.5 flex items-start justify-between gap-3">
                                      <div className="min-w-0 space-y-0.5">
                                        <p className="font-bold text-stone-900">
                                          {idx + 1}. {item.foodstuffName}
                                        </p>
                                        {item.qualityVariety && (
                                          <p className="text-[11px] text-[#0f3e2e]">
                                            Preference: <span className="font-medium">{item.qualityVariety}</span>
                                          </p>
                                        )}
                                        {item.notes && (
                                          <div className="text-[11px] text-amber-950 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5 mt-1 space-y-0.5">
                                            <span className="font-bold uppercase text-[9px] tracking-wider text-[#C85A17] block">
                                              Shopper Item Note
                                            </span>
                                            <p className="whitespace-pre-wrap break-words leading-relaxed">
                                              {item.notes}
                                            </p>
                                          </div>
                                        )}
                                      </div>
                                      <span className="font-bold text-[#0f3e2e] bg-[#EBF4EE] px-2.5 py-1 rounded-lg text-[11px] shrink-0">
                                        {item.quantity} {item.unit}
                                      </span>
                                    </div>
                                  ))}
                                </div>

                                {hasAttachedPhoto(req.attachedPhotoUrl) && (
                                  <div className="pt-3 border-t border-stone-200 space-y-2">
                                    <div className="flex items-center justify-between">
                                      <p className="font-bold text-[#0f3e2e] uppercase tracking-wider text-[10px]">
                                        Attached Handwritten List Photo
                                      </p>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setPreviewPhotoModal({
                                            url: req.attachedPhotoUrl!,
                                            requestNumber: req.requestNumber,
                                            customerName: req.customerName,
                                            district: req.district,
                                          })
                                        }
                                        className="text-[11px] font-bold text-[#0f3e2e] hover:text-[#E67E22] inline-flex items-center gap-1"
                                      >
                                        <Eye className="w-3.5 h-3.5" />
                                        <span>Zoom Full Screen</span>
                                      </button>
                                    </div>
                                    <div className="bg-[#FAF8F4] rounded-xl border border-stone-200 p-2 flex justify-center">
                                      <img
                                        src={req.attachedPhotoUrl}
                                        alt={`Uploaded list photo for ${req.requestNumber}`}
                                        onClick={() =>
                                          setPreviewPhotoModal({
                                            url: req.attachedPhotoUrl!,
                                            requestNumber: req.requestNumber,
                                            customerName: req.customerName,
                                            district: req.district,
                                          })
                                        }
                                        className="max-h-60 w-auto rounded-lg object-contain cursor-zoom-in"
                                      />
                                    </div>
                                  </div>
                                )}
                              </div>

                              {/* 2. Customer Address, Instructions & Quotation Summary (6 cols) */}
                              <div className="lg:col-span-6 space-y-3">
                                <div className="bg-white rounded-xl border border-stone-200 p-4 space-y-2">
                                  <p className="font-bold text-[#0f3e2e] uppercase tracking-wider text-[11px] border-b border-stone-100 pb-2">
                                    Customer &amp; Delivery Information
                                  </p>
                                  <p className="font-bold text-stone-900 text-sm">{req.customerName}</p>
                                  <div className="flex flex-wrap gap-2 text-[11px]">
                                    <a
                                      href={`tel:${req.phone}`}
                                      className="inline-flex items-center gap-1 font-bold text-[#0f3e2e] bg-[#EBF4EE] px-2.5 py-1 rounded-lg hover:bg-[#dceee2]"
                                    >
                                      <Phone className="w-3 h-3" />
                                      <span>{req.phone}</span>
                                    </a>
                                    {(() => {
                                      const waHref = getCustomerWhatsAppHref(req.phone, buildCustomListWhatsAppMessage(req));
                                      return waHref ? (
                                        <a
                                          href={waHref}
                                          target="_blank"
                                          rel="noopener noreferrer"
                                          className="inline-flex items-center gap-1 font-bold text-white bg-emerald-700 hover:bg-emerald-800 px-2.5 py-1 rounded-lg transition-colors"
                                          title="Open pre-filled WhatsApp message with quotation summary"
                                        >
                                          <MessageCircle className="w-3 h-3" />
                                          <span>{req.quotation ? 'Send Quote on WhatsApp' : 'WhatsApp Customer'}</span>
                                        </a>
                                      ) : null;
                                    })()}
                                    <span className="inline-flex items-center gap-1 text-stone-600 bg-stone-100 px-2.5 py-1 rounded-lg">
                                      <Mail className="w-3 h-3" />
                                      <span>{req.email}</span>
                                    </span>
                                  </div>
                                  <p className="text-[11px] text-stone-700 pt-1">
                                    <strong className="text-stone-900">Address:</strong> {req.deliveryAddress},{' '}
                                    <span className="font-semibold text-[#0f3e2e]">{req.district}</span>, Abuja
                                  </p>
                                  {req.additionalInstructions && (
                                    <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-950 space-y-1">
                                      <p className="font-bold uppercase tracking-wider text-[10px] text-[#C85A17]">
                                        Shopper Instructions (Full Text)
                                      </p>
                                      <p className="text-xs leading-relaxed whitespace-pre-wrap break-words">
                                        {req.additionalInstructions}
                                      </p>
                                    </div>
                                  )}
                                </div>

                                {req.quotation && (
                                  <div className="bg-[#EBF4EE] rounded-xl border border-emerald-200 p-4 space-y-2 text-[11px]">
                                    <div className="flex items-center justify-between border-b border-emerald-200 pb-1.5">
                                      <p className="font-bold text-[#0f3e2e] uppercase text-[10px]">
                                        Quotation {req.quotation.quotationNumber}
                                      </p>
                                      <span className="font-bold uppercase text-[10px] px-2 py-0.5 rounded bg-white text-[#0f3e2e]">
                                        {req.quotation.status.replace(/_/g, ' ')}
                                      </span>
                                    </div>
                                    <div className="space-y-1">
                                      {req.quotation.items.map((qi) => (
                                        <div key={qi.id} className="flex justify-between gap-2 text-stone-700">
                                          <span>{qi.foodstuffName} ({qi.quantityQuoted})</span>
                                          <span className="font-bold num">₦{qi.itemSubtotal.toLocaleString()}</span>
                                        </div>
                                      ))}
                                    </div>
                                    <div className="pt-1.5 border-t border-emerald-200 flex justify-between font-extrabold text-[#0f3e2e] text-xs">
                                      <span>Total Quoted (incl. ₦{req.quotation.deliveryFee.toLocaleString()} dispatch)</span>
                                      <span className="num">₦{req.quotation.totalPayable.toLocaleString()}</span>
                                    </div>
                                  </div>
                                )}

                                {req.statusHistory && req.statusHistory.length > 0 && (
                                  <div className="bg-white rounded-xl border border-stone-200 p-4 space-y-3">
                                    <p className="font-bold text-[#0f3e2e] uppercase tracking-wider text-[11px] border-b border-stone-100 pb-2">
                                      Live Activity History ({req.statusHistory.length})
                                    </p>
                                    <div className="space-y-3">
                                      {[...req.statusHistory].reverse().map((h, idx) => (
                                        <div
                                          key={idx}
                                          className="text-xs rounded-xl border border-stone-200 bg-[#FAF8F4]/80 p-3 space-y-1.5"
                                        >
                                          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-200/60 pb-1.5">
                                            <span className="font-extrabold text-[#0f3e2e] uppercase text-[10px] tracking-wider bg-[#EBF4EE] px-2 py-0.5 rounded">
                                              {h.status.replace(/_/g, ' ')}
                                            </span>
                                            <span className="text-[10px] text-stone-500 font-medium num">
                                              {new Date(h.timestamp).toLocaleString()}
                                            </span>
                                          </div>
                                          {renderDetailedActivityNote(h.note)}
                                        </div>
                                      ))}
                                    </div>
                                  </div>
                                )}
                              </div>
                            </div>
                          </td>
                        </tr>
                      )}
                      </React.Fragment>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Quotation Preparation Modal (Fixed Viewport with Sticky Header & Footer — Zero Overflow) */}
            {activeRequestForQuoting && latestQuotingReq && (
              <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5">
                <div className="bg-white rounded-2xl w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden border border-stone-200 shadow-2xl">
                  
                  <div className="shrink-0 px-5 sm:px-7 py-4 border-b border-stone-200 bg-[#FAF8F4] flex items-center justify-between gap-2">
                    <div>
                      <h3 className="font-bold text-stone-900 text-base">
                        Prepare Quotation for {latestQuotingReq.requestNumber}
                      </h3>
                      <p className="text-xs text-stone-500">
                        Customer: {latestQuotingReq.customerName} ({latestQuotingReq.district})
                      </p>
                    </div>
                    <button
                      onClick={() => {
                        setActiveRequestForQuoting(null);
                        setLiveEditedModalNotice(null);
                      }}
                      className="p-1.5 rounded-full hover:bg-stone-200/70"
                    >
                      <X className="w-5 h-5 text-stone-500" />
                    </button>
                  </div>

                  <div className="flex-1 overflow-y-auto min-h-0 px-5 sm:px-7 py-5 space-y-5">

                  {/* LIVE ALERT BANNER IF CUSTOMER EDITED THIS LIST WHILE SHOPPER HAS IT OPEN! */}
                  {(liveEditedModalNotice || latestQuotingReq.hasUnreadEdit) && (
                    <div className="p-4 rounded-xl bg-amber-50 border-2 border-[#E67E22] space-y-3 text-xs">
                      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                        <div className="flex items-start gap-2">
                          <BadgeAlert className="w-5 h-5 text-[#E67E22] shrink-0 mt-0.5 animate-pulse" />
                          <div className="space-y-1 min-w-0">
                            <p className="font-extrabold text-[#C85A17]">
                              {liveEditedModalNotice ||
                                `This list was edited by the customer (Edit #${latestQuotingReq.editCount || 1})!`}
                            </p>
                            <p className="text-stone-700">
                              Latest list has <strong>{latestQuotingReq.items.length} items</strong>. Review the exact changes below and click <strong>Load Updated Items</strong> before issuing your quotation.
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            openQuotationBuilder(latestQuotingReq);
                            acknowledgeCustomRequestEdit(latestQuotingReq.id);
                            showToast(`Reloaded updated items for ${latestQuotingReq.requestNumber}`, 'success');
                          }}
                          className="bg-[#E67E22] hover:bg-[#D35400] text-white font-bold px-3.5 py-2 rounded-lg shrink-0"
                        >
                          Load Updated Items
                        </button>
                      </div>
                      {latestQuotingReq.statusHistory && latestQuotingReq.statusHistory.length > 0 && (
                        <div className="bg-white rounded-lg border border-amber-200 p-3">
                          <p className="font-bold uppercase text-[10px] tracking-wider text-[#C85A17] mb-1">
                            Exact Changes Made by Customer
                          </p>
                          {renderDetailedActivityNote(
                            latestQuotingReq.statusHistory[latestQuotingReq.statusHistory.length - 1].note
                          )}
                        </div>
                      )}
                    </div>
                  )}

                  {/* CUSTOMER TYPED SHOPPING LIST (Always visible while quoting, with full notes & preferences!) */}
                  <div className="p-4 rounded-2xl bg-[#FAF8F4] border border-stone-200 space-y-2.5 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-bold text-[#0f3e2e] uppercase tracking-wider text-[11px] flex items-center gap-1.5">
                        <ClipboardList className="w-4 h-4 text-[#E67E22]" />
                        <span>Customer&apos;s Typed Shopping List ({latestQuotingReq.items.length})</span>
                      </p>
                      <span className="text-[10px] text-stone-500">
                        {latestQuotingReq.phone} &middot; {latestQuotingReq.deliveryAddress}
                      </span>
                    </div>
                    <div className="bg-white rounded-xl border border-stone-200 divide-y divide-stone-100 max-h-48 overflow-y-auto">
                      {latestQuotingReq.items.map((item, idx) => (
                        <div key={item.id} className="px-3 py-2 flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <p className="font-bold text-stone-900">
                              {idx + 1}. {item.foodstuffName}
                            </p>
                            {item.qualityVariety && (
                              <p className="text-[11px] text-[#0f3e2e]">
                                Preference: <span className="font-medium">{item.qualityVariety}</span>
                              </p>
                            )}
                            {item.notes && (
                              <div className="text-[11px] text-amber-950 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5 mt-1 space-y-0.5">
                                <span className="font-bold uppercase text-[9px] tracking-wider text-[#C85A17] block">
                                  Shopper Item Note
                                </span>
                                <p className="whitespace-pre-wrap break-words leading-relaxed">{item.notes}</p>
                              </div>
                            )}
                          </div>
                          <span className="font-bold text-[#0f3e2e] bg-[#EBF4EE] px-2 py-0.5 rounded text-[11px] shrink-0">
                            {item.quantity} {item.unit}
                          </span>
                        </div>
                      ))}
                    </div>
                    {latestQuotingReq.additionalInstructions && (
                      <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-950 space-y-1">
                        <p className="font-bold uppercase tracking-wider text-[10px] text-[#C85A17]">
                          Shopper Instructions (Full Text)
                        </p>
                        <p className="text-xs leading-relaxed whitespace-pre-wrap break-words">
                          {latestQuotingReq.additionalInstructions}
                        </p>
                      </div>
                    )}
                  </div>

                  {/* CUSTOMER ATTACHED HANDWRITTEN LIST PHOTO (Only shown if an image was actually sent!) */}
                  {hasAttachedPhoto(latestQuotingReq.attachedPhotoUrl) && (
                    <div className="p-4 rounded-2xl bg-[#FAF8F4] border border-stone-200 space-y-2.5 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <p className="font-bold text-[#0f3e2e] uppercase tracking-wider text-[11px] flex items-center gap-1.5">
                          <ImageIcon className="w-4 h-4 text-[#E67E22]" />
                          <span>Customer Attached List Photo</span>
                        </p>
                        <button
                          type="button"
                          onClick={() =>
                            setPreviewPhotoModal({
                              url: latestQuotingReq.attachedPhotoUrl!,
                              requestNumber: latestQuotingReq.requestNumber,
                              customerName: latestQuotingReq.customerName,
                              district: latestQuotingReq.district,
                            })
                          }
                          className="bg-[#0f3e2e] hover:bg-[#16533f] text-white text-[11px] font-bold px-3 py-1.5 rounded-lg inline-flex items-center gap-1.5"
                        >
                          <Eye className="w-3.5 h-3.5 text-emerald-200" />
                          <span>Zoom Full Screen</span>
                        </button>
                      </div>
                      <div className="bg-white rounded-xl border border-stone-200 p-2 flex justify-center">
                        <img
                          src={latestQuotingReq.attachedPhotoUrl}
                          alt={`Handwritten list photo for ${latestQuotingReq.requestNumber}`}
                          onClick={() =>
                            setPreviewPhotoModal({
                              url: latestQuotingReq.attachedPhotoUrl!,
                              requestNumber: latestQuotingReq.requestNumber,
                              customerName: latestQuotingReq.customerName,
                              district: latestQuotingReq.district,
                            })
                          }
                          className="max-h-72 w-auto rounded-lg object-contain cursor-zoom-in"
                        />
                      </div>
                    </div>
                  )}

                  {/* Pricing Items Table */}
                  <div className="space-y-2 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-bold text-stone-800 uppercase tracking-wider">Itemize Foodstuff Prices (₦):</p>
                      <button
                        type="button"
                        onClick={() =>
                          setQuoteItems((prev) => [
                            ...prev,
                            {
                              id: `qi-new-${Date.now()}`,
                              originalRequestItemId: `manual-${Date.now()}`,
                              foodstuffName: '',
                              quantityRequested: '1 unit',
                              quantityQuoted: '1 unit',
                              unit: 'unit',
                              unitPrice: 0,
                              itemSubtotal: 0,
                              availability: 'available',
                              sourcingMarket: 'Food Basket Network',
                              staffComment: 'Transcribed from customer list',
                            },
                          ])
                        }
                        className="text-[#0f3e2e] hover:text-[#E67E22] font-bold inline-flex items-center gap-1 text-[11px]"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Add Item from Photo / List</span>
                      </button>
                    </div>
                    
                    <div className="border border-stone-200 rounded-2xl overflow-hidden divide-y divide-stone-100">
                      {quoteItems.map((item) => (
                        <div key={item.id} className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <div className="flex-1 space-y-1.5">
                            <input
                              type="text"
                              value={item.foodstuffName}
                              onChange={(e) =>
                                setQuoteItems((prev) =>
                                  prev.map((q) =>
                                    q.id === item.id ? { ...q, foodstuffName: e.target.value } : q
                                  )
                                )
                              }
                              placeholder="Foodstuff item name..."
                              className="w-full px-2.5 py-1.5 rounded-lg border border-stone-200 focus:border-[#0f3e2e] focus:outline-none font-bold text-stone-900"
                            />
                            <div className="flex items-center gap-2 text-[11px] text-stone-500">
                              <span>Qty / Measure:</span>
                              <input
                                type="text"
                                value={item.quantityQuoted}
                                onChange={(e) => {
                                  const nextQtyText = e.target.value;
                                  const qtyNum = parseFloat(nextQtyText) || 1;
                                  setQuoteItems((prev) =>
                                    prev.map((q) =>
                                      q.id === item.id
                                        ? {
                                            ...q,
                                            quantityQuoted: nextQtyText,
                                            itemSubtotal: q.unitPrice * qtyNum,
                                          }
                                        : q
                                    )
                                  );
                                }}
                                className="w-32 px-2 py-1 rounded border border-stone-200 text-stone-800 font-semibold"
                              />
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            <label className="text-stone-500 font-semibold">Unit Price (₦):</label>
                            <input
                              type="number"
                              value={item.unitPrice}
                              onChange={(e) => handleUpdateQuoteItemPrice(item.id, Number(e.target.value))}
                              className="w-24 p-1.5 border border-stone-300 rounded-lg text-right font-bold text-stone-900"
                            />
                            <span className="font-black text-sm text-[#0f3e2e] min-w-[70px] text-right num">
                              ₦{item.itemSubtotal.toLocaleString()}
                            </span>
                            {quoteItems.length > 1 && (
                              <button
                                type="button"
                                onClick={() => setQuoteItems((prev) => prev.filter((q) => q.id !== item.id))}
                                className="p-1 text-stone-400 hover:text-rose-600"
                                title="Remove line item"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Delivery Fee & Staff Note */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs pt-2">
                    <div>
                      <label className="block text-stone-700 font-bold mb-1">
                        Abuja Delivery Fee for {activeRequestForQuoting.district} (₦):
                      </label>
                      <input
                        type="number"
                        value={quoteDeliveryFee}
                        onChange={(e) => setQuoteDeliveryFee(Number(e.target.value))}
                        className="w-full p-2.5 rounded-xl border border-stone-300 font-bold text-stone-900"
                      />
                    </div>

                    <div>
                      <label className="block text-stone-700 font-bold mb-1">
                        Total Payable by Customer:
                      </label>
                      <div className="p-2.5 bg-emerald-50 rounded-xl border border-emerald-200 text-base font-black text-[#0f3e2e]">
                        ₦{(quoteItems.reduce((acc, i) => acc + i.itemSubtotal, 0) + quoteDeliveryFee).toLocaleString()}
                      </div>
                    </div>

                    <div className="sm:col-span-2">
                      <label className="block text-stone-700 font-bold mb-1">Staff Sourcing Note for Customer:</label>
                      <input
                        type="text"
                        value={quoteStaffNote}
                        onChange={(e) => setQuoteStaffNote(e.target.value)}
                        className="w-full p-2.5 rounded-xl border border-stone-300"
                      />
                    </div>
                  </div>

                  </div>

                  {/* Sticky Footer Send Button */}
                  <div className="shrink-0 px-5 sm:px-7 py-4 border-t border-stone-200 bg-[#FAF8F4] flex justify-end gap-3">
                    <button
                      type="button"
                      onClick={() => setActiveRequestForQuoting(null)}
                      className="px-4 py-2.5 rounded-xl text-xs font-semibold text-stone-600 hover:bg-stone-200/60"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={handleSendQuotationToCustomer}
                      className="bg-[#0f3e2e] hover:bg-[#16533f] text-white text-xs font-bold px-6 py-2.5 rounded-xl shadow-md flex items-center gap-2"
                    >
                      <Send className="w-4 h-4 text-emerald-300" />
                      <span>Issue &amp; Send Quotation to Customer</span>
                    </button>
                  </div>

                </div>
              </div>
            )}
          </div>
        )}

        {/* SECTION 4: DELIVERY & DISPATCH MANAGEMENT */}
        {activeSection === 'delivery' && (
          <div className="space-y-6">
            <div className="bg-white rounded-xl border border-stone-200 p-6 space-y-4">
              <div>
                <h2 className="text-lg font-bold text-stone-900">Delivery & Rider Dispatch Network</h2>
                <p className="text-xs text-stone-500">
                  Track delivery fees collected vs rider dispatch costs, coordinate 3rd-party riders, and monitor active drops across Abuja.
                </p>
              </div>

              {/* Mobile Field Rider Cards (1-Tap Call, Dispatch & PIN Delivery Verification) */}
              <div className="md:hidden space-y-3 text-xs">
                {orders.map((o) => {
                  const isDelivered = o.orderStatus === 'delivered';
                  const rider = o.assignedRider;
                  return (
                    <div key={o.id} className="rounded-xl border border-stone-200 bg-white p-3.5 space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="font-mono font-bold text-stone-900">{o.orderNumber}</p>
                          <p className="font-semibold text-[#0f3e2e]">📍 {o.customer.district}</p>
                          <p className="text-[11px] text-stone-600">{o.customer.name} &middot; {o.customer.address}</p>
                        </div>
                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase shrink-0 ${
                          isDelivered
                            ? 'bg-emerald-100 text-emerald-900'
                            : o.orderStatus === 'out_for_delivery'
                            ? 'bg-blue-100 text-blue-900'
                            : 'bg-amber-100 text-amber-900'
                        }`}>
                          {o.orderStatus.replace(/_/g, ' ')}
                        </span>
                      </div>

                      <p className="text-[11px] text-stone-500">
                        {rider ? `Rider: ${rider.name} (${rider.phone})` : 'No rider assigned yet'}
                      </p>

                      <div className="flex flex-wrap gap-2">
                        <a
                          href={`tel:${o.customer.phone}`}
                          className="flex-1 bg-stone-100 text-stone-800 font-bold py-2 px-3 rounded-lg text-[11px] text-center inline-flex items-center justify-center gap-1"
                        >
                          <Phone className="w-3 h-3 text-[#0f3e2e]" />
                          <span>Call Buyer</span>
                        </a>
                        {(() => {
                          const waHref = getCustomerWhatsAppHref(o.customer.phone, buildOrderWhatsAppMessage(o));
                          return waHref ? (
                            <a
                              href={waHref}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="flex-1 bg-[#EBF4EE] text-[#0f3e2e] border border-emerald-200 font-bold py-2 px-3 rounded-lg text-[11px] text-center inline-flex items-center justify-center gap-1"
                            >
                              <MessageCircle className="w-3 h-3 text-[#0f3e2e]" />
                              <span>WhatsApp PIN</span>
                            </a>
                          ) : null;
                        })()}
                        <button
                          type="button"
                          onClick={() => openRiderAndSourcingModal(o)}
                          className="flex-1 bg-[#0f3e2e] text-white font-bold py-2 px-3 rounded-lg text-[11px]"
                        >
                          {rider ? 'Edit Rider' : 'Assign Rider'}
                        </button>
                        {o.orderStatus === 'out_for_delivery' && (
                          <button
                            type="button"
                            onClick={() => openDeliveryPinModal(o)}
                            className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-2.5 rounded-lg text-xs"
                          >
                            Verify 4-Digit PIN &amp; Mark Delivered
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Desktop Delivery Table */}
              <div className="hidden md:block border border-stone-200 rounded-2xl overflow-x-auto text-xs">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-stone-100 text-stone-700 font-bold border-b border-stone-200">
                      <th className="p-3">Order</th>
                      <th className="p-3">Customer Destination</th>
                      <th className="p-3">Customer Fee / Rider Payout</th>
                      <th className="p-3">Assigned Dispatch Rider</th>
                      <th className="p-3">Dispatch Status</th>
                      <th className="p-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100">
                    {orders.map((o) => {
                      const isDelivered = o.orderStatus === 'delivered';
                      const rider = o.assignedRider;
                      const riderPaid = o.sourcing?.riderDeliveryFeePaid || o.deliveryFee;

                      return (
                        <tr key={o.id} className="hover:bg-stone-50">
                          <td className="p-3 font-mono font-bold text-stone-900">{o.orderNumber}</td>
                          <td className="p-3">
                            <span className="font-semibold text-emerald-900">📍 {o.customer.district}</span>
                            <p className="text-[11px] text-stone-600 line-clamp-1">{o.customer.address}</p>
                            {o.customer.landmark && (
                              <p className="text-[10px] text-stone-400">Landmark: {o.customer.landmark}</p>
                            )}
                          </td>
                          <td className="p-3">
                            <span className="font-bold text-stone-900">₦{o.deliveryFee.toLocaleString()}</span>
                            <span className="text-[11px] text-stone-500 block">
                              Rider gets: ₦{riderPaid.toLocaleString()}
                            </span>
                            <span className="text-[10px] text-emerald-700 font-medium">
                              Net delivery spread: ₦{(o.deliveryFee - riderPaid).toLocaleString()}
                            </span>
                          </td>
                          <td className="p-3">
                            {rider ? (
                              <div className="space-y-0.5">
                                <p className="font-bold text-stone-900">{rider.name}</p>
                                <p className="text-[11px] text-stone-500 font-mono">{rider.phone}</p>
                                <div className="flex flex-wrap gap-1 pt-0.5">
                                  {rider.vehicleType && (
                                    <span className="text-[10px] bg-emerald-50 text-emerald-900 border border-emerald-200 px-1.5 py-0.5 rounded font-semibold">
                                      {rider.vehicleType}
                                    </span>
                                  )}
                                  {rider.vehiclePlate && (
                                    <span className="text-[10px] bg-stone-100 px-1.5 py-0.5 rounded text-stone-700 font-mono">
                                      {rider.vehiclePlate}
                                    </span>
                                  )}
                                  {rider.eta && (
                                    <span className="text-[10px] bg-amber-50 text-amber-900 px-1.5 py-0.5 rounded font-semibold">
                                      ETA: {rider.eta}
                                    </span>
                                  )}
                                </div>
                                {rider.dispatchNote && (
                                  <p className="text-[10px] text-stone-500 italic line-clamp-1 pt-0.5">
                                    “{rider.dispatchNote}”
                                  </p>
                                )}
                              </div>
                            ) : (
                              <span className="text-stone-400 italic">No rider assigned yet</span>
                            )}
                          </td>
                          <td className="p-3">
                            <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                              isDelivered
                                ? 'bg-emerald-100 text-emerald-900'
                                : o.orderStatus === 'out_for_delivery'
                                ? 'bg-blue-100 text-blue-900'
                                : 'bg-amber-100 text-amber-900'
                            }`}>
                              {o.orderStatus.replace(/_/g, ' ')}
                            </span>
                          </td>
                          <td className="p-3 text-right">
                            <div className="flex flex-wrap justify-end gap-1.5">
                              {(() => {
                                const waHref = getCustomerWhatsAppHref(o.customer.phone, buildOrderWhatsAppMessage(o));
                                return waHref ? (
                                  <a
                                    href={waHref}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="bg-[#EBF4EE] hover:bg-[#dceee2] text-[#0f3e2e] border border-emerald-200 px-2.5 py-1.5 rounded-lg text-[11px] font-bold inline-flex items-center gap-1"
                                    title="Send Rider & 4-Digit Delivery PIN via WhatsApp"
                                  >
                                    <MessageCircle className="w-3 h-3" />
                                    <span>WhatsApp</span>
                                  </a>
                                ) : null;
                              })()}
                              <button
                                onClick={() => openRiderAndSourcingModal(o)}
                                className="bg-[#0f3e2e] text-white px-3 py-1.5 rounded-lg text-xs font-bold hover:bg-[#16533f]"
                              >
                                {rider ? 'Edit Rider' : 'Assign Rider'}
                              </button>
                              {rider && o.orderStatus !== 'out_for_delivery' && !isDelivered && (
                                <button
                                  onClick={() =>
                                    updateOrderStatus(
                                      o.id,
                                      'out_for_delivery',
                                      `Rider ${rider.name} (${rider.phone}) departed hub with order — ETA: ${rider.eta || '35-45 mins'}`
                                    )
                                  }
                                  className="bg-blue-600 text-white px-2.5 py-1.5 rounded-lg text-[11px] font-bold hover:bg-blue-700"
                                >
                                  Dispatch Now
                                </button>
                              )}
                              {o.orderStatus === 'out_for_delivery' && (
                                <button
                                  onClick={() => openDeliveryPinModal(o)}
                                  className="bg-emerald-600 text-white px-2.5 py-1.5 rounded-lg text-[11px] font-bold hover:bg-emerald-700"
                                >
                                  Verify PIN &amp; Deliver
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* SECTION 5: CATALOGUE, IMAGES, FOODSTUFFS & CATEGORIES */}
        {activeSection === 'products' && (
          <div className="space-y-6">
            <div className="bg-white rounded-xl border border-stone-200 p-6 space-y-5">
              {/* Header + Sub-tabs + Primary CTA */}
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-stone-200 pb-4">
                <div>
                  <h2 className="text-lg font-bold text-stone-900">Catalogue, Images &amp; Categories</h2>
                  <p className="text-xs text-stone-500">
                    Upload or change foodstuff &amp; category photos, edit descriptions, manage measurement units &amp; prices, or create new categories.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    onClick={openAddCategoryModal}
                    className="bg-amber-100 hover:bg-amber-200 text-amber-950 border border-amber-300 text-xs font-bold px-3.5 py-2.5 rounded-xl flex items-center gap-1.5"
                  >
                    <FolderPlus className="w-4 h-4 text-[#0f3e2e]" />
                    <span>Add Category</span>
                  </button>
                  <button
                    onClick={openAddFoodModal}
                    className="bg-[#0f3e2e] hover:bg-[#16533f] text-white text-xs font-bold px-4 py-2.5 rounded-xl flex items-center gap-1.5 shadow-xs"
                  >
                    <Plus className="w-4 h-4 text-emerald-300" />
                    <span>Add New Foodstuff</span>
                  </button>
                </div>
              </div>

              {/* Sub-Tab Selector */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex gap-2 text-xs font-bold">
                  <button
                    onClick={() => setCatalogueSubTab('products')}
                    className={`px-3.5 py-2 rounded-xl transition-all ${
                      catalogueSubTab === 'products'
                        ? 'bg-[#0f3e2e] text-white'
                        : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
                    }`}
                  >
                    Foodstuffs &amp; Prices ({products.length})
                  </button>
                  <button
                    onClick={() => setCatalogueSubTab('categories')}
                    className={`px-3.5 py-2 rounded-xl transition-all ${
                      catalogueSubTab === 'categories'
                        ? 'bg-[#0f3e2e] text-white'
                        : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
                    }`}
                  >
                    Categories ({categories.length})
                  </button>
                </div>

                {(() => {
                  const stockPhotoCount = products.filter((p) =>
                    (p.image || '').includes('images.unsplash.com')
                  ).length;
                  const realPhotoCount = products.length - stockPhotoCount;
                  return (
                    <div
                      className={`text-[11px] font-semibold px-3 py-1.5 rounded-lg border flex items-center gap-1.5 ${
                        stockPhotoCount === 0
                          ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                          : 'bg-amber-50 border-amber-200 text-amber-900'
                      }`}
                      title="Upload your own Abuja foodstuff photos via Edit to replace starter stock imagery"
                    >
                      <ImageIcon className="w-3.5 h-3.5 shrink-0" />
                      <span>
                        {stockPhotoCount === 0
                          ? `All ${realPhotoCount} catalog photos are custom uploads`
                          : `${realPhotoCount}/${products.length} real photos · ${stockPhotoCount} starter stock images`}
                      </span>
                    </div>
                  );
                })()}
              </div>

              {catalogTabError && (
                <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-start justify-between gap-3">
                  <div className="flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-bold">Could not publish update to Supabase</p>
                      <p className="mt-0.5 text-rose-700">{catalogTabError}</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setCatalogTabError(null)}
                    className="p-1 text-rose-500 hover:text-rose-800"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              )}

              {/* SUB-TAB 1: FOODSTUFFS LIST */}
              {catalogueSubTab === 'products' && (
                <div className="space-y-4">
                  {/* Search & Filter Bar */}
                  <div className="flex flex-col sm:flex-row gap-3 text-xs">
                    <div className="relative flex-1">
                      <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={catalogueSearch}
                        onChange={(e) => setCatalogueSearch(e.target.value)}
                        placeholder="Search foodstuffs by name, local name, or description..."
                        className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-stone-300 focus:ring-2 focus:ring-[#0f3e2e] focus:outline-none"
                      />
                    </div>
                    <select
                      value={catalogueCategoryFilter}
                      onChange={(e) => setCatalogueCategoryFilter(e.target.value)}
                      className="sm:w-56 p-2.5 rounded-xl border border-stone-300 bg-white font-medium text-stone-700"
                    >
                      <option value="all">All Categories ({categories.length})</option>
                      {categories.map((cat) => (
                        <option key={cat.id} value={cat.id}>
                          {cat.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Products Table */}
                  <div className="border border-stone-200 rounded-2xl overflow-x-auto">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className="bg-stone-100 text-stone-700 font-bold border-b border-stone-200">
                          <th className="p-3">Foodstuff &amp; Image</th>
                          <th className="p-3">Measurement Variants &amp; Prices</th>
                          <th className="p-3">Availability</th>
                          <th className="p-3">Updated</th>
                          <th className="p-3 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-stone-100">
                        {filteredAdminProducts.length === 0 ? (
                          <tr>
                            <td colSpan={5} className="p-8 text-center text-stone-400">
                              No foodstuffs match your search.
                            </td>
                          </tr>
                        ) : (
                          filteredAdminProducts.map((p) => {
                            const matchedCat = categories.find((c) => c.id === p.category || c.slug === p.category);
                            return (
                              <tr key={p.id} className="hover:bg-stone-50 transition-colors">
                                <td className="p-3">
                                  <div className="flex items-center gap-3">
                                    <button
                                      type="button"
                                      onClick={() => openEditFoodModal(p)}
                                      className="relative group shrink-0 rounded-xl overflow-hidden border border-stone-200"
                                      title="Click to change image or edit foodstuff"
                                    >
                                      <img
                                        src={p.image}
                                        alt={p.name}
                                        className="w-12 h-12 object-cover bg-stone-100"
                                      />
                                      <span className="absolute inset-0 bg-black/45 text-white opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                                        <ImageIcon className="w-4 h-4" />
                                      </span>
                                    </button>
                                    <div>
                                      <div className="flex flex-wrap items-center gap-1.5">
                                        <p className="font-bold text-stone-900">{p.name}</p>
                                        {p.isPopular && (
                                          <span className="inline-flex items-center gap-0.5 text-[9px] font-bold uppercase px-1.5 py-0.5 rounded bg-amber-100 text-amber-900">
                                            <Star className="w-2.5 h-2.5 fill-amber-500 text-amber-500" />
                                            Popular
                                          </span>
                                        )}
                                      </div>
                                      {p.localName && (
                                        <p className="text-[10px] text-[#E67E22] font-semibold">{p.localName}</p>
                                      )}
                                      <p className="text-[10px] text-stone-500">
                                        {matchedCat ? matchedCat.name : p.category.replace(/-/g, ' ')}
                                      </p>
                                    </div>
                                  </div>
                                </td>
                                <td className="p-3">
                                  <div className="space-y-1">
                                    {p.variants.map((v) => (
                                      <div key={v.id} className="text-[11px]">
                                        <span className="font-semibold text-stone-800">{v.name}: </span>
                                        <span className="font-bold text-[#0f3e2e]">₦{v.price.toLocaleString()}</span>
                                      </div>
                                    ))}
                                  </div>
                                </td>
                                <td className="p-3">
                                  <button
                                    onClick={async () => {
                                      setCatalogTabError(null);
                                      const res = await updateProduct({ ...p, inStock: !p.inStock });
                                      if (!res.ok) {
                                        setCatalogTabError(res.error || 'Failed to update stock status');
                                      }
                                    }}
                                    className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                                      p.inStock
                                        ? 'bg-emerald-100 text-emerald-900'
                                        : 'bg-rose-100 text-rose-900'
                                    }`}
                                    title="Click to toggle stock availability"
                                  >
                                    {p.inStock ? 'Available' : 'Unavailable'}
                                  </button>
                                </td>
                                <td className="p-3 text-[11px] text-stone-500">
                                  {new Date(p.lastPriceUpdated).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                  <span className="block text-[10px] text-stone-400">
                                    {new Date(p.lastPriceUpdated).toLocaleDateString()}
                                  </span>
                                </td>
                                <td className="p-3 text-right">
                                  <div className="flex justify-end gap-1.5">
                                    <button
                                      onClick={() => openEditFoodModal(p)}
                                      className="bg-[#0f3e2e] hover:bg-[#16533f] text-white px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1"
                                    >
                                      <Edit3 className="w-3.5 h-3.5 text-emerald-300" />
                                      <span>Edit Food</span>
                                    </button>
                                    <button
                                      onClick={async () => {
                                        if (window.confirm(`Delete "${p.name}" permanently from the storefront?`)) {
                                          setCatalogTabError(null);
                                          const res = await deleteProduct(p.id);
                                          if (!res.ok) {
                                            setCatalogTabError(res.error || 'Failed to delete foodstuff');
                                          }
                                        }
                                      }}
                                      className="bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 p-1.5 rounded-lg"
                                      title="Delete foodstuff"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            );
                          })
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* SUB-TAB 2: CATEGORIES MANAGER */}
              {catalogueSubTab === 'categories' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {categories.map((cat) => {
                    const count = products.filter((p) => p.category === cat.id || p.category === cat.slug).length;
                    return (
                      <div
                        key={cat.id}
                        className="rounded-2xl border border-stone-200 overflow-hidden bg-[#FCFAF6] flex flex-col justify-between shadow-xs"
                      >
                        <div>
                          <div className="relative h-36 bg-stone-200 overflow-hidden">
                            <img
                              src={cat.image}
                              alt={cat.name}
                              className="w-full h-full object-cover"
                            />
                            <span className="absolute top-2.5 right-2.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-black/60 text-white backdrop-blur-sm">
                              {count} {count === 1 ? 'foodstuff' : 'foodstuffs'}
                            </span>
                          </div>
                          <div className="p-4 space-y-1">
                            <h3 className="font-bold text-sm text-stone-900">{cat.name}</h3>
                            <p className="text-[10px] font-mono text-stone-400">/{cat.slug}</p>
                            <p className="text-xs text-stone-600 line-clamp-2 pt-1">{cat.description}</p>
                          </div>
                        </div>

                        <div className="p-3 bg-white border-t border-stone-200 flex items-center justify-between gap-2">
                          <button
                            onClick={() => openEditCategoryModal(cat)}
                            className="flex-1 bg-[#0f3e2e] hover:bg-[#16533f] text-white text-xs font-bold py-2 px-3 rounded-xl inline-flex items-center justify-center gap-1.5"
                          >
                            <Edit3 className="w-3.5 h-3.5 text-emerald-300" />
                            <span>Edit / Change Image</span>
                          </button>
                          <button
                            onClick={async () => {
                              if (
                                window.confirm(
                                  `Delete category "${cat.name}"? (${count} linked products will remain in catalogue.)`
                                )
                              ) {
                                setCatalogTabError(null);
                                const res = await deleteCategory(cat.id);
                                if (!res.ok) {
                                  setCatalogTabError(res.error || 'Failed to delete category');
                                }
                              }
                            }}
                            className="bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 p-2 rounded-xl"
                            title="Delete category"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* UNIFIED FOODSTUFF EDITOR MODAL (Add New OR Edit Name, Image, Category, Description, Units & Prices) */}
            {foodEditorMode && foodDraft && (
              <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5">
                <div className="bg-white rounded-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto p-5 sm:p-7 space-y-5 border border-stone-200 shadow-2xl text-xs">
                  <div className="flex items-center justify-between pb-3 border-b border-stone-200">
                    <div>
                      <h3 className="font-bold text-stone-900 text-base">
                        {foodEditorMode === 'edit' ? `Edit Foodstuff: ${foodDraft.name}` : 'Add New Foodstuff to Storefront'}
                      </h3>
                      <p className="text-stone-500 mt-0.5">
                        Changes sync automatically to your live Abuja storefront.
                      </p>
                    </div>
                    <button
                      onClick={() => {
                        setFoodEditorMode(null);
                        setFoodDraft(null);
                      }}
                      className="p-1.5 rounded-full hover:bg-stone-100"
                    >
                      <X className="w-5 h-5 text-stone-500" />
                    </button>
                  </div>

                  {/* 1. Foodstuff Image Uploader + URL */}
                  <div className="p-4 rounded-2xl bg-[#FAF8F5] border border-stone-200 flex flex-col sm:flex-row items-start sm:items-center gap-4">
                    <div className="w-24 h-24 rounded-2xl overflow-hidden bg-stone-200 border border-stone-300 shrink-0">
                      <img
                        src={foodDraft.image}
                        alt={foodDraft.name || 'Preview'}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="flex-1 space-y-2.5 w-full">
                      <div className="flex flex-wrap items-center gap-2">
                        <label className="bg-[#0f3e2e] hover:bg-[#16533f] text-white font-bold px-3.5 py-2 rounded-xl cursor-pointer inline-flex items-center gap-1.5 shadow-xs">
                          <Upload className="w-3.5 h-3.5 text-emerald-300" />
                          <span>{isUploadingImage ? 'Processing Photo...' : 'Upload Photo from Device'}</span>
                          <input
                            type="file"
                            accept="image/jpeg,image/png,image/webp"
                            disabled={isUploadingImage}
                            onChange={(e) => handleFoodImageUpload(e.target.files?.[0])}
                            className="hidden"
                          />
                        </label>
                        <span className="text-[10px] text-stone-500">Auto-compressed for fast loading</span>
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold uppercase text-stone-500 mb-1">
                          Or Paste Image URL:
                        </label>
                        <input
                          type="url"
                          value={foodDraft.image.startsWith('data:') ? '' : foodDraft.image}
                          onChange={(e) => setFoodDraft({ ...foodDraft, image: e.target.value })}
                          placeholder={foodDraft.image.startsWith('data:') ? 'Custom uploaded photo active (paste URL to replace)' : 'https://...'}
                          className="w-full p-2 rounded-xl border border-stone-300 bg-white text-xs"
                        />
                      </div>
                    </div>
                  </div>

                  {/* 2. Foodstuff Core Details */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-stone-700 font-semibold mb-1">Foodstuff Name *</label>
                      <input
                        type="text"
                        value={foodDraft.name}
                        onChange={(e) => setFoodDraft({ ...foodDraft, name: e.target.value })}
                        placeholder="e.g. Benue Sweet White Yam"
                        className="w-full p-2.5 rounded-xl border border-stone-300 focus:ring-2 focus:ring-[#0f3e2e] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-stone-700 font-semibold mb-1">Local / Market Name (Optional)</label>
                      <input
                        type="text"
                        value={foodDraft.localName || ''}
                        onChange={(e) => setFoodDraft({ ...foodDraft, localName: e.target.value })}
                        placeholder="e.g. Ji Gwari, Ata Rodo, Ewa Oloyin"
                        className="w-full p-2.5 rounded-xl border border-stone-300 focus:ring-2 focus:ring-[#0f3e2e] focus:outline-none"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-stone-700 font-semibold mb-1">Category *</label>
                      <select
                        value={foodDraft.category}
                        onChange={(e) => setFoodDraft({ ...foodDraft, category: e.target.value })}
                        className="w-full p-2.5 rounded-xl border border-stone-300 bg-white font-medium"
                      >
                        {categories.map((cat) => (
                          <option key={cat.id} value={cat.id}>
                            {cat.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-stone-700 font-semibold mb-1">Description *</label>
                      <textarea
                        rows={2}
                        value={foodDraft.description}
                        onChange={(e) => setFoodDraft({ ...foodDraft, description: e.target.value })}
                        placeholder="Describe freshness, quality, and ideal dishes..."
                        className="w-full p-2.5 rounded-xl border border-stone-300"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-stone-700 font-semibold mb-1">Storage Advice (Optional)</label>
                      <input
                        type="text"
                        value={foodDraft.storageTips || ''}
                        onChange={(e) => setFoodDraft({ ...foodDraft, storageTips: e.target.value })}
                        placeholder="e.g. Store in a cool, dry ventilated basket"
                        className="w-full p-2.5 rounded-xl border border-stone-300"
                      />
                    </div>
                  </div>

                  {/* Toggles */}
                  <div className="flex flex-wrap gap-4 pt-1">
                    <label className="flex items-center gap-2 cursor-pointer font-semibold text-stone-700">
                      <input
                        type="checkbox"
                        checked={foodDraft.inStock}
                        onChange={(e) => setFoodDraft({ ...foodDraft, inStock: e.target.checked })}
                        className="w-4 h-4 accent-[#0f3e2e]"
                      />
                      <span>In Stock (Available to order)</span>
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer font-semibold text-stone-700">
                      <input
                        type="checkbox"
                        checked={Boolean(foodDraft.isPopular)}
                        onChange={(e) => setFoodDraft({ ...foodDraft, isPopular: e.target.checked })}
                        className="w-4 h-4 accent-[#E67E22]"
                      />
                      <span>Feature in Popular Products on Homepage</span>
                    </label>
                  </div>

                  {/* 3. Measurement Units & Pricing Variants */}
                  <div className="space-y-2.5 pt-3 border-t border-stone-200">
                    <div className="flex items-center justify-between">
                      <p className="font-bold text-stone-800 uppercase tracking-wider">
                        Measurement Units &amp; Selling Prices (₦)
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          const newVar: ProductVariant = {
                            id: `v-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
                            name: '',
                            unit: 'paint bucket',
                            unitAmount: 1,
                            price: 0,
                            marketPurchaseEstCost: 0,
                            inStock: true,
                          };
                          setFoodDraft({ ...foodDraft, variants: [...foodDraft.variants, newVar] });
                        }}
                        className="bg-emerald-50 hover:bg-emerald-100 text-[#0f3e2e] border border-emerald-300 px-3 py-1.5 rounded-lg font-bold inline-flex items-center gap-1"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Add Unit / Size</span>
                      </button>
                    </div>

                    <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                      {foodDraft.variants.map((v, idx) => (
                        <div
                          key={v.id}
                          className="p-3 rounded-xl bg-stone-50 border border-stone-200 grid grid-cols-1 sm:grid-cols-12 gap-2 items-center"
                        >
                          <div className="sm:col-span-4">
                            <label className="block text-[10px] text-stone-500 font-semibold mb-0.5">Package Label *</label>
                            <input
                              type="text"
                              value={v.name}
                              onChange={(e) => {
                                const updated = [...foodDraft.variants];
                                updated[idx] = { ...v, name: e.target.value };
                                setFoodDraft({ ...foodDraft, variants: updated });
                              }}
                              placeholder="e.g. 1 Paint Bucket"
                              className="w-full p-2 rounded-lg border border-stone-300 bg-white font-semibold"
                            />
                          </div>
                          <div className="sm:col-span-3">
                            <label className="block text-[10px] text-stone-500 font-semibold mb-0.5">Unit Type</label>
                            <select
                              value={v.unit}
                              onChange={(e) => {
                                const updated = [...foodDraft.variants];
                                updated[idx] = { ...v, unit: e.target.value as MeasurementUnit };
                                setFoodDraft({ ...foodDraft, variants: updated });
                              }}
                              className="w-full p-2 rounded-lg border border-stone-300 bg-white"
                            >
                              {MEASUREMENT_UNITS.map((u) => (
                                <option key={u} value={u}>
                                  {u}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div className="sm:col-span-2">
                            <label className="block text-[10px] text-stone-500 font-semibold mb-0.5">Price (₦) *</label>
                            <input
                              type="number"
                              value={v.price}
                              onChange={(e) => {
                                const updated = [...foodDraft.variants];
                                updated[idx] = { ...v, price: Number(e.target.value) };
                                setFoodDraft({ ...foodDraft, variants: updated });
                              }}
                              className="w-full p-2 rounded-lg border border-stone-300 bg-white font-bold text-[#0f3e2e]"
                            />
                          </div>
                          <div className="sm:col-span-2">
                            <label className="block text-[10px] text-stone-500 font-semibold mb-0.5">Est. Cost (₦)</label>
                            <input
                              type="number"
                              value={v.marketPurchaseEstCost || 0}
                              onChange={(e) => {
                                const updated = [...foodDraft.variants];
                                updated[idx] = { ...v, marketPurchaseEstCost: Number(e.target.value) };
                                setFoodDraft({ ...foodDraft, variants: updated });
                              }}
                              className="w-full p-2 rounded-lg border border-stone-300 bg-white"
                            />
                          </div>
                          <div className="sm:col-span-1 flex justify-end sm:pt-4">
                            {foodDraft.variants.length > 1 && (
                              <button
                                type="button"
                                onClick={() =>
                                  setFoodDraft({
                                    ...foodDraft,
                                    variants: foodDraft.variants.filter((item) => item.id !== v.id),
                                  })
                                }
                                className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50"
                                title="Remove unit"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Save Error Alert */}
                  {catalogModalError && (
                    <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-start gap-2.5">
                      <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                      <div>
                        <p className="font-bold">Changes were NOT published to Supabase</p>
                        <p className="mt-0.5 text-rose-700 leading-relaxed">{catalogModalError}</p>
                      </div>
                    </div>
                  )}

                  {/* Save / Cancel */}
                  <div className="pt-3 border-t border-stone-200 flex justify-end gap-2">
                    <button
                      type="button"
                      disabled={isSavingCatalog}
                      onClick={() => {
                        setFoodEditorMode(null);
                        setFoodDraft(null);
                        setCatalogModalError(null);
                      }}
                      className="px-4 py-2.5 rounded-xl font-semibold text-stone-600 hover:bg-stone-100 disabled:opacity-50"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      disabled={isUploadingImage || isSavingCatalog}
                      onClick={async () => {
                        if (!foodDraft.name.trim()) {
                          setCatalogModalError('Please enter a foodstuff name.');
                          return;
                        }
                        const cleanVariants = foodDraft.variants.filter(
                          (v) => v.name.trim() && v.price > 0
                        );
                        if (cleanVariants.length === 0) {
                          setCatalogModalError('Please add at least one measurement unit with a price above ₦0.');
                          return;
                        }

                        const payload: Product = {
                          ...foodDraft,
                          name: foodDraft.name.trim(),
                          localName: foodDraft.localName?.trim() || undefined,
                          description: foodDraft.description.trim() || 'Fresh Abuja market foodstuff.',
                          storageTips: foodDraft.storageTips?.trim() || undefined,
                          sourcingOrigin: foodDraft.sourcingOrigin?.trim() || undefined,
                          image:
                            foodDraft.image.trim() ||
                            'https://images.unsplash.com/photo-1540420773420-3366772f4999?auto=format&fit=crop&w=800&q=80',
                          variants: cleanVariants,
                          lastPriceUpdated: new Date().toISOString(),
                        };

                        setIsSavingCatalog(true);
                        setCatalogModalError(null);
                        let res: { ok: boolean; error?: string };
                        if (foodEditorMode === 'edit') {
                          res = await updateProduct(payload);
                        } else {
                          const { id: _id, lastPriceUpdated: _ts, ...newProd } = payload;
                          res = await addProduct(newProd);
                        }
                        setIsSavingCatalog(false);

                        if (res.ok) {
                          setFoodEditorMode(null);
                          setFoodDraft(null);
                          setCatalogModalError(null);
                        } else {
                          setCatalogModalError(
                            res.error || 'Could not save changes to Supabase. Check your admin login & RLS policies.'
                          );
                        }
                      }}
                      className="bg-[#0f3e2e] hover:bg-[#16533f] text-white font-bold px-6 py-2.5 rounded-xl shadow-md disabled:opacity-50"
                    >
                      {isSavingCatalog
                        ? 'Publishing Live...'
                        : foodEditorMode === 'edit'
                        ? 'Save Foodstuff Changes'
                        : 'Publish to Storefront'}
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* CATEGORY EDITOR MODAL (Add New Category OR Edit Name, Description & Cover Image) */}
            {categoryEditorMode && categoryDraft && (
              <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5">
                <div className="bg-white rounded-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto p-5 sm:p-7 space-y-5 border border-stone-200 shadow-2xl text-xs">
                  <div className="flex items-center justify-between pb-3 border-b border-stone-200">
                    <div>
                      <h3 className="font-bold text-stone-900 text-base">
                        {categoryEditorMode === 'edit' ? `Edit Category: ${categoryDraft.name}` : 'Add New Foodstuff Category'}
                      </h3>
                      <p className="text-stone-500 mt-0.5">
                        Appears immediately in Shop by Category and storefront filters.
                      </p>
                    </div>
                    <button
                      onClick={() => {
                        setCategoryEditorMode(null);
                        setCategoryDraft(null);
                      }}
                      className="p-1.5 rounded-full hover:bg-stone-100"
                    >
                      <X className="w-5 h-5 text-stone-500" />
                    </button>
                  </div>

                  {/* Category Image Preview & Uploader */}
                  <div className="p-4 rounded-2xl bg-[#FAF8F5] border border-stone-200 flex flex-col sm:flex-row items-start sm:items-center gap-4">
                    <div className="w-24 h-20 rounded-xl overflow-hidden bg-stone-200 border border-stone-300 shrink-0">
                      <img
                        src={categoryDraft.image}
                        alt={categoryDraft.name || 'Category preview'}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="flex-1 space-y-2 w-full">
                      <label className="bg-[#0f3e2e] hover:bg-[#16533f] text-white font-bold px-3.5 py-2 rounded-xl cursor-pointer inline-flex items-center gap-1.5 shadow-xs">
                        <Upload className="w-3.5 h-3.5 text-emerald-300" />
                        <span>{isUploadingImage ? 'Processing...' : 'Upload Category Image'}</span>
                        <input
                          type="file"
                          accept="image/*"
                          disabled={isUploadingImage}
                          onChange={(e) => handleCategoryImageUpload(e.target.files?.[0])}
                          className="hidden"
                        />
                      </label>
                      <input
                        type="url"
                        value={categoryDraft.image.startsWith('data:') ? '' : categoryDraft.image}
                        onChange={(e) => setCategoryDraft({ ...categoryDraft, image: e.target.value })}
                        placeholder={categoryDraft.image.startsWith('data:') ? 'Uploaded image active (paste URL to replace)' : 'Or paste image URL (https://...)'}
                        className="w-full p-2 rounded-xl border border-stone-300 bg-white text-xs"
                      />
                    </div>
                  </div>

                  <div className="space-y-3">
                    <div>
                      <label className="block text-stone-700 font-semibold mb-1">Category Name *</label>
                      <input
                        type="text"
                        value={categoryDraft.name}
                        onChange={(e) => setCategoryDraft({ ...categoryDraft, name: e.target.value })}
                        placeholder="e.g. Spices, Herbs & Soup Thickeners"
                        className="w-full p-2.5 rounded-xl border border-stone-300 focus:ring-2 focus:ring-[#0f3e2e] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-stone-700 font-semibold mb-1">Description</label>
                      <textarea
                        rows={2}
                        value={categoryDraft.description}
                        onChange={(e) => setCategoryDraft({ ...categoryDraft, description: e.target.value })}
                        placeholder="Short description shown on the homepage category card..."
                        className="w-full p-2.5 rounded-xl border border-stone-300"
                      />
                    </div>
                  </div>

                  {catalogModalError && (
                    <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-start gap-2.5">
                      <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                      <div>
                        <p className="font-bold">Category was NOT saved to Supabase</p>
                        <p className="mt-0.5 text-rose-700 leading-relaxed">{catalogModalError}</p>
                      </div>
                    </div>
                  )}

                  <div className="pt-3 border-t border-stone-200 flex justify-end gap-2">
                    <button
                      type="button"
                      disabled={isSavingCatalog}
                      onClick={() => {
                        setCategoryEditorMode(null);
                        setCategoryDraft(null);
                        setCatalogModalError(null);
                      }}
                      className="px-4 py-2.5 rounded-xl font-semibold text-stone-600 hover:bg-stone-100 disabled:opacity-50"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      disabled={isUploadingImage || isSavingCatalog}
                      onClick={async () => {
                        if (!categoryDraft.name.trim()) {
                          setCatalogModalError('Please enter a category name.');
                          return;
                        }
                        const safeImage =
                          categoryDraft.image.trim() ||
                          'https://images.unsplash.com/photo-1540420773420-3366772f4999?auto=format&fit=crop&w=800&q=80';

                        setIsSavingCatalog(true);
                        setCatalogModalError(null);
                        let res: { ok: boolean; error?: string };
                        if (categoryEditorMode === 'edit' && categoryDraft.id) {
                          res = await updateCategory({
                            id: categoryDraft.id,
                            slug: categoryDraft.slug || categoryDraft.id,
                            name: categoryDraft.name.trim(),
                            description: categoryDraft.description.trim(),
                            image: safeImage,
                            itemCount: categoryDraft.itemCount || 0,
                          });
                        } else {
                          res = await addCategory({
                            name: categoryDraft.name.trim(),
                            description: categoryDraft.description.trim(),
                            image: safeImage,
                          });
                        }
                        setIsSavingCatalog(false);

                        if (res.ok) {
                          setCategoryEditorMode(null);
                          setCategoryDraft(null);
                          setCatalogModalError(null);
                        } else {
                          setCatalogModalError(
                            res.error || 'Could not save category to Supabase. Check your admin login & RLS policies.'
                          );
                        }
                      }}
                      className="bg-[#0f3e2e] hover:bg-[#16533f] text-white font-bold px-6 py-2.5 rounded-xl shadow-md disabled:opacity-50"
                    >
                      {isSavingCatalog
                        ? 'Publishing Live...'
                        : categoryEditorMode === 'edit'
                        ? 'Save Category'
                        : 'Create Category'}
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* SECTION 6: SOURCING & PROFIT TRACKING */}
        {activeSection === 'sourcing-margins' && (
          <div className="space-y-6">
            <div className="bg-white rounded-xl border border-stone-200 p-6 sm:p-8 space-y-6">
              <div>
                <h2 className="text-lg font-bold text-stone-900">Sourcing & Order Margin Analytics</h2>
                <p className="text-xs text-stone-500">
                  Track actual market procurement costs vs customer product revenue. Distinguish delivery fees passed to riders.
                </p>
              </div>

              {/* Financial Summary */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="p-4 rounded-2xl bg-[#FCFAF6] border border-stone-200">
                  <span className="text-[11px] font-bold text-stone-500 uppercase">Gross Product Revenue</span>
                  <p className="text-xl font-black text-[#0f3e2e] mt-1">₦{totalRevenue.toLocaleString()}</p>
                  <p className="text-[10px] text-stone-400">Excludes delivery fees</p>
                </div>

                <div className="p-4 rounded-2xl bg-[#FCFAF6] border border-stone-200">
                  <span className="text-[11px] font-bold text-stone-500 uppercase">Actual Sourcing & Packaging</span>
                  <p className="text-xl font-black text-rose-600 mt-1">₦{(totalMarketCost + totalPackaging).toLocaleString()}</p>
                  <p className="text-[10px] text-stone-400">Paid to Utako/Wuse stall vendors</p>
                </div>

                <div className="p-4 rounded-2xl bg-[#EBF4EE] border border-emerald-300">
                  <span className="text-[11px] font-bold text-emerald-900 uppercase">Net Order Contribution</span>
                  <p className="text-xl font-black text-emerald-700 mt-1">₦{totalGrossContribution.toLocaleString()}</p>
                  <p className="text-[10px] text-emerald-800">
                    {totalRevenue > 0 ? `${Math.round((totalGrossContribution / totalRevenue) * 100)}% Gross Margin` : '0%'}
                  </p>
                </div>
              </div>

              {/* Order Sourcing Breakdown Table */}
              <div className="border border-stone-200 rounded-2xl overflow-x-auto text-xs">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-stone-100 text-stone-700 font-bold border-b border-stone-200">
                      <th className="p-3">Order</th>
                      <th className="p-3">Market Location</th>
                      <th className="p-3 text-right">Selling Price</th>
                      <th className="p-3 text-right">Market Purchase Cost</th>
                      <th className="p-3 text-right">Packaging</th>
                      <th className="p-3 text-right">Rider Fee (Charged / Paid)</th>
                      <th className="p-3 text-right font-black">Net Contribution</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100">
                    {orders.map((o) => {
                      const s = o.sourcing;
                      return (
                        <tr key={o.id} className="hover:bg-stone-50">
                          <td className="p-3 font-mono font-bold text-stone-900">{o.orderNumber}</td>
                          <td className="p-3 text-stone-600">{s?.marketLocation || 'Utako Market'}</td>
                          <td className="p-3 text-right font-medium">₦{o.subtotal.toLocaleString()}</td>
                          <td className="p-3 text-right text-rose-700 font-medium">
                            -₦{(s?.actualMarketTotalCost || Math.round(o.subtotal * 0.78)).toLocaleString()}
                          </td>
                          <td className="p-3 text-right text-stone-500 font-medium">
                            -₦{(s?.packagingCost || 500).toLocaleString()}
                          </td>
                          <td className="p-3 text-right text-stone-600">
                            ₦{o.deliveryFee.toLocaleString()} / ₦{(s?.riderDeliveryFeePaid || o.deliveryFee).toLocaleString()}
                          </td>
                          <td className="p-3 text-right font-bold text-emerald-700">
                            +₦{(s?.netContribution || Math.round(o.subtotal * 0.22 - 500)).toLocaleString()}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

            </div>
          </div>
        )}

        {/* SECTION 7: CUSTOMERS & MARKETING LEADS (ZERO-SIGNUP CRM) */}
        {activeSection === 'customers' && (
          <div className="space-y-6">
            {/* CRM KPI Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-white p-5 rounded-2xl border border-stone-200 shadow-xs">
                <span className="text-[11px] font-bold text-stone-400 uppercase tracking-wider block">
                  Total Customers Captured
                </span>
                <span className="text-2xl font-black text-[#0f3e2e] mt-1 block">{customers.length}</span>
                <span className="text-[11px] text-stone-500 mt-1 block">Zero-signup automatic CRM</span>
              </div>
              <div className="bg-white p-5 rounded-2xl border border-stone-200 shadow-xs">
                <span className="text-[11px] font-bold text-stone-400 uppercase tracking-wider block">
                  Repeat Buyers (2+ Orders)
                </span>
                <span className="text-2xl font-black text-emerald-600 mt-1 block">
                  {customers.filter((c) => c.totalOrders >= 2).length}
                </span>
                <span className="text-[11px] text-stone-500 mt-1 block">Loyal households &amp; kitchens</span>
              </div>
              <div className="bg-white p-5 rounded-2xl border border-stone-200 shadow-xs">
                <span className="text-[11px] font-bold text-stone-400 uppercase tracking-wider block">
                  Price Alert Subscribers
                </span>
                <span className="text-2xl font-black text-[#E67E22] mt-1 block">
                  {newsletterSubscribers.length}
                </span>
                <span className="text-[11px] text-stone-500 mt-1 block">Weekly Abuja market pulse</span>
              </div>
              <div className="bg-white p-5 rounded-2xl border border-stone-200 shadow-xs">
                <span className="text-[11px] font-bold text-stone-400 uppercase tracking-wider block">
                  Contact &amp; Bulk Inquiries
                </span>
                <span className="text-2xl font-black text-purple-700 mt-1 block">
                  {contactInquiries.length}
                </span>
                <span className="text-[11px] text-stone-500 mt-1 block">Support &amp; restaurant leads</span>
              </div>
            </div>

            <div className="bg-white rounded-xl border border-stone-200 p-6 space-y-5">
              {/* Sub-tabs & Export Header */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-stone-200 pb-4">
                <div className="flex flex-wrap gap-2 text-xs font-bold">
                  <button
                    onClick={() => setCrmSubTab('directory')}
                    className={`px-3.5 py-2 rounded-xl transition-all ${
                      crmSubTab === 'directory' ? 'bg-[#0f3e2e] text-white' : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
                    }`}
                  >
                    Customer Directory ({customers.length})
                  </button>
                  <button
                    onClick={() => setCrmSubTab('subscribers')}
                    className={`px-3.5 py-2 rounded-xl transition-all ${
                      crmSubTab === 'subscribers' ? 'bg-[#0f3e2e] text-white' : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
                    }`}
                  >
                    Price Alert Subscribers ({newsletterSubscribers.length})
                  </button>
                  <button
                    onClick={() => setCrmSubTab('inquiries')}
                    className={`px-3.5 py-2 rounded-xl transition-all ${
                      crmSubTab === 'inquiries' ? 'bg-[#0f3e2e] text-white' : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
                    }`}
                  >
                    Contact Inquiries ({contactInquiries.length})
                  </button>
                </div>

                {crmSubTab === 'directory' && (
                  <button
                    onClick={exportCustomersCsv}
                    disabled={filteredCustomers.length === 0}
                    className="bg-emerald-50 hover:bg-emerald-100 text-[#0f3e2e] border border-emerald-300 text-xs font-bold px-4 py-2 rounded-xl flex items-center gap-1.5 disabled:opacity-50"
                  >
                    <Download className="w-4 h-4" />
                    <span>Export CSV ({filteredCustomers.length})</span>
                  </button>
                )}
              </div>

              {/* SUB-TAB 1: Customer Directory */}
              {crmSubTab === 'directory' && (
                <div className="space-y-4">
                  <div className="flex flex-col sm:flex-row gap-3 text-xs">
                    <div className="relative flex-1">
                      <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={crmSearch}
                        onChange={(e) => setCrmSearch(e.target.value)}
                        placeholder="Search customer by name, phone, email, or street..."
                        className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-stone-300 focus:ring-2 focus:ring-[#0f3e2e] focus:outline-none"
                      />
                    </div>
                    <select
                      value={crmDistrictFilter}
                      onChange={(e) => setCrmDistrictFilter(e.target.value)}
                      className="sm:w-56 p-2.5 rounded-xl border border-stone-300 bg-white font-medium text-stone-700"
                    >
                      <option value="all">All Abuja Districts</option>
                      {districts.map((d) => (
                        <option key={d.id} value={d.name}>{d.name}</option>
                      ))}
                    </select>
                  </div>

                  <div className="border border-stone-200 rounded-2xl overflow-x-auto text-xs">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="bg-stone-100 text-stone-700 font-bold border-b border-stone-200">
                          <th className="p-3">Customer</th>
                          <th className="p-3">Contact (WhatsApp &amp; Email)</th>
                          <th className="p-3">Abuja Location</th>
                          <th className="p-3">Activity &amp; Spend</th>
                          <th className="p-3">Price Alerts</th>
                          <th className="p-3 text-right">Reach Out</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-stone-100">
                        {filteredCustomers.length === 0 ? (
                          <tr>
                            <td colSpan={6} className="p-8 text-center text-stone-400">
                              No customer records yet. Customer info is captured automatically on every checkout and custom list submission.
                            </td>
                          </tr>
                        ) : filteredCustomers.map((c) => (
                          <tr key={c.id} className="hover:bg-stone-50">
                            <td className="p-3">
                              <p className="font-bold text-stone-900">{c.name}</p>
                              <div className="flex items-center gap-1.5 mt-0.5">
                                <span className="text-[10px] uppercase font-bold px-1.5 py-0.5 rounded bg-stone-100 text-stone-600">
                                  {c.source.replace(/_/g, ' ')}
                                </span>
                                {c.totalOrders >= 2 && (
                                  <span className="text-[10px] uppercase font-bold px-1.5 py-0.5 rounded bg-amber-100 text-amber-900">
                                    Repeat Buyer
                                  </span>
                                )}
                              </div>
                            </td>
                            <td className="p-3">
                              <p className="font-mono font-semibold text-stone-800">{c.phone}</p>
                              <p className="text-[11px] text-stone-500">{c.email}</p>
                            </td>
                            <td className="p-3 max-w-xs">
                              <p className="font-semibold text-[#0f3e2e]">📍 {c.district || 'Abuja'}</p>
                              <p className="text-[11px] text-stone-600 line-clamp-1">{c.address}</p>
                              {c.landmark && <p className="text-[10px] text-stone-400">Landmark: {c.landmark}</p>}
                            </td>
                            <td className="p-3">
                              <p className="font-black text-[#0f3e2e]">₦{c.totalSpent.toLocaleString()}</p>
                              <p className="text-[11px] text-stone-500">
                                {c.totalOrders} order{c.totalOrders === 1 ? '' : 's'} • {c.customListsCount} list{c.customListsCount === 1 ? '' : 's'}
                              </p>
                              <p className="text-[10px] text-stone-400">
                                Last: {new Date(c.lastActivityAt).toLocaleDateString()}
                              </p>
                            </td>
                            <td className="p-3">
                              <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                c.marketingOptIn ? 'bg-emerald-100 text-emerald-900' : 'bg-stone-100 text-stone-500'
                              }`}>
                                {c.marketingOptIn ? 'Opted In' : 'Order Only'}
                              </span>
                            </td>
                            <td className="p-3 text-right">
                              <div className="flex justify-end gap-1.5">
                                {c.normalizedPhone && (
                                  <a
                                    href={`https://wa.me/${c.normalizedPhone}?text=${encodeURIComponent(`Hello ${c.name}, this is Food Basket reaching out about your fresh foodstuffs order.`)}`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold px-3 py-1.5 rounded-lg inline-flex items-center gap-1"
                                  >
                                    <Phone className="w-3 h-3" />
                                    <span>WhatsApp</span>
                                  </a>
                                )}
                                <a
                                  href={`mailto:${c.email}`}
                                  className="bg-stone-100 hover:bg-stone-200 text-stone-700 text-[11px] font-bold px-2.5 py-1.5 rounded-lg inline-flex items-center gap-1"
                                >
                                  <Mail className="w-3 h-3" />
                                  <span>Email</span>
                                </a>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* SUB-TAB 2: Price Alert Subscribers */}
              {crmSubTab === 'subscribers' && (
                <div className="border border-stone-200 rounded-2xl overflow-x-auto text-xs">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-stone-100 text-stone-700 font-bold border-b border-stone-200">
                        <th className="p-3">Email Address</th>
                        <th className="p-3">Phone</th>
                        <th className="p-3 text-right">Subscribed On</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-stone-100">
                      {newsletterSubscribers.length === 0 ? (
                        <tr>
                          <td colSpan={3} className="p-8 text-center text-stone-400">
                            No newsletter subscribers yet.
                          </td>
                        </tr>
                      ) : newsletterSubscribers.map((sub) => (
                        <tr key={sub.id} className="hover:bg-stone-50">
                          <td className="p-3 font-semibold text-stone-900">{sub.email}</td>
                          <td className="p-3 text-stone-500 font-mono">{sub.phone || '—'}</td>
                          <td className="p-3 text-right text-stone-500">
                            {new Date(sub.createdAt).toLocaleString()}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {/* SUB-TAB 3: Contact & Bulk Inquiries */}
              {crmSubTab === 'inquiries' && (
                <div className="space-y-3 text-xs">
                  {contactInquiries.length === 0 ? (
                    <div className="p-8 text-center text-stone-400 border border-stone-200 rounded-2xl">
                      No customer inquiries yet. Messages from the Contact &amp; Support page will appear here automatically.
                    </div>
                  ) : contactInquiries.map((inq) => (
                    <div key={inq.id} className="p-4 rounded-2xl bg-[#FCFAF6] border border-stone-200 space-y-1.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-stone-900">{inq.name}</span>
                          <span className="text-stone-500">({inq.email})</span>
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-900">
                            {inq.subject}
                          </span>
                        </div>
                        <span className="text-[10px] text-stone-400">
                          {new Date(inq.createdAt).toLocaleString()}
                        </span>
                      </div>
                      <p className="text-stone-700 leading-relaxed">{inq.message}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* GLOBAL MODAL 1: DISPATCH RIDER ASSIGNMENT & SOURCING FINANCIALS (Works from Orders & Delivery tabs) */}
        {selectedAdminOrder && (
          <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5">
            <div className="bg-white rounded-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto p-5 sm:p-7 space-y-5 border border-stone-200 shadow-2xl">
              <div className="flex items-center justify-between pb-3 border-b border-stone-200">
                <div>
                  <h3 className="font-bold text-stone-900 text-base flex items-center gap-2">
                    <Truck className="w-5 h-5 text-[#E67E22]" />
                    <span>Assign Dispatch Rider &amp; Sourcing: {selectedAdminOrder.orderNumber}</span>
                  </h3>
                  <p className="text-xs text-stone-500 mt-0.5">
                    Delivering to {selectedAdminOrder.customer.name} • 📍 {selectedAdminOrder.customer.district} ({selectedAdminOrder.customer.address})
                  </p>
                </div>
                <button onClick={() => setSelectedAdminOrder(null)} className="p-1.5 rounded-full hover:bg-stone-100">
                  <X className="w-5 h-5 text-stone-500" />
                </button>
              </div>

              {/* Section 1: Dispatch Rider Details */}
              <div className="space-y-3 text-xs">
                <h4 className="font-bold text-[#0f3e2e] uppercase tracking-wider flex items-center gap-1.5">
                  <Truck className="w-3.5 h-3.5 text-[#E67E22]" />
                  <span>1. Dispatch Rider Information (Shared Live with Customer)</span>
                </h4>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-stone-700 mb-1 font-semibold">Dispatch Rider Name *</label>
                    <input
                      type="text"
                      value={riderNameInput}
                      onChange={(e) => setRiderNameInput(e.target.value)}
                      placeholder="e.g. Musa Abdullahi"
                      className="w-full p-2.5 rounded-xl border border-stone-300 focus:ring-2 focus:ring-[#0f3e2e] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-stone-700 mb-1 font-semibold">Rider Phone / WhatsApp *</label>
                    <input
                      type="tel"
                      value={riderPhoneInput}
                      onChange={(e) => setRiderPhoneInput(e.target.value)}
                      placeholder="e.g. +234 814 209 1187"
                      className="w-full p-2.5 rounded-xl border border-stone-300 focus:ring-2 focus:ring-[#0f3e2e] focus:outline-none font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-stone-700 mb-1 font-semibold">Vehicle / Bike Type</label>
                    <select
                      value={riderVehicleTypeInput}
                      onChange={(e) => setRiderVehicleTypeInput(e.target.value)}
                      className="w-full p-2.5 rounded-xl border border-stone-300 bg-white font-medium"
                    >
                      <option value="Dispatch Bike">Dispatch Bike (Box Bike)</option>
                      <option value="Delivery Van">Delivery Van / Cooling Van</option>
                      <option value="Compact Car">Compact Car / Sedan</option>
                      <option value="Cargo Tricycle (Keke)">Cargo Tricycle (Keke)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-stone-700 mb-1 font-semibold">Vehicle Plate Number</label>
                    <input
                      type="text"
                      value={riderPlateInput}
                      onChange={(e) => setRiderPlateInput(e.target.value.toUpperCase())}
                      placeholder="e.g. ABJ-442-KQ"
                      className="w-full p-2.5 rounded-xl border border-stone-300 font-mono uppercase"
                    />
                  </div>
                  <div>
                    <label className="block text-stone-700 mb-1 font-semibold">Estimated Arrival (ETA)</label>
                    <input
                      type="text"
                      value={riderEtaInput}
                      onChange={(e) => setRiderEtaInput(e.target.value)}
                      placeholder="e.g. 30 - 45 mins or Before 5:00 PM"
                      className="w-full p-2.5 rounded-xl border border-stone-300"
                    />
                  </div>
                  <div>
                    <label className="block text-stone-700 mb-1 font-semibold">Rider Payout Fee (₦)</label>
                    <input
                      type="number"
                      value={riderFeePaidInput}
                      onChange={(e) => setRiderFeePaidInput(Number(e.target.value))}
                      className="w-full p-2.5 rounded-xl border border-stone-300 font-bold"
                    />
                    <span className="text-[10px] text-stone-500 mt-0.5 block">
                      Customer paid ₦{selectedAdminOrder.deliveryFee.toLocaleString()} (Spread: ₦{(selectedAdminOrder.deliveryFee - riderFeePaidInput).toLocaleString()})
                    </span>
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-stone-700 mb-1 font-semibold">Dispatch Note for Customer (Optional)</label>
                    <input
                      type="text"
                      value={riderDispatchNoteInput}
                      onChange={(e) => setRiderDispatchNoteInput(e.target.value)}
                      placeholder="e.g. Departed dispatch hub with insulated produce crate; rider will call on arrival"
                      className="w-full p-2.5 rounded-xl border border-stone-300"
                    />
                  </div>
                </div>

                <label className="flex items-center gap-2.5 p-3 rounded-xl bg-emerald-50 border border-emerald-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={dispatchOutImmediately}
                    onChange={(e) => setDispatchOutImmediately(e.target.checked)}
                    className="w-4 h-4 accent-[#0f3e2e] rounded"
                  />
                  <span className="font-semibold text-emerald-950">
                    Dispatch immediately &amp; update customer status to &ldquo;Out for Delivery&rdquo;
                  </span>
                </label>
              </div>

              {/* Section 2: Sourcing Financials */}
              <div className="space-y-3 text-xs pt-3 border-t border-stone-200">
                <h4 className="font-bold text-stone-800 uppercase tracking-wider">2. Internal Sourcing Financials (Staff Only)</h4>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-stone-600 mb-1 font-semibold">Actual Market Cost (₦):</label>
                    <input
                      type="number"
                      value={marketCostInput}
                      onChange={(e) => setMarketCostInput(Number(e.target.value))}
                      className="w-full p-2.5 rounded-xl border border-stone-300 font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-stone-600 mb-1 font-semibold">Packaging Expenses (₦):</label>
                    <input
                      type="number"
                      value={packagingCostInput}
                      onChange={(e) => setPackagingCostInput(Number(e.target.value))}
                      className="w-full p-2.5 rounded-xl border border-stone-300 font-bold"
                    />
                  </div>
                </div>

                <div className="p-3 bg-stone-50 rounded-xl flex flex-wrap justify-between gap-2 font-bold text-xs">
                  <span>Product Revenue: ₦{selectedAdminOrder.subtotal.toLocaleString()}</span>
                  <span className="text-emerald-700">
                    Net Contribution: ₦{(selectedAdminOrder.subtotal - marketCostInput - packagingCostInput).toLocaleString()}
                  </span>
                </div>
              </div>

              {/* Save button */}
              <div className="pt-3 border-t border-stone-200 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedAdminOrder(null)}
                  className="px-4 py-2.5 rounded-xl text-xs font-semibold text-stone-600 hover:bg-stone-100"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    updateOrderSourcing(selectedAdminOrder.id, {
                      actualMarketTotalCost: marketCostInput,
                      packagingCost: packagingCostInput,
                      riderDeliveryFeePaid: riderFeePaidInput,
                    });
                    if (riderNameInput.trim()) {
                      if (!riderPhoneInput.trim()) {
                        showToast('Please enter the dispatch rider phone number', 'warning');
                        return;
                      }
                      assignRider(
                        selectedAdminOrder.id,
                        {
                          name: riderNameInput.trim(),
                          phone: riderPhoneInput.trim(),
                          vehicleType: riderVehicleTypeInput,
                          vehiclePlate: riderPlateInput.trim() || undefined,
                          eta: riderEtaInput.trim() || undefined,
                          dispatchNote: riderDispatchNoteInput.trim() || undefined,
                        },
                        dispatchOutImmediately
                      );
                    }
                    setSelectedAdminOrder(null);
                  }}
                  className="bg-[#0f3e2e] text-white text-xs font-bold px-5 py-2.5 rounded-xl hover:bg-[#16533f] shadow-md flex items-center gap-2"
                >
                  <CheckCircle2 className="w-4 h-4 text-emerald-300" />
                  <span>Save Dispatch &amp; Notify Customer</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* GLOBAL MODAL 2: CUSTOM LIST FULFILMENT STAGE & LIVE CUSTOMER UPDATE (Sticky Header + Scrollable Body + Sticky Footer — Zero Overflow!) */}
        {activeRequestForStageUpdate && latestStageReq && (() => {
          const linkedStageOrder = latestStageReq.linkedOrderNumber
            ? orders.find((o) => o.orderNumber === latestStageReq.linkedOrderNumber)
            : orders.find((o) => o.quotationId && o.quotationId === latestStageReq.quotation?.id);

          return (
          <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5">
            <div className="bg-white rounded-2xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden border border-stone-200 shadow-2xl text-xs">
              {/* Sticky Header */}
              <div className="shrink-0 px-5 sm:px-7 py-4 border-b border-stone-200 bg-[#FAF8F4] flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <h3 className="font-bold text-stone-900 text-base flex items-center gap-2">
                    <ClipboardList className="w-5 h-5 text-[#E67E22] shrink-0" />
                    <span className="truncate">Update Custom List Stage: {latestStageReq.requestNumber}</span>
                  </h3>
                  <p className="text-stone-500 mt-0.5 truncate">
                    Customer: {latestStageReq.customerName} ({latestStageReq.phone}) • 📍 {latestStageReq.district}
                  </p>
                </div>
                <button
                  onClick={() => {
                    setActiveRequestForStageUpdate(null);
                    setLiveEditedModalNotice(null);
                  }}
                  className="p-1.5 rounded-full hover:bg-stone-200/70 shrink-0"
                >
                  <X className="w-5 h-5 text-stone-500" />
                </button>
              </div>

              {/* Scrollable Middle Content */}
              <div className="flex-1 overflow-y-auto min-h-0 px-5 sm:px-7 py-5 space-y-5">
              {/* CLEAR HANDOFF BANNER WHEN ALREADY APPROVED & CONVERTED TO ACTIVE ORDER */}
              {latestStageReq.status === 'approved' && (linkedStageOrder || latestStageReq.linkedOrderNumber) && (
                <div className="p-4 rounded-xl bg-[#EBF4EE] border-2 border-[#0f3e2e] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-1">
                    <p className="font-extrabold text-[#0f3e2e] uppercase tracking-wider text-[11px] flex items-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                      <span>Converted to Active Order: {linkedStageOrder?.orderNumber || latestStageReq.linkedOrderNumber}</span>
                    </p>
                    <p className="text-stone-700 leading-relaxed">
                      This list is already approved! Manage <strong>Shopping in Progress, Checked &amp; Packed, Rider Dispatch &amp; Delivery PIN</strong> directly in <strong>Order Fulfilment</strong>.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => openOrderInFulfilment(linkedStageOrder || latestStageReq.linkedOrderNumber!)}
                    className="bg-[#0f3e2e] hover:bg-[#16533f] text-white font-bold px-4 py-2.5 rounded-xl shrink-0 inline-flex items-center justify-center gap-1.5 shadow-sm"
                  >
                    <Truck className="w-4 h-4 text-emerald-200" />
                    <span>Open in Order Fulfilment</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              )}

              {(liveEditedModalNotice || latestStageReq.hasUnreadEdit) && (
                <div className="p-3.5 rounded-xl bg-amber-50 border-2 border-[#E67E22] space-y-2">
                  <p className="font-extrabold text-[#C85A17] flex items-center gap-1.5">
                    <BadgeAlert className="w-4 h-4 animate-pulse shrink-0" />
                    <span>
                      {liveEditedModalNotice ||
                        `Customer edited this list (Edit #${latestStageReq.editCount || 1})!`}
                    </span>
                  </p>
                  {latestStageReq.statusHistory && latestStageReq.statusHistory.length > 0 ? (
                    <div className="bg-white rounded-lg border border-amber-200 p-2.5">
                      {renderDetailedActivityNote(
                        latestStageReq.statusHistory[latestStageReq.statusHistory.length - 1].note
                      )}
                    </div>
                  ) : (
                    <p className="text-stone-700">
                      Current items ({latestStageReq.items.length}):{' '}
                      {latestStageReq.items.map((i) => `${i.foodstuffName} (${i.quantity} ${i.unit})`).join(', ')}
                    </p>
                  )}
                </div>
              )}

              {/* Always show customer's full typed shopping list inside Stage Update modal */}
              <div className="p-3 rounded-xl bg-[#FAF8F4] border border-stone-200 space-y-2">
                <p className="font-bold text-[#0f3e2e] uppercase tracking-wider text-[10px]">
                  Typed Shopping List ({latestStageReq.items.length} {latestStageReq.items.length === 1 ? 'Item' : 'Items'})
                </p>
                <div className="bg-white rounded-lg border border-stone-200 divide-y divide-stone-100">
                  {latestStageReq.items.map((item, idx) => (
                    <div key={item.id} className="px-3 py-2 flex items-start justify-between gap-2 text-[11px]">
                      <div className="min-w-0 space-y-0.5">
                        <span className="font-bold text-stone-900 block">
                          {idx + 1}. {item.foodstuffName}
                        </span>
                        {item.qualityVariety && (
                          <span className="block text-[10px] text-[#0f3e2e]">Preference: {item.qualityVariety}</span>
                        )}
                        {item.notes && (
                          <span className="block text-[10px] text-amber-950 bg-amber-50 border border-amber-200 rounded px-2 py-1 mt-0.5 whitespace-pre-wrap break-words">
                            Shopper Note: {item.notes}
                          </span>
                        )}
                      </div>
                      <span className="font-bold text-[#0f3e2e] shrink-0">
                        {item.quantity} {item.unit}
                      </span>
                    </div>
                  ))}
                </div>
                {latestStageReq.additionalInstructions && (
                  <div className="text-xs text-amber-950 bg-amber-50 border border-amber-200 rounded-xl p-3 space-y-1">
                    <p className="font-bold uppercase tracking-wider text-[10px] text-[#C85A17]">
                      Shopper Instructions (Full Text)
                    </p>
                    <p className="leading-relaxed whitespace-pre-wrap break-words">
                      {latestStageReq.additionalInstructions}
                    </p>
                  </div>
                )}
              </div>

              {hasAttachedPhoto(latestStageReq.attachedPhotoUrl) && (
                <div className="p-3 rounded-xl bg-[#FAF8F4] border border-stone-200 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <img
                      src={latestStageReq.attachedPhotoUrl}
                      alt={`Attached list for ${latestStageReq.requestNumber}`}
                      onClick={() =>
                        setPreviewPhotoModal({
                          url: latestStageReq.attachedPhotoUrl!,
                          requestNumber: latestStageReq.requestNumber,
                          customerName: latestStageReq.customerName,
                          district: latestStageReq.district,
                        })
                      }
                      className="w-14 h-14 rounded-lg object-cover border border-stone-200 cursor-zoom-in shrink-0 bg-white"
                    />
                    <div className="min-w-0">
                      <p className="font-bold text-[#0f3e2e]">Handwritten List Photo Attached</p>
                      <p className="text-[11px] text-stone-500">Tap to open full-screen view</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setPreviewPhotoModal({
                        url: latestStageReq.attachedPhotoUrl!,
                        requestNumber: latestStageReq.requestNumber,
                        customerName: latestStageReq.customerName,
                        district: latestStageReq.district,
                      })
                    }
                    className="bg-[#0f3e2e] hover:bg-[#16533f] text-white text-[11px] font-bold px-3 py-1.5 rounded-lg shrink-0"
                  >
                    View Photo
                  </button>
                </div>
              )}

              {/* Stage Selector Pills */}
              <div className="space-y-2">
                <label className="block font-bold text-stone-800 uppercase tracking-wider">
                  1. Select Fulfilment Stage
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {CUSTOM_LIST_STAGES.map((stage) => (
                    <button
                      key={stage.key}
                      type="button"
                      onClick={() => setStageUpdateStatus(stage.key)}
                      className={`p-3 rounded-xl border text-left transition-all ${
                        stageUpdateStatus === stage.key
                          ? 'border-[#0f3e2e] bg-[#EBF4EE] ring-2 ring-[#0f3e2e]/20'
                          : 'border-stone-200 hover:bg-stone-50'
                      }`}
                    >
                      <p className={`font-bold ${stageUpdateStatus === stage.key ? 'text-[#0f3e2e]' : 'text-stone-800'}`}>
                        {stage.label}
                      </p>
                      <p className="text-[10px] text-stone-500 mt-0.5">{stage.desc}</p>
                    </button>
                  ))}
                </div>
                {(stageUpdateStatus === 'approved' || stageUpdateStatus === 'quotation_ready') &&
                  !latestStageReq.quotation && (
                    <div className="p-3.5 rounded-xl bg-amber-50 border-2 border-[#E67E22] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs">
                      <div className="text-amber-950 leading-relaxed">
                        <p className="font-extrabold text-[#C85A17]">
                          Itemized price quote required before customer can pay
                        </p>
                        <p className="text-[11px] text-stone-700 mt-0.5">
                          Open the Quotation Builder to enter item prices &amp; delivery fee — once sent, the customer immediately gets a live <strong>Approve &amp; Pay</strong> button.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          const target = latestStageReq;
                          setActiveRequestForStageUpdate(null);
                          setLiveEditedModalNotice(null);
                          openQuotationBuilder(target);
                        }}
                        className="bg-[#0f3e2e] hover:bg-[#16533f] text-white font-bold px-3.5 py-2 rounded-lg shrink-0"
                      >
                        Prepare Quote &amp; Enable Payment
                      </button>
                    </div>
                  )}
              </div>

              {/* Customer-Facing Progress Note */}
              <div className="space-y-2">
                <label className="block font-bold text-stone-800 uppercase tracking-wider">
                  2. Live Update Message to Customer
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {[
                    'Reviewing your requested foodstuffs & preferred varieties now.',
                    'Our shopper is verifying live availability and fresh daily pricing for your list.',
                    'Checking top fresh produce quality; your itemized quote will be ready in 15 mins.',
                    'All items confirmed available! Preparing your itemized quotation now.',
                  ].map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setStageUpdateNote(preset)}
                        className="text-[11px] text-left bg-stone-100 hover:bg-emerald-50 hover:text-[#0f3e2e] text-stone-700 px-3 py-1.5 rounded-lg border border-stone-200 transition-colors leading-snug"
                      >
                        + {preset}
                      </button>
                  ))}
                </div>
                <textarea
                  rows={3}
                  value={stageUpdateNote}
                  onChange={(e) => setStageUpdateNote(e.target.value)}
                  placeholder="Write a live update the customer will see immediately on their Custom List tracker..."
                  className="w-full p-3 rounded-xl border border-stone-300 focus:ring-2 focus:ring-[#0f3e2e] focus:outline-none"
                />
              </div>

              {/* Past Updates Log */}
              {latestStageReq.statusHistory && latestStageReq.statusHistory.length > 0 && (
                <div className="space-y-2 pt-2 border-t border-stone-100">
                  <p className="font-bold text-[#0f3e2e] uppercase tracking-wider text-[11px]">
                    Complete Live Activity History ({latestStageReq.statusHistory.length})
                  </p>
                  <div className="space-y-2">
                    {[...latestStageReq.statusHistory].reverse().map((h, idx) => (
                      <div key={idx} className="text-xs rounded-xl bg-stone-50 p-3 border border-stone-200 space-y-1.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-extrabold uppercase text-[10px] text-[#0f3e2e] bg-[#EBF4EE] px-2 py-0.5 rounded">
                            {h.status.replace(/_/g, ' ')}
                          </span>
                          <span className="text-[10px] text-stone-500 num">
                            {new Date(h.timestamp).toLocaleString()}
                          </span>
                        </div>
                        {renderDetailedActivityNote(h.note)}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              </div>

              {/* Sticky Footer */}
              <div className="shrink-0 px-5 sm:px-7 py-4 border-t border-stone-200 bg-[#FAF8F4] flex flex-wrap items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setActiveRequestForStageUpdate(null)}
                  className="px-4 py-2.5 rounded-xl font-semibold text-stone-600 hover:bg-stone-200/60"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    updateCustomRequestStage(
                      activeRequestForStageUpdate.id,
                      stageUpdateStatus,
                      stageUpdateNote
                    );
                    setActiveRequestForStageUpdate(null);
                  }}
                  className="bg-[#0f3e2e] hover:bg-[#16533f] text-white font-bold px-5 py-2.5 rounded-xl shadow-md flex items-center gap-2"
                >
                  <Send className="w-4 h-4 text-emerald-300" />
                  <span>Send Live Stage Update</span>
                </button>
              </div>
            </div>
          </div>
          );
        })()}

        {/* GLOBAL MODAL 3: FULL-SCREEN CUSTOM LIST PHOTO VIEWER */}
        {previewPhotoModal && (
          <div
            className="fixed inset-0 z-[60] bg-black/85 backdrop-blur-sm flex items-center justify-center p-4"
            onClick={() => setPreviewPhotoModal(null)}
          >
            <div
              className="bg-white rounded-2xl w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden shadow-2xl border border-stone-700"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="px-5 py-3.5 bg-[#0f3e2e] text-white flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-emerald-300">
                    Customer Handwritten List Photo
                  </p>
                  <p className="text-sm font-extrabold truncate">
                    {previewPhotoModal.requestNumber} &middot; {previewPhotoModal.customerName} ({previewPhotoModal.district})
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setPreviewPhotoModal(null)}
                  className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white transition-colors"
                  aria-label="Close photo preview"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="flex-1 overflow-auto bg-stone-950 p-4 flex items-center justify-center">
                <img
                  src={previewPhotoModal.url}
                  alt={`Shopping list photo for ${previewPhotoModal.requestNumber}`}
                  className="max-w-full max-h-[75vh] object-contain rounded-lg shadow-lg"
                />
              </div>
            </div>
          </div>
        )}

        {/* SECTION 8: LEAD-ONLY ERROR LOGS & DIAGNOSTICS DESK */}
        {activeSection === 'error-logs' && staffRole === 'lead' && <AdminErrorLogPanel />}

        {/* GLOBAL MODAL 4: 4-DIGIT DELIVERY CONFIRMATION PIN VERIFICATION */}
        {orderForPinDelivery && (
          <div className="fixed inset-0 z-[60] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
            <form
              onSubmit={handleConfirmPinDelivery}
              className="bg-white rounded-2xl w-full max-w-md p-6 space-y-4 border border-stone-200 shadow-2xl text-xs"
            >
              <div className="flex items-start justify-between gap-3 pb-3 border-b border-stone-200">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-[#C85A17]">
                    Proof of Delivery Verification
                  </p>
                  <h3 className="text-base font-extrabold text-[#0f3e2e] mt-0.5">
                    Confirm Handover: {orderForPinDelivery.orderNumber}
                  </h3>
                  <p className="text-stone-500 mt-0.5">
                    {orderForPinDelivery.customer.name} &middot; {orderForPinDelivery.customer.district}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setOrderForPinDelivery(null)}
                  className="p-1.5 rounded-full hover:bg-stone-100 text-stone-500"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {!pinOverrideMode ? (
                <div className="space-y-2">
                  <label className="block font-bold text-stone-800">
                    Enter Customer&apos;s 4-Digit Delivery PIN:
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={4}
                    autoFocus
                    value={pinInput}
                    onChange={(e) => {
                      setPinInput(e.target.value.replace(/\D/g, '').slice(0, 4));
                      setPinError(null);
                    }}
                    placeholder="e.g. 4829"
                    className="w-full text-center font-mono text-2xl font-extrabold tracking-[0.4em] p-3 rounded-xl border-2 border-stone-300 focus:border-[#0f3e2e] focus:outline-none"
                  />
                  <p className="text-[11px] text-stone-500">
                    The customer sees this 4-digit PIN on their live order tracker and shares it at doorstep delivery.
                  </p>
                </div>
              ) : (
                <div className="space-y-2">
                  <label className="block font-bold text-amber-900">
                    Lead Manager Override Note (Required):
                  </label>
                  <input
                    type="text"
                    value={pinOverrideReason}
                    onChange={(e) => {
                      setPinOverrideReason(e.target.value);
                      setPinError(null);
                    }}
                    placeholder="e.g. Confirmed delivery directly with customer by phone"
                    className="w-full p-2.5 rounded-xl border border-amber-300 focus:border-[#0f3e2e] focus:outline-none"
                  />
                </div>
              )}

              {pinError && (
                <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 font-semibold">
                  {pinError}
                </div>
              )}

              {isOwnerAdmin && (
                <label className="flex items-center gap-2 text-[11px] text-stone-600 cursor-pointer pt-1">
                  <input
                    type="checkbox"
                    checked={pinOverrideMode}
                    onChange={(e) => {
                      setPinOverrideMode(e.target.checked);
                      setPinError(null);
                    }}
                    className="rounded accent-[#0f3e2e]"
                  />
                  <span>Lead Manager phone-verified override (if customer cannot access PIN)</span>
                </label>
              )}

              <div className="pt-3 border-t border-stone-200 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setOrderForPinDelivery(null)}
                  className="px-4 py-2 rounded-lg text-stone-600 hover:bg-stone-100 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="bg-[#0f3e2e] hover:bg-[#16533f] text-white font-bold px-5 py-2.5 rounded-lg inline-flex items-center gap-1.5"
                >
                  <CheckCircle2 className="w-4 h-4 text-emerald-300" />
                  <span>{pinOverrideMode ? 'Confirm Override Delivery' : 'Verify PIN & Mark Delivered'}</span>
                </button>
              </div>
            </form>
          </div>
        )}

        </main>
      </div>
    </div>
  );
};
