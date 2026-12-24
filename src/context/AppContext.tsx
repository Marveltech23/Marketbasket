import React, { createContext, useContext, useState, useEffect, useRef } from 'react';
import { collectKnownPhones, mergeTrackedOrder, mergeTrackedRequest } from '../lib/trackedMerge';
import { 
  Product, 
  ProductVariant, 
  Category, 
  CartItem, 
  AbujaDistrict, 
  Order, 
  OrderStatus, 
  OrderSourcingRecord, 
  CustomShoppingRequest, 
  CustomListStatus,
  CustomQuotation,
  QuotationLineItem,
  CustomerProfile,
  CustomerRecord,
  NewsletterSubscriber,
  ContactInquiry,
  SystemErrorLog,
  PaymentMethod
} from '../types';
import { 
  ABUJA_DISTRICTS, 
  CATEGORIES, 
  INITIAL_PRODUCTS, 
  INITIAL_ORDERS, 
  INITIAL_CUSTOM_REQUESTS 
} from '../data/mockData';
import { 
  getCategories,
  upsertCategoryInDb,
  deleteCategoryInDb,
  getProducts, 
  upsertProductInDb,
  deleteProductInDb,
  deleteCatalogStorageImageInDb,
  getOrdersFromDb,
  createVerifiedOrderInDb,
  approveQuotationAndCreateOrderInDb,
  verifyDeliveryPinAndCompleteInDb,
  updateOrderStatusInDb,
  updateOrderRefundInDb,
  assignRiderInDb,
  upsertOrderSourcingInDb,
  getCustomRequestsFromDb,
  saveCustomRequest, 
  updateCustomRequestStageInDb,
  editCustomRequestInDb,
  acknowledgeCustomRequestEditInDb,
  saveQuotationInDb,
  updateQuotationDecisionInDb,
  getTrackedOrdersFromDb,
  getTrackedCustomRequestsFromDb,
  subscribeToLiveChanges,
  broadcastStorefrontUpdate,
  subscribeToStorefrontLiveUpdates,
  StorefrontBroadcastEvent,
  recordCustomerActivityInDb,
  restoreCustomerHistoryFromDb,
  getCustomersFromDb,
  saveNewsletterSubscriberInDb,
  getNewsletterSubscribersFromDb,
  saveContactMessageInDb,
  getContactMessagesFromDb,
  getErrorLogsFromDb,
  updateErrorLogStatusInDb,
  deleteErrorLogInDb,
  clearErrorLogsInDb,
  runStorageHygieneInDb,
  triggerOperationalNotification,
  isSupabaseLive,
  authenticateStaffWithSupabase,
  getActiveSupabaseStaffSession,
  signOutSupabaseStaff,
  AdminSession
} from '../services/supabaseService';
import { detectUserAbujaDistrict } from '../lib/abujaLocation';
import { getOrderDeliveryPin } from '../lib/deliveryPin';
import { getDeliverySchedule } from '../lib/abujaHours';
import { cartSignature, checkoutSignature, readPendingCheckout } from '../lib/pendingCheckout';
import { DEFAULT_STORE_SETTINGS } from '../lib/pricingTiers';
import { fetchMinOrder } from '../services/accountsService';
import { generateSecureId } from '../lib/securityUtils';
import {
  initLiveAlertAudioUnlock,
  isStorefrontAlertsEnabled,
  setStorefrontAlertsEnabled,
  playLiveAlertFeedback,
  LiveAlertKind,
} from '../lib/liveAlerts';
import {
  buildCustomRequestEditDiff,
  buildQuotationActivityNote,
  formatOrderStatusLabel,
} from '../lib/editDiff';
import {
  getLocalErrorLogs,
  getLocalResolvedStates,
  saveLocalResolvedState,
  removeLocalErrorLog,
  clearLocalErrorLogs,
  reportAndMaskError,
} from '../lib/errorHandler';

const checkIsAdminUrl = (): boolean => {
  if (typeof window === 'undefined') return false;
  const path = window.location.pathname.toLowerCase().replace(/\/+$/, '');
  const hash = window.location.hash.toLowerCase();
  return path === '/admin' || path === '/ops' || hash === '#admin' || hash === '#/admin';
};

const TAB_TO_PATH: Record<string, string> = {
  home: '/',
  shop: '/shop',
  'custom-list': '/custom-list',
  account: '/orders',
  'how-it-works': '/how-it-works',
  contact: '/contact',
  privacy: '/privacy',
  terms: '/terms',
};

const getTabFromUrl = (): string => {
  if (typeof window === 'undefined') return 'home';
  const path = window.location.pathname.toLowerCase().replace(/\/+$/, '') || '/';
  if (path === '/shop') return 'shop';
  if (path === '/custom-list' || path === '/list') return 'custom-list';
  if (path === '/orders' || path === '/account' || path === '/track') return 'account';
  if (path === '/how-it-works') return 'how-it-works';
  if (path === '/contact') return 'contact';
  if (path === '/privacy' || path === '/privacy-policy') return 'privacy';
  if (path === '/terms' || path === '/terms-of-service' || path === '/refund-policy') return 'terms';
  return 'home';
};

interface AppContextType {
  // Navigation & Page State
  activeTab: string;
  setActiveTab: (tab: string) => void;
  accountInitialTab: 'orders' | 'quotations' | 'addresses';
  setAccountInitialTab: (tab: 'orders' | 'quotations' | 'addresses') => void;
  selectedCategory: string | null;
  setSelectedCategory: (cat: string | null) => void;
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  isAdminRoute: boolean;
  isAdminMode: boolean;
  isAdminAuthenticated: boolean;
  adminUser: AdminSession | null;
  loginAdmin: (email: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  logoutAdmin: () => Promise<void>;
  exitAdminToStorefront: () => void;
  openAdminRoute: () => void;

  // Live Supabase Sync Status
  isLiveDatabase: boolean;
  isSyncingData: boolean;
  lastSyncedAt: string | null;
  syncFromSupabase: (silent?: boolean, scopes?: 'all', forceCatalog?: boolean) => Promise<void>;
  isFullHistoryLoaded: boolean;
  loadFullAdminHistory: () => Promise<void>;
  optimizeDatabaseStorage: (retentionDays?: number) => Promise<{
    ok: boolean;
    clearedPhotos?: number;
    prunedRateLimits?: number;
    prunedErrors?: number;
    error?: string;
  }>;

  // Products & Categories
  products: Product[];
  categories: Category[];
  selectedProductForModal: Product | null;
  setSelectedProductForModal: (product: Product | null) => void;
  updateProduct: (product: Product) => Promise<{ ok: boolean; error?: string }>;
  addProduct: (product: Omit<Product, 'id' | 'lastPriceUpdated'>) => Promise<{ ok: boolean; error?: string }>;
  deleteProduct: (productId: string) => Promise<{ ok: boolean; error?: string }>;
  addCategory: (category: Omit<Category, 'id' | 'slug' | 'itemCount'> & { slug?: string }) => Promise<{ ok: boolean; category?: Category; error?: string }>;
  updateCategory: (category: Category) => Promise<{ ok: boolean; error?: string }>;
  deleteCategory: (categoryId: string) => Promise<{ ok: boolean; error?: string }>;

  // Cart
  cart: CartItem[];
  isCartOpen: boolean;
  setIsCartOpen: (open: boolean) => void;
  isCheckoutOpen: boolean;
  setIsCheckoutOpen: (open: boolean) => void;
  addToCart: (product: Product, variant: ProductVariant, quantity?: number, instructions?: string) => void;
  updateCartQuantity: (productId: string, variantId: string, quantity: number) => void;
  removeFromCart: (productId: string, variantId: string) => void;
  updateCartInstructions: (productId: string, variantId: string, instructions: string) => void;
  clearCart: () => void;
  cartCount: number;
  cartSubtotal: number;

  // Abuja Location & Delivery
  districts: AbujaDistrict[];
  selectedDistrict: AbujaDistrict;
  setSelectedDistrict: (district: AbujaDistrict, source?: 'manual' | 'gps' | 'address' | 'profile') => void;
  districtSource: 'default' | 'gps' | 'address' | 'profile' | 'manual';
  isDetectingLocation: boolean;
  detectLocationDistrict: (silent?: boolean) => Promise<AbujaDistrict | null>;

  // Orders
  orders: Order[];
  createOrderFromCart: (
    customer: Order['customer'],
    paymentMethod: Order['paymentMethod'],
    marketingOptIn?: boolean
  ) => Promise<{ ok: boolean; order?: Order; error?: string }>;
  updateOrderStatus: (orderId: string, status: OrderStatus, note: string) => void;
  verifyDeliveryPinAndDeliver: (
    orderId: string,
    pin?: string,
    overrideReason?: string
  ) => Promise<{ ok: boolean; error?: string }>;
  processOrderRefund: (
    orderId: string,
    refundAmount: number,
    reason: string,
    isFullRefund?: boolean
  ) => void;
  updateOrderSourcing: (orderId: string, sourcing: Partial<OrderSourcingRecord>) => void;
  assignRider: (
    orderId: string,
    rider: NonNullable<Order['assignedRider']>,
    markOutForDelivery?: boolean
  ) => void;
  selectedOrderForTracking: Order | null;
  setSelectedOrderForTracking: (order: Order | null) => void;
  // Smallest order we accept (set by the owner)
  minOrder: number;
  // Online payment: the order whose payment window is open, if any
  orderAwaitingPayment: Order | null;
  setOrderAwaitingPayment: (order: Order | null) => void;
  markOrderPaidLocally: (orderId: string, reference: string) => void;
  trackByReference: (referenceCode: string) => Promise<{ ok: boolean; type?: 'order' | 'custom_request'; message: string }>;

  // Saved Guest Customer Profile & Zero-Password History Recovery
  customerProfile: CustomerProfile | null;
  saveCustomerProfile: (profile: CustomerProfile) => void;
  clearCustomerProfile: () => void;
  restoreCustomerSession: (
    phone: string,
    email: string
  ) => Promise<{ ok: boolean; ordersCount: number; requestsCount: number; message: string }>;

  // Admin CRM, Marketing Leads & Private System Error Logs
  customers: CustomerRecord[];
  newsletterSubscribers: NewsletterSubscriber[];
  contactInquiries: ContactInquiry[];
  errorLogs: SystemErrorLog[];
  refreshErrorLogs: () => Promise<void>;
  resolveErrorLog: (errorId: string, status: 'open' | 'resolved', resolutionNote?: string) => Promise<void>;
  deleteErrorLog: (errorId: string) => Promise<void>;
  clearErrorLogs: (mode: 'resolved' | 'all') => Promise<void>;
  logDiagnosticTestError: () => Promise<string>;
  subscribeNewsletter: (email: string, phone?: string) => Promise<void>;
  submitContactInquiry: (inquiry: { name: string; email: string; phone?: string; subject: string; message: string }) => Promise<void>;

  // Custom Shopping Lists & Quotations
  customRequests: CustomShoppingRequest[];
  submitCustomRequest: (data: {
    customerName: string;
    phone: string;
    email: string;
    deliveryAddress: string;
    district: string;
    additionalInstructions?: string;
    attachedPhotoUrl?: string;
    marketingOptIn?: boolean;
    items: { foodstuffName: string; quantity: string; unit: string; qualityVariety?: string; notes?: string }[];
  }) => CustomShoppingRequest;
  updateCustomRequestStage: (requestId: string, status: CustomListStatus, note: string) => void;
  editCustomRequest: (params: {
    requestId: string;
    items: CustomShoppingRequest['items'];
    additionalInstructions?: string;
    deliveryAddress?: string;
    district?: string;
  }) => Promise<{ ok: boolean; error?: string }>;
  acknowledgeCustomRequestEdit: (requestId: string) => void;
  createQuotation: (
    requestId: string, 
    items: QuotationLineItem[], 
    deliveryFee: number, 
    staffNotes?: string
  ) => void;
  approveQuotationAndPay: (
    quotationId: string, 
    paymentMethod: PaymentMethod
  ) => Promise<{ ok: boolean; order?: Order; error?: string }>;
  declineQuotation: (quotationId: string) => void;
  activeQuotationForModal: CustomQuotation | null;
  setActiveQuotationForModal: (quotation: CustomQuotation | null) => void;

  // Notifications & Storefront Live Alerts (Sound + Device Vibration)
  toast: { message: string; type: 'success' | 'info' | 'warning' | 'error' } | null;
  showToast: (message: string, type?: 'success' | 'info' | 'warning' | 'error') => void;
  storefrontAlertsEnabled: boolean;
  toggleStorefrontAlerts: () => void;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [activeTab, setActiveTabState] = useState<string>(() => getTabFromUrl());

  const setActiveTab = (tab: string) => {
    setActiveTabState(tab);
    if (typeof window !== 'undefined' && !checkIsAdminUrl()) {
      const nextPath = TAB_TO_PATH[tab] || '/';
      if (window.location.pathname !== nextPath) {
        window.history.pushState({ tab }, '', nextPath);
      }
    }
  };
  const [accountInitialTab, setAccountInitialTabState] = useState<'orders' | 'quotations' | 'addresses'>(() => {
    try {
      const saved = localStorage.getItem('mb_last_activity_tab');
      if (saved === 'quotations' || saved === 'orders') return saved;
    } catch { /* ignore */ }
    return 'orders';
  });

  const setAccountInitialTab = (tab: 'orders' | 'quotations' | 'addresses') => {
    setAccountInitialTabState(tab);
    if (tab === 'orders' || tab === 'quotations') {
      try {
        localStorage.setItem('mb_last_activity_tab', tab);
      } catch { /* ignore */ }
    }
  };
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [isAdminRoute, setIsAdminRoute] = useState<boolean>(() => checkIsAdminUrl());
  const [adminUser, setAdminUser] = useState<AdminSession | null>(() => {
    try {
      const saved = sessionStorage.getItem('mb_admin_session');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });

  const isAdminAuthenticated = Boolean(adminUser);
  const isAdminMode = isAdminRoute && isAdminAuthenticated;

  // Keep storefront URL routes & admin route synced with browser Back/Forward navigation
  useEffect(() => {
    const syncRoute = () => {
      const admin = checkIsAdminUrl();
      setIsAdminRoute(admin);
      if (!admin) {
        setActiveTabState(getTabFromUrl());
      }
    };
    window.addEventListener('popstate', syncRoute);
    window.addEventListener('hashchange', syncRoute);
    return () => {
      window.removeEventListener('popstate', syncRoute);
      window.removeEventListener('hashchange', syncRoute);
    };
  }, []);

  // Restore live Supabase staff session ONLY on /admin (zero auth/profile requests for storefront visitors)
  useEffect(() => {
    if (isAdminRoute && isSupabaseLive()) {
      getActiveSupabaseStaffSession().then((session) => {
        if (session) {
          setAdminUser(session);
          sessionStorage.setItem('mb_admin_session', JSON.stringify(session));
        } else {
          // Clear stale unauthenticated sessionStorage so staff never edits without a valid JWT
          sessionStorage.removeItem('mb_admin_session');
          setAdminUser(null);
        }
      });
    }
  }, [isAdminRoute]);

  // Private owner shortcut: Ctrl+Shift+A (or Cmd+Shift+A on Mac) opens /admin
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.shiftKey && e.key.toLowerCase() === 'a') {
        e.preventDefault();
        window.history.pushState({}, '', '/admin');
        setIsAdminRoute(true);
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const openAdminRoute = () => {
    window.history.pushState({}, '', '/admin');
    setIsAdminRoute(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const exitAdminToStorefront = () => {
    window.history.pushState({}, '', '/');
    setIsAdminRoute(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const loginAdmin = async (
    email: string,
    password: string
  ): Promise<{ ok: boolean; error?: string }> => {
    const trimmedEmail = email.trim().toLowerCase();
    if (!trimmedEmail || !password) {
      return { ok: false, error: 'Please enter both your staff email and password.' };
    }

    // 1. Authenticate strictly via Supabase Auth + profiles.role (never embed passwords in client bundles)
    if (isSupabaseLive()) {
      const result = await authenticateStaffWithSupabase(trimmedEmail, password);
      if (result.ok && result.session) {
        setAdminUser(result.session);
        sessionStorage.setItem('mb_admin_session', JSON.stringify(result.session));
        showToast(`Welcome back, ${result.session.name}`, 'success');
        return { ok: true };
      }
      return { ok: false, error: result.error || 'Authentication failed.' };
    }

    return { ok: false, error: 'Database authentication is not configured. Please connect Supabase Auth.' };
  };

  const logoutAdmin = async () => {
    await signOutSupabaseStaff();
    sessionStorage.removeItem('mb_admin_session');
    // M2: Wipe all cached admin PII & operational data from browser memory and localStorage on sign-out
    try {
      localStorage.removeItem('mb_admin_customers');
      localStorage.removeItem('mb_orders');
      localStorage.removeItem('mb_custom_requests');
    } catch { /* ignore */ }
    setAdminUser(null);
    setCustomers([]);
    setOrders([]);
    setCustomRequests([]);
    setNewsletterSubscribers([]);
    setContactInquiries([]);
    setErrorLogs([]);
    window.history.pushState({}, '', '/');
    setIsAdminRoute(false);
    showToast('Signed out of Operations Desk — local session data cleared', 'info');
  };

  // Products & Categories
  const [products, setProducts] = useState<Product[]>(() => {
    const saved = localStorage.getItem('mb_products');
    return saved ? JSON.parse(saved) : INITIAL_PRODUCTS;
  });
  const [categories, setCategories] = useState<Category[]>(() => {
    try {
      const saved = localStorage.getItem('mb_categories');
      return saved ? JSON.parse(saved) : CATEGORIES;
    } catch {
      return CATEGORIES;
    }
  });
  const [selectedProductForModal, setSelectedProductForModal] = useState<Product | null>(null);

  // Districts & Automatic Location Detection
  const districts = ABUJA_DISTRICTS;
  const [districtSource, setDistrictSource] = useState<'default' | 'gps' | 'address' | 'profile' | 'manual'>(() => {
    try {
      const savedSource = localStorage.getItem('mb_district_source');
      if (savedSource === 'gps' || savedSource === 'address' || savedSource === 'profile' || savedSource === 'manual') {
        return savedSource;
      }
    } catch { /* ignore */ }
    return 'default';
  });
  const [selectedDistrict, setSelectedDistrictState] = useState<AbujaDistrict>(() => {
    try {
      const savedId = localStorage.getItem('mb_selected_district_id');
      if (savedId) {
        const match = ABUJA_DISTRICTS.find((d) => d.id === savedId);
        if (match) return match;
      }
      const savedProfile = localStorage.getItem('mb_customer_profile');
      if (savedProfile) {
        const parsed = JSON.parse(savedProfile);
        const match = ABUJA_DISTRICTS.find((d) => d.name === parsed?.district);
        if (match) return match;
      }
    } catch { /* ignore */ }
    return ABUJA_DISTRICTS[0];
  });
  const [isDetectingLocation, setIsDetectingLocation] = useState<boolean>(false);

  const setSelectedDistrict = (
    district: AbujaDistrict,
    source: 'manual' | 'gps' | 'address' | 'profile' = 'manual'
  ) => {
    setSelectedDistrictState(district);
    setDistrictSource(source);
    try {
      localStorage.setItem('mb_selected_district_id', district.id);
      localStorage.setItem('mb_district_source', source);
    } catch { /* ignore */ }
  };

  const detectLocationDistrict = async (silent: boolean = false): Promise<AbujaDistrict | null> => {
    setIsDetectingLocation(true);
    const result = await detectUserAbujaDistrict(districts);
    setIsDetectingLocation(false);

    if (result.status === 'detected' && result.district) {
      setSelectedDistrict(result.district, 'gps');
      if (!silent) {
        showToast(result.message, 'success');
      } else {
        showToast(
          `Auto-selected ${result.district.name} from your location`,
          'info'
        );
      }
      return result.district;
    }

    if (!silent) {
      showToast(result.message, result.status === 'outside_abuja' ? 'info' : 'warning');
    }
    return null;
  };

  // Automatically pick Abuja district from user location on first visit (when not manually overridden)
  useEffect(() => {
    if (isAdminRoute) return;
    try {
      const savedSource = localStorage.getItem('mb_district_source');
      const alreadyAttempted = sessionStorage.getItem('mb_auto_geo_attempted');
      if (savedSource === 'manual' || alreadyAttempted) return;
      sessionStorage.setItem('mb_auto_geo_attempted', '1');
    } catch { /* ignore */ }

    detectLocationDistrict(true).catch(() => {});
  }, [isAdminRoute]);

  // Cart
  const [cart, setCart] = useState<CartItem[]>(() => {
    const saved = localStorage.getItem('mb_cart');
    return saved ? JSON.parse(saved) : [];
  });
  const [isCartOpen, setIsCartOpen] = useState<boolean>(false);
  const [isCheckoutOpen, setIsCheckoutOpen] = useState<boolean>(false);

  // Orders & Tracking (clean empty list when Supabase is live — no fake Dr. Amina Bello mock orders)
  const [orders, setOrders] = useState<Order[]>(() => {
    const saved = localStorage.getItem('mb_orders');
    if (saved) {
      try {
        const parsed: Order[] = JSON.parse(saved);
        if (isSupabaseLive()) {
          // Strip legacy hardcoded mock order IDs if present
          return parsed.filter((o) => !['ord-1001', 'ord-1002', 'ord-1003'].includes(o.id));
        }
        return parsed;
      } catch {
        return isSupabaseLive() ? [] : INITIAL_ORDERS;
      }
    }
    return isSupabaseLive() ? [] : INITIAL_ORDERS;
  });
  const [selectedOrderForTracking, setSelectedOrderForTracking] = useState<Order | null>(null);
  const [orderAwaitingPayment, setOrderAwaitingPayment] = useState<Order | null>(null);
  const [minOrder, setMinOrder] = useState<number>(DEFAULT_STORE_SETTINGS.minOrder);

  // Called after verify-paystack confirms a payment on the server, so the
  // customer sees it at once (the database is already updated by then).
  const markOrderPaidLocally = (orderId: string, reference: string) => {
    const paidOrder = orders.find((o) => o.id === orderId);
    if (paidOrder && paidOrder.paymentStatus !== 'paid') {
      // Staff are only told about an order once its money has arrived.
      void triggerOperationalNotification({
        event: 'new_order',
        referenceNumber: paidOrder.orderNumber,
        customerName: paidOrder.customer.name,
        customerEmail: paidOrder.customer.email,
        customerPhone: paidOrder.customer.phone,
        district: paidOrder.customer.district,
        totalNaira: paidOrder.total,
        itemCount: paidOrder.items.length,
        deliveryPin: getOrderDeliveryPin(paidOrder),
      });
    }
    const apply = (o: Order): Order => {
      if (o.id !== orderId || o.paymentStatus === 'paid') return o;
      const nextStatus: OrderStatus = o.orderStatus === 'order_received' ? 'payment_confirmed' : o.orderStatus;
      return {
        ...o,
        paymentStatus: 'paid',
        deliveryDate: o.deliveryDate ?? getDeliverySchedule().nextDate,
        paymentReference: reference,
        orderStatus: nextStatus,
        statusHistory:
          nextStatus === o.orderStatus
            ? o.statusHistory
            : [
                ...o.statusHistory,
                {
                  status: nextStatus,
                  timestamp: new Date().toISOString(),
                  note: 'Payment confirmed',
                },
              ],
      };
    };
    setOrders((prev) => prev.map(apply));
    setSelectedOrderForTracking((prev) => (prev ? apply(prev) : prev));
  };

  // Custom Requests & Quotations
  const [customRequests, setCustomRequests] = useState<CustomShoppingRequest[]>(() => {
    const saved = localStorage.getItem('mb_custom_requests');
    if (saved) {
      try {
        const parsed: CustomShoppingRequest[] = JSON.parse(saved);
        if (isSupabaseLive()) {
          return parsed.filter((r) => !['req-501', 'req-502'].includes(r.id));
        }
        return parsed;
      } catch {
        return isSupabaseLive() ? [] : INITIAL_CUSTOM_REQUESTS;
      }
    }
    return isSupabaseLive() ? [] : INITIAL_CUSTOM_REQUESTS;
  });
  const [activeQuotationForModal, setActiveQuotationForModal] = useState<CustomQuotation | null>(null);

  // Returning Guest Customer Profile (stored locally in browser + backed up in Supabase CRM)
  const [customerProfile, setCustomerProfile] = useState<CustomerProfile | null>(() => {
    try {
      const saved = localStorage.getItem('mb_customer_profile');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });

  // Phone numbers this device knows (saved profile + its own orders and lists).
  // Sent with tracking lookups so the server returns full details (migration 007).
  const getKnownCustomerPhones = (): string[] => {
    let profilePhone: string | undefined;
    try {
      profilePhone = JSON.parse(localStorage.getItem('mb_customer_profile') || 'null')?.phone;
    } catch {
      profilePhone = undefined;
    }
    return collectKnownPhones(
      profilePhone,
      ordersRef.current.map((o) => o.customer?.phone),
      customRequestsRef.current.map((r) => r.phone)
    );
  };

  // Admin CRM Customers, Subscribers & Contact Leads (kept strictly in memory — NEVER persisted to localStorage)
  const [customers, setCustomers] = useState<CustomerRecord[]>(() => {
    try {
      // Remove any legacy persisted CRM PII from earlier versions
      localStorage.removeItem('mb_admin_customers');
    } catch { /* ignore */ }
    return [];
  });
  const [newsletterSubscribers, setNewsletterSubscribers] = useState<NewsletterSubscriber[]>([]);
  const [contactInquiries, setContactInquiries] = useState<ContactInquiry[]>([]);
  const mergeErrorLogsWithLocal = (dbLogs: SystemErrorLog[] | null): SystemErrorLog[] => {
    const localLogs = getLocalErrorLogs();
    const resolvedStates = getLocalResolvedStates();
    const byId = new Map<string, SystemErrorLog>();

    for (const log of dbLogs || []) {
      const localOverride = resolvedStates[log.errorId];
      byId.set(log.errorId, {
        ...log,
        status: log.status === 'resolved' ? 'resolved' : localOverride?.status || 'open',
        resolvedAt: log.resolvedAt || localOverride?.resolvedAt,
        resolutionNote: log.resolutionNote || localOverride?.resolutionNote,
        source: 'supabase',
      });
    }

    for (const local of localLogs) {
      if (!byId.has(local.errorId)) {
        const localOverride = resolvedStates[local.errorId];
        byId.set(local.errorId, {
          ...local,
          status: localOverride?.status || local.status || 'open',
          resolvedAt: localOverride?.resolvedAt || local.resolvedAt,
          resolutionNote: localOverride?.resolutionNote || local.resolutionNote,
          source: 'local',
        });
      }
    }

    return Array.from(byId.values()).sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  };

  const [errorLogs, setErrorLogs] = useState<SystemErrorLog[]>(() => mergeErrorLogsWithLocal(null));

  const refreshErrorLogs = async () => {
    if (!isSupabaseLive()) {
      setErrorLogs(mergeErrorLogsWithLocal(null));
      return;
    }
    const logs = await getErrorLogsFromDb();
    setErrorLogs(mergeErrorLogsWithLocal(logs));
  };

  const resolveErrorLog = async (
    errorId: string,
    status: 'open' | 'resolved',
    resolutionNote?: string
  ) => {
    saveLocalResolvedState(errorId, status, resolutionNote);
    const resolvedAt = status === 'resolved' ? new Date().toISOString() : undefined;
    setErrorLogs((prev) =>
      prev.map((log) =>
        log.errorId === errorId
          ? { ...log, status, resolvedAt, resolutionNote: resolutionNote?.trim() || undefined }
          : log
      )
    );
    if (isSupabaseLive()) {
      await updateErrorLogStatusInDb(errorId, status, resolutionNote);
    }
    showToast(
      status === 'resolved' ? `Marked ${errorId} as resolved` : `Reopened ${errorId}`,
      'success'
    );
  };

  const deleteErrorLog = async (errorId: string) => {
    removeLocalErrorLog(errorId);
    setErrorLogs((prev) => prev.filter((l) => l.errorId !== errorId));
    if (isSupabaseLive()) {
      const res = await deleteErrorLogInDb(errorId);
      if (!res.ok && res.error) {
        showToast(
          `Removed locally. Run the latest error_logs policies in schema.sql to delete from Supabase too.`,
          'warning'
        );
        return;
      }
    }
    showToast(`Deleted error log ${errorId}`, 'info');
  };

  const clearErrorLogs = async (mode: 'resolved' | 'all') => {
    clearLocalErrorLogs(mode);
    setErrorLogs((prev) =>
      mode === 'all' ? [] : prev.filter((l) => (l.status || 'open') !== 'resolved')
    );
    if (isSupabaseLive()) {
      const res = await clearErrorLogsInDb(mode);
      if (!res.ok && res.error) {
        showToast(
          `Cleared locally. Run the latest error_logs policies in schema.sql to clear Supabase records too.`,
          'warning'
        );
        return;
      }
    }
    showToast(mode === 'all' ? 'Cleared all error logs' : 'Cleared resolved error logs', 'success');
  };

  const logDiagnosticTestError = async (): Promise<string> => {
    const { errorId, entry } = reportAndMaskError(
      'admin.diagnostic.test',
      'Diagnostic test event triggered from Operations Desk — error logging pipeline is healthy.',
      'Diagnostic test error recorded.',
      {
        triggeredBy: adminUserRef.current?.email || 'owner',
        databaseMode: isSupabaseLive() ? 'supabase_live' : 'local_only',
      },
      'warning'
    );
    setErrorLogs((prev) => [entry, ...prev.filter((l) => l.errorId !== errorId)]);
    // Allow brief async write to Supabase before refreshing
    setTimeout(() => {
      refreshErrorLogs();
    }, 650);
    showToast(`Test error ${errorId} logged cleanly`, 'info');
    return errorId;
  };

  const normalizePhoneClient = (phone: string): string => {
    const digits = (phone || '').replace(/\D/g, '');
    if (digits.length === 10 && /^[789]/.test(digits)) return `234${digits}`;
    if (digits.length === 11 && digits.startsWith('0')) return `234${digits.slice(1)}`;
    if (digits.length === 14 && digits.startsWith('2340')) return `234${digits.slice(4)}`;
    return digits;
  };

  // Helper to build a fallback CRM view from live orders/requests if SQL migration hasn't run yet
  const deriveCustomersFromOrdersAndLists = (
    ordList: Order[],
    reqList: CustomShoppingRequest[]
  ): CustomerRecord[] => {
    const map = new Map<string, CustomerRecord>();

    for (const o of ordList) {
      const norm = normalizePhoneClient(o.customer.phone) || o.customer.email.toLowerCase();
      if (!norm) continue;
      const existing = map.get(norm);
      if (existing) {
        existing.totalOrders += 1;
        existing.totalSpent += o.total;
        if (new Date(o.createdAt) > new Date(existing.lastActivityAt)) {
          existing.lastActivityAt = o.createdAt;
          existing.name = o.customer.name;
          existing.district = o.customer.district;
          existing.address = o.customer.address;
        }
        if (new Date(o.createdAt) < new Date(existing.firstSeenAt)) {
          existing.firstSeenAt = o.createdAt;
        }
      } else {
        map.set(norm, {
          id: `cust-${norm}`,
          normalizedPhone: norm,
          name: o.customer.name,
          phone: o.customer.phone,
          email: o.customer.email,
          district: o.customer.district,
          address: o.customer.address,
          landmark: o.customer.landmark,
          deliveryInstructions: o.customer.deliveryInstructions,
          totalOrders: 1,
          totalSpent: o.total,
          customListsCount: 0,
          marketingOptIn: true,
          source: 'checkout',
          firstSeenAt: o.createdAt,
          lastActivityAt: o.createdAt,
        });
      }
    }

    for (const r of reqList) {
      const norm = normalizePhoneClient(r.phone) || r.email.toLowerCase();
      if (!norm) continue;
      const existing = map.get(norm);
      if (existing) {
        existing.customListsCount += 1;
        if (new Date(r.createdAt) > new Date(existing.lastActivityAt)) {
          existing.lastActivityAt = r.createdAt;
        }
      } else {
        map.set(norm, {
          id: `cust-${norm}`,
          normalizedPhone: norm,
          name: r.customerName,
          phone: r.phone,
          email: r.email,
          district: r.district,
          address: r.deliveryAddress,
          totalOrders: 0,
          totalSpent: 0,
          customListsCount: 1,
          marketingOptIn: true,
          source: 'custom_list',
          firstSeenAt: r.createdAt,
          lastActivityAt: r.createdAt,
        });
      }
    }

    return Array.from(map.values()).sort(
      (a, b) => new Date(b.lastActivityAt).getTime() - new Date(a.lastActivityAt).getTime()
    );
  };

  // Toast & Storefront Live Sound + Vibration Alerts
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'info' | 'warning' | 'error' } | null>(null);
  const [storefrontAlertsEnabled, setStorefrontAlertsEnabledState] = useState<boolean>(() =>
    isStorefrontAlertsEnabled()
  );
  const recentAlertDedupeRef = useRef<Map<string, number>>(new Map());

  useEffect(() => {
    initLiveAlertAudioUnlock();
  }, []);

  const showToast = (message: string, type: 'success' | 'info' | 'warning' | 'error' = 'info') => {
    setToast({ message, type });
    setTimeout(() => {
      setToast((prev) => (prev?.message === message ? null : prev));
    }, 5500);
  };

  const toggleStorefrontAlerts = () => {
    const next = !storefrontAlertsEnabled;
    setStorefrontAlertsEnabledState(next);
    setStorefrontAlertsEnabled(next);
    if (next) {
      playLiveAlertFeedback('admin_update', { force: true });
      showToast('Live sound & vibration alerts enabled', 'success');
    } else {
      showToast('Live sound & vibration alerts muted', 'info');
    }
  };

  const notifyCustomerLiveUpdate = (
    dedupeKey: string,
    kind: LiveAlertKind,
    message: string
  ) => {
    if (isAdminRouteRef.current) return;
    const now = Date.now();
    const lastFired = recentAlertDedupeRef.current.get(dedupeKey) || 0;
    if (now - lastFired < 5000) return;
    recentAlertDedupeRef.current.set(dedupeKey, now);
    if (recentAlertDedupeRef.current.size > 50) {
      for (const [k, ts] of recentAlertDedupeRef.current.entries()) {
        if (now - ts > 60_000) recentAlertDedupeRef.current.delete(k);
      }
    }
    playLiveAlertFeedback(kind);
    showToast(message, 'info');
  };

  // Tracked Order & Request IDs for Automatic Storefront Live Updates
  const readTrackedIds = (storageKey: string): string[] => {
    try {
      const raw = localStorage.getItem(storageKey);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  };

  const rememberTrackedId = (storageKey: string, ...ids: string[]) => {
    try {
      const current = new Set(readTrackedIds(storageKey));
      ids.filter(Boolean).forEach((id) => current.add(id));
      localStorage.setItem(storageKey, JSON.stringify(Array.from(current)));
    } catch { /* ignore storage errors */ }
  };

  // Refs to prevent stale closures in Realtime & automatic background sync
  const ordersRef = useRef<Order[]>(orders);
  const customRequestsRef = useRef<CustomShoppingRequest[]>(customRequests);
  const adminUserRef = useRef<AdminSession | null>(adminUser);
  const isAdminRouteRef = useRef<boolean>(isAdminRoute);

  useEffect(() => { ordersRef.current = orders; }, [orders]);
  useEffect(() => { customRequestsRef.current = customRequests; }, [customRequests]);
  useEffect(() => { adminUserRef.current = adminUser; }, [adminUser]);
  useEffect(() => { isAdminRouteRef.current = isAdminRoute; }, [isAdminRoute]);

  // Keep selectedOrderForTracking automatically synced when live orders update
  useEffect(() => {
    setSelectedOrderForTracking((current) => {
      if (!current) return null;
      const updated = orders.find((o) => o.id === current.id || o.orderNumber === current.orderNumber);
      return updated || current;
    });
  }, [orders]);

  // Supabase Live Sync State (Low-Egress Scoped Sync + 1-min Storefront Catalog Cache)
  const CATALOG_CACHE_TS_KEY = 'mb_catalog_cached_at';
  const CATALOG_CACHE_TTL_MS = 60 * 1000;
  const isLiveDatabase = isSupabaseLive();
  const [isSyncingData, setIsSyncingData] = useState<boolean>(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [isFullHistoryLoaded, setIsFullHistoryLoaded] = useState<boolean>(false);
  const isFullHistoryLoadedRef = useRef<boolean>(false);
  const syncInFlightRef = useRef<boolean>(false);
  const pendingWriteCountRef = useRef<number>(0);
  const writeGenerationRef = useRef<number>(0);
  const lastCatalogSyncAtRef = useRef<number>((() => {
    if (typeof window === 'undefined' || checkIsAdminUrl()) return 0;
    try {
      const hasCachedProducts = Boolean(localStorage.getItem('mb_products'));
      const hasCachedCategories = Boolean(localStorage.getItem('mb_categories'));
      const ts = Number(localStorage.getItem(CATALOG_CACHE_TS_KEY) || 0);
      if (hasCachedProducts && hasCachedCategories && ts > 0 && Date.now() - ts < CATALOG_CACHE_TTL_MS) {
        return ts;
      }
    } catch { /* ignore */ }
    return 0;
  })());
  const lastFocusSyncAtRef = useRef<number>(Date.now());
  const lastTrackedSyncAtRef = useRef<number>(0);

  const invalidateCatalogCacheTimestamp = () => {
    lastCatalogSyncAtRef.current = 0;
    try {
      localStorage.removeItem(CATALOG_CACHE_TS_KEY);
    } catch { /* ignore */ }
  };

  type SyncScope = 'catalog' | 'orders' | 'requests' | 'crm' | 'tracked';

  const syncFromSupabase = async (
    silent: boolean = true,
    scopes: 'all' | Set<SyncScope> = 'all',
    forceCatalog: boolean = false
  ) => {
    if (!isSupabaseLive() || syncInFlightRef.current || pendingWriteCountRef.current > 0) return;
    syncInFlightRef.current = true;
    const syncStartGen = writeGenerationRef.current;
    setIsSyncingData(true);

    const wants = (scope: SyncScope) => scopes === 'all' || scopes.has(scope);

    try {
      // 1. Catalogue (Products & Categories): 1-min storefront cache (instant invalidation on Realtime edits); Admin always fresh
      const catalogStale = Date.now() - lastCatalogSyncAtRef.current > CATALOG_CACHE_TTL_MS;
      if (wants('catalog') && (forceCatalog || !silent || isAdminRouteRef.current || lastCatalogSyncAtRef.current === 0 || catalogStale || scopes !== 'all')) {
        const [liveCategories, liveProducts] = await Promise.all([
          getCategories(),
          getProducts(isAdminRouteRef.current && adminUserRef.current?.authMode === 'supabase'),
        ]);

        // Never overwrite state if a staff catalogue write began while this read was in flight
        if (pendingWriteCountRef.current === 0 && writeGenerationRef.current === syncStartGen) {
          if (liveCategories && liveCategories.length > 0) {
            setCategories(liveCategories);
          }
          if (liveProducts && liveProducts.length > 0) {
            setProducts(liveProducts);
          }
          const nowTs = Date.now();
          lastCatalogSyncAtRef.current = nowTs;
          try {
            localStorage.setItem(CATALOG_CACHE_TS_KEY, String(nowTs));
          } catch { /* ignore */ }
        }
      }

      const activeAdmin = adminUserRef.current;

      if (isAdminRouteRef.current && activeAdmin?.authMode === 'supabase') {
        // 2. Admin Operations Desk: bounded to latest 120 orders & 80 lists by default to minimize egress (0 = full lifetime history)
        const needOrders = wants('orders');
        const needRequests = wants('requests');
        const needCrm = wants('crm');
        const ordersLimit = isFullHistoryLoadedRef.current ? 0 : 120;
        const requestsLimit = isFullHistoryLoadedRef.current ? 0 : 80;

        const [liveOrders, liveRequests, liveCustomers, liveSubscribers, liveInquiries] = await Promise.all([
          needOrders ? getOrdersFromDb(ordersLimit) : Promise.resolve(null),
          needRequests ? getCustomRequestsFromDb(requestsLimit) : Promise.resolve(null),
          needCrm ? getCustomersFromDb() : Promise.resolve(null),
          needCrm ? getNewsletterSubscribersFromDb() : Promise.resolve(null),
          needCrm ? getContactMessagesFromDb() : Promise.resolve(null),
        ]);

        const effectiveOrders = liveOrders !== null ? liveOrders : ordersRef.current;
        const effectiveRequests = liveRequests !== null ? liveRequests : customRequestsRef.current;

        if (liveOrders !== null) {
          setOrders(liveOrders);
        }
        if (liveRequests !== null) {
          setCustomRequests(liveRequests);
        }
        if (needCrm) {
          if (liveCustomers !== null && liveCustomers.length > 0) {
            setCustomers(liveCustomers);
          } else {
            setCustomers(deriveCustomersFromOrdersAndLists(effectiveOrders, effectiveRequests));
          }
          if (liveSubscribers !== null) {
            setNewsletterSubscribers(liveSubscribers);
          }
          if (liveInquiries !== null) {
            setContactInquiries(liveInquiries);
          }
        } else if (needOrders || needRequests) {
          // Keep derived directory metrics fresh without querying CRM tables
          setCustomers((prev) =>
            prev.length > 0 ? prev : deriveCustomersFromOrdersAndLists(effectiveOrders, effectiveRequests)
          );
        }
      } else if (wants('tracked')) {
        // 3. Customer Storefront: fetch ONLY tracked orders/lists if the customer actually has any
        const orderKeys = Array.from(
          new Set([
            ...readTrackedIds('mb_tracked_order_ids'),
            ...ordersRef.current.flatMap((o) => [o.id, o.orderNumber]),
          ])
        );
        const requestKeys = Array.from(
          new Set([
            ...readTrackedIds('mb_tracked_request_ids'),
            ...customRequestsRef.current.flatMap((r) => [r.id, r.requestNumber]),
          ])
        );

        if (orderKeys.length > 0 || requestKeys.length > 0) {
          const knownPhones = getKnownCustomerPhones();
          const [rawTrackedOrders, rawTrackedRequests] = await Promise.all([
            orderKeys.length > 0 ? getTrackedOrdersFromDb(orderKeys, knownPhones) : Promise.resolve(null),
            requestKeys.length > 0 ? getTrackedCustomRequestsFromDb(requestKeys, knownPhones) : Promise.resolve(null),
          ]);
          // Keep personal details this device already has if the server sent a
          // status-only row (migration 007).
          const prevOrdersById = new Map(ordersRef.current.map((o) => [o.id, o]));
          const prevRequestsById = new Map(customRequestsRef.current.map((r) => [r.id, r]));
          const trackedOrders = rawTrackedOrders
            ? rawTrackedOrders.map((o) => mergeTrackedOrder(prevOrdersById.get(o.id), o))
            : null;
          const trackedRequests = rawTrackedRequests
            ? rawTrackedRequests.map((r) => mergeTrackedRequest(prevRequestsById.get(r.id), r))
            : null;

          if (trackedOrders && trackedOrders.length > 0) {
            const prevById = new Map(ordersRef.current.map((o) => [o.id, o]));
            let detectedOrderAlert: { key: string; msg: string } | null = null;
            for (const fresh of trackedOrders) {
              const prev = prevById.get(fresh.id);
              if (!prev) continue;
              const prevHistLen = prev.statusHistory?.length || 0;
              const freshHistLen = fresh.statusHistory?.length || 0;
              const statusChanged = prev.orderStatus !== fresh.orderStatus;
              const riderChanged =
                (prev.assignedRider?.name || '') !== (fresh.assignedRider?.name || '') ||
                (prev.assignedRider?.eta || '') !== (fresh.assignedRider?.eta || '');
              if (statusChanged || riderChanged || freshHistLen > prevHistLen) {
                const latestNote = fresh.statusHistory?.[freshHistLen - 1]?.note;
                detectedOrderAlert = {
                  key: `ord:${fresh.id}:${fresh.orderStatus}:${freshHistLen}`,
                  msg: `Live Update · Order #${fresh.orderNumber}: ${formatOrderStatusLabel(fresh.orderStatus)}${latestNote ? ` — ${latestNote}` : ''}`,
                };
                break;
              }
            }

            setOrders((prev) => {
              const byId = new Map(trackedOrders.map((o) => [o.id, o]));
              const merged = [...trackedOrders];
              for (const localOrd of prev) {
                if (!byId.has(localOrd.id)) {
                  merged.push(localOrd);
                }
              }
              return merged.sort(
                (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
              );
            });

            if (detectedOrderAlert) {
              notifyCustomerLiveUpdate(detectedOrderAlert.key, 'admin_update', detectedOrderAlert.msg);
            }
          }

          if (trackedRequests && trackedRequests.length > 0) {
            const prevReqById = new Map(customRequestsRef.current.map((r) => [r.id, r]));
            let detectedReqAlert: { key: string; msg: string } | null = null;
            for (const fresh of trackedRequests) {
              const prev = prevReqById.get(fresh.id);
              if (!prev) continue;
              const prevHistLen = prev.statusHistory?.length || 0;
              const freshHistLen = fresh.statusHistory?.length || 0;
              const statusChanged = prev.status !== fresh.status;
              const quoteArrived =
                Boolean(fresh.quotation) &&
                (prev.quotation?.id !== fresh.quotation?.id ||
                  prev.quotation?.totalPayable !== fresh.quotation?.totalPayable);
              if (statusChanged || quoteArrived || freshHistLen > prevHistLen) {
                const summary = quoteArrived && fresh.quotation
                  ? `Quotation ${fresh.quotation.quotationNumber} ready (₦${fresh.quotation.totalPayable.toLocaleString()})`
                  : fresh.status.replace(/_/g, ' ');
                detectedReqAlert = {
                  key: `req:${fresh.id}:${fresh.status}:${freshHistLen}:${fresh.quotation?.id || ''}`,
                  msg: `Live Update · Custom List #${fresh.requestNumber}: ${summary}`,
                };
                break;
              }
            }

            setCustomRequests((prev) => {
              const byId = new Map(trackedRequests.map((r) => [r.id, r]));
              const merged = [...trackedRequests];
              for (const localReq of prev) {
                if (!byId.has(localReq.id)) {
                  merged.push(localReq);
                }
              }
              return merged.sort(
                (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
              );
            });

            if (detectedReqAlert) {
              notifyCustomerLiveUpdate(detectedReqAlert.key, 'admin_update', detectedReqAlert.msg);
            }
          }
          lastTrackedSyncAtRef.current = Date.now();
        }
      }

      setLastSyncedAt(new Date().toISOString());
      if (!silent) {
        showToast('Live data updated', 'success');
      }
    } catch (err) {
      console.error('Automatic Supabase sync error:', err);
    } finally {
      syncInFlightRef.current = false;
      setIsSyncingData(false);
    }
  };

  const loadFullAdminHistory = async () => {
    if (!isSupabaseLive() || !isAdminRouteRef.current) return;
    isFullHistoryLoadedRef.current = true;
    setIsFullHistoryLoaded(true);
    await syncFromSupabase(false, new Set<SyncScope>(['orders', 'requests']));
  };

  const optimizeDatabaseStorage = async (retentionDays: number = 30) => {
    const res = await runStorageHygieneInDb(retentionDays);
    if (res.ok) {
      const totalFreed =
        (res.clearedPhotos || 0) + (res.prunedRateLimits || 0) + (res.prunedErrors || 0);
      showToast(
        totalFreed > 0
          ? `Storage optimized: cleared ${res.clearedPhotos || 0} old list photos, ${res.prunedRateLimits || 0} rate-limit logs & ${res.prunedErrors || 0} resolved errors.`
          : 'Database is already clean — no expired photos or logs older than 30 days found.',
        'success'
      );
      if ((res.clearedPhotos || 0) > 0) {
        void syncFromSupabase(true, new Set<SyncScope>(['requests']));
      }
      if ((res.prunedErrors || 0) > 0) {
        void refreshErrorLogs();
      }
    } else if (res.error) {
      showToast(res.error, 'warning');
    }
    return res;
  };

  // Low-Egress Sync Lifecycle:
  // - Initial load honors 1-min storefront catalog cache (Admin always loads fresh)
  // - Admin uses scoped Realtime WebSockets + gentle 3-min orders/lists fallback (NO 8s polling!)
  // - Storefront uses single lightweight Realtime push channel (0 idle HTTP polling egress!)
  useEffect(() => {
    if (!isSupabaseLive()) return;

    const isAuthedAdmin = isAdminRoute && adminUser?.authMode === 'supabase';

    // Initial mount load (Admin forces fresh catalog; Storefront respects 1-min local cache)
    syncFromSupabase(true, 'all', isAuthedAdmin || lastCatalogSyncAtRef.current === 0);

    let unsubscribeRealtime = () => {};
    let adminFallbackInterval: number | null = null;

    if (isAuthedAdmin) {
      // Admin ONLY: Scoped Realtime updates only the specific domain that changed
      unsubscribeRealtime = subscribeToLiveChanges((changedScopes) => {
        syncFromSupabase(true, changedScopes, changedScopes.has('catalog'));
      });

      // Gentle 3-minute safety fallback for active Orders/Lists only (never re-downloads Catalog or CRM)
      adminFallbackInterval = window.setInterval(() => {
        if (document.visibilityState === 'visible') {
          syncFromSupabase(true, new Set<SyncScope>(['orders', 'requests']));
        }
      }, 180_000);
    } else if (!isAdminRoute) {
      // Storefront Live Push: 0 idle HTTP polling egress; wakes up instantly ONLY when Admin sends an update!
      unsubscribeRealtime = subscribeToStorefrontLiveUpdates({
        onBroadcast: (evt: StorefrontBroadcastEvent) => {
          if (evt.kind === 'catalog_update') {
            invalidateCatalogCacheTimestamp();
            syncFromSupabase(true, new Set<SyncScope>(['catalog']), true);
            notifyCustomerLiveUpdate(
              `catalog:${evt.summary}`,
              'catalog_update',
              `Live Store Update: ${evt.summary}`
            );
            return;
          }

          if (evt.kind === 'order_update') {
            const trackedOrderKeys = new Set([
              ...readTrackedIds('mb_tracked_order_ids'),
              ...ordersRef.current.flatMap((o) => [o.id, o.orderNumber]),
            ]);
            const matchesCustomer =
              (evt.refId && trackedOrderKeys.has(evt.refId)) ||
              (evt.refNumber && trackedOrderKeys.has(evt.refNumber));
            if (matchesCustomer) {
              syncFromSupabase(true, new Set<SyncScope>(['tracked']));
              notifyCustomerLiveUpdate(
                `broadcast:ord:${evt.refId || evt.refNumber}:${evt.summary}`,
                'admin_update',
                `Live Update from Food Basket: ${evt.summary}`
              );
            }
            return;
          }

          if (evt.kind === 'custom_list_update') {
            const trackedReqKeys = new Set([
              ...readTrackedIds('mb_tracked_request_ids'),
              ...customRequestsRef.current.flatMap((r) => [r.id, r.requestNumber]),
            ]);
            const matchesCustomer =
              (evt.refId && trackedReqKeys.has(evt.refId)) ||
              (evt.refNumber && trackedReqKeys.has(evt.refNumber));
            if (matchesCustomer) {
              syncFromSupabase(true, new Set<SyncScope>(['tracked']));
              notifyCustomerLiveUpdate(
                `broadcast:req:${evt.refId || evt.refNumber}:${evt.summary}`,
                'admin_update',
                `Live Update from Food Basket: ${evt.summary}`
              );
            }
          }
        },
        onCatalogDbChange: () => {
          invalidateCatalogCacheTimestamp();
          syncFromSupabase(true, new Set<SyncScope>(['catalog']), true);
          notifyCustomerLiveUpdate(
            'catalog:db_change',
            'catalog_update',
            'Live Store Update: Fresh product prices & availability updated'
          );
        },
      });
    }

    const handleVisibilityOrFocus = () => {
      if (document.visibilityState !== 'visible') return;
      // Strict 60-second cooldown prevents burst egress on rapid tab switching
      if (Date.now() - lastFocusSyncAtRef.current < 60_000) return;
      lastFocusSyncAtRef.current = Date.now();

      if (isAuthedAdmin) {
        syncFromSupabase(true, new Set<SyncScope>(['orders', 'requests']));
      } else {
        const hasTracked =
          readTrackedIds('mb_tracked_order_ids').length > 0 ||
          readTrackedIds('mb_tracked_request_ids').length > 0;
        if (hasTracked) {
          syncFromSupabase(true, new Set<SyncScope>(['tracked']));
        }
      }
    };

    window.addEventListener('focus', handleVisibilityOrFocus);
    document.addEventListener('visibilitychange', handleVisibilityOrFocus);

    return () => {
      unsubscribeRealtime();
      if (adminFallbackInterval !== null) window.clearInterval(adminFallbackInterval);
      window.removeEventListener('focus', handleVisibilityOrFocus);
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
    };
  }, [adminUser?.email, adminUser?.authMode, isAdminRoute]);

  // Customer Order Tracker Sync: ONLY active while customer is viewing /orders with an open order/list
  useEffect(() => {
    if (!isSupabaseLive() || isAdminRoute || activeTab !== 'account') return;

    const hasTracked =
      readTrackedIds('mb_tracked_order_ids').length > 0 ||
      readTrackedIds('mb_tracked_request_ids').length > 0 ||
      ordersRef.current.length > 0 ||
      customRequestsRef.current.length > 0;

    if (!hasTracked) return;

    // Immediate fresh check when opening /orders (with 15s cooldown)
    if (Date.now() - lastTrackedSyncAtRef.current >= 15_000) {
      syncFromSupabase(true, new Set<SyncScope>(['tracked']));
    }

    // Gentle 45-second status check ONLY while viewing /orders and at least 1 order/list is still active
    const trackerInterval = window.setInterval(() => {
      if (document.visibilityState !== 'visible') return;
      const hasActiveOrder = ordersRef.current.some(
        (o) => !['delivered', 'cancelled', 'refunded'].includes(o.orderStatus)
      );
      const hasActiveRequest = customRequestsRef.current.some(
        (r) => !['approved', 'declined'].includes(r.status)
      );
      if (hasActiveOrder || hasActiveRequest) {
        syncFromSupabase(true, new Set<SyncScope>(['tracked']));
      }
    }, 45_000);

    return () => window.clearInterval(trackerInterval);
  }, [activeTab, isAdminRoute]);

  const trackByReference = async (
    referenceCode: string
  ): Promise<{ ok: boolean; type?: 'order' | 'custom_request'; message: string }> => {
    const code = referenceCode.trim().toUpperCase();
    if (!code) {
      return { ok: false, message: 'Enter an Order Number (e.g. MB-ABJ-...) or Request Number (REQ-ABJ-...)' };
    }

    // Check existing state first
    const localOrder = ordersRef.current.find(
      (o) => o.orderNumber.toUpperCase() === code || o.id.toUpperCase() === code
    );
    if (localOrder) {
      rememberTrackedId('mb_tracked_order_ids', localOrder.id, localOrder.orderNumber);
      setSelectedOrderForTracking(localOrder);
      syncFromSupabase(true, new Set<SyncScope>(['tracked']));
      return { ok: true, type: 'order', message: `Tracking live order ${localOrder.orderNumber}` };
    }

    const localReq = customRequestsRef.current.find(
      (r) => r.requestNumber.toUpperCase() === code || r.id.toUpperCase() === code
    );
    if (localReq) {
      rememberTrackedId('mb_tracked_request_ids', localReq.id, localReq.requestNumber);
      syncFromSupabase(true, new Set<SyncScope>(['tracked']));
      return { ok: true, type: 'custom_request', message: `Found custom shopping list ${localReq.requestNumber}` };
    }

    // Query live Supabase database
    if (isSupabaseLive()) {
      const [foundOrders, foundRequests] = await Promise.all([
        getTrackedOrdersFromDb([code], getKnownCustomerPhones()),
        getTrackedCustomRequestsFromDb([code], getKnownCustomerPhones()),
      ]);

      if (foundOrders && foundOrders.length > 0) {
        const match = foundOrders[0];
        rememberTrackedId('mb_tracked_order_ids', match.id, match.orderNumber);
        setOrders((prev) => [match, ...prev.filter((o) => o.id !== match.id)]);
        setSelectedOrderForTracking(match);
        showToast(`Live order ${match.orderNumber} loaded!`, 'success');
        return { ok: true, type: 'order', message: `Tracking live order ${match.orderNumber}` };
      }

      if (foundRequests && foundRequests.length > 0) {
        const match = foundRequests[0];
        rememberTrackedId('mb_tracked_request_ids', match.id, match.requestNumber);
        setCustomRequests((prev) => [match, ...prev.filter((r) => r.id !== match.id)]);
        showToast(`Live custom list ${match.requestNumber} loaded!`, 'success');
        return { ok: true, type: 'custom_request', message: `Found custom shopping list ${match.requestNumber}` };
      }
    }

    return { ok: false, message: `No order or custom list found matching "${code}".` };
  };

  // Persist Customer Profile locally so returning buyers see their name & saved details
  useEffect(() => {
    if (customerProfile) {
      localStorage.setItem('mb_customer_profile', JSON.stringify(customerProfile));
    } else {
      localStorage.removeItem('mb_customer_profile');
    }
  }, [customerProfile]);

  // If running locally (offline), keep Admin CRM list derived automatically from orders/lists
  useEffect(() => {
    if (!isSupabaseLive() || adminUser?.authMode !== 'supabase') {
      setCustomers((prev) =>
        prev.length > 0 ? prev : deriveCustomersFromOrdersAndLists(orders, customRequests)
      );
    }
  }, [orders, customRequests, adminUser?.authMode]);

  const saveCustomerProfile = (profile: CustomerProfile) => {
    setCustomerProfile(profile);
    const matchedDistrict = districts.find((d) => d.name === profile.district);
    if (matchedDistrict) setSelectedDistrict(matchedDistrict);
    recordCustomerActivityInDb({
      name: profile.name,
      phone: profile.phone,
      email: profile.email,
      district: profile.district,
      address: profile.address,
      landmark: profile.landmark,
      deliveryInstructions: profile.deliveryInstructions,
      marketingOptIn: profile.marketingOptIn ?? true,
      source: 'checkout',
    }).catch(() => {});
  };

  const clearCustomerProfile = () => {
    setCustomerProfile(null);
    setOrders([]);
    setCustomRequests([]);
    setSelectedOrderForTracking(null);
    try {
      localStorage.removeItem('mb_tracked_order_ids');
      localStorage.removeItem('mb_tracked_request_ids');
      localStorage.removeItem('mb_orders');
      localStorage.removeItem('mb_custom_requests');
    } catch { /* ignore */ }
    showToast('Cleared saved browser profile on this device', 'info');
  };

  // Zero-Password Customer Recovery (restores profile, orders & custom lists after cache clear or device switch)
  const restoreCustomerSession = async (
    phone: string,
    email: string
  ): Promise<{ ok: boolean; ordersCount: number; requestsCount: number; message: string }> => {
    const cleanPhone = phone.trim();
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanPhone || !cleanEmail) {
      return {
        ok: false,
        ordersCount: 0,
        requestsCount: 0,
        message: 'Please enter both your WhatsApp phone number and email address.',
      };
    }

    // 1. Live Supabase Lookup (works across cleared cache, new browsers & new phones)
    if (isSupabaseLive()) {
      const restored = await restoreCustomerHistoryFromDb(cleanPhone, cleanEmail);
      if (restored.error) {
        return {
          ok: false,
          ordersCount: 0,
          requestsCount: 0,
          message: restored.error,
        };
      }
      if (restored.found) {
        if (restored.profile) {
          setCustomerProfile(restored.profile);
          const dist = districts.find((d) => d.name === restored.profile?.district);
          if (dist) setSelectedDistrict(dist);
        }

        if (restored.orders.length > 0) {
          rememberTrackedId(
            'mb_tracked_order_ids',
            ...restored.orders.flatMap((o) => [o.id, o.orderNumber])
          );
          setOrders((prev) => {
            const byId = new Map(restored.orders.map((o) => [o.id, o]));
            const merged = [...restored.orders, ...prev.filter((o) => !byId.has(o.id))];
            return merged.sort(
              (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
            );
          });
          setSelectedOrderForTracking(restored.orders[0]);
        }

        if (restored.customRequests.length > 0) {
          rememberTrackedId(
            'mb_tracked_request_ids',
            ...restored.customRequests.flatMap((r) => [r.id, r.requestNumber])
          );
          setCustomRequests((prev) => {
            const byId = new Map(restored.customRequests.map((r) => [r.id, r]));
            const merged = [...restored.customRequests, ...prev.filter((r) => !byId.has(r.id))];
            return merged.sort(
              (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
            );
          });
        }

        const displayName = restored.profile?.name ? `Welcome back, ${restored.profile.name}!` : 'History restored!';
        const summary = `${displayName} Loaded ${restored.orders.length} order${restored.orders.length === 1 ? '' : 's'} and ${restored.customRequests.length} custom list${restored.customRequests.length === 1 ? '' : 's'}.`;
        showToast(summary, 'success');
        return {
          ok: true,
          ordersCount: restored.orders.length,
          requestsCount: restored.customRequests.length,
          message: summary,
        };
      }
    }

    // 2. Local fallback match
    const normInput = normalizePhoneClient(cleanPhone);
    const localMatchedOrders = ordersRef.current.filter(
      (o) =>
        normalizePhoneClient(o.customer.phone) === normInput &&
        o.customer.email.trim().toLowerCase() === cleanEmail
    );
    const localMatchedReqs = customRequestsRef.current.filter(
      (r) =>
        normalizePhoneClient(r.phone) === normInput &&
        r.email.trim().toLowerCase() === cleanEmail
    );

    if (localMatchedOrders.length > 0 || localMatchedReqs.length > 0) {
      const firstOrd = localMatchedOrders[0];
      const firstReq = localMatchedReqs[0];
      const restoredProf: CustomerProfile = firstOrd
        ? {
            name: firstOrd.customer.name,
            phone: firstOrd.customer.phone,
            email: firstOrd.customer.email,
            address: firstOrd.customer.address,
            district: firstOrd.customer.district,
            landmark: firstOrd.customer.landmark,
            deliveryInstructions: firstOrd.customer.deliveryInstructions,
          }
        : {
            name: firstReq.customerName,
            phone: firstReq.phone,
            email: firstReq.email,
            address: firstReq.deliveryAddress,
            district: firstReq.district,
          };
      setCustomerProfile(restoredProf);
      if (firstOrd) setSelectedOrderForTracking(firstOrd);
      const summary = `Welcome back, ${restoredProf.name}! Found ${localMatchedOrders.length} orders and ${localMatchedReqs.length} custom lists.`;
      showToast(summary, 'success');
      return {
        ok: true,
        ordersCount: localMatchedOrders.length,
        requestsCount: localMatchedReqs.length,
        message: summary,
      };
    }

    return {
      ok: false,
      ordersCount: 0,
      requestsCount: 0,
      message:
        'No past records matched that phone number and email together. Double-check the exact phone and email used on your previous order.',
    };
  };

  const subscribeNewsletter = async (email: string, phone?: string) => {
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail) return;
    await saveNewsletterSubscriberInDb(cleanEmail, phone);
    setNewsletterSubscribers((prev) =>
      prev.some((s) => s.email === cleanEmail)
        ? prev
        : [{ id: `sub-${Date.now()}`, email: cleanEmail, phone, createdAt: new Date().toISOString() }, ...prev]
    );
    showToast('Subscribed to Abuja weekly market price updates!', 'success');
  };

  const submitContactInquiry = async (inquiry: {
    name: string;
    email: string;
    phone?: string;
    subject: string;
    message: string;
  }) => {
    await saveContactMessageInDb(inquiry);
    setContactInquiries((prev) => [
      { id: `msg-${Date.now()}`, ...inquiry, createdAt: new Date().toISOString() },
      ...prev,
    ]);
    showToast('Your message has been sent to our Abuja customer support desk', 'success');
  };

  // Safe LocalStorage Sync (never crashes on storage quota)
  const safeStore = (key: string, value: unknown) => {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch (err) {
      console.warn(`LocalStorage cache skipped for ${key}:`, err);
    }
  };

  useEffect(() => { safeStore('mb_cart', cart); }, [cart]);
  // Buying costs (staff only) are never written to this browser's storage.
  useEffect(() => {
    safeStore(
      'mb_products',
      products.map((p) => ({
        ...p,
        variants: p.variants.map(({ obmSupplyPrice: _s, marketPurchaseEstCost: _m, marvabMarkup: _o, ...v }) => v),
      }))
    );
  }, [products]);

  useEffect(() => {
    void fetchMinOrder().then((value) => {
      if (value !== null) setMinOrder(value);
    });
  }, []);

  // Empty the basket only once its payment is confirmed, however late that is.
  useEffect(() => {
    const pending = readPendingCheckout();
    if (!pending || !orders.some((o) => o.id === pending.orderId && o.paymentStatus === 'paid')) return;
    localStorage.removeItem('mb_pending_checkout');
    setCart((current) => (pending.signature.startsWith(`${cartSignature(current)}||`) ? [] : current));
  }, [orders]);
  useEffect(() => { safeStore('mb_categories', categories); }, [categories]);
  useEffect(() => { safeStore('mb_orders', orders); }, [orders]);
  useEffect(() => { safeStore('mb_custom_requests', customRequests); }, [customRequests]);

  // Instant Cross-Tab Sync (BroadcastChannel + storage event — works even with large uploaded images)
  const broadcastRef = useRef<BroadcastChannel | null>(null);

  useEffect(() => {
    if (typeof BroadcastChannel !== 'undefined') {
      const channel = new BroadcastChannel('foodbasket-live-sync');
      broadcastRef.current = channel;
      channel.onmessage = (event) => {
        const msg = event.data;
        if (!msg || typeof msg !== 'object') return;
        if (msg.type === 'PRODUCTS_UPDATED' && Array.isArray(msg.payload)) {
          setProducts(msg.payload);
          if (!isAdminRouteRef.current) {
            notifyCustomerLiveUpdate(
              `tab:products:${msg.summary || 'updated'}`,
              'catalog_update',
              `Live Store Update: ${msg.summary || 'Product prices & catalog updated'}`
            );
          }
        } else if (msg.type === 'CATEGORIES_UPDATED' && Array.isArray(msg.payload)) {
          setCategories(msg.payload);
          if (!isAdminRouteRef.current) {
            notifyCustomerLiveUpdate(
              `tab:categories:${msg.summary || 'updated'}`,
              'catalog_update',
              `Live Store Update: ${msg.summary || 'Store categories updated'}`
            );
          }
        } else if (msg.type === 'ORDER_ADMIN_UPDATED' && msg.payload) {
          const updatedOrd = msg.payload as Order;
          const trackedOrderKeys = new Set([
            ...readTrackedIds('mb_tracked_order_ids'),
            ...ordersRef.current.flatMap((o) => [o.id, o.orderNumber]),
          ]);
          if (trackedOrderKeys.has(updatedOrd.id) || trackedOrderKeys.has(updatedOrd.orderNumber)) {
            setOrders((prev) =>
              prev.some((o) => o.id === updatedOrd.id)
                ? prev.map((o) => (o.id === updatedOrd.id ? updatedOrd : o))
                : [updatedOrd, ...prev]
            );
            if (!isAdminRouteRef.current) {
              notifyCustomerLiveUpdate(
                `tab:ord:${updatedOrd.id}:${updatedOrd.orderStatus}:${updatedOrd.statusHistory?.length || 0}`,
                'admin_update',
                `Live Update from Food Basket: ${msg.summary || `Order #${updatedOrd.orderNumber} updated`}`
              );
            }
          }
        } else if (msg.type === 'CUSTOM_LIST_ADMIN_UPDATED' && msg.payload) {
          const updatedReq = msg.payload as CustomShoppingRequest;
          const trackedReqKeys = new Set([
            ...readTrackedIds('mb_tracked_request_ids'),
            ...customRequestsRef.current.flatMap((r) => [r.id, r.requestNumber]),
          ]);
          if (trackedReqKeys.has(updatedReq.id) || trackedReqKeys.has(updatedReq.requestNumber)) {
            setCustomRequests((prev) =>
              prev.some((r) => r.id === updatedReq.id)
                ? prev.map((r) => (r.id === updatedReq.id ? updatedReq : r))
                : [updatedReq, ...prev]
            );
            if (!isAdminRouteRef.current) {
              notifyCustomerLiveUpdate(
                `tab:req:${updatedReq.id}:${updatedReq.status}:${updatedReq.statusHistory?.length || 0}`,
                'admin_update',
                `Live Update from Food Basket: ${msg.summary || `Custom List #${updatedReq.requestNumber} updated`}`
              );
            }
          }
        } else if (msg.type === 'CUSTOM_REQUEST_EDITED' && msg.payload) {
          const editedReq = msg.payload as CustomShoppingRequest;
          setCustomRequests((prev) =>
            prev.some((r) => r.id === editedReq.id)
              ? prev.map((r) => (r.id === editedReq.id ? editedReq : r))
              : [editedReq, ...prev]
          );
          syncFromSupabase(true, new Set<SyncScope>(['requests', 'tracked']));
        } else if (msg.type === 'SYNC_REQUEST') {
          syncFromSupabase(true, new Set<SyncScope>(['orders', 'requests', 'tracked']));
        }
      };
      return () => {
        channel.close();
        broadcastRef.current = null;
      };
    }
  }, []);

  useEffect(() => {
    const handleStorageChange = (e: StorageEvent) => {
      if (!e.newValue) return;
      try {
        // Stored products have no cost prices, so they must not replace the admin's list.
        if (e.key === 'mb_products' && !isAdminRouteRef.current) {
          setProducts(JSON.parse(e.newValue));
        } else if (e.key === 'mb_categories') {
          setCategories(JSON.parse(e.newValue));
        }
      } catch { /* ignore parse errors */ }
    };
    window.addEventListener('storage', handleStorageChange);
    return () => window.removeEventListener('storage', handleStorageChange);
  }, []);

  // Keep cart item names, images & variant prices synced live when Admin updates catalog
  useEffect(() => {
    if (products.length === 0) return;
    setCart((prev) => {
      let changed = false;
      const next = prev.map((item) => {
        const liveProd = products.find((p) => p.id === item.productId);
        if (!liveProd) return item;
        const liveVariant = liveProd.variants.find((v) => v.id === item.variantId);
        const nextPrice = liveVariant ? liveVariant.price : item.unitPrice;
        const nextVariantName = liveVariant ? liveVariant.name : item.variantName;
        if (
          liveProd.name !== item.productName ||
          liveProd.image !== item.image ||
          nextPrice !== item.unitPrice ||
          nextVariantName !== item.variantName
        ) {
          changed = true;
          return {
            ...item,
            productName: liveProd.name,
            localName: liveProd.localName,
            image: liveProd.image,
            variantName: nextVariantName,
            unitPrice: nextPrice,
          };
        }
        return item;
      });
      return changed ? next : prev;
    });
  }, [products]);

  // Cart Calculations
  const cartCount = cart.reduce((total, item) => total + item.quantity, 0);
  const cartSubtotal = cart.reduce((total, item) => total + item.unitPrice * item.quantity, 0);

  const addToCart = (product: Product, variant: ProductVariant, quantity: number = 1, instructions?: string) => {
    const safeQty = Math.min(500, Math.max(1, Math.floor(Number(quantity) || 1)));
    setCart(prev => {
      const existingIndex = prev.findIndex(item => item.productId === product.id && item.variantId === variant.id);
      if (existingIndex > -1) {
        const updated = [...prev];
        updated[existingIndex].quantity = Math.min(500, updated[existingIndex].quantity + safeQty);
        if (instructions) {
          updated[existingIndex].specialInstructions = instructions;
        }
        return updated;
      } else {
        return [
          ...prev,
          {
            productId: product.id,
            variantId: variant.id,
            productName: product.name,
            localName: product.localName,
            variantName: variant.name,
            unit: variant.unit,
            unitPrice: variant.price, // Display estimate only — authoritative price is verified on server at checkout
            quantity: safeQty,
            image: product.image,
            specialInstructions: instructions || '',
          }
        ];
      }
    });
    showToast(`Added ${safeQty}x ${variant.name} to your Food Basket`, 'success');
  };

  const updateCartQuantity = (productId: string, variantId: string, quantity: number) => {
    const safeQty = Math.floor(Number(quantity) || 0);
    if (safeQty <= 0) {
      removeFromCart(productId, variantId);
      return;
    }
    const clampedQty = Math.min(500, safeQty);
    setCart(prev => prev.map(item => {
      if (item.productId === productId && item.variantId === variantId) {
        return { ...item, quantity: clampedQty };
      }
      return item;
    }));
  };

  const removeFromCart = (productId: string, variantId: string) => {
    setCart(prev => prev.filter(item => !(item.productId === productId && item.variantId === variantId)));
    showToast('Item removed from cart', 'info');
  };

  const updateCartInstructions = (productId: string, variantId: string, instructions: string) => {
    setCart(prev => prev.map(item => {
      if (item.productId === productId && item.variantId === variantId) {
        return { ...item, specialInstructions: instructions };
      }
      return item;
    }));
  };

  const clearCart = () => {
    setCart([]);
  };

  // Product Admin Operations (Confirmed Live Persistence to Supabase + Write Lock)
  const updateProduct = async (updated: Product): Promise<{ ok: boolean; error?: string }> => {
    const stampedProduct: Product = {
      ...updated,
      lastPriceUpdated: new Date().toISOString(),
    };
    const existingProd = products.find((p) => p.id === stampedProduct.id);
    const previousProducts = products;
    const nextProducts = products.map((p) => (p.id === stampedProduct.id ? stampedProduct : p));
    writeGenerationRef.current += 1;
    pendingWriteCountRef.current += 1;
    setProducts(nextProducts);

    try {
      if (isSupabaseLive()) {
        const res = await upsertProductInDb(stampedProduct);
        if (!res.ok) {
          setProducts(previousProducts);
          showToast(res.error || 'Failed to save product to Supabase', 'error');
          return { ok: false, error: res.error };
        }
        if (existingProd?.image && existingProd.image !== stampedProduct.image) {
          void deleteCatalogStorageImageInDb(existingProd.image);
        }
      }
      const summary = `${stampedProduct.name} price & details updated`;
      broadcastRef.current?.postMessage({ type: 'PRODUCTS_UPDATED', payload: nextProducts, summary });
      void broadcastStorefrontUpdate({ kind: 'catalog_update', refId: stampedProduct.id, summary });
      showToast(`Saved "${stampedProduct.name}" live to storefront!`, 'success');
      return { ok: true };
    } finally {
      pendingWriteCountRef.current = Math.max(0, pendingWriteCountRef.current - 1);
    }
  };

  const addProduct = async (
    newProdData: Omit<Product, 'id' | 'lastPriceUpdated'>
  ): Promise<{ ok: boolean; error?: string }> => {
    const newProduct: Product = {
      ...newProdData,
      id: `prod-${Date.now()}`,
      lastPriceUpdated: new Date().toISOString(),
    };
    const previousProducts = products;
    const nextProducts = [newProduct, ...products];
    writeGenerationRef.current += 1;
    pendingWriteCountRef.current += 1;
    setProducts(nextProducts);

    try {
      if (isSupabaseLive()) {
        const res = await upsertProductInDb(newProduct);
        if (!res.ok) {
          setProducts(previousProducts);
          showToast(res.error || 'Failed to publish product to Supabase', 'error');
          return { ok: false, error: res.error };
        }
      }
      const summary = `New foodstuff added: ${newProduct.name}`;
      broadcastRef.current?.postMessage({ type: 'PRODUCTS_UPDATED', payload: nextProducts, summary });
      void broadcastStorefrontUpdate({ kind: 'catalog_update', refId: newProduct.id, summary });
      showToast(`Published "${newProduct.name}" live to storefront!`, 'success');
      return { ok: true };
    } finally {
      pendingWriteCountRef.current = Math.max(0, pendingWriteCountRef.current - 1);
    }
  };

  const deleteProduct = async (productId: string): Promise<{ ok: boolean; error?: string }> => {
    const target = products.find((p) => p.id === productId);
    const previousProducts = products;
    const nextProducts = products.filter((p) => p.id !== productId);
    writeGenerationRef.current += 1;
    pendingWriteCountRef.current += 1;
    setProducts(nextProducts);

    try {
      if (isSupabaseLive()) {
        const res = await deleteProductInDb(productId);
        if (!res.ok) {
          setProducts(previousProducts);
          showToast(res.error || 'Failed to delete product from Supabase', 'error');
          return { ok: false, error: res.error };
        }
        if (target?.image) {
          void deleteCatalogStorageImageInDb(target.image);
        }
      }
      const summary = `${target?.name || 'Catalog item'} removed from store`;
      broadcastRef.current?.postMessage({ type: 'PRODUCTS_UPDATED', payload: nextProducts, summary });
      void broadcastStorefrontUpdate({ kind: 'catalog_update', refId: productId, summary });
      showToast(`Deleted "${target?.name || 'foodstuff'}" from storefront`, 'info');
      return { ok: true };
    } finally {
      pendingWriteCountRef.current = Math.max(0, pendingWriteCountRef.current - 1);
    }
  };

  // Category Admin Operations (Confirmed Live Persistence to Supabase + Write Lock)
  const slugify = (text: string) =>
    text
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || `cat-${Date.now()}`;

  const addCategory = async (
    catData: Omit<Category, 'id' | 'slug' | 'itemCount'> & { slug?: string }
  ): Promise<{ ok: boolean; category?: Category; error?: string }> => {
    const baseSlug = slugify(catData.slug || catData.name);
    const exists = categories.some((c) => c.id === baseSlug || c.slug === baseSlug);
    const finalSlug = exists ? `${baseSlug}-${Date.now().toString().slice(-4)}` : baseSlug;

    const newCategory: Category = {
      id: finalSlug,
      slug: finalSlug,
      name: catData.name.trim(),
      description: catData.description.trim(),
      image: catData.image,
      itemCount: 0,
    };

    const previousCategories = categories;
    const nextCategories = [...categories, newCategory];
    writeGenerationRef.current += 1;
    pendingWriteCountRef.current += 1;
    setCategories(nextCategories);

    try {
      if (isSupabaseLive()) {
        const res = await upsertCategoryInDb(newCategory);
        if (!res.ok) {
          setCategories(previousCategories);
          showToast(res.error || 'Failed to save category to Supabase', 'error');
          return { ok: false, error: res.error };
        }
      }
      const summary = `New category added: ${newCategory.name}`;
      broadcastRef.current?.postMessage({ type: 'CATEGORIES_UPDATED', payload: nextCategories, summary });
      void broadcastStorefrontUpdate({ kind: 'catalog_update', refId: newCategory.id, summary });
      showToast(`Created category "${newCategory.name}" live on storefront!`, 'success');
      return { ok: true, category: newCategory };
    } finally {
      pendingWriteCountRef.current = Math.max(0, pendingWriteCountRef.current - 1);
    }
  };

  const updateCategory = async (updatedCat: Category): Promise<{ ok: boolean; error?: string }> => {
    const existingCat = categories.find((c) => c.id === updatedCat.id);
    const previousCategories = categories;
    const nextCategories = categories.map((c) => (c.id === updatedCat.id ? updatedCat : c));
    writeGenerationRef.current += 1;
    pendingWriteCountRef.current += 1;
    setCategories(nextCategories);

    try {
      if (isSupabaseLive()) {
        const res = await upsertCategoryInDb(updatedCat);
        if (!res.ok) {
          setCategories(previousCategories);
          showToast(res.error || 'Failed to update category in Supabase', 'error');
          return { ok: false, error: res.error };
        }
        if (existingCat?.image && existingCat.image !== updatedCat.image) {
          void deleteCatalogStorageImageInDb(existingCat.image);
        }
      }
      const summary = `Category "${updatedCat.name}" updated`;
      broadcastRef.current?.postMessage({ type: 'CATEGORIES_UPDATED', payload: nextCategories, summary });
      void broadcastStorefrontUpdate({ kind: 'catalog_update', refId: updatedCat.id, summary });
      showToast(`Saved category "${updatedCat.name}" live to storefront!`, 'success');
      return { ok: true };
    } finally {
      pendingWriteCountRef.current = Math.max(0, pendingWriteCountRef.current - 1);
    }
  };

  const deleteCategory = async (categoryId: string): Promise<{ ok: boolean; error?: string }> => {
    const target = categories.find((c) => c.id === categoryId);
    const previousCategories = categories;
    const nextCategories = categories.filter((c) => c.id !== categoryId);
    writeGenerationRef.current += 1;
    pendingWriteCountRef.current += 1;
    setCategories(nextCategories);

    try {
      if (isSupabaseLive()) {
        const res = await deleteCategoryInDb(categoryId);
        if (!res.ok) {
          setCategories(previousCategories);
          showToast(res.error || 'Failed to delete category from Supabase', 'error');
          return { ok: false, error: res.error };
        }
        if (target?.image) {
          void deleteCatalogStorageImageInDb(target.image);
        }
      }
      const summary = `Category "${target?.name || categoryId}" updated`;
      broadcastRef.current?.postMessage({ type: 'CATEGORIES_UPDATED', payload: nextCategories, summary });
      void broadcastStorefrontUpdate({ kind: 'catalog_update', refId: categoryId, summary });
      showToast(`Deleted category "${target?.name || categoryId}"`, 'info');
      return { ok: true };
    } finally {
      pendingWriteCountRef.current = Math.max(0, pendingWriteCountRef.current - 1);
    }
  };

  // Order Operations (Server-Verified Pricing & Whole-Number Quantity Validation)
  const createOrderFromCart = async (
    customer: Order['customer'],
    paymentMethod: Order['paymentMethod'],
    marketingOptIn: boolean = true
  ): Promise<{ ok: boolean; order?: Order; error?: string }> => {
    if (cart.length === 0) {
      return { ok: false, error: 'Your basket is empty.' };
    }

    // Strict whole-number quantity validation before sending to server
    for (const item of cart) {
      if (!Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > 500) {
        const err = `Invalid quantity for "${item.productName}". Quantity must be a whole number of at least 1.`;
        showToast(err, 'error');
        return { ok: false, error: err };
      }
    }

    if (cartSubtotal < minOrder) {
      const err = `The minimum order is ₦${minOrder.toLocaleString()}. Please add ₦${(minOrder - cartSubtotal).toLocaleString()} more.`;
      showToast(err, 'error');
      return { ok: false, error: err };
    }

    // 1. Live Supabase Mode: NEVER send frontend prices or totals — server computes everything from DB
    if (isSupabaseLive()) {
      // The same unpaid basket checked out again reuses its order, so a late
      // bank transfer and a second try can never become two orders.
      const signature = checkoutSignature(cart, customer);
      const previous = readPendingCheckout();
      const reusable =
        previous?.signature === signature &&
        Date.now() - previous.at < 2 * 60 * 60 * 1000 &&
        ordersRef.current.find((o) => o.id === previous.orderId && o.paymentStatus === 'pending' && !o.isLimited);
      if (reusable) return { ok: true, order: reusable };

      const serverRes = await createVerifiedOrderInDb({
        customer,
        paymentMethod,
        marketingOptIn,
        items: cart.map((item) => ({
          product_id: item.productId,
          variant_id: item.variantId,
          quantity: item.quantity,
          instructions: item.specialInstructions || undefined,
        })),
      });

      if (!serverRes.ok || !serverRes.order) {
        const errMsg = serverRes.error || 'Order verification failed on server.';
        showToast(errMsg, 'error');
        void syncFromSupabase(true, new Set(['catalog'])); // show what sold out or changed
        return { ok: false, error: errMsg };
      }

      const verifiedOrder = serverRes.order;
      setOrders((prev) => [verifiedOrder, ...prev.filter((o) => o.id !== verifiedOrder.id)]);
      rememberTrackedId('mb_tracked_order_ids', verifiedOrder.id, verifiedOrder.orderNumber);
      setAccountInitialTab('orders');
      setCustomerProfile({
        name: verifiedOrder.customer.name,
        phone: verifiedOrder.customer.phone,
        email: verifiedOrder.customer.email,
        address: verifiedOrder.customer.address,
        district: verifiedOrder.customer.district,
        landmark: verifiedOrder.customer.landmark,
        deliveryInstructions: verifiedOrder.customer.deliveryInstructions,
        marketingOptIn,
      });
      // The basket stays saved until the payment is confirmed (see the effect
      // that watches the pending checkout).
      safeStore('mb_pending_checkout', { orderId: verifiedOrder.id, signature, at: Date.now() });
      setSelectedOrderForTracking(verifiedOrder);
      return { ok: true, order: verifiedOrder };
    }

    // 2. Offline / Local fallback mode (only when Supabase is not configured)
    const matchedDistrict = districts.find(d => d.name === customer.district) || selectedDistrict;
    void matchedDistrict; // district still required to plan the delivery route
    const deliveryFee = 0; // free for the customer
    const subtotal = cartSubtotal;
    const total = subtotal;

    const newOrder: Order = {
      id: `ord-${Date.now()}`,
      orderNumber: `MB-ABJ-${Math.floor(1000 + Math.random() * 9000)}`,
      createdAt: new Date().toISOString(),
      customer,
      items: cart.map(item => {
        const product = products.find(p => p.id === item.productId);
        const variant = product?.variants.find(v => v.id === item.variantId);
        const authoritativePrice = variant?.price ?? item.unitPrice;
        return {
          id: `item-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
          productId: item.productId,
          productName: product?.name || item.productName,
          variantName: variant?.name || item.variantName,
          unit: variant?.unit || item.unit,
          unitPrice: authoritativePrice,
          quantity: item.quantity,
          subtotal: authoritativePrice * item.quantity,
          instructions: item.specialInstructions,
          substitutionStatus: 'original',
        };
      }),
      subtotal,
      deliveryFee,
      total,
      paymentStatus: 'paid',
      paymentMethod,
      orderStatus: 'payment_confirmed',
      statusHistory: [
        { status: 'order_received', timestamp: new Date().toISOString(), note: 'Order submitted through Food Basket' },
        { status: 'payment_confirmed', timestamp: new Date().toISOString(), note: `Payment verified via ${paymentMethod.replace('_', ' ').toUpperCase()}` },
      ],
      sourcing: {
        marketLocation: 'Abuja Operations Hub',
        shopperName: 'Assigned Shopper Pool',
        actualMarketTotalCost: Math.round(subtotal * 0.78),
        packagingCost: 0,
        riderDeliveryFeePaid: 0,
        customerDeliveryFeeCollected: 0,
        productRevenue: subtotal,
        netContribution: Math.round(subtotal * 0.22),
      }
    };

    setOrders(prev => [newOrder, ...prev]);
    rememberTrackedId('mb_tracked_order_ids', newOrder.id, newOrder.orderNumber);
    setCustomerProfile({
      name: customer.name,
      phone: customer.phone,
      email: customer.email,
      address: customer.address,
      district: customer.district,
      landmark: customer.landmark,
      deliveryInstructions: customer.deliveryInstructions,
      marketingOptIn,
    });
    clearCart();
    setSelectedOrderForTracking(newOrder);
    return { ok: true, order: newOrder };
  };

  const updateOrderStatus = (orderId: string, status: OrderStatus, note: string) => {
    const existing = orders.find(o => o.id === orderId);
    const prevLabel = existing ? formatOrderStatusLabel(existing.orderStatus) : '';
    const nextLabel = formatOrderStatusLabel(status);
    const detailedNote =
      existing && existing.orderStatus !== status
        ? `Status changed: "${prevLabel}" → "${nextLabel}"\n~ ${note}`
        : note;
    const nextHistory = [
      ...(existing?.statusHistory || []),
      { status, timestamp: new Date().toISOString(), note: detailedNote }
    ];

    const updatedOrder = existing
      ? { ...existing, orderStatus: status, statusHistory: nextHistory }
      : null;

    setOrders(prev => prev.map(o => {
      if (o.id === orderId) {
        return {
          ...o,
          orderStatus: status,
          statusHistory: nextHistory
        };
      }
      return o;
    }));

    updateOrderStatusInDb(orderId, status, nextHistory).then((res) => {
      if (isSupabaseLive() && !res.ok && res.error) {
        showToast(`Status updated locally, Supabase sync warning: ${res.error}`, 'warning');
      }
    });
    const summary = existing
      ? `Order #${existing.orderNumber} is now ${nextLabel}`
      : `Order updated to ${nextLabel}`;
    if (updatedOrder) {
      broadcastRef.current?.postMessage({ type: 'ORDER_ADMIN_UPDATED', payload: updatedOrder, summary });
    }
    void broadcastStorefrontUpdate({
      kind: 'order_update',
      refId: orderId,
      refNumber: existing?.orderNumber,
      summary,
    });
    showToast(`Order status updated to "${status.replace(/_/g, ' ').toUpperCase()}"`, 'info');
  };

  const verifyDeliveryPinAndDeliver = async (
    orderId: string,
    pin?: string,
    overrideReason?: string
  ): Promise<{ ok: boolean; error?: string }> => {
    const existing = orders.find((o) => o.id === orderId);
    if (!existing) {
      return { ok: false, error: 'Order not found.' };
    }

    // 1. Authoritative Server-Side PIN Verification RPC (H2)
    if (isSupabaseLive()) {
      const serverRes = await verifyDeliveryPinAndCompleteInDb(orderId, pin, overrideReason);
      if (serverRes.ok) {
        const note =
          serverRes.note ||
          (overrideReason
            ? `Delivered via Lead Manager override (${overrideReason})`
            : `Delivery PIN verified on server & handed over safely by ${existing.assignedRider?.name || 'Dispatch Rider'}.`);
        const nextHistory = [
          ...(existing.statusHistory || []),
          { status: 'delivered' as OrderStatus, timestamp: new Date().toISOString(), note },
        ];
        const updatedOrder = { ...existing, orderStatus: 'delivered' as OrderStatus, statusHistory: nextHistory };
        setOrders((prev) =>
          prev.map((o) =>
            o.id === orderId ? updatedOrder : o
          )
        );
        const summary = `Order #${existing.orderNumber} delivered safely!`;
        broadcastRef.current?.postMessage({ type: 'ORDER_ADMIN_UPDATED', payload: updatedOrder, summary });
        void broadcastStorefrontUpdate({
          kind: 'order_update',
          refId: existing.id,
          refNumber: existing.orderNumber,
          summary,
        });
        showToast(`Order #${existing.orderNumber} verified & marked Delivered`, 'success');
        return { ok: true };
      }

      // If Migration 001 RPC is live and explicitly rejected the PIN/permission, NEVER fall back client-side!
      if (!serverRes.rpcUnavailable) {
        return { ok: false, error: serverRes.error || 'Delivery PIN verification rejected by server.' };
      }
    }

    // 2. Pre-migration / offline fallback ONLY when server RPC has not been installed yet
    if (overrideReason) {
      updateOrderStatus(
        orderId,
        'delivered',
        `Order delivered safely to ${existing.customer.name} in ${existing.customer.district} (Confirmed by Lead Manager: ${overrideReason}).`
      );
      return { ok: true };
    }

    const expectedPin = getOrderDeliveryPin(existing);
    if ((pin || '').trim() !== expectedPin) {
      return {
        ok: false,
        error: 'Incorrect 4-digit PIN. Ask the customer for the Delivery Confirmation PIN shown on their order tracker.',
      };
    }

    updateOrderStatus(
      orderId,
      'delivered',
      `Delivery PIN verified & handed over safely to ${existing.customer.name} in ${existing.customer.district} by ${existing.assignedRider?.name || 'Dispatch Rider'}.`
    );
    return { ok: true };
  };

  const processOrderRefund = (
    orderId: string,
    refundAmount: number,
    reason: string,
    isFullRefund: boolean = false
  ) => {
    const existing = orders.find((o) => o.id === orderId);
    if (!existing) return;

    const cleanAmount = Math.max(0, Math.min(existing.total, Math.round(Number(refundAmount) || 0)));
    const fullRefund = isFullRefund || cleanAmount >= existing.subtotal;
    const nextPaymentStatus: Order['paymentStatus'] = fullRefund ? 'refunded' : existing.paymentStatus;
    const nextOrderStatus: OrderStatus = fullRefund ? 'refunded' : existing.orderStatus;

    const nextHistory = [
      ...(existing.statusHistory || []),
      {
        status: nextOrderStatus,
        timestamp: new Date().toISOString(),
        note: fullRefund
          ? `Full refund of ₦${cleanAmount.toLocaleString()} issued: ${reason}`
          : `Partial refund credit of ₦${cleanAmount.toLocaleString()} issued: ${reason}`,
      },
    ];

    const updatedSourcing: OrderSourcingRecord | undefined = existing.sourcing
      ? (() => {
          const adjustedRevenue = fullRefund
            ? 0
            : Math.max(0, existing.sourcing.productRevenue - cleanAmount);
          const adjustedContribution = fullRefund
            ? -(existing.sourcing.packagingCost || 0)
            : adjustedRevenue -
              existing.sourcing.actualMarketTotalCost -
              existing.sourcing.packagingCost;
          return {
            ...existing.sourcing,
            productRevenue: adjustedRevenue,
            netContribution: adjustedContribution,
            internalStaffNotes: existing.sourcing.internalStaffNotes
              ? `${existing.sourcing.internalStaffNotes} | Refunded ₦${cleanAmount.toLocaleString()}: ${reason}`
              : `Refunded ₦${cleanAmount.toLocaleString()}: ${reason}`,
          };
        })()
      : undefined;

    const updatedOrder: Order = {
      ...existing,
      paymentStatus: nextPaymentStatus,
      orderStatus: nextOrderStatus,
      statusHistory: nextHistory,
      sourcing: updatedSourcing || existing.sourcing,
    };

    setOrders((prev) =>
      prev.map((o) => (o.id === orderId ? updatedOrder : o))
    );

    updateOrderRefundInDb(
      orderId,
      nextPaymentStatus,
      nextOrderStatus,
      nextHistory,
      updatedSourcing
    ).then((res) => {
      if (isSupabaseLive() && !res.ok && res.error) {
        showToast(`Refund recorded locally, sync warning: ${res.error}`, 'warning');
      }
    });

    const summary = fullRefund
      ? `Order #${existing.orderNumber} refunded (₦${cleanAmount.toLocaleString()})`
      : `Partial refund credit (₦${cleanAmount.toLocaleString()}) issued for Order #${existing.orderNumber}`;
    broadcastRef.current?.postMessage({ type: 'ORDER_ADMIN_UPDATED', payload: updatedOrder, summary });
    void broadcastStorefrontUpdate({
      kind: 'order_update',
      refId: existing.id,
      refNumber: existing.orderNumber,
      summary,
    });

    showToast(
      fullRefund
        ? `Full refund (₦${cleanAmount.toLocaleString()}) recorded for ${existing.orderNumber}`
        : `Partial refund (₦${cleanAmount.toLocaleString()}) recorded for ${existing.orderNumber}`,
      'success'
    );
  };

  const updateOrderSourcing = (orderId: string, sourcingUpdates: Partial<OrderSourcingRecord>) => {
    const existing = orders.find(o => o.id === orderId);
    let mergedRecord: OrderSourcingRecord | null = null;

    if (existing?.sourcing) {
      const merged = { ...existing.sourcing, ...sourcingUpdates };
      merged.netContribution = merged.productRevenue - merged.actualMarketTotalCost - merged.packagingCost;
      mergedRecord = merged;
    }

    setOrders(prev => prev.map(o => {
      if (o.id === orderId && o.sourcing) {
        const merged = { ...o.sourcing, ...sourcingUpdates };
        merged.netContribution = merged.productRevenue - merged.actualMarketTotalCost - merged.packagingCost;
        return {
          ...o,
          sourcing: merged,
        };
      }
      return o;
    }));

    if (mergedRecord) {
      upsertOrderSourcingInDb(orderId, mergedRecord).then((res) => {
        if (isSupabaseLive() && !res.ok && res.error) {
          showToast(`Sourcing saved locally, Supabase sync warning: ${res.error}`, 'warning');
        }
      });
    }
    showToast('Order updated', 'success');
  };

  const assignRider = (
    orderId: string,
    rider: NonNullable<Order['assignedRider']>,
    markOutForDelivery: boolean = false
  ) => {
    const existing = orders.find(o => o.id === orderId);
    const enrichedRider: NonNullable<Order['assignedRider']> = {
      ...rider,
      assignedAt: new Date().toISOString(),
    };

    const nextStatus: OrderStatus = markOutForDelivery
      ? 'out_for_delivery'
      : existing &&
          (existing.orderStatus === 'order_received' ||
            existing.orderStatus === 'payment_confirmed' ||
            existing.orderStatus === 'shopping_in_progress' ||
            existing.orderStatus === 'checked_and_packed')
        ? 'awaiting_dispatch'
        : existing?.orderStatus || 'awaiting_dispatch';

    const vehicleDetails = [rider.vehicleType, rider.vehiclePlate].filter(Boolean).join(' • ');
    const etaPart = rider.eta ? ` • ETA: ${rider.eta}` : '';
    const notePart = rider.dispatchNote ? ` — ${rider.dispatchNote}` : '';
    const logMessage = `${markOutForDelivery ? 'Out for delivery with' : 'Assigned dispatch rider:'} ${rider.name} (${rider.phone})${vehicleDetails ? ` [${vehicleDetails}]` : ''}${etaPart}${notePart}`;

    const nextHistory = [
      ...(existing?.statusHistory || []),
      { status: nextStatus, timestamp: new Date().toISOString(), note: logMessage }
    ];

    const updatedOrder = existing
      ? { ...existing, assignedRider: enrichedRider, orderStatus: nextStatus, statusHistory: nextHistory }
      : null;

    setOrders(prev => prev.map(o => {
      if (o.id === orderId) {
        return {
          ...o,
          assignedRider: enrichedRider,
          orderStatus: nextStatus,
          statusHistory: nextHistory
        };
      }
      return o;
    }));

    assignRiderInDb(orderId, enrichedRider, nextStatus, nextHistory).then((res) => {
      if (isSupabaseLive() && !res.ok && res.error) {
        showToast(`Rider assigned locally, Supabase sync warning: ${res.error}`, 'warning');
      }
    });
    const summary = existing
      ? markOutForDelivery
        ? `Order #${existing.orderNumber} is Out for Delivery with ${rider.name}${rider.eta ? ` (ETA ${rider.eta})` : ''}`
        : `Dispatch rider ${rider.name} assigned to Order #${existing.orderNumber}`
      : `Dispatch rider ${rider.name} assigned`;
    if (updatedOrder) {
      broadcastRef.current?.postMessage({ type: 'ORDER_ADMIN_UPDATED', payload: updatedOrder, summary });
    }
    void broadcastStorefrontUpdate({
      kind: 'order_update',
      refId: orderId,
      refNumber: existing?.orderNumber,
      summary,
    });
    if (markOutForDelivery && existing) {
      void triggerOperationalNotification({
        event: 'rider_dispatched',
        referenceNumber: existing.orderNumber,
        customerName: existing.customer.name,
        customerEmail: existing.customer.email,
        customerPhone: existing.customer.phone,
        district: existing.customer.district,
        deliveryPin: getOrderDeliveryPin(existing),
        riderName: rider.name,
        riderPhone: rider.phone,
        riderEta: rider.eta,
      });
    }
    showToast(
      markOutForDelivery
        ? `${rider.name} dispatched — order marked Out for Delivery`
        : `Assigned dispatch rider ${rider.name}`,
      'success'
    );
  };

  // Custom Shopping List Flow
  const submitCustomRequest = (data: {
    customerName: string;
    phone: string;
    email: string;
    deliveryAddress: string;
    district: string;
    additionalInstructions?: string;
    attachedPhotoUrl?: string;
    marketingOptIn?: boolean;
    items: { foodstuffName: string; quantity: string; unit: string; qualityVariety?: string; notes?: string }[];
  }) => {
    const nowIso = new Date().toISOString();
    const randHex = (() => {
      try {
        const bytes = new Uint8Array(3);
        crypto.getRandomValues(bytes);
        return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('').toUpperCase();
      } catch {
        return Math.floor(100000 + Math.random() * 900000).toString();
      }
    })();
    const newReq: CustomShoppingRequest = {
      id: `req-${Date.now()}-${randHex.slice(0, 4).toLowerCase()}`,
      requestNumber: `REQ-ABJ-${randHex}`,
      createdAt: nowIso,
      customerName: data.customerName,
      phone: data.phone,
      email: data.email,
      deliveryAddress: data.deliveryAddress,
      district: data.district,
      additionalInstructions: data.additionalInstructions,
      attachedPhotoUrl: data.attachedPhotoUrl || undefined,
      status: 'submitted',
      statusHistory: [
        {
          status: 'submitted',
          timestamp: nowIso,
          note: `Custom shopping list submitted (${data.items.length} item${data.items.length === 1 ? '' : 's'}${data.attachedPhotoUrl ? ' + list photo attached' : ''}) for ${data.district}.`,
        },
      ],
      items: data.items.map((it, idx) => ({
        id: `ri-${Date.now()}-${idx}`,
        ...it
      }))
    };

    setCustomRequests(prev => [newReq, ...prev]);
    rememberTrackedId('mb_tracked_request_ids', newReq.id, newReq.requestNumber);
    setAccountInitialTab('quotations');
    setCustomerProfile((prev) => ({
      name: data.customerName,
      phone: data.phone,
      email: data.email,
      address: data.deliveryAddress,
      district: data.district,
      landmark: prev?.landmark,
      deliveryInstructions: data.additionalInstructions || prev?.deliveryInstructions,
      marketingOptIn: data.marketingOptIn ?? prev?.marketingOptIn ?? true,
    }));
    saveCustomRequest(newReq)
      .then((savedOk) => {
        if (savedOk) {
          try {
            broadcastRef.current?.postMessage({ type: 'SYNC_REQUEST' });
          } catch { /* ignore */ }
          void triggerOperationalNotification({
            event: 'new_custom_list',
            referenceNumber: newReq.requestNumber,
            customerName: newReq.customerName,
            customerEmail: newReq.email,
            customerPhone: newReq.phone,
            district: newReq.district,
            itemCount: newReq.items.length,
          });
        }
      })
      .catch(() => { /* Supabase sync error handled */ });
    recordCustomerActivityInDb({
      name: data.customerName,
      phone: data.phone,
      email: data.email,
      district: data.district,
      address: data.deliveryAddress,
      deliveryInstructions: data.additionalInstructions,
      isCustomList: true,
      marketingOptIn: data.marketingOptIn ?? true,
      source: 'custom_list',
    }).catch(() => {});
    showToast('Custom shopping list submitted! Track live market updates in My Orders & Lists.', 'success');
    return newReq;
  };

  const updateCustomRequestStage = (
    requestId: string,
    status: CustomListStatus,
    note: string
  ) => {
    const existing = customRequests.find((r) => r.id === requestId);
    const defaultNotes: Record<CustomListStatus, string> = {
      submitted: 'Custom list received at Food Basket desk.',
      under_review: 'Operations staff reviewing requested items, varieties, and quantities.',
      market_survey: 'Personal shopper verifying live availability and fresh daily pricing for your list.',
      quotation_ready: 'Itemized quotation prepared and awaiting customer approval.',
      approved: 'Customer approved quotation — moving into active market shopping & dispatch.',
      declined: 'Quotation declined or pending revision.',
    };

    const cleanStageNote = note.trim() || defaultNotes[status];
    const detailedStageNote =
      existing && existing.status !== status
        ? `Stage changed: "${existing.status.replace(/_/g, ' ')}" → "${status.replace(/_/g, ' ')}"\n~ ${cleanStageNote}`
        : cleanStageNote;

    const nextHistory = [
      ...(existing?.statusHistory || []),
      {
        status,
        timestamp: new Date().toISOString(),
        note: detailedStageNote,
      },
    ];

    const updatedReq = existing
      ? { ...existing, status, hasUnreadEdit: false, statusHistory: nextHistory }
      : null;

    setCustomRequests((prev) =>
      prev.map((req) => (req.id === requestId && updatedReq ? updatedReq : req))
    );

    updateCustomRequestStageInDb(requestId, status, nextHistory).then((res) => {
      if (isSupabaseLive() && !res.ok && res.error) {
        showToast(`List updated locally, Supabase sync warning: ${res.error}`, 'warning');
      }
    });
    const summary = existing
      ? `Custom List #${existing.requestNumber}: ${cleanStageNote}`
      : `Custom List updated: ${cleanStageNote}`;
    if (updatedReq) {
      broadcastRef.current?.postMessage({ type: 'CUSTOM_LIST_ADMIN_UPDATED', payload: updatedReq, summary });
    }
    void broadcastStorefrontUpdate({
      kind: 'custom_list_update',
      refId: requestId,
      refNumber: existing?.requestNumber,
      summary,
    });
    showToast(`Customer notified: ${status.replace(/_/g, ' ').toUpperCase()}`, 'success');
  };

  // Customer Live Edit of Custom Shopping List (works even while shopper is viewing it!)
  const editCustomRequest = async (params: {
    requestId: string;
    items: CustomShoppingRequest['items'];
    additionalInstructions?: string;
    deliveryAddress?: string;
    district?: string;
  }): Promise<{ ok: boolean; error?: string }> => {
    const existing = customRequests.find((r) => r.id === params.requestId);
    if (!existing) {
      return { ok: false, error: 'Custom list not found.' };
    }
    if (existing.status === 'approved' || existing.status === 'declined') {
      return { ok: false, error: 'This list can no longer be edited.' };
    }
    const cleanItems = params.items
      .map((it, idx) => ({
        ...it,
        id: it.id || `ri-${Date.now()}-${idx}`,
        foodstuffName: it.foodstuffName.trim(),
        quantity: (it.quantity || '1').trim(),
        unit: (it.unit || 'pieces').trim(),
        qualityVariety: it.qualityVariety?.trim() || undefined,
        notes: it.notes?.trim() || undefined,
      }))
      .filter((it) => it.foodstuffName.length > 0);

    if (cleanItems.length === 0) {
      return { ok: false, error: 'Please keep at least one foodstuff item on your list.' };
    }

    const nowIso = new Date().toISOString();
    const nextEditCount = (existing.editCount || 0) + 1;
    const wasQuoted = existing.status === 'quotation_ready';
    const nextStatus: CustomListStatus = wasQuoted ? 'under_review' : existing.status;
    const editNote = buildCustomRequestEditDiff({
      before: existing,
      afterItems: cleanItems,
      afterInstructions: params.additionalInstructions,
      afterDeliveryAddress: params.deliveryAddress,
      afterDistrict: params.district,
      editNumber: nextEditCount,
      wasQuoted,
    });

    if (isSupabaseLive()) {
      const res = await editCustomRequestInDb({
        requestId: existing.id,
        phone: existing.phone,
        email: existing.email,
        items: cleanItems,
        additionalInstructions: params.additionalInstructions,
        deliveryAddress: params.deliveryAddress,
        district: params.district,
        changeSummary: editNote,
      });

      if (res.ok && res.request) {
        const updatedReq = res.request;
        // If live DB still uses pre-migration-002 RPC (short generic note), enrich local state with exact diff
        const lastHist = updatedReq.statusHistory?.[updatedReq.statusHistory.length - 1];
        const enrichedReq =
          lastHist && !lastHist.note.includes('\n') && editNote.includes('\n')
            ? {
                ...updatedReq,
                statusHistory: [
                  ...(updatedReq.statusHistory || []).slice(0, -1),
                  { ...lastHist, note: editNote },
                ],
              }
            : updatedReq;
        setCustomRequests((prev) => prev.map((r) => (r.id === enrichedReq.id ? enrichedReq : r)));
        try {
          broadcastRef.current?.postMessage({ type: 'CUSTOM_REQUEST_EDITED', payload: enrichedReq });
        } catch { /* ignore */ }
        showToast(
          wasQuoted
            ? 'List updated! Our shopper has been alerted to refresh your quote.'
            : 'List updated live! Our shopper has been alerted of your changes.',
          'success'
        );
        return { ok: true };
      }

      if (res.error) {
        showToast(res.error, 'error');
        return { ok: false, error: res.error };
      }
    }

    // Local / offline fallback
    const localUpdated: CustomShoppingRequest = {
      ...existing,
      items: cleanItems,
      additionalInstructions: params.additionalInstructions ?? existing.additionalInstructions,
      deliveryAddress: params.deliveryAddress?.trim() || existing.deliveryAddress,
      district: params.district || existing.district,
      status: nextStatus,
      lastEditedAt: nowIso,
      editCount: nextEditCount,
      hasUnreadEdit: true,
      quotation:
        wasQuoted && existing.quotation
          ? { ...existing.quotation, status: 'expired' }
          : existing.quotation,
      statusHistory: [
        ...(existing.statusHistory || []),
        { status: nextStatus, timestamp: nowIso, note: editNote },
      ],
    };

    setCustomRequests((prev) => prev.map((r) => (r.id === localUpdated.id ? localUpdated : r)));
    try {
      broadcastRef.current?.postMessage({ type: 'CUSTOM_REQUEST_EDITED', payload: localUpdated });
    } catch { /* ignore */ }
    showToast('List updated live! Our shopper has been alerted of your changes.', 'success');
    return { ok: true };
  };

  const acknowledgeCustomRequestEdit = (requestId: string) => {
    setCustomRequests((prev) =>
      prev.map((req) => (req.id === requestId ? { ...req, hasUnreadEdit: false } : req))
    );
    acknowledgeCustomRequestEditInDb(requestId).catch(() => {});
  };

  const createQuotation = (
    requestId: string, 
    lineItems: QuotationLineItem[], 
    deliveryFee: number, 
    staffNotes?: string
  ) => {
    const subtotal = lineItems.reduce((acc, item) => acc + item.itemSubtotal, 0);
    // Delivery is free for the customer; its cost is already in the item prices.
    void deliveryFee;
    const quotedDeliveryFee = 0;
    const totalPayable = subtotal;

    const targetRequest = customRequests.find(r => r.id === requestId);
    if (!targetRequest) return;

    // Expiry in 24 hours from now
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();

    const quotation: CustomQuotation = {
      id: generateSecureId('quot', 8),
      quotationNumber: `QT-ABJ-${generateSecureId('', 3).toUpperCase()}`,
      requestId,
      createdAt: new Date().toISOString(),
      expiresAt,
      customer: {
        name: targetRequest.customerName,
        phone: targetRequest.phone,
        email: targetRequest.email,
        deliveryAddress: targetRequest.deliveryAddress,
        district: targetRequest.district,
      },
      items: lineItems,
      itemsSubtotal: subtotal,
      deliveryFee: quotedDeliveryFee,
      totalPayable,
      status: 'awaiting_customer_approval',
      staffNotes: staffNotes || 'Fresh daily pricing confirmed by our Abuja order desk. Valid 24 hours.',
    };

    const quotationActivityNote = buildQuotationActivityNote(quotation, lineItems);
    const nextHistory = [
      ...(targetRequest.statusHistory || []),
      {
        status: 'quotation_ready' as CustomListStatus,
        timestamp: new Date().toISOString(),
        note: quotationActivityNote,
      },
    ];

    const updatedReq: CustomShoppingRequest = {
      ...targetRequest,
      status: 'quotation_ready',
      hasUnreadEdit: false,
      statusHistory: nextHistory,
      quotation,
    };

    setCustomRequests(prev => prev.map(req => (req.id === requestId ? updatedReq : req)));

    saveQuotationInDb(requestId, quotation, nextHistory).then((res) => {
      if (isSupabaseLive() && !res.ok && res.error) {
        showToast(`Quotation created locally, Supabase sync warning: ${res.error}`, 'warning');
      }
    });

    const summary = `Quotation #${quotation.quotationNumber} ready for Custom List #${targetRequest.requestNumber} — ₦${totalPayable.toLocaleString()} (tap to review)`;
    broadcastRef.current?.postMessage({ type: 'CUSTOM_LIST_ADMIN_UPDATED', payload: updatedReq, summary });
    void broadcastStorefrontUpdate({
      kind: 'custom_list_update',
      refId: targetRequest.id,
      refNumber: targetRequest.requestNumber,
      summary,
    });

    void triggerOperationalNotification({
      event: 'quotation_ready',
      referenceNumber: quotation.quotationNumber,
      customerName: targetRequest.customerName,
      customerEmail: targetRequest.email,
      customerPhone: targetRequest.phone,
      district: targetRequest.district,
      totalNaira: totalPayable,
      itemCount: lineItems.length,
      expiresAt,
    });

    showToast(`Quotation #${quotation.quotationNumber} generated and sent live to customer`, 'success');
  };

  const approveQuotationAndPay = async (
    quotationId: string,
    paymentMethod: PaymentMethod
  ): Promise<{ ok: boolean; order?: Order; error?: string }> => {
    let targetReq: CustomShoppingRequest | undefined;
    let targetQuot: CustomQuotation | undefined;

    for (const req of customRequests) {
      if (req.quotation?.id === quotationId) {
        targetReq = req;
        targetQuot = req.quotation;
        break;
      }
    }

    if (!targetReq || !targetQuot) {
      return { ok: false, error: 'Quotation not found' };
    }

    // 1. Live Supabase Mode: Server creates order strictly from DB-stored quotation prices + owner verification
    if (isSupabaseLive()) {
      const serverRes = await approveQuotationAndCreateOrderInDb(
        quotationId,
        paymentMethod,
        targetQuot.customer.phone,
        targetQuot.customer.email
      );
      if (!serverRes.ok || !serverRes.order) {
        const errMsg = serverRes.error || 'Could not approve quotation on server.';
        showToast(errMsg, 'error');
        return { ok: false, error: errMsg };
      }

      const verifiedOrder = serverRes.order;
      setCustomRequests((prev) =>
        prev.map((req) =>
          req.id === targetReq?.id && req.quotation
            ? {
                ...req,
                status: 'approved',
                linkedOrderNumber: verifiedOrder.orderNumber,
                statusHistory: [
                  ...(req.statusHistory || []),
                  {
                    status: 'approved' as CustomListStatus,
                    timestamp: new Date().toISOString(),
                    note: `Customer approved quotation ${req.quotation.quotationNumber} & proceeded to payment — moved to active Order #${verifiedOrder.orderNumber} (₦${verifiedOrder.total.toLocaleString()}).`,
                  },
                ],
                quotation: { ...req.quotation, status: 'approved_and_paid' },
              }
            : req
        )
      );
      setOrders((prev) => [verifiedOrder, ...prev.filter((o) => o.id !== verifiedOrder.id)]);
      rememberTrackedId('mb_tracked_order_ids', verifiedOrder.id, verifiedOrder.orderNumber);
      try {
        broadcastRef.current?.postMessage({ type: 'SYNC_REQUEST' });
      } catch { /* ignore */ }
      setAccountInitialTab('orders');
      setSelectedOrderForTracking(verifiedOrder);
      setActiveQuotationForModal(null);
      return { ok: true, order: verifiedOrder };
    }

    // 2. Offline / Local fallback mode
    const newOrderNumber = `MB-ABJ-CL-${Math.floor(1000 + Math.random() * 9000)}`;

    setCustomRequests(prev => prev.map(req => {
      if (req.id === targetReq?.id && req.quotation) {
        return {
          ...req,
          status: 'approved',
          linkedOrderNumber: newOrderNumber,
          statusHistory: [
            ...(req.statusHistory || []),
            {
              status: 'approved',
              timestamp: new Date().toISOString(),
              note: `Quotation approved & paid — converted to active order ${newOrderNumber}`,
            },
          ],
          quotation: {
            ...req.quotation,
            status: 'approved_and_paid',
          }
        };
      }
      return req;
    }));

    const orderItems: Order['items'] = targetQuot.items.map(item => ({
      id: `item-q-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
      productName: item.foodstuffName,
      variantName: `${item.quantityQuoted} (${item.unit})`,
      unit: item.unit,
      unitPrice: item.unitPrice,
      quantity: 1,
      subtotal: item.itemSubtotal,
      instructions: item.staffComment,
      actualMarketCost: Math.round(item.itemSubtotal * 0.8),
      sourcingNotes: 'Verified fresh by Food Basket shopper team',
      substitutionStatus: 'original',
    }));

    const newOrder: Order = {
      id: `ord-${Date.now()}`,
      orderNumber: newOrderNumber,
      createdAt: new Date().toISOString(),
      customer: {
        name: targetQuot.customer.name,
        phone: targetQuot.customer.phone,
        email: targetQuot.customer.email,
        address: targetQuot.customer.deliveryAddress,
        district: targetQuot.customer.district,
        deliveryInstructions: targetReq.additionalInstructions,
      },
      items: orderItems,
      subtotal: targetQuot.itemsSubtotal,
      deliveryFee: 0,
      total: targetQuot.itemsSubtotal,
      paymentStatus: 'paid',
      paymentMethod,
      orderStatus: 'shopping_in_progress',
      isCustomListOrder: true,
      quotationId,
      statusHistory: [
        { status: 'order_received', timestamp: new Date().toISOString(), note: `Custom shopping list quotation ${targetQuot.quotationNumber} approved by customer` },
        { status: 'payment_confirmed', timestamp: new Date().toISOString(), note: `Paid ₦${targetQuot.itemsSubtotal.toLocaleString()} via ${paymentMethod.toUpperCase()}` },
        { status: 'shopping_in_progress', timestamp: new Date().toISOString(), note: 'Shopper team scheduled to purchase items' },
      ],
      sourcing: {
        marketLocation: 'Abuja Operations Hub',
        shopperName: 'Assigned Shopper Team',
        actualMarketTotalCost: Math.round(targetQuot.itemsSubtotal * 0.8),
        packagingCost: 600,
        riderDeliveryFeePaid: 0,
        customerDeliveryFeeCollected: 0,
        productRevenue: targetQuot.itemsSubtotal,
        netContribution: Math.round(targetQuot.itemsSubtotal * 0.2 - 600),
        internalStaffNotes: `Custom List Request: ${targetReq.requestNumber}`,
      }
    };

    setOrders(prev => [newOrder, ...prev]);
    rememberTrackedId('mb_tracked_order_ids', newOrder.id, newOrder.orderNumber);
    setSelectedOrderForTracking(newOrder);
    setActiveQuotationForModal(null);
    return { ok: true, order: newOrder };
  };

  const declineQuotation = (quotationId: string) => {
    const matchedReq = customRequests.find(req => req.quotation?.id === quotationId);
    setCustomRequests(prev => prev.map(req => {
      if (req.quotation?.id === quotationId) {
        return {
          ...req,
          status: 'declined',
          statusHistory: [
            ...(req.statusHistory || []),
            {
              status: 'declined',
              timestamp: new Date().toISOString(),
              note: 'Quotation declined or adjustment requested by customer',
            },
          ],
          quotation: {
            ...req.quotation,
            status: 'declined',
          }
        };
      }
      return req;
    }));
    if (matchedReq) {
      updateQuotationDecisionInDb(
        matchedReq.id,
        quotationId,
        'declined',
        'declined',
        undefined,
        matchedReq.phone,
        matchedReq.email
      ).catch(() => {});
    }
    setActiveQuotationForModal(null);
    showToast('Quotation declined. You can contact support or submit an adjusted list.', 'info');
  };

  return (
    <AppContext.Provider
      value={{
        activeTab,
        setActiveTab,
        accountInitialTab,
        setAccountInitialTab,
        selectedCategory,
        setSelectedCategory,
        searchQuery,
        setSearchQuery,
        isAdminRoute,
        isAdminMode,
        isAdminAuthenticated,
        adminUser,
        loginAdmin,
        logoutAdmin,
        exitAdminToStorefront,
        openAdminRoute,

        isLiveDatabase,
        isSyncingData,
        lastSyncedAt,
        syncFromSupabase,
        isFullHistoryLoaded,
        loadFullAdminHistory,
        optimizeDatabaseStorage,

        products,
        categories,
        selectedProductForModal,
        setSelectedProductForModal,
        updateProduct,
        addProduct,
        deleteProduct,
        addCategory,
        updateCategory,
        deleteCategory,

        cart,
        isCartOpen,
        setIsCartOpen,
        isCheckoutOpen,
        setIsCheckoutOpen,
        addToCart,
        updateCartQuantity,
        removeFromCart,
        updateCartInstructions,
        clearCart,
        cartCount,
        cartSubtotal,

        districts,
        selectedDistrict,
        setSelectedDistrict,
        districtSource,
        isDetectingLocation,
        detectLocationDistrict,

        orders,
        createOrderFromCart,
        updateOrderStatus,
        verifyDeliveryPinAndDeliver,
        processOrderRefund,
        updateOrderSourcing,
        assignRider,
        selectedOrderForTracking,
        setSelectedOrderForTracking,
        minOrder,
        orderAwaitingPayment,
        setOrderAwaitingPayment,
        markOrderPaidLocally,
        trackByReference,

        customerProfile,
        saveCustomerProfile,
        clearCustomerProfile,
        restoreCustomerSession,

        customers,
        newsletterSubscribers,
        contactInquiries,
        errorLogs,
        refreshErrorLogs,
        resolveErrorLog,
        deleteErrorLog,
        clearErrorLogs,
        logDiagnosticTestError,
        subscribeNewsletter,
        submitContactInquiry,

        customRequests,
        submitCustomRequest,
        updateCustomRequestStage,
        editCustomRequest,
        acknowledgeCustomRequestEdit,
        createQuotation,
        approveQuotationAndPay,
        declineQuotation,
        activeQuotationForModal,
        setActiveQuotationForModal,

        toast,
        showToast,
        storefrontAlertsEnabled,
        toggleStorefrontAlerts,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export const useApp = () => {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useApp must be used within an AppProvider');
  }
  return context;
};
