import React, { useEffect } from 'react';
import { useApp } from '../context/AppContext';
import { ResilientImage } from './ResilientImage';
import { DELIVERY_POLICY } from '../lib/businessConfig';
import { basketLineProblem } from '../lib/availability';
import { getDeliverySchedule } from '../lib/abujaHours';
import { Button, Select, Badge, StatePanel } from './ui';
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
    products,
    isCartOpen,
    setIsCartOpen,
    updateCartQuantity,
    removeFromCart,
    updateCartInstructions,
    cartSubtotal,
    minOrder,
    selectedDistrict,
    setSelectedDistrict,
    districtSource,
    isDetectingLocation,
    detectLocationDistrict,
    districts,
    setIsCheckoutOpen,
    setActiveTab,
  } = useApp();

  useEffect(() => {
    if (!isCartOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsCartOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isCartOpen, setIsCartOpen]);

  if (!isCartOpen) return null;

  const schedule = getDeliverySchedule();
  const shortfall = Math.max(0, minOrder - cartSubtotal);
  const hasUnavailable = cart.some((item) => basketLineProblem(item, products));

  const handleProceedToCheckout = () => {
    setIsCartOpen(false);
    setIsCheckoutOpen(true);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Your Food Basket"
      className="fixed inset-0 z-[60] overflow-hidden bg-ink/45 flex justify-end animate-fade-in"
      onClick={() => setIsCartOpen(false)}
    >
      <div
        className="w-full max-w-md bg-canvas h-full shadow-elevated flex flex-col justify-between animate-slide-left border-l border-line"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-line flex items-center justify-between bg-surface">
          <div>
            <h2 className="text-[18px] font-semibold text-ink tracking-[-0.02em]">
              Your Food Basket
            </h2>
            <p className="text-[13px] text-ink-muted num">
              {cart.length} {cart.length === 1 ? 'item' : 'items'} selected
            </p>
          </div>

          <button
            type="button"
            onClick={() => setIsCartOpen(false)}
            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-control hover:bg-subtle text-ink-muted hover:text-ink transition-colors"
            aria-label="Close basket"
          >
            <X className="w-5 h-5" strokeWidth={1.75} />
          </button>
        </div>

        {/* Cart Content */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
          {cart.length === 0 ? (
            <div className="h-full flex items-center justify-center py-8">
              <StatePanel
                icon={<ShoppingBag className="w-5 h-5" strokeWidth={1.75} />}
                title="Your basket is empty"
                description="Browse our fresh Abuja foodstuffs or send us your custom shopping list."
                className="w-full border-none bg-transparent py-8"
                action={
                  <div className="flex flex-col gap-2.5 w-full max-w-xs">
                    <Button
                      onClick={() => {
                        setIsCartOpen(false);
                        setActiveTab('shop');
                      }}
                      className="w-full"
                    >
                      Shop Foodstuffs
                    </Button>
                    <Button
                      variant="secondary"
                      onClick={() => {
                        setIsCartOpen(false);
                        setActiveTab('custom-list');
                      }}
                      className="w-full"
                    >
                      Send Custom Shopping List
                    </Button>
                  </div>
                }
              />
            </div>
          ) : (
            <>
              {/* District Delivery Bar */}
              <div className="bg-surface p-4 rounded-card border border-line space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-[13px] font-medium text-ink">
                    <MapPin className="w-4 h-4 text-ink-muted" strokeWidth={1.75} />
                    <span>Abuja Delivery District</span>
                    {districtSource === 'gps' && <Badge tone="success">Auto</Badge>}
                  </div>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      disabled={isDetectingLocation}
                      onClick={() => detectLocationDistrict(false)}
                      className="inline-flex items-center gap-1 text-[12px] font-medium text-brand hover:text-brand-hover transition-colors disabled:opacity-60"
                    >
                      {isDetectingLocation ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" strokeWidth={1.75} />
                      ) : (
                        <LocateFixed className="w-3.5 h-3.5" strokeWidth={1.75} />
                      )}
                      <span>{isDetectingLocation ? 'Locating...' : 'Use location'}</span>
                    </button>
                  </div>
                </div>
                <Select
                  aria-label="Select Abuja delivery district"
                  value={selectedDistrict.id}
                  onChange={(e) => {
                    const match = districts.find((d) => d.id === e.target.value);
                    if (match) setSelectedDistrict(match);
                  }}
                >
                  {districts.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name} ({d.zone})
                    </option>
                  ))}
                </Select>
                <p className="text-[12px] text-ink-muted">
                  Free delivery on {schedule.nextLabel} if you order by {schedule.cutoffLabel}.
                </p>
              </div>

              {/* Hairline-Divided Items List */}
              <div className="bg-surface rounded-card border border-line divide-y divide-line">
                {cart.map((item) => {
                  const problem = basketLineProblem(item, products);
                  return (
                  <div
                    key={`${item.productId}-${item.variantId}`}
                    className="p-4 space-y-3"
                  >
                    <div className="flex gap-3.5">
                      <ResilientImage
                        src={item.image}
                        alt={item.productName}
                        fallbackLabel={item.productName}
                        className="w-16 h-16 rounded-control object-cover shrink-0 bg-subtle border border-line"
                      />

                      <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-2">
                          <h4 className="font-medium text-[14px] text-ink leading-snug line-clamp-1">
                            {item.productName}
                          </h4>
                          <button
                            type="button"
                            onClick={() => removeFromCart(item.productId, item.variantId)}
                            className="text-ink-muted hover:text-status-danger p-1.5 -mr-1.5 -mt-1 transition-colors shrink-0"
                            title="Remove item"
                            aria-label={`Remove ${item.productName}`}
                          >
                            <Trash2 className="w-4 h-4" strokeWidth={1.75} />
                          </button>
                        </div>

                        <p className="text-[13px] text-ink-muted mt-0.5">{item.variantName}</p>
                        {problem && <p className="text-[13px] font-medium text-status-danger mt-1">{problem}</p>}

                        <div className="flex items-center justify-between mt-2.5">
                          <span className="text-[15px] font-semibold text-ink num">
                            ₦{(item.unitPrice * item.quantity).toLocaleString()}
                          </span>

                          <div className="flex items-center border border-line-strong rounded-control bg-canvas h-9">
                            <button
                              type="button"
                              onClick={() =>
                                updateCartQuantity(item.productId, item.variantId, item.quantity - 1)
                              }
                              className="w-9 h-full inline-flex items-center justify-center text-ink-secondary hover:text-ink"
                              aria-label="Decrease quantity"
                            >
                              <Minus className="w-3.5 h-3.5" strokeWidth={1.75} />
                            </button>
                            <span className="px-2 text-[14px] font-medium text-ink num min-w-[24px] text-center">
                              {item.quantity}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                updateCartQuantity(item.productId, item.variantId, item.quantity + 1)
                              }
                              className="w-9 h-full inline-flex items-center justify-center text-ink-secondary hover:text-ink"
                              aria-label="Increase quantity"
                            >
                              <Plus className="w-3.5 h-3.5" strokeWidth={1.75} />
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>

                    <input
                      type="text"
                      value={item.specialInstructions || ''}
                      onChange={(e) =>
                        updateCartInstructions(item.productId, item.variantId, e.target.value)
                      }
                      placeholder="Shopper note (e.g. firm yams, well-dried)..."
                      aria-label={`Shopper note for ${item.productName}`}
                      className="w-full min-h-[38px] text-[13px] px-3 py-2 rounded-control border border-line bg-canvas text-ink placeholder:text-ink-muted focus:bg-surface focus:outline-none focus:border-brand"
                    />
                  </div>
                  );
                })}
              </div>
            </>
          )}
        </div>

        {/* Summary Footer */}
        {cart.length > 0 && (
          <div className="p-5 border-t border-line bg-surface space-y-4">
            <div className="space-y-2 text-[14px] text-ink-secondary">
              <div className="flex justify-between gap-3">
                <span>Delivery ({selectedDistrict.name})</span>
                <span className="font-medium text-ink text-right">{DELIVERY_POLICY.lineLabel}</span>
              </div>
              <div className="flex justify-between items-baseline pt-3 border-t border-line">
                <span className="text-[15px] font-semibold text-ink">Total</span>
                <span className="text-[18px] font-semibold text-ink num">
                  ₦{cartSubtotal.toLocaleString()}
                </span>
              </div>
            </div>

            {shortfall > 0 && (
              <div className="space-y-2" role="status">
                <p className="text-[14px] text-ink">
                  Add <strong className="font-semibold num">₦{shortfall.toLocaleString()}</strong> more to check out.
                </p>
                <div className="h-1.5 rounded-full bg-subtle overflow-hidden">
                  <div
                    className="h-full bg-brand rounded-full"
                    style={{ width: `${Math.min(100, (cartSubtotal / minOrder) * 100)}%` }}
                  />
                </div>
                <p className="text-[12px] text-ink-muted num">Minimum order ₦{minOrder.toLocaleString()}</p>
              </div>
            )}

            {hasUnavailable && (
              <p className="text-[14px] text-status-danger" role="status">
                Please change the items marked in red to check out.
              </p>
            )}

            <Button
              onClick={handleProceedToCheckout}
              disabled={shortfall > 0 || hasUnavailable}
              size="lg"
              className="w-full"
            >
              <span>Proceed to Checkout</span>
              <ArrowRight className="w-4 h-4" strokeWidth={1.75} />
            </Button>

            <div className="flex items-center justify-center gap-1.5 text-[12px] text-ink-muted">
              <ShieldCheck className="w-3.5 h-3.5 text-brand" strokeWidth={1.75} />
              <span>Secured checkout &middot; Free door-to-door delivery</span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
