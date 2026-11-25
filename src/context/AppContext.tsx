import React, { createContext, useContext, useState, useEffect } from 'react';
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
  CustomQuotation,
  QuotationLineItem
} from '../types';
import { 
  ABUJA_DISTRICTS, 
  CATEGORIES, 
  INITIAL_PRODUCTS, 
  INITIAL_ORDERS, 
  INITIAL_CUSTOM_REQUESTS 
} from '../data/mockData';
import { getProducts, saveOrder, saveCustomRequest } from '../services/supabaseService';

interface AppContextType {
  // Navigation & Page State
  activeTab: string;
  setActiveTab: (tab: string) => void;
  selectedCategory: string | null;
  setSelectedCategory: (cat: string | null) => void;
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  isAdminMode: boolean;
  setIsAdminMode: (admin: boolean) => void;

  // Products
  products: Product[];
  categories: Category[];
  selectedProductForModal: Product | null;
  setSelectedProductForModal: (product: Product | null) => void;
  updateProduct: (product: Product) => void;
  addProduct: (product: Omit<Product, 'id' | 'lastPriceUpdated'>) => void;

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
  setSelectedDistrict: (district: AbujaDistrict) => void;

  // Orders
  orders: Order[];
  createOrderFromCart: (customer: Order['customer'], paymentMethod: Order['paymentMethod']) => Order;
  updateOrderStatus: (orderId: string, status: OrderStatus, note: string) => void;
  updateOrderSourcing: (orderId: string, sourcing: Partial<OrderSourcingRecord>) => void;
  assignRider: (orderId: string, rider: { name: string; phone: string; vehiclePlate?: string }) => void;
  selectedOrderForTracking: Order | null;
  setSelectedOrderForTracking: (order: Order | null) => void;

  // Custom Shopping Lists & Quotations
  customRequests: CustomShoppingRequest[];
  submitCustomRequest: (data: {
    customerName: string;
    phone: string;
    email: string;
    deliveryAddress: string;
    district: string;
    additionalInstructions?: string;
    items: { foodstuffName: string; quantity: string; unit: string; qualityVariety?: string; notes?: string }[];
  }) => CustomShoppingRequest;
  createQuotation: (
    requestId: string, 
    items: QuotationLineItem[], 
    deliveryFee: number, 
    staffNotes?: string
  ) => void;
  approveQuotationAndPay: (
    quotationId: string, 
    paymentMethod: 'paystack_card' | 'paystack_transfer' | 'paystack_ussd'
  ) => Order;
  declineQuotation: (quotationId: string) => void;
  activeQuotationForModal: CustomQuotation | null;
  setActiveQuotationForModal: (quotation: CustomQuotation | null) => void;

  // Notifications
  toast: { message: string; type: 'success' | 'info' | 'warning' | 'error' } | null;
  showToast: (message: string, type?: 'success' | 'info' | 'warning' | 'error') => void;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [activeTab, setActiveTab] = useState<string>('home');
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [isAdminMode, setIsAdminMode] = useState<boolean>(false);

  // Products & Categories
  const [products, setProducts] = useState<Product[]>(() => {
    const saved = localStorage.getItem('mb_products');
    return saved ? JSON.parse(saved) : INITIAL_PRODUCTS;
  });
  const categories = CATEGORIES;
  const [selectedProductForModal, setSelectedProductForModal] = useState<Product | null>(null);

  // Load live products from Supabase on mount (falls back to localStorage/mock silently)
  useEffect(() => {
    getProducts().then((liveProducts: Product[]) => {
      if (liveProducts && liveProducts.length > 0) {
        setProducts(liveProducts);
      }
    }).catch(() => { /* Supabase not configured — using local data */ });
  }, []);

  // Districts
  const districts = ABUJA_DISTRICTS;
  const [selectedDistrict, setSelectedDistrict] = useState<AbujaDistrict>(ABUJA_DISTRICTS[0]);

  // Cart
  const [cart, setCart] = useState<CartItem[]>(() => {
    const saved = localStorage.getItem('mb_cart');
    return saved ? JSON.parse(saved) : [];
  });
  const [isCartOpen, setIsCartOpen] = useState<boolean>(false);
  const [isCheckoutOpen, setIsCheckoutOpen] = useState<boolean>(false);

  // Orders & Tracking
  const [orders, setOrders] = useState<Order[]>(() => {
    const saved = localStorage.getItem('mb_orders');
    return saved ? JSON.parse(saved) : INITIAL_ORDERS;
  });
  const [selectedOrderForTracking, setSelectedOrderForTracking] = useState<Order | null>(null);

  // Custom Requests & Quotations
  const [customRequests, setCustomRequests] = useState<CustomShoppingRequest[]>(() => {
    const saved = localStorage.getItem('mb_custom_requests');
    return saved ? JSON.parse(saved) : INITIAL_CUSTOM_REQUESTS;
  });
  const [activeQuotationForModal, setActiveQuotationForModal] = useState<CustomQuotation | null>(null);

  // Toast
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'info' | 'warning' | 'error' } | null>(null);

  const showToast = (message: string, type: 'success' | 'info' | 'warning' | 'error' = 'info') => {
    setToast({ message, type });
    setTimeout(() => {
      setToast((prev) => (prev?.message === message ? null : prev));
    }, 4500);
  };

  // Sync to LocalStorage
  useEffect(() => {
    localStorage.setItem('mb_cart', JSON.stringify(cart));
  }, [cart]);

  useEffect(() => {
    localStorage.setItem('mb_products', JSON.stringify(products));
  }, [products]);

  useEffect(() => {
    localStorage.setItem('mb_orders', JSON.stringify(orders));
  }, [orders]);

  useEffect(() => {
    localStorage.setItem('mb_custom_requests', JSON.stringify(customRequests));
  }, [customRequests]);

  // Cart Calculations
  const cartCount = cart.reduce((total, item) => total + item.quantity, 0);
  const cartSubtotal = cart.reduce((total, item) => total + item.unitPrice * item.quantity, 0);

  const addToCart = (product: Product, variant: ProductVariant, quantity: number = 1, instructions?: string) => {
    setCart(prev => {
      const existingIndex = prev.findIndex(item => item.productId === product.id && item.variantId === variant.id);
      if (existingIndex > -1) {
        const updated = [...prev];
        updated[existingIndex].quantity += quantity;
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
            unitPrice: variant.price, // fixed at time of addition
            quantity,
            image: product.image,
            specialInstructions: instructions || '',
          }
        ];
      }
    });
    showToast(`Added ${quantity}x ${variant.name} to your MarketBasket`, 'success');
  };

  const updateCartQuantity = (productId: string, variantId: string, quantity: number) => {
    if (quantity <= 0) {
      removeFromCart(productId, variantId);
      return;
    }
    setCart(prev => prev.map(item => {
      if (item.productId === productId && item.variantId === variantId) {
        return { ...item, quantity };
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

  // Product Admin Operations
  const updateProduct = (updated: Product) => {
    setProducts(prev => prev.map(p => p.id === updated.id ? { ...updated, lastPriceUpdated: new Date().toISOString() } : p));
    showToast(`Updated product "${updated.name}" prices and availability`, 'success');
  };

  const addProduct = (newProdData: Omit<Product, 'id' | 'lastPriceUpdated'>) => {
    const newProduct: Product = {
      ...newProdData,
      id: `prod-${Date.now()}`,
      lastPriceUpdated: new Date().toISOString(),
    };
    setProducts(prev => [newProduct, ...prev]);
    showToast(`Added new foodstuff: ${newProduct.name}`, 'success');
  };

  // Order Operations
  const createOrderFromCart = (customer: Order['customer'], paymentMethod: Order['paymentMethod']): Order => {
    const matchedDistrict = districts.find(d => d.name === customer.district) || selectedDistrict;
    const deliveryFee = matchedDistrict.deliveryFee;
    const subtotal = cartSubtotal;
    const total = subtotal + deliveryFee;

    const newOrder: Order = {
      id: `ord-${Date.now()}`,
      orderNumber: `MB-ABJ-${Math.floor(1000 + Math.random() * 9000)}`,
      createdAt: new Date().toISOString(),
      customer,
      items: cart.map(item => {
        const product = products.find(p => p.id === item.productId);
        const variant = product?.variants.find(v => v.id === item.variantId);
        const estCost = variant?.marketPurchaseEstCost ? variant.marketPurchaseEstCost * item.quantity : item.unitPrice * 0.78 * item.quantity;
        return {
          id: `item-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
          productId: item.productId,
          productName: item.productName,
          variantName: item.variantName,
          unit: item.unit,
          unitPrice: item.unitPrice,
          quantity: item.quantity,
          subtotal: item.unitPrice * item.quantity,
          instructions: item.specialInstructions,
          actualMarketCost: Math.round(estCost),
          substitutionStatus: 'original',
        };
      }),
      subtotal,
      deliveryFee,
      total,
      paymentStatus: 'paid', // Payment confirmed via Paystack
      paymentMethod,
      orderStatus: 'payment_confirmed',
      statusHistory: [
        { status: 'order_received', timestamp: new Date().toISOString(), note: 'Order submitted through MarketBasket Abuja' },
        { status: 'payment_confirmed', timestamp: new Date().toISOString(), note: `Payment verified via ${paymentMethod.replace('_', ' ').toUpperCase()}` },
      ],
      sourcing: {
        marketLocation: 'Utako Market & Wuse Market',
        shopperName: 'Assigned Shopper Pool',
        actualMarketTotalCost: Math.round(subtotal * 0.78),
        packagingCost: 500,
        riderDeliveryFeePaid: Math.max(1000, deliveryFee - 200),
        customerDeliveryFeeCollected: deliveryFee,
        productRevenue: subtotal,
        netContribution: Math.round(subtotal * 0.22 - 500),
      }
    };

    setOrders(prev => [newOrder, ...prev]);
    saveOrder(newOrder).catch(() => { /* Supabase not configured */ });
    clearCart();
    setSelectedOrderForTracking(newOrder);
    return newOrder;
  };

  const updateOrderStatus = (orderId: string, status: OrderStatus, note: string) => {
    setOrders(prev => prev.map(o => {
      if (o.id === orderId) {
        return {
          ...o,
          orderStatus: status,
          statusHistory: [
            ...o.statusHistory,
            { status, timestamp: new Date().toISOString(), note }
          ]
        };
      }
      return o;
    }));
    showToast(`Order status updated to "${status.replace(/_/g, ' ').toUpperCase()}"`, 'info');
  };

  const updateOrderSourcing = (orderId: string, sourcingUpdates: Partial<OrderSourcingRecord>) => {
    setOrders(prev => prev.map(o => {
      if (o.id === orderId && o.sourcing) {
        const merged = { ...o.sourcing, ...sourcingUpdates };
        // recalculate contribution
        merged.netContribution = merged.productRevenue - merged.actualMarketTotalCost - merged.packagingCost;
        return {
          ...o,
          sourcing: merged,
        };
      }
      return o;
    }));
    showToast('Updated order sourcing and profit records', 'success');
  };

  const assignRider = (orderId: string, rider: { name: string; phone: string; vehiclePlate?: string }) => {
    setOrders(prev => prev.map(o => {
      if (o.id === orderId) {
        return {
          ...o,
          assignedRider: rider,
          orderStatus: o.orderStatus === 'shopping_in_progress' || o.orderStatus === 'checked_and_packed' ? 'awaiting_dispatch' : o.orderStatus,
          statusHistory: [
            ...o.statusHistory,
            { status: 'awaiting_dispatch', timestamp: new Date().toISOString(), note: `Dispatched to rider: ${rider.name} (${rider.phone})` }
          ]
        };
      }
      return o;
    }));
    showToast(`Assigned dispatch rider ${rider.name}`, 'success');
  };

  // Custom Shopping List Flow
  const submitCustomRequest = (data: {
    customerName: string;
    phone: string;
    email: string;
    deliveryAddress: string;
    district: string;
    additionalInstructions?: string;
    items: { foodstuffName: string; quantity: string; unit: string; qualityVariety?: string; notes?: string }[];
  }) => {
    const newReq: CustomShoppingRequest = {
      id: `req-${Date.now()}`,
      requestNumber: `REQ-ABJ-${Math.floor(1000 + Math.random() * 9000)}`,
      createdAt: new Date().toISOString(),
      customerName: data.customerName,
      phone: data.phone,
      email: data.email,
      deliveryAddress: data.deliveryAddress,
      district: data.district,
      additionalInstructions: data.additionalInstructions,
      status: 'submitted',
      items: data.items.map((it, idx) => ({
        id: `ri-${Date.now()}-${idx}`,
        ...it
      }))
    };

    setCustomRequests(prev => [newReq, ...prev]);
    saveCustomRequest(newReq).catch(() => { /* Supabase not configured */ });
    showToast('Custom shopping list submitted! Our team will check market prices and prepare your quotation.', 'success');
    return newReq;
  };

  const createQuotation = (
    requestId: string, 
    lineItems: QuotationLineItem[], 
    deliveryFee: number, 
    staffNotes?: string
  ) => {
    const subtotal = lineItems.reduce((acc, item) => acc + item.itemSubtotal, 0);
    const totalPayable = subtotal + deliveryFee;

    const targetRequest = customRequests.find(r => r.id === requestId);
    if (!targetRequest) return;

    // Expiry in 24 hours from now
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();

    const quotation: CustomQuotation = {
      id: `quot-${Date.now()}`,
      quotationNumber: `QT-ABJ-${Math.floor(1000 + Math.random() * 9000)}`,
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
      deliveryFee,
      totalPayable,
      status: 'awaiting_customer_approval',
      staffNotes: staffNotes || 'Market survey conducted at Wuse & Utako markets today.',
    };

    setCustomRequests(prev => prev.map(req => {
      if (req.id === requestId) {
        return {
          ...req,
          status: 'quotation_ready',
          quotation,
        };
      }
      return req;
    }));

    showToast(`Quotation #${quotation.quotationNumber} generated and ready for customer review`, 'success');
  };

  const approveQuotationAndPay = (
    quotationId: string, 
    paymentMethod: 'paystack_card' | 'paystack_transfer' | 'paystack_ussd'
  ): Order => {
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
      throw new Error("Quotation not found");
    }

    // Mark quotation approved & paid
    setCustomRequests(prev => prev.map(req => {
      if (req.id === targetReq?.id && req.quotation) {
        return {
          ...req,
          status: 'approved',
          quotation: {
            ...req.quotation,
            status: 'approved_and_paid',
          }
        };
      }
      return req;
    }));

    // Create active order from quotation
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
      sourcingNotes: `Sourced from ${item.sourcingMarket}`,
      substitutionStatus: 'original',
    }));

    const newOrder: Order = {
      id: `ord-${Date.now()}`,
      orderNumber: `MB-ABJ-CL-${Math.floor(1000 + Math.random() * 9000)}`,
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
      deliveryFee: targetQuot.deliveryFee,
      total: targetQuot.totalPayable,
      paymentStatus: 'paid',
      paymentMethod,
      orderStatus: 'shopping_in_progress',
      isCustomListOrder: true,
      quotationId,
      statusHistory: [
        { status: 'order_received', timestamp: new Date().toISOString(), note: `Custom shopping list quotation ${targetQuot.quotationNumber} approved by customer` },
        { status: 'payment_confirmed', timestamp: new Date().toISOString(), note: `Paid ₦${targetQuot.totalPayable.toLocaleString()} via ${paymentMethod.toUpperCase()}` },
        { status: 'shopping_in_progress', timestamp: new Date().toISOString(), note: 'Shopper team scheduled to purchase items at local markets' },
      ],
      sourcing: {
        marketLocation: 'Wuse & Utako Markets',
        shopperName: 'Sourcing Team Unit 1',
        actualMarketTotalCost: Math.round(targetQuot.itemsSubtotal * 0.8),
        packagingCost: 600,
        riderDeliveryFeePaid: Math.max(1000, targetQuot.deliveryFee - 200),
        customerDeliveryFeeCollected: targetQuot.deliveryFee,
        productRevenue: targetQuot.itemsSubtotal,
        netContribution: Math.round(targetQuot.itemsSubtotal * 0.2 - 600),
        internalStaffNotes: `Custom List Request: ${targetReq.requestNumber}`,
      }
    };

    setOrders(prev => [newOrder, ...prev]);
    setSelectedOrderForTracking(newOrder);
    setActiveQuotationForModal(null);
    showToast('Quotation approved! Order placed into shopping queue.', 'success');
    return newOrder;
  };

  const declineQuotation = (quotationId: string) => {
    setCustomRequests(prev => prev.map(req => {
      if (req.quotation?.id === quotationId) {
        return {
          ...req,
          status: 'declined',
          quotation: {
            ...req.quotation,
            status: 'declined',
          }
        };
      }
      return req;
    }));
    setActiveQuotationForModal(null);
    showToast('Quotation declined. You can contact support or submit an adjusted list.', 'info');
  };

  return (
    <AppContext.Provider
      value={{
        activeTab,
        setActiveTab,
        selectedCategory,
        setSelectedCategory,
        searchQuery,
        setSearchQuery,
        isAdminMode,
        setIsAdminMode,

        products,
        categories,
        selectedProductForModal,
        setSelectedProductForModal,
        updateProduct,
        addProduct,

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

        orders,
        createOrderFromCart,
        updateOrderStatus,
        updateOrderSourcing,
        assignRider,
        selectedOrderForTracking,
        setSelectedOrderForTracking,

        customRequests,
        submitCustomRequest,
        createQuotation,
        approveQuotationAndPay,
        declineQuotation,
        activeQuotationForModal,
        setActiveQuotationForModal,

        toast,
        showToast,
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
