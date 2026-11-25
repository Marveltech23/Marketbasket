import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { Product, Order, OrderStatus, CustomShoppingRequest, QuotationLineItem } from '../types';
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
  BadgeAlert
} from 'lucide-react';

export const AdminDashboard: React.FC = () => {
  const { 
    products, 
    updateProduct, 
    addProduct, 
    orders, 
    updateOrderStatus, 
    updateOrderSourcing, 
    assignRider, 
    customRequests, 
    createQuotation, 
    districts,
    setIsAdminMode,
    showToast 
  } = useApp();

  const [activeSection, setActiveSection] = useState<'overview' | 'orders' | 'custom-requests' | 'products' | 'sourcing-margins' | 'delivery'>('overview');

  // Staff Persona state
  const [staffRole, setStaffRole] = useState<'lead' | 'shopper' | 'dispatcher'>('lead');

  // Product edit modal state
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [showAddProductModal, setShowAddProductModal] = useState(false);

  // Custom request quotation builder modal state
  const [activeRequestForQuoting, setActiveRequestForQuoting] = useState<CustomShoppingRequest | null>(null);
  const [quoteItems, setQuoteItems] = useState<QuotationLineItem[]>([]);
  const [quoteDeliveryFee, setQuoteDeliveryFee] = useState<number>(1500);
  const [quoteStaffNote, setQuoteStaffNote] = useState<string>('Checked morning market prices at Utako & Wuse. Valid 24 hours.');

  // Order detail & sourcing modal state
  const [selectedAdminOrder, setSelectedAdminOrder] = useState<Order | null>(null);
  const [marketCostInput, setMarketCostInput] = useState<number>(0);
  const [riderFeePaidInput, setRiderFeePaidInput] = useState<number>(0);
  const [riderNameInput, setRiderNameInput] = useState('');
  const [riderPhoneInput, setRiderPhoneInput] = useState('');
  const [riderPlateInput, setRiderPlateInput] = useState('');

  // Substitution & Refund Modal state
  const [orderForSubstitution, setOrderForSubstitution] = useState<Order | null>(null);
  const [substituteItemName, setSubstituteItemName] = useState('');
  const [substitutionAction, setSubstitutionAction] = useState<'substitute' | 'refund'>('substitute');
  const [refundAmount, setRefundAmount] = useState<number>(3500);
  const [substitutionNote, setSubstitutionNote] = useState('Customer contacted and approved change via phone.');

  // Calculations for Overview
  const totalRevenue = orders.reduce((sum, o) => sum + (o.paymentStatus === 'paid' ? o.subtotal : 0), 0);
  const totalDeliveryCollected = orders.reduce((sum, o) => sum + (o.paymentStatus === 'paid' ? o.deliveryFee : 0), 0);
  const totalMarketCost = orders.reduce((sum, o) => sum + (o.sourcing?.actualMarketTotalCost || 0), 0);
  const totalPackaging = orders.reduce((sum, o) => sum + (o.sourcing?.packagingCost || 0), 0);
  const totalGrossContribution = orders.reduce((sum, o) => sum + (o.sourcing?.netContribution || 0), 0);
  
  const pendingProcessingCount = orders.filter(o => o.orderStatus === 'order_received' || o.orderStatus === 'payment_confirmed').length;
  const shoppingInProgressCount = orders.filter(o => o.orderStatus === 'shopping_in_progress').length;
  const awaitingDispatchCount = orders.filter(o => o.orderStatus === 'checked_and_packed' || o.orderStatus === 'awaiting_dispatch').length;
  const customRequestsPendingQuote = customRequests.filter(r => r.status === 'submitted' || r.status === 'under_review').length;
  const lowStockCount = products.filter(p => !p.inStock).length;

  // Handle open quotation builder
  const openQuotationBuilder = (req: CustomShoppingRequest) => {
    setActiveRequestForQuoting(req);
    const districtObj = districts.find(d => d.name === req.district) || districts[0];
    setQuoteDeliveryFee(districtObj.deliveryFee);

    // Seed quotation line items from customer request
    const initialLineItems: QuotationLineItem[] = req.items.map((item, idx) => {
      let estPrice = 3000;
      if (item.foodstuffName.toLowerCase().includes('yam')) estPrice = 3500;
      if (item.foodstuffName.toLowerCase().includes('garri')) estPrice = 4500;
      if (item.foodstuffName.toLowerCase().includes('snail')) estPrice = 2200;
      if (item.foodstuffName.toLowerCase().includes('fish')) estPrice = 3800;
      if (item.foodstuffName.toLowerCase().includes('rice')) estPrice = 6800;
      
      const qtyNumber = parseFloat(item.quantity) || 1;

      return {
        id: `qi-${idx}-${Date.now()}`,
        originalRequestItemId: item.id,
        foodstuffName: `${item.foodstuffName} ${item.qualityVariety ? `(${item.qualityVariety})` : ''}`,
        quantityRequested: `${item.quantity} ${item.unit}`,
        quantityQuoted: `${item.quantity} ${item.unit}`,
        unit: item.unit,
        unitPrice: estPrice,
        itemSubtotal: estPrice * qtyNumber,
        availability: 'available',
        sourcingMarket: 'Utako Market & Wuse Market',
        staffComment: 'Inspected and priced from morning supply',
      };
    });

    setQuoteItems(initialLineItems);
    setQuoteStaffNote(`Market prices checked at Utako Market for ${req.customerName}.`);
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
    createQuotation(activeRequestForQuoting.id, quoteItems, quoteDeliveryFee, quoteStaffNote);
    setActiveRequestForQuoting(null);
  };

  const handleProcessSubstitution = () => {
    if (!orderForSubstitution) return;

    if (substitutionAction === 'refund') {
      updateOrderStatus(
        orderForSubstitution.id,
        orderForSubstitution.orderStatus,
        `Customer refund issued for ₦${refundAmount.toLocaleString()}: ${substitutionNote}`
      );
      showToast(`Processed ₦${refundAmount.toLocaleString()} refund credit for ${orderForSubstitution.orderNumber}`, 'success');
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

  return (
    <div className="py-8 bg-[#FAF8F5] min-h-screen">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* Admin Header Banner with Staff Persona */}
        <div className="bg-[#0f3e2e] text-white rounded-3xl p-6 sm:p-8 shadow-lg mb-8 space-y-4">
          <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 pb-4 border-b border-emerald-900/80">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-2xl bg-amber-400 text-stone-900 flex items-center justify-center font-black shadow-md">
                <ShieldCheck className="w-7 h-7" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h1 className="text-xl sm:text-2xl font-black font-display tracking-tight">
                    MarketBasket Operations Desk
                  </h1>
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-amber-400 text-stone-900">
                    Staff Portal
                  </span>
                </div>
                <p className="text-xs text-emerald-200 mt-0.5">
                  Abuja Local Sourcing, Utako & Wuse Wholesale Market Runs, Rider Dispatches & Unit Pricing
                </p>
              </div>
            </div>

            <button
              onClick={() => setIsAdminMode(false)}
              className="bg-white/10 hover:bg-white/20 text-emerald-100 text-xs font-bold px-4 py-2.5 rounded-xl transition-all border border-white/20 flex items-center gap-2"
            >
              <Eye className="w-4 h-4 text-emerald-300" />
              <span>Switch to Storefront View</span>
            </button>
          </div>

          {/* Staff Persona & Role Selector */}
          <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2 text-emerald-200">
              <User className="w-4 h-4 text-amber-400" />
              <span className="font-semibold text-white">Logged in as:</span>
              <span className="font-bold text-amber-300">Mallam Musa Sadiq</span>
              <span className="text-emerald-400">({staffRole === 'lead' ? 'Operations Lead' : staffRole === 'shopper' ? 'Utako Shopper' : 'Dispatch Coordinator'})</span>
            </div>

            <div className="flex items-center gap-1.5 bg-emerald-950/60 p-1 rounded-xl border border-emerald-800">
              <span className="text-[11px] text-emerald-300 px-2 font-semibold">Switch Persona:</span>
              <button
                type="button"
                onClick={() => setStaffRole('lead')}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all ${
                  staffRole === 'lead' ? 'bg-amber-400 text-stone-900' : 'text-emerald-200 hover:text-white'
                }`}
              >
                Lead Manager
              </button>
              <button
                type="button"
                onClick={() => setStaffRole('shopper')}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all ${
                  staffRole === 'shopper' ? 'bg-amber-400 text-stone-900' : 'text-emerald-200 hover:text-white'
                }`}
              >
                Market Shopper
              </button>
              <button
                type="button"
                onClick={() => setStaffRole('dispatcher')}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all ${
                  staffRole === 'dispatcher' ? 'bg-amber-400 text-stone-900' : 'text-emerald-200 hover:text-white'
                }`}
              >
                Rider Dispatcher
              </button>
            </div>
          </div>
        </div>

        {/* Admin Section Tabs (All 6 core operational modules) */}
        <div className="flex border-b border-stone-200 mb-8 space-x-2 sm:space-x-3 overflow-x-auto text-xs sm:text-sm font-bold pb-1">
          {[
            { id: 'overview', label: 'Overview Metrics', icon: <TrendingUp className="w-4 h-4" /> },
            { id: 'orders', label: `Order Fulfilment (${orders.length})`, icon: <Package className="w-4 h-4" /> },
            { id: 'custom-requests', label: `Custom Lists Desk (${customRequests.length})`, icon: <ClipboardList className="w-4 h-4" /> },
            { id: 'delivery', label: `Delivery & Dispatch (${orders.length})`, icon: <Truck className="w-4 h-4" /> },
            { id: 'products', label: `Catalogue & Prices (${products.length})`, icon: <ShoppingBag className="w-4 h-4" /> },
            { id: 'sourcing-margins', label: 'Sourcing & Margins', icon: <DollarSign className="w-4 h-4" /> },
          ].map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveSection(tab.id as any)}
              className={`px-4 py-2.5 rounded-xl flex items-center gap-2 shrink-0 transition-all ${
                activeSection === tab.id
                  ? 'bg-[#0f3e2e] text-white shadow-xs'
                  : 'bg-white text-stone-600 hover:text-stone-900 hover:bg-stone-100 border border-stone-200'
              }`}
            >
              {tab.icon}
              <span>{tab.label}</span>
            </button>
          ))}
        </div>

        {/* SECTION 1: OVERVIEW METRICS */}
        {activeSection === 'overview' && (
          <div className="space-y-8">
            {/* Top Metric Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              
              <div className="bg-white p-5 rounded-2xl border border-stone-200 shadow-xs">
                <span className="text-[11px] font-bold text-stone-400 uppercase tracking-wider block">
                  Product Revenue
                </span>
                <span className="text-2xl font-black text-[#0f3e2e] mt-1 block">
                  ₦{totalRevenue.toLocaleString()}
                </span>
                <span className="text-[11px] text-stone-500 mt-1 block">
                  From {orders.length} confirmed orders
                </span>
              </div>

              <div className="bg-white p-5 rounded-2xl border border-stone-200 shadow-xs">
                <span className="text-[11px] font-bold text-stone-400 uppercase tracking-wider block">
                  Gross Contribution Margin
                </span>
                <span className="text-2xl font-black text-emerald-600 mt-1 block">
                  ₦{totalGrossContribution.toLocaleString()}
                </span>
                <span className="text-[11px] text-stone-500 mt-1 block">
                  Revenue minus actual market costs & packaging
                </span>
              </div>

              <div className="bg-white p-5 rounded-2xl border border-stone-200 shadow-xs">
                <span className="text-[11px] font-bold text-stone-400 uppercase tracking-wider block">
                  Active Sourcing & Packing
                </span>
                <span className="text-2xl font-black text-[#E67E22] mt-1 block">
                  {shoppingInProgressCount + awaitingDispatchCount}
                </span>
                <span className="text-[11px] text-stone-500 mt-1 block">
                  {shoppingInProgressCount} at market, {awaitingDispatchCount} in dispatch
                </span>
              </div>

              <div className="bg-white p-5 rounded-2xl border border-stone-200 shadow-xs">
                <span className="text-[11px] font-bold text-stone-400 uppercase tracking-wider block">
                  Custom Lists Awaiting Quote
                </span>
                <span className="text-2xl font-black text-purple-700 mt-1 block">
                  {customRequestsPendingQuote}
                </span>
                <span className="text-[11px] text-stone-500 mt-1 block">
                  Requires staff market price verification
                </span>
              </div>

            </div>

            {/* Quick Overview Tables */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
              
              {/* Recent Orders Overview (7 cols) */}
              <div className="lg:col-span-7 bg-white rounded-3xl p-6 border border-stone-200 shadow-xs space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="font-bold text-sm text-stone-900">Recent Customer Orders</h3>
                  <button onClick={() => setActiveSection('orders')} className="text-xs font-bold text-[#0f3e2e] hover:underline">
                    Manage Orders →
                  </button>
                </div>

                <div className="divide-y divide-stone-100 text-xs">
                  {orders.slice(0, 4).map(o => (
                    <div key={o.id} className="py-3 flex items-center justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-bold text-stone-900">{o.orderNumber}</span>
                          <span className="text-[10px] font-semibold text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded">
                            {o.customer.district}
                          </span>
                        </div>
                        <p className="text-stone-500 text-[11px] mt-0.5">{o.customer.name} • {o.items.length} items</p>
                      </div>

                      <div className="text-right">
                        <span className="font-black text-[#0f3e2e]">₦{o.total.toLocaleString()}</span>
                        <span className="block text-[10px] uppercase font-bold text-amber-700 mt-0.5">
                          {o.orderStatus.replace(/_/g, ' ')}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Custom Shopping Requests Awaiting Action (5 cols) */}
              <div className="lg:col-span-5 bg-white rounded-3xl p-6 border border-stone-200 shadow-xs space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="font-bold text-sm text-stone-900">Incoming Custom Lists</h3>
                  <button onClick={() => setActiveSection('custom-requests')} className="text-xs font-bold text-[#E67E22] hover:underline">
                    Prepare Quotes →
                  </button>
                </div>

                <div className="divide-y divide-stone-100 text-xs">
                  {customRequests.slice(0, 3).map(req => (
                    <div key={req.id} className="py-3 flex items-center justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-bold text-stone-900">{req.requestNumber}</span>
                          <span className="text-[10px] font-bold text-purple-700 bg-purple-50 px-2 py-0.5 rounded">
                            {req.status}
                          </span>
                        </div>
                        <p className="text-stone-500 text-[11px] mt-0.5">
                          {req.customerName} ({req.district})
                        </p>
                        <p className="text-[11px] text-stone-700 font-medium">
                          {req.items.length} items ({req.items.map(i => i.foodstuffName).slice(0, 2).join(', ')}...)
                        </p>
                      </div>

                      <button
                        onClick={() => openQuotationBuilder(req)}
                        className="bg-[#0f3e2e] hover:bg-[#16533f] text-white text-[11px] font-bold px-3 py-1.5 rounded-lg shrink-0"
                      >
                        {req.quotation ? 'Edit Quote' : 'Quote Items'}
                      </button>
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
            <div className="bg-white rounded-3xl border border-stone-200 shadow-xs p-6 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h2 className="text-lg font-bold text-stone-900">Order Management & Fulfilment</h2>
                  <p className="text-xs text-stone-500">Track order stages, update shopper notes, manage substitutions & refunds</p>
                </div>
              </div>

              {/* Orders Table */}
              <div className="border border-stone-200 rounded-2xl overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-stone-100 text-stone-700 font-bold border-b border-stone-200">
                      <th className="p-3">Order Number & Customer</th>
                      <th className="p-3">Abuja District</th>
                      <th className="p-3">Order Total</th>
                      <th className="p-3">Payment</th>
                      <th className="p-3">Fulfilment Stage</th>
                      <th className="p-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100">
                    {orders.map((o) => (
                      <tr key={o.id} className="hover:bg-stone-50 transition-colors">
                        <td className="p-3">
                          <p className="font-mono font-bold text-stone-900">{o.orderNumber}</p>
                          <p className="text-[11px] font-semibold text-stone-700">{o.customer.name}</p>
                          <p className="text-[10px] text-stone-400">{o.customer.phone}</p>
                        </td>
                        <td className="p-3">
                          <span className="font-semibold text-emerald-900">📍 {o.customer.district}</span>
                          <p className="text-[10px] text-stone-500 line-clamp-1">{o.customer.address}</p>
                        </td>
                        <td className="p-3">
                          <p className="font-bold text-[#0f3e2e]">₦{o.total.toLocaleString()}</p>
                          <p className="text-[10px] text-stone-400">Items: ₦{o.subtotal.toLocaleString()} + Del: ₦{o.deliveryFee.toLocaleString()}</p>
                        </td>
                        <td className="p-3">
                          <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase bg-emerald-100 text-emerald-900">
                            {o.paymentStatus}
                          </span>
                        </td>
                        <td className="p-3">
                          {/* Order Status Selector */}
                          <select
                            value={o.orderStatus}
                            onChange={(e) => updateOrderStatus(o.id, e.target.value as OrderStatus, `Status updated to ${e.target.value} by staff`)}
                            className="text-xs p-1.5 rounded-lg border border-stone-300 font-bold text-stone-800 bg-white"
                          >
                            <option value="order_received">Order Received</option>
                            <option value="payment_confirmed">Payment Confirmed</option>
                            <option value="shopping_in_progress">Shopping in Progress</option>
                            <option value="checked_and_packed">Checked & Packed</option>
                            <option value="awaiting_dispatch">Awaiting Dispatch</option>
                            <option value="out_for_delivery">Out for Delivery</option>
                            <option value="delivered">Delivered</option>
                            <option value="cancelled">Cancelled</option>
                          </select>
                        </td>
                        <td className="p-3 text-right space-x-2">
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
                            onClick={() => {
                              setSelectedAdminOrder(o);
                              setMarketCostInput(o.sourcing?.actualMarketTotalCost || Math.round(o.subtotal * 0.78));
                              setRiderFeePaidInput(o.sourcing?.riderDeliveryFeePaid || o.deliveryFee);
                              setRiderNameInput(o.assignedRider?.name || '');
                              setRiderPhoneInput(o.assignedRider?.phone || '');
                              setRiderPlateInput(o.assignedRider?.vehiclePlate || '');
                            }}
                            className="bg-[#0f3e2e] hover:bg-[#16533f] text-white text-[11px] font-bold px-3 py-1.5 rounded-lg"
                          >
                            Sourcing Cost & Rider
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Substitution & Refund Modal */}
            {orderForSubstitution && (
              <div className="fixed inset-0 z-50 overflow-y-auto bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
                <div className="bg-white rounded-3xl w-full max-w-lg p-6 sm:p-8 space-y-5 border border-stone-200 shadow-2xl text-xs">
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
                          placeholder="e.g. Quality did not meet standard at Utako market; refunded."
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

            {/* Sourcing & Rider Modal */}
            {selectedAdminOrder && (
              <div className="fixed inset-0 z-50 overflow-y-auto bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
                <div className="bg-white rounded-3xl w-full max-w-xl p-6 sm:p-8 space-y-6 border border-stone-200 shadow-2xl">
                  <div className="flex items-center justify-between pb-3 border-b border-stone-200">
                    <div>
                      <h3 className="font-bold text-stone-900 text-base">
                        Sourcing & Rider Assignment: {selectedAdminOrder.orderNumber}
                      </h3>
                      <p className="text-xs text-stone-500">Record market procurement costs and dispatch rider</p>
                    </div>
                    <button onClick={() => setSelectedAdminOrder(null)} className="p-1.5 rounded-full hover:bg-stone-100">
                      <X className="w-5 h-5 text-stone-500" />
                    </button>
                  </div>

                  {/* Sourcing Cost Inputs */}
                  <div className="space-y-3 text-xs">
                    <h4 className="font-bold text-stone-800 uppercase tracking-wider">1. Sourcing Financials</h4>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-stone-600 mb-1 font-semibold">Actual Market Sourcing Cost (₦):</label>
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
                          defaultValue={selectedAdminOrder.sourcing?.packagingCost || 500}
                          id="pkg-cost-input"
                          className="w-full p-2.5 rounded-xl border border-stone-300 font-bold"
                        />
                      </div>
                    </div>

                    <div className="p-3 bg-stone-50 rounded-xl flex justify-between font-bold text-xs">
                      <span>Customer Product Revenue: ₦{selectedAdminOrder.subtotal.toLocaleString()}</span>
                      <span className="text-emerald-700">
                        Net Contribution: ₦{(selectedAdminOrder.subtotal - marketCostInput - 500).toLocaleString()}
                      </span>
                    </div>
                  </div>

                  {/* Rider Assignment */}
                  <div className="space-y-3 text-xs pt-3 border-t border-stone-200">
                    <h4 className="font-bold text-stone-800 uppercase tracking-wider">2. Dispatch Rider</h4>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-stone-600 mb-1 font-semibold">Rider Name:</label>
                        <input
                          type="text"
                          value={riderNameInput}
                          onChange={(e) => setRiderNameInput(e.target.value)}
                          placeholder="e.g. Musa Abdullahi"
                          className="w-full p-2.5 rounded-xl border border-stone-300"
                        />
                      </div>
                      <div>
                        <label className="block text-stone-600 mb-1 font-semibold">Rider Phone:</label>
                        <input
                          type="text"
                          value={riderPhoneInput}
                          onChange={(e) => setRiderPhoneInput(e.target.value)}
                          placeholder="e.g. +234 814 209 1187"
                          className="w-full p-2.5 rounded-xl border border-stone-300"
                        />
                      </div>
                      <div className="col-span-2">
                        <label className="block text-stone-600 mb-1 font-semibold">Delivery Fee Paid to Rider (₦):</label>
                        <input
                          type="number"
                          value={riderFeePaidInput}
                          onChange={(e) => setRiderFeePaidInput(Number(e.target.value))}
                          className="w-full p-2.5 rounded-xl border border-stone-300 font-bold"
                        />
                        <span className="text-[10px] text-stone-500 mt-1 block">
                          Customer charged: ₦{selectedAdminOrder.deliveryFee.toLocaleString()}
                        </span>
                      </div>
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
                        const pkgInput = document.getElementById('pkg-cost-input') as HTMLInputElement;
                        const pkgCost = pkgInput ? Number(pkgInput.value) : 500;
                        updateOrderSourcing(selectedAdminOrder.id, {
                          actualMarketTotalCost: marketCostInput,
                          packagingCost: pkgCost,
                          riderDeliveryFeePaid: riderFeePaidInput,
                        });
                        if (riderNameInput.trim()) {
                          assignRider(selectedAdminOrder.id, {
                            name: riderNameInput,
                            phone: riderPhoneInput,
                            vehiclePlate: riderPlateInput || 'ABJ-342-XP',
                          });
                        }
                        setSelectedAdminOrder(null);
                      }}
                      className="bg-[#0f3e2e] text-white text-xs font-bold px-5 py-2.5 rounded-xl hover:bg-[#16533f]"
                    >
                      Save Sourcing & Dispatch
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
            <div className="bg-white rounded-3xl border border-stone-200 shadow-xs p-6 space-y-4">
              <div>
                <h2 className="text-lg font-bold text-stone-900">Custom Shopping List Desk</h2>
                <p className="text-xs text-stone-500">
                  Review custom foodstuff lists, verify daily vendor pricing at Utako and Wuse, and generate quotations.
                </p>
              </div>

              <div className="border border-stone-200 rounded-2xl overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-stone-100 text-stone-700 font-bold border-b border-stone-200">
                      <th className="p-3">Request Number & Date</th>
                      <th className="p-3">Customer & Abuja Address</th>
                      <th className="p-3">Requested Items</th>
                      <th className="p-3">Quotation Status</th>
                      <th className="p-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100">
                    {customRequests.map((req) => (
                      <tr key={req.id} className="hover:bg-stone-50 transition-colors">
                        <td className="p-3">
                          <p className="font-mono font-bold text-stone-900">{req.requestNumber}</p>
                          <p className="text-[10px] text-stone-400">{new Date(req.createdAt).toLocaleString()}</p>
                        </td>
                        <td className="p-3">
                          <p className="font-bold text-stone-900">{req.customerName}</p>
                          <p className="text-stone-500">{req.phone}</p>
                          <p className="text-[#0f3e2e] font-semibold">📍 {req.district}</p>
                        </td>
                        <td className="p-3">
                          <p className="font-bold text-stone-800">{req.items.length} items</p>
                          <p className="text-[11px] text-stone-500 line-clamp-2">
                            {req.items.map(i => `${i.foodstuffName} (${i.quantity} ${i.unit})`).join(', ')}
                          </p>
                        </td>
                        <td className="p-3">
                          <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                            req.status === 'approved' 
                              ? 'bg-emerald-100 text-emerald-900' 
                              : req.status === 'quotation_ready'
                              ? 'bg-amber-100 text-amber-900'
                              : 'bg-purple-100 text-purple-900'
                          }`}>
                            {req.status.replace(/_/g, ' ')}
                          </span>
                        </td>
                        <td className="p-3 text-right">
                          <button
                            onClick={() => openQuotationBuilder(req)}
                            className="bg-[#0f3e2e] hover:bg-[#16533f] text-white text-[11px] font-bold px-3.5 py-2 rounded-xl transition-all"
                          >
                            {req.quotation ? 'Review / Edit Quote' : 'Prepare Quotation'}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Quotation Preparation Modal */}
            {activeRequestForQuoting && (
              <div className="fixed inset-0 z-50 overflow-y-auto bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
                <div className="bg-white rounded-3xl w-full max-w-3xl p-6 sm:p-8 space-y-6 border border-stone-200 shadow-2xl">
                  
                  <div className="flex items-center justify-between pb-3 border-b border-stone-200">
                    <div>
                      <h3 className="font-bold text-stone-900 text-base">
                        Prepare Quotation for {activeRequestForQuoting.requestNumber}
                      </h3>
                      <p className="text-xs text-stone-500">
                        Customer: {activeRequestForQuoting.customerName} ({activeRequestForQuoting.district})
                      </p>
                    </div>
                    <button onClick={() => setActiveRequestForQuoting(null)} className="p-1.5 rounded-full hover:bg-stone-100">
                      <X className="w-5 h-5 text-stone-500" />
                    </button>
                  </div>

                  {/* Pricing Items Table */}
                  <div className="space-y-2 text-xs">
                    <p className="font-bold text-stone-800 uppercase tracking-wider">Itemize Foodstuff Prices (₦):</p>
                    
                    <div className="border border-stone-200 rounded-2xl overflow-hidden divide-y divide-stone-100">
                      {quoteItems.map((item) => (
                        <div key={item.id} className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <div className="flex-1">
                            <p className="font-bold text-stone-900">{item.foodstuffName}</p>
                            <p className="text-[11px] text-stone-500">
                              Requested: <strong>{item.quantityRequested}</strong>
                            </p>
                          </div>

                          <div className="flex items-center gap-2">
                            <label className="text-stone-500 font-semibold">Unit Price (₦):</label>
                            <input
                              type="number"
                              value={item.unitPrice}
                              onChange={(e) => handleUpdateQuoteItemPrice(item.id, Number(e.target.value))}
                              className="w-24 p-1.5 border border-stone-300 rounded-lg text-right font-bold text-stone-900"
                            />
                            <span className="font-black text-sm text-[#0f3e2e] min-w-[70px] text-right">
                              ₦{item.itemSubtotal.toLocaleString()}
                            </span>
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

                  {/* Send Button */}
                  <div className="pt-4 border-t border-stone-200 flex justify-end gap-3">
                    <button
                      type="button"
                      onClick={() => setActiveRequestForQuoting(null)}
                      className="px-4 py-2.5 rounded-xl text-xs font-semibold text-stone-600 hover:bg-stone-100"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={handleSendQuotationToCustomer}
                      className="bg-[#0f3e2e] hover:bg-[#16533f] text-white text-xs font-bold px-6 py-2.5 rounded-xl shadow-md flex items-center gap-2"
                    >
                      <Send className="w-4 h-4 text-emerald-300" />
                      <span>Issue & Send Quotation to Customer</span>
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
            <div className="bg-white rounded-3xl border border-stone-200 shadow-xs p-6 space-y-4">
              <div>
                <h2 className="text-lg font-bold text-stone-900">Delivery & Rider Dispatch Network</h2>
                <p className="text-xs text-stone-500">
                  Track delivery fees collected vs rider dispatch costs, coordinate 3rd-party riders, and monitor active drops across Abuja.
                </p>
              </div>

              {/* Delivery Table */}
              <div className="border border-stone-200 rounded-2xl overflow-x-auto text-xs">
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
                              <div>
                                <p className="font-bold text-stone-900">{rider.name}</p>
                                <p className="text-[11px] text-stone-500 font-mono">{rider.phone}</p>
                                {rider.vehiclePlate && (
                                  <span className="text-[10px] bg-stone-100 px-1.5 py-0.5 rounded text-stone-700 font-mono">
                                    {rider.vehiclePlate}
                                  </span>
                                )}
                              </div>
                            ) : (
                              <span className="text-stone-400 italic">No rider assigned yet</span>
                            )}
                          </td>
                          <td className="p-3">
                            <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                              isDelivered ? 'bg-emerald-100 text-emerald-900' : 'bg-amber-100 text-amber-900'
                            }`}>
                              {o.orderStatus.replace(/_/g, ' ')}
                            </span>
                          </td>
                          <td className="p-3 text-right">
                            <button
                              onClick={() => {
                                setSelectedAdminOrder(o);
                                setMarketCostInput(o.sourcing?.actualMarketTotalCost || Math.round(o.subtotal * 0.78));
                                setRiderFeePaidInput(o.sourcing?.riderDeliveryFeePaid || o.deliveryFee);
                                setRiderNameInput(o.assignedRider?.name || '');
                                setRiderPhoneInput(o.assignedRider?.phone || '');
                              }}
                              className="bg-[#0f3e2e] text-white px-3 py-1.5 rounded-lg text-xs font-bold hover:bg-[#16533f]"
                            >
                              Assign / Edit Rider
                            </button>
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

        {/* SECTION 5: PRODUCT MANAGEMENT & PRICES */}
        {activeSection === 'products' && (
          <div className="space-y-6">
            <div className="bg-white rounded-3xl border border-stone-200 shadow-xs p-6 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h2 className="text-lg font-bold text-stone-900">Foodstuff Catalogue & Price Benchmarks</h2>
                  <p className="text-xs text-stone-500">
                    Update daily market prices, adjust measurement units, and toggle seasonal availability.
                  </p>
                </div>

                <button
                  onClick={() => setShowAddProductModal(true)}
                  className="bg-[#0f3e2e] hover:bg-[#16533f] text-white text-xs font-bold px-4 py-2.5 rounded-xl flex items-center gap-1.5 shadow-xs"
                >
                  <Plus className="w-4 h-4 text-emerald-300" />
                  <span>Add New Foodstuff</span>
                </button>
              </div>

              {/* Products Table */}
              <div className="border border-stone-200 rounded-2xl overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-stone-100 text-stone-700 font-bold border-b border-stone-200">
                      <th className="p-3">Product Name & Category</th>
                      <th className="p-3">Measurement Variants</th>
                      <th className="p-3">Status</th>
                      <th className="p-3">Last Price Update</th>
                      <th className="p-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100">
                    {products.map((p) => (
                      <tr key={p.id} className="hover:bg-stone-50 transition-colors">
                        <td className="p-3">
                          <div className="flex items-center gap-3">
                            <img src={p.image} alt={p.name} className="w-10 h-10 rounded-lg object-cover bg-stone-100" />
                            <div>
                              <p className="font-bold text-stone-900">{p.name}</p>
                              <p className="text-[10px] text-stone-500 capitalize">{p.category.replace(/-/g, ' ')}</p>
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
                            onClick={() => {
                              updateProduct({
                                ...p,
                                inStock: !p.inStock,
                              });
                            }}
                            className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                              p.inStock 
                                ? 'bg-emerald-100 text-emerald-900' 
                                : 'bg-rose-100 text-rose-900'
                            }`}
                            title="Click to toggle stock"
                          >
                            {p.inStock ? 'Available' : 'Unavailable'}
                          </button>
                        </td>
                        <td className="p-3 text-[11px] text-stone-500">
                          {new Date(p.lastPriceUpdated).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          <span className="block text-[10px] text-stone-400">{new Date(p.lastPriceUpdated).toLocaleDateString()}</span>
                        </td>
                        <td className="p-3 text-right">
                          <button
                            onClick={() => setEditingProduct(p)}
                            className="bg-stone-100 hover:bg-stone-200 text-stone-700 px-3 py-1.5 rounded-lg text-xs font-bold"
                          >
                            Edit Prices
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Edit Product Modal */}
            {editingProduct && (
              <div className="fixed inset-0 z-50 overflow-y-auto bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
                <div className="bg-white rounded-3xl w-full max-w-lg p-6 sm:p-8 space-y-6 border border-stone-200 shadow-2xl">
                  <div className="flex items-center justify-between pb-3 border-b border-stone-200">
                    <h3 className="font-bold text-stone-900 text-base">
                      Edit Prices: {editingProduct.name}
                    </h3>
                    <button onClick={() => setEditingProduct(null)} className="p-1.5 rounded-full hover:bg-stone-100">
                      <X className="w-5 h-5 text-stone-500" />
                    </button>
                  </div>

                  <div className="space-y-4 text-xs">
                    <p className="font-semibold text-stone-700">Update variant prices (₦):</p>
                    
                    {editingProduct.variants.map((v, idx) => (
                      <div key={v.id} className="p-3 bg-stone-50 rounded-xl border border-stone-200 flex items-center justify-between gap-3">
                        <div>
                          <p className="font-bold text-stone-900">{v.name}</p>
                          <p className="text-[10px] text-stone-500">Unit: {v.unit}</p>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <span>₦</span>
                          <input
                            type="number"
                            value={v.price}
                            onChange={(e) => {
                              const newPrice = Number(e.target.value);
                              const updatedVariants = [...editingProduct.variants];
                              updatedVariants[idx] = { ...v, price: newPrice };
                              setEditingProduct({ ...editingProduct, variants: updatedVariants });
                            }}
                            className="w-24 p-2 rounded-lg border border-stone-300 font-bold text-right"
                          />
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="pt-3 border-t border-stone-200 flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setEditingProduct(null)}
                      className="px-4 py-2 rounded-xl text-xs font-semibold text-stone-600 hover:bg-stone-100"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        updateProduct(editingProduct);
                        setEditingProduct(null);
                      }}
                      className="bg-[#0f3e2e] text-white text-xs font-bold px-5 py-2.5 rounded-xl hover:bg-[#16533f]"
                    >
                      Save Updated Prices
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Add Product Modal */}
            {showAddProductModal && (
              <div className="fixed inset-0 z-50 overflow-y-auto bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
                <div className="bg-white rounded-3xl w-full max-w-lg p-6 sm:p-8 space-y-4 border border-stone-200 shadow-2xl text-xs">
                  <div className="flex items-center justify-between pb-3 border-b border-stone-200">
                    <h3 className="font-bold text-stone-900 text-base">Add New Foodstuff to Catalogue</h3>
                    <button onClick={() => setShowAddProductModal(false)} className="p-1.5 rounded-full hover:bg-stone-100">
                      <X className="w-5 h-5 text-stone-500" />
                    </button>
                  </div>

                  <div>
                    <label className="block text-stone-700 font-semibold mb-1">Product Name *</label>
                    <input id="new-name" placeholder="e.g. Scent Leaf (Effirin)" className="w-full p-2.5 border rounded-xl" />
                  </div>

                  <div>
                    <label className="block text-stone-700 font-semibold mb-1">Category *</label>
                    <select id="new-cat" className="w-full p-2.5 border rounded-xl bg-white">
                      <option value="fresh-vegetables">Fresh Vegetables</option>
                      <option value="rice-grains">Rice, Beans & Grains</option>
                      <option value="yam-potatoes">Yam & Potatoes</option>
                      <option value="garri-swallow">Garri & Swallow</option>
                      <option value="tomatoes-peppers">Tomatoes & Peppers</option>
                      <option value="onions-seasonings">Onions & Seasonings</option>
                      <option value="palm-oil-vegetable-oil">Palm Oil & Vegetable Oil</option>
                      <option value="dried-fish-seafood">Dried Fish & Seafood</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-stone-700 font-semibold mb-1">Initial Unit & Price *</label>
                    <div className="grid grid-cols-2 gap-2">
                      <input id="new-variant-name" placeholder="e.g. 1 Big Bunch" className="p-2.5 border rounded-xl" />
                      <input id="new-variant-price" type="number" placeholder="Price (₦)" className="p-2.5 border rounded-xl font-bold" />
                    </div>
                  </div>

                  <div>
                    <label className="block text-stone-700 font-semibold mb-1">Description *</label>
                    <textarea id="new-desc" placeholder="Freshly harvested aromatic leaves..." className="w-full p-2.5 border rounded-xl" />
                  </div>

                  <div className="pt-3 border-t flex justify-end gap-2">
                    <button onClick={() => setShowAddProductModal(false)} className="px-4 py-2 text-stone-500">Cancel</button>
                    <button
                      onClick={() => {
                        const nameEl = document.getElementById('new-name') as HTMLInputElement;
                        const catEl = document.getElementById('new-cat') as HTMLSelectElement;
                        const varNameEl = document.getElementById('new-variant-name') as HTMLInputElement;
                        const varPriceEl = document.getElementById('new-variant-price') as HTMLInputElement;
                        const descEl = document.getElementById('new-desc') as HTMLTextAreaElement;

                        if (!nameEl.value || !varPriceEl.value) {
                          showToast('Please fill product name and price', 'warning');
                          return;
                        }

                        addProduct({
                          name: nameEl.value,
                          category: catEl.value,
                          description: descEl.value || 'Fresh market foodstuff.',
                          image: 'https://images.unsplash.com/photo-1540420773420-3366772f4999?auto=format&fit=crop&w=800&q=80',
                          inStock: true,
                          variants: [
                            {
                              id: `v-${Date.now()}`,
                              name: varNameEl.value || 'Standard Unit',
                              unit: 'bunch',
                              unitAmount: 1,
                              price: Number(varPriceEl.value),
                              inStock: true,
                            }
                          ]
                        });
                        setShowAddProductModal(false);
                      }}
                      className="bg-[#0f3e2e] text-white px-5 py-2.5 rounded-xl font-bold"
                    >
                      Add to Shop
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
            <div className="bg-white rounded-3xl border border-stone-200 shadow-xs p-6 sm:p-8 space-y-6">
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

      </div>
    </div>
  );
};
