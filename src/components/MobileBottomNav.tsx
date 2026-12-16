import React from 'react';
import { useApp } from '../context/AppContext';
import {
  Home,
  ShoppingBag,
  ClipboardList,
  Package,
  ArrowRight,
} from 'lucide-react';

export const MobileBottomNav: React.FC = () => {
  const {
    activeTab,
    setActiveTab,
    cartCount,
    cartSubtotal,
    isCartOpen,
    setIsCartOpen,
    isCheckoutOpen,
    orders,
    customRequests,
  } = useApp();

  const activeOrdersCount = orders.filter(
    (o) => !['delivered', 'cancelled', 'refunded'].includes(o.orderStatus)
  ).length;
  const readyQuotesCount = customRequests.filter(
    (r) => r.quotation?.status === 'awaiting_customer_approval'
  ).length;
  const hasLiveTrackingBadge = activeOrdersCount > 0 || readyQuotesCount > 0;

  const showFloatingBasket =
    cartCount > 0 &&
    !isCartOpen &&
    !isCheckoutOpen &&
    (activeTab === 'home' || activeTab === 'shop' || activeTab === 'custom-list');

  const navItems = [
    { id: 'home', label: 'Home', icon: Home },
    { id: 'shop', label: 'Shop', icon: ShoppingBag },
    { id: 'custom-list', label: 'Custom List', icon: ClipboardList },
    { id: 'account', label: 'Track', icon: Package, badge: hasLiveTrackingBadge },
  ];

  const handleNav = (id: string) => {
    setActiveTab(id);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <>
      {/* Floating Mobile Basket Bar */}
      {showFloatingBasket && (
        <div className="lg:hidden fixed bottom-[76px] inset-x-4 z-30 pointer-events-none">
          <button
            type="button"
            onClick={() => setIsCartOpen(true)}
            className="pointer-events-auto w-full min-h-[48px] bg-brand hover:bg-brand-hover text-ink-inverse px-4 py-3 rounded-card shadow-elevated flex items-center justify-between gap-3 active:scale-[0.99] transition-transform"
          >
            <div className="flex items-center gap-2.5 text-[14px]">
              <span className="bg-white/15 text-ink-inverse font-medium text-[12px] px-2 py-0.5 rounded-full num">
                {cartCount} {cartCount === 1 ? 'item' : 'items'}
              </span>
              <span className="font-medium">View Basket</span>
            </div>
            <div className="flex items-center gap-1.5 text-[14px] font-semibold num">
              <span>₦{cartSubtotal.toLocaleString()}</span>
              <ArrowRight className="w-4 h-4" strokeWidth={1.75} />
            </div>
          </button>
        </div>
      )}

      {/* Sticky 4-Tab Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Mobile navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-surface border-t border-line pb-[env(safe-area-inset-bottom)]"
      >
        <div className="grid grid-cols-4 h-[64px] max-w-lg mx-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNav(item.id)}
                className={`relative min-w-0 min-h-[44px] px-1 flex flex-col items-center justify-center gap-1 text-[12px] transition-colors ${
                  isActive ? 'text-brand font-semibold' : 'text-ink-muted hover:text-ink font-medium'
                }`}
              >
                {isActive && (
                  <span className="absolute top-0 inset-x-5 h-0.5 bg-brand rounded-b-full" />
                )}
                <span className="relative">
                  <Icon className="w-[18px] h-[18px]" strokeWidth={1.75} />
                  {item.badge && (
                    <span className="absolute -top-0.5 -right-1.5 w-2 h-2 rounded-full bg-status-warning ring-2 ring-surface" />
                  )}
                </span>
                <span className="leading-none">{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
};
