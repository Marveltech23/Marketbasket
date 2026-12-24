export type MeasurementUnit = 
  | 'kg' 
  | 'paint bucket' 
  | 'derica' 
  | 'tuber' 
  | 'pieces' 
  | 'basket' 
  | 'bag' 
  | 'litre' 
  | 'bottle' 
  | 'bunch' 
  | 'pack';

export interface ProductVariant {
  id: string;
  name: string; // e.g., "1 Large Tuber", "3 Medium Tubers", "1 Paint Bucket (4kg)", "1 Derica"
  unit: MeasurementUnit;
  unitAmount: number; // e.g. 1, 4, 25
  price: number; // Customer selling price in NGN (OBM price + Marvab tiered markup)
  marketPurchaseEstCost?: number; // Estimated market stall cost paid by OBM shopper
  obmSupplyPrice?: number; // OBM Foods shopper supply price before Marvab markup
  marvabMarkup?: number; // Marvab Technology platform gain per unit (NGN)
  inStock: boolean;
  /** Set only when a limited size is nearly finished for the next delivery (0 = sold out). */
  leftForDelivery?: number;
}

export type AvailabilityMode = 'available' | 'limited' | 'off';

/** A paid order line the shopper still has to buy. */
export interface ToBuyItem {
  itemId: string;
  orderNumber: string;
  district: string;
  deliveryDate: string | null;
  name: string;
  variant: string;
  quantity: number;
}

/** A paid order line the shopper could not get. */
export interface Shortage extends ToBuyItem {
  note: string | null;
  reportedBy: string;
  reportedAt: string;
  outcome: 'found' | 'replaced' | 'refunded' | null;
  resolvedAt: string | null;
  // Owner only:
  customerName?: string;
  customerPhone?: string;
  amount?: number;
}

export interface AvailabilityBoard {
  nextDeliveryDate: string;
  limits: Record<string, { perDelivery: number; paid: number }>;
  toBuy: ToBuyItem[];
  shortages: Shortage[];
  /** Owner only; empty for the shopper. */
  history: { id: number; at: string; item: string; change: string; by: string }[];
}

export interface Product {
  id: string;
  name: string;
  localName?: string; // e.g. "Ata Rodo", "Ijebu Garri", "Benue Yam", "Okporoko"
  category: string;
  description: string;
  storageTips?: string;
  sourcingOrigin?: string; // e.g. "Utako Market / Direct Benue farmers"
  image: string;
  additionalImages?: string[];
  variants: ProductVariant[];
  selectedVariantId?: string;
  isPopular?: boolean;
  isSeasonal?: boolean;
  inStock: boolean;
  lastPriceUpdated: string; // ISO date string
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  description: string;
  image: string;
  itemCount: number;
}

export interface CartItem {
  productId: string;
  variantId: string;
  productName: string;
  localName?: string;
  variantName: string;
  unit: MeasurementUnit;
  unitPrice: number; // captured at time of adding
  quantity: number;
  image: string;
  specialInstructions?: string; // e.g. "Pick very dry tubers", "Separate peppers"
}

export interface AbujaDistrict {
  id: string;
  name: string;
  zone: 'Central' | 'Phase 1' | 'Phase 2' | 'Phase 3' | 'Suburbs';
  deliveryFee: number; // in NGN
  estimatedHours: string;
}

export type OrderStatus = 
  | 'order_received'
  | 'payment_confirmed'
  | 'shopping_in_progress'
  | 'checked_and_packed'
  | 'awaiting_dispatch'
  | 'out_for_delivery'
  | 'delivered'
  | 'cancelled'
  | 'refunded';

export type PaymentStatus = 
  | 'pending'
  | 'paid'
  | 'failed'
  | 'refunded';

// 'paystack' = paid through Paystack's checkout (card, transfer or USSD chosen
// there). The other values remain for older orders.
export type PaymentMethod = 'paystack' | 'monnify' | 'paystack_card' | 'paystack_transfer' | 'paystack_ussd';

export type DeliveryProvider =
  | 'Bolt'
  | 'inDrive'
  | 'Bike Rider'
  | 'Logistics Company'
  | 'Pay Driver on Arrival';

export type MarvabSettlementStatus = 'unsettled' | 'transfer_logged' | 'settled';

export interface OrderItem {
  id: string;
  productId?: string;
  productName: string;
  variantName: string;
  unit: string;
  unitPrice: number; // Locked customer price at order time
  quantity: number;
  subtotal: number;
  instructions?: string;
  // Sourcing & Split tracking
  actualMarketCost?: number; // Per-unit or line market stall cost
  obmSupplyPrice?: number; // Per-unit OBM shopper price before Marvab markup
  marvabMarkup?: number; // Per-unit Marvab Technology platform gain
  sourcingNotes?: string;
  substitutionStatus?: 'original' | 'substituted_approved' | 'refunded';
}

export interface OrderSourcingRecord {
  marketLocation: string; // e.g. "Utako Market", "Wuse Market"
  shopperName: string; // Defaults to "OBM Foods"
  actualMarketTotalCost: number;
  packagingCost: number;
  riderDeliveryFeePaid: number; // Actual Bolt / inDrive / rider fare paid
  customerDeliveryFeeCollected: number; // Stand-alone delivery summed in customer total (NOT in OBM/Marvab earnings)
  deliveryProvider?: DeliveryProvider;
  productRevenue: number;
  netContribution: number; // productRevenue - actualMarketTotalCost - packagingCost
  // Explicit Marvab vs OBM Shopper Accounting Fields
  obmSupplyTotal?: number; // Total OBM shopper supply price across food items
  obmEarnings?: number; // OBM Foods net shopper earning (obmSupplyTotal - actualMarketTotalCost - packagingCost)
  marvabEarnings?: number; // Marvab Technology earning (productRevenue - obmSupplyTotal)
  marvabSettlementStatus?: MarvabSettlementStatus;
  marvabSettlementRef?: string; // Moniepoint transfer reference from OBM to Marvab
  marvabSettledAt?: string;
  internalStaffNotes?: string;
}

/** Owner's settings (store_settings table). Customers only ever see minOrder. */
export interface StoreSettings {
  deliveryCost: number;
  deliverySharePercent: number;
  minOrder: number;
}

export interface FinanceItem {
  name: string;
  variant: string;
  unit: string;
  quantity: number;
  shopperUnit: number;
  shopperTotal: number;
  estimated: boolean;
}

/** What one paid order owes the shopper. Safe for the shopper to see. */
export interface ShopperOrderAccount {
  orderId: string;
  orderNumber: string;
  paidAt: string | null;
  deliveryDate: string | null;
  district: string;
  orderStatus: OrderStatus;
  items: FinanceItem[];
  foodDue: number;
  deliveryDue: number;
  hasEstimates: boolean;
  payoutId: string | null;
  marketCost: number | null;
}

export interface ShopperPayout {
  id: string;
  createdAt: string;
  food: number;
  delivery: number;
  orders: number;
  reference: string | null;
}

export interface ShopperAccount {
  orders: ShopperOrderAccount[];
  payouts: ShopperPayout[];
}

/** Owner only: money in and Paystack's fee, by order ID. */
export type OwnerFinance = Record<string, { customerTotal: number; paymentFee: number }>;

export interface PaymentProblem {
  reference: string | null;
  status: 'not_started' | 'started' | 'pending' | 'failed' | 'paid' | 'review';
  message: string | null;
  lastCheckedAt: string | null;
  resolvedAt: string | null;
  orderId: string;
  orderNumber: string;
  createdAt: string;
  customerName: string;
  customerPhone: string;
  customerEmail: string;
  total: number;
  amountReceived: number | null;
  orderPaymentStatus: PaymentStatus;
}

export interface Order {
  id: string;
  orderNumber: string; // e.g., "MB-2026-8942"
  createdAt: string;
  customer: {
    name: string;
    phone: string;
    email: string;
    address: string;
    district: string;
    landmark?: string;
    deliveryInstructions?: string;
  };
  items: OrderItem[];
  subtotal: number;
  deliveryFee: number;
  total: number;
  paymentStatus: PaymentStatus;
  paymentMethod: PaymentMethod;
  orderStatus: OrderStatus;
  statusHistory: {
    status: OrderStatus;
    timestamp: string;
    note: string;
  }[];
  sourcing?: OrderSourcingRecord;
  assignedRider?: {
    name: string;
    phone: string;
    vehicleType?: string;
    vehiclePlate?: string;
    eta?: string;
    dispatchNote?: string;
    /** Delivery fare the customer pays this rider directly on arrival (NGN). */
    riderFare?: number;
    assignedAt?: string;
  };
  deliveryPin?: string;
  /** Wednesday or Saturday, set by the server when the payment is confirmed. */
  deliveryDate?: string;
  paymentReference?: string;
  isCustomListOrder?: boolean;
  quotationId?: string;
  /** Status-only row from the public tracker (no personal details). */
  isLimited?: boolean;
}

export type CustomListStatus =
  | 'submitted'
  | 'under_review'
  | 'market_survey'
  | 'quotation_ready'
  | 'approved'
  | 'declined';

// Custom Shopping List Request
export interface CustomShoppingRequestItem {
  id: string;
  foodstuffName: string;
  quantity: string;
  unit: string;
  qualityVariety?: string; // e.g. "Extra dry Ijebu garri", "Old sweet Benue yam"
  notes?: string;
}

export interface QuotationLineItem {
  id: string;
  originalRequestItemId: string;
  foodstuffName: string;
  quantityRequested: string;
  quantityQuoted: string;
  unit: string;
  unitPrice: number; // Customer selling unit price (OBM price + Marvab tiered markup)
  itemSubtotal: number;
  marketCost?: number; // Unit market stall cost paid by OBM shopper
  obmSupplyPrice?: number; // Unit OBM shopper price before Marvab markup
  marvabMarkup?: number; // Unit Marvab Technology platform gain
  availability: 'available' | 'seasonal_high' | 'unavailable' | 'substituted';
  sourcingMarket: string; // e.g. "Wuse Market"
  staffComment?: string;
}

export interface CustomQuotation {
  id: string;
  quotationNumber: string; // e.g., "QT-ABJ-1049"
  requestId: string;
  createdAt: string;
  expiresAt: string; // 24hr or same-day validity due to market price fluctuation
  customer: {
    name: string;
    phone: string;
    email: string;
    deliveryAddress: string;
    district: string;
  };
  items: QuotationLineItem[];
  itemsSubtotal: number;
  deliveryFee: number;
  totalPayable: number;
  status: 'draft' | 'awaiting_customer_approval' | 'approved_and_paid' | 'declined' | 'expired';
  staffNotes?: string;
}

export interface CustomShoppingRequest {
  id: string;
  requestNumber: string;
  createdAt: string;
  customerName: string;
  phone: string;
  email: string;
  deliveryAddress: string;
  district: string;
  additionalInstructions?: string;
  attachedPhotoUrl?: string;
  items: CustomShoppingRequestItem[];
  status: CustomListStatus;
  statusHistory?: {
    status: CustomListStatus;
    timestamp: string;
    note: string;
  }[];
  linkedOrderNumber?: string;
  lastEditedAt?: string;
  editCount?: number;
  hasUnreadEdit?: boolean;
  quotation?: CustomQuotation;
  /** Status-only row from the public tracker (no personal details). */
  isLimited?: boolean;
}

// Saved Guest Customer Profile (stored locally & synced to Supabase CRM without requiring signup)
export interface CustomerProfile {
  name: string;
  phone: string;
  email: string;
  address: string;
  district: string;
  landmark?: string;
  deliveryInstructions?: string;
  marketingOptIn?: boolean;
}

// Admin CRM Customer Directory Record
export interface CustomerRecord {
  id: string;
  name: string;
  phone: string;
  normalizedPhone: string;
  email: string;
  district: string;
  address: string;
  landmark?: string;
  deliveryInstructions?: string;
  totalOrders: number;
  totalSpent: number;
  customListsCount: number;
  marketingOptIn: boolean;
  source: 'checkout' | 'custom_list' | 'contact' | 'newsletter';
  firstSeenAt: string;
  lastActivityAt: string;
}

export interface NewsletterSubscriber {
  id: string;
  email: string;
  phone?: string;
  createdAt: string;
}

export interface ContactInquiry {
  id: string;
  name: string;
  email: string;
  phone?: string;
  subject: string;
  message: string;
  createdAt: string;
}

export type ErrorLogSeverity = 'critical' | 'error' | 'warning';
export type ErrorLogStatus = 'open' | 'resolved';

export interface SystemErrorLog {
  errorId: string;
  context: string;
  rawMessage: string;
  details?: Record<string, unknown>;
  createdAt: string;
  severity?: ErrorLogSeverity;
  status?: ErrorLogStatus;
  resolvedAt?: string;
  resolutionNote?: string;
  source?: 'supabase' | 'local';
}
