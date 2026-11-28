import React from 'react';
import { useApp } from '../context/AppContext';
import { ResilientImage } from './ResilientImage';
import {
  X,
  Trash2,
  Plus,
  Minus,
  ShoppingBag,
  ArrowRight,
  MapPin,
  ShieldCheck,
  LocateFixed,
  Loader2,
} from 'lucide-react';

export const CartDrawer: React.FC = () => {
  const {
    cart,
    isCartOpen,
    setIsCartOpen,
    updateCartQuantity,
    removeFromCart,
    updateCartInstructions,
    cartSubtotal,
    selectedDistrict,
    setSelectedDistrict,
    districtSource,
    isDetectingLocation,
    detectLocationDistrict,
    districts,
    setIsCheckoutOpen,
    setActiveTab,
  } = useApp();

  if (!isCartOpen) return null;

  const estimatedDelivery = selectedDistrict.deliveryFee;
  const estimatedTotal = cartSubtotal + (cart.length > 0 ? estimatedDelivery : 0);

  const handleProceedToCheckout = () => {
    setIsCartOpen(false);
    setIsCheckoutOpen(true);
  };

  return (
    <div
      className="fixed inset-0 z-50 overflow-hidden bg-black/45 backdrop-blur-[2px] flex justify-end animate-fade-in"
      onClick={() => setIsCartOpen(false)}
    >
      <div
        className="w-full max-w-md bg-[#FCFAF6] h-full shadow-2xl flex flex-col justify-between animate-slide-left border-l border-stone-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-stone-200 flex items-center justify-between bg-white">
          <div>
            <h2 className="text-base font-extrabold text-[#0f3e2e]">Your Market Basket</h2>
            <p className="text-[11px] text-stone-500 num">
              {cart.length} {cart.length === 1 ? 'item' : 'items'} selected
            </p>
          </div>

          <button
            onClick={() => setIsCartOpen(false)}
            className="p-2 rounded-lg hover:bg-stone-100 text-stone-500 hover:text-stone-900 transition-colors"
            aria-label="Close basket"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Cart Content */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
          {cart.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-12 space-y-4">
              <div className="w-12 h-12 rounded-xl bg-[#EBF4EE] flex items-center justify-center text-[#0f3e2e]">
                <ShoppingBag className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-stone-900">Your basket is empty</h3>
                <p className="text-xs text-stone-500 mt-1 max-w-xs leading-relaxed">
                  Browse our fresh Abuja foodstuffs or send us your custom shopping list.
                </p>
              </div>

              <div className="flex flex-col gap-2 w-full max-w-xs pt-2">
                <button
                  onClick={() => {
                    setIsCartOpen(false);
                    setActiveTab('shop');
                  }}
                  className="w-full bg-[#0f3e2e] hover:bg-[#16533f] text-white text-xs font-bold py-3 rounded-lg transition-colors"
                >
                  Shop Foodstuffs
                </button>
                <button
                  onClick={() => {
                    setIsCartOpen(false);
                    setActiveTab('custom-list');
                  }}
                  className="w-full bg-white hover:bg-[#F4EFE6] text-[#0f3e2e] text-xs font-bold py-3 rounded-lg border border-stone-300 transition-colors"
                >
                  Send Custom Shopping List
                </button>
              </div>
            </div>
          ) : (
            <>
              {/* District Delivery Bar */}
              <div className="bg-white p-3.5 rounded-xl border border-stone-200 text-xs space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 font-semibold text-stone-700">
                    <MapPin className="w-3.5 h-3.5 text-[#E67E22]" />
                    <span>Abuja Delivery District</span>
                    {districtSource === 'gps' && (
                      <span className="text-[9px] font-bold uppercase px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200">
                        Auto
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={isDetectingLocation}
                      onClick={() => detectLocationDistrict(false)}
                      className="inline-flex items-center gap-1 text-[11px] font-bold text-[#0f3e2e] hover:text-[#E67E22] transition-colors disabled:opacity-60"
                    >
                      {isDetectingLocation ? (
                        <Loader2 className="w-3 h-3 animate-spin" />
                      ) : (
                        <LocateFixed className="w-3 h-3 text-[#E67E22]" />
                      )}
                      <span>{isDetectingLocation ? 'Locating...' : 'Use location'}</span>
                    </button>
                    <span className="font-bold text-[#0f3e2e] num">
                      ₦{selectedDistrict.deliveryFee.toLocaleString()}
                    </span>
                  </div>
                </div>
                <select
                  value={selectedDistrict.id}
                  onChange={(e) => {
                    const match = districts.find((d) => d.id === e.target.value);
                    if (match) setSelectedDistrict(match);
                  }}
                  className="w-full bg-[#FCFAF6] border border-stone-200 rounded-lg px-2.5 py-2 text-xs font-medium text-stone-800 focus:outline-none focus:border-[#0f3e2e]"
                >
                  {districts.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name} ({d.zone}) — ₦{d.deliveryFee.toLocaleString()}
                    </option>
                  ))}
                </select>
              </div>

              {/* Hairline-Divided Items List */}
              <div className="bg-white rounded-xl border border-stone-200 divide-y divide-stone-100">
                {cart.map((item) => (
                  <div
                    key={`${item.productId}-${item.variantId}`}
                    className="p-3.5 space-y-2.5"
                  >
                    <div className="flex gap-3">
                      <ResilientImage
                        src={item.image}
                        alt={item.productName}
                        fallbackLabel={item.productName}
                        className="w-16 h-16 rounded-lg object-cover shrink-0 bg-stone-100 border border-stone-200/70"
                      />

                      <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-2">
                          <h4 className="font-bold text-xs sm:text-[13px] text-stone-900 leading-snug line-clamp-1">
                            {item.productName}
                          </h4>
                          <button
                            onClick={() => removeFromCart(item.productId, item.variantId)}
                            className="text-stone-400 hover:text-rose-600 p-0.5 transition-colors shrink-0"
                            title="Remove item"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        <p className="text-[11px] font-medium text-[#C85A17] mt-0.5">
                          {item.variantName}
                        </p>

                        <div className="flex items-center justify-between mt-2">
                          <span className="text-xs font-extrabold text-[#0f3e2e] num">
                            ₦{(item.unitPrice * item.quantity).toLocaleString()}
                          </span>

                          <div className="flex items-center border border-stone-200 rounded-lg bg-[#FAF8F4] h-7">
                            <button
                              onClick={() => updateCartQuantity(item.productId, item.variantId, item.quantity - 1)}
                              className="px-2 h-full text-stone-600 hover:text-stone-950"
                              aria-label="Decrease quantity"
                            >
                              <Minus className="w-3 h-3" />
                            </button>
                            <span className="px-1.5 text-xs font-bold text-stone-900 num min-w-[20px] text-center">
                              {item.quantity}
                            </span>
                            <button
                              onClick={() => updateCartQuantity(item.productId, item.variantId, item.quantity + 1)}
                              className="px-2 h-full text-stone-600 hover:text-stone-950"
                              aria-label="Increase quantity"
                            >
                              <Plus className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>

                    <input
                      type="text"
                      value={item.specialInstructions || ''}
                      onChange={(e) => updateCartInstructions(item.productId, item.variantId, e.target.value)}
                      placeholder="Shopper note (e.g. firm yams, well-dried)..."
                      className="w-full text-[11px] px-2.5 py-1.5 rounded-lg border border-stone-200 bg-[#FAF8F4] focus:bg-white focus:outline-none focus:border-[#0f3e2e]"
                    />
                  </div>
                ))}
              </div>
            </>
          )}
        </div>

        {/* Summary Footer */}
        {cart.length > 0 && (
          <div className="p-5 border-t border-stone-200 bg-white space-y-3.5">
            <div className="space-y-1.5 text-xs text-stone-600">
              <div className="flex justify-between">
                <span>Foodstuffs Subtotal</span>
                <span className="font-semibold text-stone-900 num">₦{cartSubtotal.toLocaleString()}</span>
              </div>
              <div className="flex justify-between">
                <span>Delivery ({selectedDistrict.name})</span>
                <span className="font-semibold text-stone-900 num">₦{estimatedDelivery.toLocaleString()}</span>
              </div>
              <div className="flex justify-between text-sm pt-2.5 border-t border-stone-200">
                <span className="font-bold text-stone-900">Total Payable</span>
                <span className="font-extrabold text-[#0f3e2e] text-base num">
                  ₦{estimatedTotal.toLocaleString()}
                </span>
              </div>
            </div>

            <button
              onClick={handleProceedToCheckout}
              className="w-full bg-[#0f3e2e] hover:bg-[#16533f] text-white py-3.5 px-4 rounded-lg font-bold text-sm transition-colors flex items-center justify-center gap-2"
            >
              <span>Proceed to Checkout</span>
              <ArrowRight className="w-4 h-4 text-emerald-200" />
            </button>

            <div className="flex items-center justify-center gap-1.5 text-[11px] text-stone-500">
              <ShieldCheck className="w-3.5 h-3.5 text-[#0f3e2e]" />
              <span>Secured checkout &middot; Door-to-door Abuja dispatch</span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
