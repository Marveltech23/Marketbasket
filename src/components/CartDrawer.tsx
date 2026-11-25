import React from 'react';
import { useApp } from '../context/AppContext';
import { 
  X, 
  Trash2, 
  Plus, 
  Minus, 
  ShoppingBag, 
  ArrowRight, 
  MapPin, 
  MessageSquare,
  ShieldCheck,
  ChevronDown
} from 'lucide-react';

export const CartDrawer: React.FC = () => {
  const { 
    cart, 
    isCartOpen, 
    setIsCartOpen, 
    updateCartQuantity, 
    removeFromCart, 
    updateCartInstructions,
    clearCart,
    cartSubtotal,
    selectedDistrict,
    setSelectedDistrict,
    districts,
    setIsCheckoutOpen,
    setActiveTab
  } = useApp();

  if (!isCartOpen) return null;

  const estimatedDelivery = selectedDistrict.deliveryFee;
  const estimatedTotal = cartSubtotal + (cart.length > 0 ? estimatedDelivery : 0);

  const handleProceedToCheckout = () => {
    setIsCartOpen(false);
    setIsCheckoutOpen(true);
  };

  return (
    <div className="fixed inset-0 z-50 overflow-hidden bg-black/50 backdrop-blur-xs flex justify-end animate-fade-in">
      <div 
        className="w-full max-w-md bg-white h-full shadow-2xl flex flex-col justify-between animate-slide-left border-l border-stone-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-stone-200 flex items-center justify-between bg-[#FAF8F5]">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#0f3e2e] flex items-center justify-center text-white">
              <ShoppingBag className="w-5 h-5 text-emerald-300" />
            </div>
            <div>
              <h2 className="text-base font-bold text-stone-900">Your Market Basket</h2>
              <p className="text-xs text-stone-500">{cart.length} unique item{cart.length === 1 ? '' : 's'}</p>
            </div>
          </div>

          <button
            onClick={() => setIsCartOpen(false)}
            className="p-2 rounded-full hover:bg-stone-200/80 text-stone-500 hover:text-stone-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Cart Items List */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
          {cart.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center p-6 space-y-4">
              <div className="w-16 h-16 rounded-full bg-[#EBF4EE] flex items-center justify-center text-[#0f3e2e]">
                <ShoppingBag className="w-8 h-8 text-emerald-700" />
              </div>
              <div>
                <h3 className="text-base font-bold text-stone-800">Your basket is empty</h3>
                <p className="text-xs text-stone-500 mt-1 max-w-xs">
                  Browse our fresh foodstuffs catalogue or send us your custom shopping list for today's market run.
                </p>
              </div>

              <div className="flex flex-col gap-2 w-full max-w-xs pt-2">
                <button
                  onClick={() => {
                    setIsCartOpen(false);
                    setActiveTab('shop');
                  }}
                  className="w-full bg-[#0f3e2e] hover:bg-[#16533f] text-white text-xs font-bold py-3 rounded-xl transition-all shadow-xs"
                >
                  Shop Foodstuffs
                </button>
                <button
                  onClick={() => {
                    setIsCartOpen(false);
                    setActiveTab('custom-list');
                  }}
                  className="w-full bg-amber-50 hover:bg-amber-100 text-[#0f3e2e] text-xs font-bold py-3 rounded-xl border border-amber-200 transition-all"
                >
                  Send Custom Shopping List
                </button>
              </div>
            </div>
          ) : (
            <>
              {/* Delivery District Pill within Cart */}
              <div className="bg-[#FAF7F0] p-3 rounded-xl border border-stone-200/80 text-xs">
                <div className="flex items-center justify-between mb-1.5">
                  <div className="flex items-center gap-1.5 font-semibold text-stone-700">
                    <MapPin className="w-3.5 h-3.5 text-[#E67E22]" />
                    <span>Delivering To:</span>
                  </div>
                  <span className="font-bold text-[#0f3e2e]">₦{selectedDistrict.deliveryFee.toLocaleString()}</span>
                </div>
                <select
                  value={selectedDistrict.id}
                  onChange={(e) => {
                    const match = districts.find(d => d.id === e.target.value);
                    if (match) setSelectedDistrict(match);
                  }}
                  className="w-full bg-white border border-stone-300 rounded-lg p-2 text-xs font-medium text-stone-800 focus:outline-none focus:ring-1 focus:ring-[#0f3e2e]"
                >
                  {districts.map(d => (
                    <option key={d.id} value={d.id}>
                      {d.name} ({d.zone}) — ₦{d.deliveryFee.toLocaleString()}
                    </option>
                  ))}
                </select>
              </div>

              {/* Items */}
              <div className="space-y-3">
                {cart.map((item) => (
                  <div 
                    key={`${item.productId}-${item.variantId}`}
                    className="p-3.5 rounded-2xl bg-white border border-stone-200 shadow-xs space-y-2.5"
                  >
                    <div className="flex gap-3">
                      <img 
                        src={item.image} 
                        alt={item.productName} 
                        className="w-16 h-16 rounded-xl object-cover shrink-0 bg-stone-100" 
                      />
                      
                      <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-1">
                          <h4 className="font-bold text-xs sm:text-sm text-stone-900 leading-tight truncate">
                            {item.productName}
                          </h4>
                          <button
                            onClick={() => removeFromCart(item.productId, item.variantId)}
                            className="text-stone-400 hover:text-red-500 p-0.5 transition-colors"
                            title="Remove item"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        <p className="text-[11px] font-medium text-[#E67E22] mt-0.5">
                          {item.variantName}
                        </p>

                        <div className="flex items-center justify-between mt-2">
                          <span className="text-xs font-black text-[#0f3e2e]">
                            ₦{(item.unitPrice * item.quantity).toLocaleString()}
                          </span>

                          {/* Quantity control */}
                          <div className="flex items-center border border-stone-200 rounded-lg bg-stone-50 overflow-hidden">
                            <button
                              onClick={() => updateCartQuantity(item.productId, item.variantId, item.quantity - 1)}
                              className="px-2 py-0.5 text-stone-600 hover:bg-stone-200 text-xs"
                            >
                              <Minus className="w-3 h-3" />
                            </button>
                            <span className="px-2 text-xs font-bold text-stone-800">
                              {item.quantity}
                            </span>
                            <button
                              onClick={() => updateCartQuantity(item.productId, item.variantId, item.quantity + 1)}
                              className="px-2 py-0.5 text-stone-600 hover:bg-stone-200 text-xs"
                            >
                              <Plus className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Special instruction toggle/input */}
                    <div className="pt-2 border-t border-stone-100">
                      <input
                        type="text"
                        value={item.specialInstructions || ''}
                        onChange={(e) => updateCartInstructions(item.productId, item.variantId, e.target.value)}
                        placeholder="Add shopper note (e.g. 'firm yams', 'no sand')..."
                        className="w-full text-[11px] px-2.5 py-1.5 rounded-lg border border-stone-200 bg-stone-50 focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#0f3e2e]"
                      />
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>

        {/* Footer Summary & Checkout */}
        {cart.length > 0 && (
          <div className="p-4 sm:p-5 border-t border-stone-200 bg-[#FAF8F5] space-y-3">
            <div className="space-y-1.5 text-xs text-stone-600">
              <div className="flex justify-between">
                <span>Foodstuffs Subtotal:</span>
                <span className="font-bold text-stone-900">₦{cartSubtotal.toLocaleString()}</span>
              </div>
              <div className="flex justify-between">
                <span>Abuja Delivery ({selectedDistrict.name}):</span>
                <span className="font-bold text-stone-900">₦{estimatedDelivery.toLocaleString()}</span>
              </div>
              <div className="flex justify-between text-sm pt-2 border-t border-stone-200">
                <span className="font-extrabold text-stone-900">Total Payable:</span>
                <span className="font-black text-[#0f3e2e] text-base">
                  ₦{estimatedTotal.toLocaleString()}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2 text-[10px] text-stone-600 bg-emerald-50/70 p-2 rounded-lg border border-emerald-100">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
              <span>Secured checkout • Fast door-to-door Abuja dispatch</span>
            </div>

            <button
              onClick={handleProceedToCheckout}
              className="w-full bg-[#0f3e2e] hover:bg-[#16533f] text-white py-3.5 px-4 rounded-xl font-bold text-sm shadow-md transition-all flex items-center justify-center gap-2 active:scale-95"
            >
              <span>Proceed to Checkout</span>
              <ArrowRight className="w-4 h-4 text-emerald-300" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
