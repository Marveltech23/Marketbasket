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
      {/* Floating Mobile Basket Bar (1-thumb tap while browsing foodstuffs) */}
      {showFloatingBasket && (
        <div className="lg:hidden fixed bottom-[68px] inset-x-3 z-30 pointer-events-none">
          <button
            type="button"
            onClick={() => setIsCartOpen(true)}
            className="pointer-events-auto w-full bg-[#0f3e2e] hover:bg-[#16533f] text-white px-4 py-3 rounded-xl shadow-lg border border-emerald-800 flex items-center justify-between gap-3 active:scale-[0.99] transition-transform"
          >
            <div className="flex items-center gap-2.5 text-xs">
              <span className="bg-[#E67E22] text-white font-extrabold text-[11px] px-2 py-0.5 rounded-full num">
                {cartCount} {cartCount === 1 ? 'item' : 'items'}
              </span>
              <span className="font-bold">View Basket</span>
            </div>
            <div className="flex items-center gap-1.5 text-xs font-extrabold num">
              <span>₦{cartSubtotal.toLocaleString()}</span>
              <ArrowRight className="w-3.5 h-3.5 text-emerald-200" />
            </div>
          </button>
        </div>
      )}

      {/* Sticky 4-Tab Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Mobile navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 backdrop-blur-md border-t border-stone-200 shadow-[0_-4px_16px_rgba(15,62,46,0.06)] pb-[env(safe-area-inset-bottom)]"
      >
        <div className="grid grid-cols-4 h-[60px] max-w-lg mx-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNav(item.id)}
                className={`relative min-w-0 px-1 flex flex-col items-center justify-center gap-1 text-[10px] font-bold transition-colors ${
                  isActive ? 'text-[#0f3e2e]' : 'text-stone-500 hover:text-stone-900'
                }`}
              >
                {isActive && (
                  <span className="absolute top-0 inset-x-4 h-0.5 bg-[#0f3e2e] rounded-b-full" />
                )}
                <span className="relative">
                  <Icon
                    className={`w-[18px] h-[18px] ${
                      isActive
                        ? item.id === 'custom-list'
                          ? 'text-[#E67E22]'
                          : 'text-[#0f3e2e]'
                        : 'text-stone-500'
                    }`}
                  />
                  {item.badge && (
                    <span className="absolute -top-0.5 -right-1.5 w-2 h-2 rounded-full bg-[#E67E22] ring-2 ring-white animate-pulse" />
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
