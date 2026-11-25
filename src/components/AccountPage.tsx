import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { Order, OrderStatus } from '../types';
import { 
  User, 
  Package, 
  ClipboardList, 
  MapPin, 
  CheckCircle2, 
  Clock, 
  Truck, 
  ShoppingBag, 
  ArrowRight, 
  ShieldCheck, 
  ExternalLink,
  ChevronRight,
  Phone,
  AlertCircle,
  Eye
} from 'lucide-react';

export const AccountPage: React.FC = () => {
  const { 
    orders, 
    customRequests, 
    setActiveQuotationForModal, 
    selectedOrderForTracking, 
    setSelectedOrderForTracking,
    setActiveTab 
  } = useApp();

  const [activeAccountTab, setActiveAccountTab] = useState<'orders' | 'quotations' | 'addresses'>('orders');

  // Customer persona
  const customerProfile = {
    name: 'Dr. Amina Bello',
    phone: '+234 803 719 4482',
    email: 'amina.bello@fct.gov.ng',
    location: 'Wuse 2, Abuja',
    role: 'Verified Household & Catering Buyer',
  };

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

  return (
    <div className="py-10 bg-[#FCFAF6] min-h-screen">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* Profile Header Bar */}
        <div className="bg-white rounded-3xl p-6 sm:p-8 border border-stone-200/80 shadow-xs mb-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 rounded-2xl bg-[#0f3e2e] text-white flex items-center justify-center font-bold text-2xl shadow-sm">
              AB
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl sm:text-2xl font-black text-stone-900 font-display">
                  {customerProfile.name}
                </h1>
                <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase bg-emerald-100 text-emerald-900">
                  Active Account
                </span>
              </div>
              <p className="text-xs text-stone-500 mt-0.5">
                {customerProfile.email} • {customerProfile.phone} • {customerProfile.location}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setActiveTab('custom-list')}
              className="bg-[#E67E22] hover:bg-[#D35400] text-white text-xs font-bold px-4 py-2.5 rounded-xl transition-all shadow-xs flex items-center gap-1.5"
            >
              <ClipboardList className="w-3.5 h-3.5" />
              <span>Send New Custom List</span>
            </button>
            <button
              onClick={() => setActiveTab('shop')}
              className="bg-[#0f3e2e] hover:bg-[#16533f] text-white text-xs font-bold px-4 py-2.5 rounded-xl transition-all shadow-xs flex items-center gap-1.5"
            >
              <ShoppingBag className="w-3.5 h-3.5 text-emerald-300" />
              <span>Shop Foodstuffs</span>
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex border-b border-stone-200 mb-8 space-x-6 text-sm font-bold">
          <button
            onClick={() => setActiveAccountTab('orders')}
            className={`pb-3 border-b-2 flex items-center gap-2 transition-all ${
              activeAccountTab === 'orders'
                ? 'border-[#0f3e2e] text-[#0f3e2e]'
                : 'border-transparent text-stone-500 hover:text-stone-800'
            }`}
          >
            <Package className="w-4 h-4" />
            <span>Order History & Tracking ({orders.length})</span>
          </button>

          <button
            onClick={() => setActiveAccountTab('quotations')}
            className={`pb-3 border-b-2 flex items-center gap-2 transition-all relative ${
              activeAccountTab === 'quotations'
                ? 'border-[#0f3e2e] text-[#0f3e2e]'
                : 'border-transparent text-stone-500 hover:text-stone-800'
            }`}
          >
            <ClipboardList className="w-4 h-4" />
            <span>Custom Lists & Quotations ({customRequests.length})</span>
            {customRequests.some(r => r.status === 'quotation_ready') && (
              <span className="w-2 h-2 rounded-full bg-[#E67E22] absolute top-0 -right-2 animate-ping" />
            )}
          </button>

          <button
            onClick={() => setActiveAccountTab('addresses')}
            className={`pb-3 border-b-2 flex items-center gap-2 transition-all ${
              activeAccountTab === 'addresses'
                ? 'border-[#0f3e2e] text-[#0f3e2e]'
                : 'border-transparent text-stone-500 hover:text-stone-800'
            }`}
          >
            <MapPin className="w-4 h-4" />
            <span>Saved Abuja Addresses</span>
          </button>
        </div>

        {/* TAB 1: Orders and Live Stepper Tracker */}
        {activeAccountTab === 'orders' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            
            {/* Orders Sidebar List (5 cols) */}
            <div className="lg:col-span-5 space-y-3">
              <h3 className="text-xs font-bold text-stone-700 uppercase tracking-wider mb-2">
                Select Order to Track
              </h3>

              {orders.length === 0 ? (
                <div className="p-8 bg-white rounded-2xl border border-stone-200 text-center text-xs text-stone-500">
                  No orders placed yet.
                </div>
              ) : (
                orders.map((o) => {
                  const isSelected = selectedOrder?.id === o.id;
                  const isDelivered = o.orderStatus === 'delivered';

                  return (
                    <div
                      key={o.id}
                      onClick={() => setSelectedOrderForTracking(o)}
                      className={`p-4 rounded-2xl border cursor-pointer transition-all ${
                        isSelected
                          ? 'border-[#0f3e2e] bg-white ring-2 ring-[#0f3e2e]/20 shadow-md'
                          : 'border-stone-200 bg-white hover:border-stone-300 shadow-xs'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-mono text-xs font-bold text-stone-900">
                          {o.orderNumber}
                        </span>
                        <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full ${
                          isDelivered
                            ? 'bg-emerald-100 text-emerald-900'
                            : 'bg-amber-100 text-amber-900 animate-pulse'
                        }`}>
                          {o.orderStatus.replace(/_/g, ' ')}
                        </span>
                      </div>

                      <div className="mt-2 text-xs text-stone-600 flex items-center justify-between">
                        <span>{o.items.length} foodstuff item{o.items.length === 1 ? '' : 's'}</span>
                        <span className="font-bold text-[#0f3e2e]">₦{o.total.toLocaleString()}</span>
                      </div>

                      <div className="mt-2 pt-2 border-t border-stone-100 text-[11px] text-stone-400 flex items-center justify-between">
                        <span>{new Date(o.createdAt).toLocaleDateString()}</span>
                        <span className="text-emerald-700 font-medium">📍 {o.customer.district}</span>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Order Tracking & Details Pane (7 cols) */}
            <div className="lg:col-span-7">
              {selectedOrder ? (
                <div className="bg-white rounded-3xl border border-stone-200 shadow-card p-6 sm:p-8 space-y-8">
                  
                  {/* Tracking Header */}
                  <div className="flex flex-wrap items-center justify-between gap-3 pb-6 border-b border-stone-200">
                    <div>
                      <div className="flex items-center gap-2">
                        <h2 className="text-xl font-black text-stone-900 font-display">
                          {selectedOrder.orderNumber}
                        </h2>
                        {selectedOrder.isCustomListOrder && (
                          <span className="text-[10px] font-bold uppercase bg-amber-100 text-amber-900 px-2 py-0.5 rounded">
                            Custom Run
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-stone-500 mt-0.5">
                        Placed on {new Date(selectedOrder.createdAt).toLocaleDateString()} at {new Date(selectedOrder.createdAt).toLocaleTimeString()}
                      </p>
                    </div>

                    <div className="text-right">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-semibold text-stone-500">Payment:</span>
                        <span className="text-xs font-bold text-emerald-700 uppercase bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                          {selectedOrder.paymentStatus}
                        </span>
                      </div>
                      <p className="text-xs text-stone-400 mt-1">
                        Method: {selectedOrder.paymentMethod.replace(/_/g, ' ').toUpperCase()}
                      </p>
                    </div>
                  </div>

                  {/* Visual Stepper Tracker */}
                  <div>
                    <h3 className="text-xs font-bold text-stone-800 uppercase tracking-wider mb-6 flex items-center gap-1.5">
                      <Truck className="w-4 h-4 text-[#E67E22]" />
                      <span>Live Order Progress</span>
                    </h3>

                    <div className="relative pl-6 space-y-6 before:absolute before:left-2.5 before:top-2 before:bottom-2 before:w-0.5 before:bg-stone-200">
                      {statusSteps.map((s, idx) => {
                        const currentIdx = getStepIndex(selectedOrder.orderStatus);
                        const isDone = idx <= currentIdx;
                        const isCurrent = idx === currentIdx;

                        return (
                          <div key={s.key} className="relative flex items-start gap-4 text-xs">
                            {/* Dot Icon */}
                            <div className={`absolute -left-6 mt-0.5 w-5 h-5 rounded-full flex items-center justify-center text-white ring-4 ring-white ${
                              isDone ? 'bg-[#0f3e2e]' : 'bg-stone-300'
                            } ${isCurrent ? 'ring-[#0f3e2e]/20 scale-110' : ''}`}>
                              {isDone ? (
                                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-300" />
                              ) : (
                                <span className="w-1.5 h-1.5 rounded-full bg-white" />
                              )}
                            </div>

                            <div className="flex-1">
                              <p className={`font-bold ${isCurrent ? 'text-[#0f3e2e] text-sm' : isDone ? 'text-stone-800' : 'text-stone-400'}`}>
                                {s.label}
                                {isCurrent && (
                                  <span className="ml-2 text-[10px] font-bold uppercase tracking-wider text-amber-600 bg-amber-50 px-2 py-0.5 rounded-full border border-amber-200">
                                    Current Stage
                                  </span>
                                )}
                              </p>
                              <p className="text-[11px] text-stone-500 mt-0.5">
                                {s.desc}
                              </p>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Sourcing Location & Assigned Dispatch Rider */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 rounded-2xl bg-[#FCFAF6] border border-stone-200 text-xs">
                    <div>
                      <p className="font-bold text-stone-900 flex items-center gap-1.5 mb-1 text-emerald-900">
                        <ShoppingBag className="w-3.5 h-3.5 text-emerald-700" />
                        <span>Sourcing Desk</span>
                      </p>
                      <p className="text-stone-600">
                        Market: <strong>{selectedOrder.sourcing?.marketLocation || 'Utako Market'}</strong>
                      </p>
                      <p className="text-stone-500">
                        Shopper: {selectedOrder.sourcing?.shopperName || 'Assigned Shopper Team'}
                      </p>
                    </div>

                    <div>
                      <p className="font-bold text-stone-900 flex items-center gap-1.5 mb-1 text-emerald-900">
                        <Truck className="w-3.5 h-3.5 text-[#E67E22]" />
                        <span>Dispatch Rider</span>
                      </p>
                      {selectedOrder.assignedRider ? (
                        <>
                          <p className="text-stone-800 font-semibold">{selectedOrder.assignedRider.name}</p>
                          <p className="text-stone-500 font-mono">{selectedOrder.assignedRider.phone}</p>
                          {selectedOrder.assignedRider.vehiclePlate && (
                            <p className="text-[11px] text-stone-400">Plate: {selectedOrder.assignedRider.vehiclePlate}</p>
                          )}
                        </>
                      ) : (
                        <p className="text-stone-500 italic">Rider assignment pending pack verification.</p>
                      )}
                    </div>
                  </div>

                  {/* Items Summary Table */}
                  <div>
                    <h3 className="text-xs font-bold text-stone-800 uppercase tracking-wider mb-2">
                      Order Foodstuffs ({selectedOrder.items.length})
                    </h3>
                    <div className="border border-stone-200 rounded-2xl overflow-hidden divide-y divide-stone-100 text-xs">
                      {selectedOrder.items.map((item) => (
                        <div key={item.id} className="p-3.5 flex items-center justify-between">
                          <div>
                            <p className="font-bold text-stone-900">{item.productName}</p>
                            <p className="text-[11px] text-[#E67E22]">{item.variantName} × {item.quantity}</p>
                            {item.instructions && (
                              <p className="text-[10px] text-stone-500 italic mt-0.5">
                                Note: {item.instructions}
                              </p>
                            )}
                          </div>
                          <span className="font-bold text-[#0f3e2e]">
                            ₦{item.subtotal.toLocaleString()}
                          </span>
                        </div>
                      ))}
                    </div>

                    <div className="mt-3 p-3 bg-stone-50 rounded-xl flex justify-between items-center text-xs text-stone-600">
                      <div>
                        <span>Subtotal: ₦{selectedOrder.subtotal.toLocaleString()}</span>
                        <span className="mx-2">•</span>
                        <span>Delivery ({selectedOrder.customer.district}): ₦{selectedOrder.deliveryFee.toLocaleString()}</span>
                      </div>
                      <span className="font-black text-sm text-[#0f3e2e]">
                        Total: ₦{selectedOrder.total.toLocaleString()}
                      </span>
                    </div>
                  </div>

                  {/* Delivery Location */}
                  <div className="text-xs text-stone-600 pt-2 border-t border-stone-200">
                    <p className="font-bold text-stone-800">Delivering To:</p>
                    <p>{selectedOrder.customer.address}, {selectedOrder.customer.district}, Abuja</p>
                    {selectedOrder.customer.landmark && (
                      <p className="text-stone-500">Landmark: {selectedOrder.customer.landmark}</p>
                    )}
                  </div>

                </div>
              ) : (
                <div className="bg-white rounded-3xl p-10 text-center text-stone-400">
                  Select an order on the left to track progress.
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
                <div className="space-y-4">
                  {customRequests.map((req) => {
                    const hasQuotation = !!req.quotation;
                    const isAwaitingApproval = req.quotation?.status === 'awaiting_customer_approval';
                    const isApproved = req.quotation?.status === 'approved_and_paid';

                    return (
                      <div 
                        key={req.id}
                        className="p-5 rounded-2xl bg-[#FCFAF6] border border-stone-200 hover:border-emerald-300 transition-all flex flex-col md:flex-row items-start md:items-center justify-between gap-4"
                      >
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-xs font-bold text-stone-900">
                              {req.requestNumber}
                            </span>
                            <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full ${
                              isApproved 
                                ? 'bg-emerald-100 text-emerald-900' 
                                : isAwaitingApproval
                                ? 'bg-amber-100 text-amber-900 ring-1 ring-amber-300'
                                : 'bg-stone-200 text-stone-800'
                            }`}>
                              {req.status.replace(/_/g, ' ')}
                            </span>
                          </div>

                          <p className="text-xs text-stone-700 font-medium">
                            {req.items.length} requested items ({req.items.map(i => i.foodstuffName).slice(0, 3).join(', ')}...)
                          </p>

                          <p className="text-[11px] text-stone-500">
                            Submitted on {new Date(req.createdAt).toLocaleDateString()} for {req.district}
                          </p>
                        </div>

                        {/* Actions */}
                        <div>
                          {hasQuotation && isAwaitingApproval && (
                            <button
                              onClick={() => setActiveQuotationForModal(req.quotation!)}
                              className="bg-[#0f3e2e] hover:bg-[#16533f] text-white text-xs font-bold px-4 py-2.5 rounded-xl transition-all flex items-center gap-2 shadow-sm animate-pulse"
                            >
                              <Eye className="w-4 h-4 text-emerald-300" />
                              <span>Review Quotation (₦{req.quotation?.totalPayable.toLocaleString()})</span>
                            </button>
                          )}

                          {hasQuotation && isApproved && (
                            <span className="text-xs font-bold text-emerald-800 bg-emerald-50 px-3 py-1.5 rounded-xl border border-emerald-200 flex items-center gap-1.5">
                              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                              <span>Quotation Approved & Shopping</span>
                            </span>
                          )}

                          {!hasQuotation && (
                            <span className="text-xs text-stone-500 italic bg-stone-100 px-3 py-1.5 rounded-xl">
                              Market check in progress...
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 3: Saved Addresses */}
        {activeAccountTab === 'addresses' && (
          <div className="bg-white rounded-3xl border border-stone-200 shadow-xs p-6 sm:p-8 space-y-4">
            <h3 className="text-base font-bold text-stone-900 mb-1">
              Saved Delivery Addresses in Abuja
            </h3>
            <p className="text-xs text-stone-500 mb-4">
              Saved destinations for swift ordering and delivery dispatch.
            </p>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-4 rounded-2xl bg-[#FCFAF6] border border-emerald-300 shadow-xs">
                <div className="flex items-center justify-between mb-2">
                  <span className="font-bold text-xs text-stone-900">Primary Residence</span>
                  <span className="text-[10px] font-bold uppercase bg-emerald-100 text-emerald-900 px-2 py-0.5 rounded">
                    Default
                  </span>
                </div>
                <p className="text-xs text-stone-700">Flat 3, Savannah Court, Off Aminu Kano Crescent</p>
                <p className="text-xs font-semibold text-[#0f3e2e] mt-1">Wuse 2, Abuja (Phase 1 — ₦1,200)</p>
                <p className="text-[11px] text-stone-500 mt-1">Landmark: Behind Sahad Stores</p>
              </div>

              <div className="p-4 rounded-2xl bg-[#FCFAF6] border border-stone-200 shadow-xs">
                <div className="flex items-center justify-between mb-2">
                  <span className="font-bold text-xs text-stone-900">Bistro Kitchen / Office</span>
                </div>
                <p className="text-xs text-stone-700">Plot 820, Adetokunbo Ademola Crescent</p>
                <p className="text-xs font-semibold text-[#0f3e2e] mt-1">Wuse 2, Abuja (Phase 1 — ₦1,200)</p>
                <p className="text-[11px] text-stone-500 mt-1">Landmark: Opposite AP Plaza, back gate</p>
              </div>
            </div>
          </div>
        )}

      </div>
    </div>
  );
};
