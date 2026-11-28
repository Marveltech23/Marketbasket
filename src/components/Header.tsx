import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { getAbujaOperatingStatus } from '../lib/abujaHours';
import {
  BUSINESS_CONFIG,
  getSupportPhoneHref,
  getSupportWhatsAppHref,
} from '../lib/businessConfig';
import { 
  ShoppingBag, 
  MapPin, 
  Search, 
  User, 
  Menu, 
  X, 
  ClipboardList, 
  ArrowRight,
  ChevronDown,
  Phone,
  MessageCircle,
  LocateFixed,
  Loader2
} from 'lucide-react';

export const Header: React.FC = () => {
  const { 
    activeTab, 
    setActiveTab, 
    cartCount, 
    cartSubtotal, 
    setIsCartOpen,
    districts,
    selectedDistrict,
    setSelectedDistrict,
    districtSource,
    isDetectingLocation,
    detectLocationDistrict,
    searchQuery,
    setSearchQuery,
    customRequests,
    orders,
    customerProfile
  } = useApp();

  const firstName = customerProfile?.name?.trim().split(/\s+/)[0] || '';
  const abujaHours = getAbujaOperatingStatus();

  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isDistrictPickerOpen, setIsDistrictPickerOpen] = useState(false);
  const [isMobileDistrictOpen, setIsMobileDistrictOpen] = useState(false);
  const [showSearchInput, setShowSearchInput] = useState(false);

  // Check if there is a pending quotation awaiting customer approval
  const pendingQuotationCount = customRequests.filter(r => r.status === 'quotation_ready' && r.quotation?.status === 'awaiting_customer_approval').length;
  const activeOrdersCount = orders.filter(o => o.orderStatus !== 'delivered' && o.orderStatus !== 'cancelled').length;

  const handleNavClick = (tab: string) => {
    setActiveTab(tab);
    setIsMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      setActiveTab('shop');
      setShowSearchInput(false);
    }
  };

  return (
    <header className="sticky top-0 z-40 bg-[#FCFAF6]/95 backdrop-blur-md border-b border-stone-200/90">
      {/* Slim Utility Bar */}
      <div className="bg-[#0f3e2e] text-emerald-50/90 text-[11px] py-1.5 px-4 border-b border-emerald-950/60">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span
              className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                abujaHours.isSameDayAvailable ? 'bg-emerald-400 animate-pulse' : 'bg-[#E67E22]'
              }`}
            />
            <span className="tracking-wide">{abujaHours.shortBanner}</span>
          </div>

          <div className="hidden sm:flex items-center gap-4 text-emerald-100/90">
            <a
              href={getSupportPhoneHref()}
              className="inline-flex items-center gap-1.5 font-medium num hover:text-white transition-colors"
            >
              <Phone className="w-3 h-3 text-[#E67E22]" />
              <span>Order Desk: {BUSINESS_CONFIG.supportPhoneDisplay}</span>
            </a>
            <a
              href={getSupportWhatsAppHref()}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-semibold text-emerald-200 hover:text-white transition-colors"
            >
              <MessageCircle className="w-3 h-3 text-emerald-300" />
              <span>WhatsApp</span>
            </a>
          </div>
        </div>
      </div>

      {/* Main Navigation Row */}
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16 sm:h-[72px] gap-2 sm:gap-4">
          {/* Brand Wordmark & District */}
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => handleNavClick('home')}
              className="flex items-center gap-2 min-[360px]:gap-2.5 text-left group shrink-0 min-w-0"
            >
              <div className="w-8 h-8 min-[360px]:w-9 min-[360px]:h-9 rounded-lg bg-[#0f3e2e] flex items-center justify-center text-white group-hover:bg-[#16533f] transition-colors shrink-0">
                <ShoppingBag className="w-4 h-4 text-emerald-200" />
              </div>
              <div className="min-w-0">
                <div className="flex items-baseline gap-1.5">
                  <span className="text-[15px] min-[360px]:text-base sm:text-lg font-extrabold tracking-tight text-[#0f3e2e] font-display whitespace-nowrap">
                    MarketBasket
                  </span>
                  <span className="hidden md:inline-block text-[10px] font-bold uppercase tracking-[0.12em] text-[#C85A17]">
                    Abuja
                  </span>
                </div>
                <p className="hidden min-[360px]:block text-[10px] font-medium text-stone-500 tracking-tight -mt-0.5 whitespace-nowrap">
                  Your Market, Delivered.
                </p>
              </div>
            </button>

            <span className="hidden lg:block h-6 w-px bg-stone-200" aria-hidden="true" />

            {/* Location Selector */}
            <div className="relative hidden lg:block">
              <button
                onClick={() => setIsDistrictPickerOpen(!isDistrictPickerOpen)}
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-stone-700 hover:bg-stone-100/90 border border-stone-200/90 bg-white transition-colors whitespace-nowrap"
                title={`Delivering to ${selectedDistrict.name} (₦${selectedDistrict.deliveryFee.toLocaleString()}) — Click to change or auto-detect district`}
              >
                {isDetectingLocation ? (
                  <Loader2 className="w-3.5 h-3.5 text-[#0f3e2e] animate-spin shrink-0" />
                ) : (
                  <MapPin className="w-3.5 h-3.5 text-[#E67E22] shrink-0" />
                )}
                <span className="font-semibold text-stone-900 max-w-[115px] truncate">
                  {isDetectingLocation ? 'Locating...' : selectedDistrict.name}
                </span>
                {districtSource === 'gps' && !isDetectingLocation && (
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" title="Auto-detected from your location" />
                )}
                <ChevronDown className="w-3.5 h-3.5 text-stone-400 shrink-0" />
              </button>

              {isDistrictPickerOpen && (
                <div className="absolute left-0 mt-2 w-72 bg-white rounded-xl shadow-elevated border border-stone-200 p-1.5 z-50 animate-fade-in">
                  <div className="px-3 py-2 border-b border-stone-100 mb-1 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-xs font-bold text-stone-900">Abuja Delivery District</p>
                        <p className="text-[11px] text-stone-500">Transparent zone-based dispatch rates</p>
                      </div>
                      {districtSource === 'gps' && (
                        <span className="text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200 shrink-0">
                          Auto
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      disabled={isDetectingLocation}
                      onClick={async () => {
                        const detected = await detectLocationDistrict(false);
                        if (detected) setIsDistrictPickerOpen(false);
                      }}
                      className="w-full flex items-center justify-center gap-1.5 py-1.5 px-2.5 rounded-lg bg-[#EBF4EE] hover:bg-[#dceee2] text-[#0f3e2e] text-[11px] font-bold transition-colors disabled:opacity-60"
                    >
                      {isDetectingLocation ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <LocateFixed className="w-3.5 h-3.5 text-[#E67E22]" />
                      )}
                      <span>{isDetectingLocation ? 'Detecting your Abuja zone...' : 'Use my current location'}</span>
                    </button>
                  </div>
                  <div className="max-h-60 overflow-y-auto divide-y divide-stone-100">
                    {districts.map(d => (
                      <button
                        key={d.id}
                        onClick={() => {
                          setSelectedDistrict(d);
                          setIsDistrictPickerOpen(false);
                        }}
                        className={`w-full text-left px-3 py-2 text-xs flex items-center justify-between transition-colors ${
                          selectedDistrict.id === d.id
                            ? 'bg-[#0f3e2e] text-white font-semibold rounded-lg'
                            : 'hover:bg-[#F7F4EC] text-stone-700'
                        }`}
                      >
                        <div>
                          <p>{d.name}</p>
                          <p className={`text-[10px] ${selectedDistrict.id === d.id ? 'text-emerald-200' : 'text-stone-400'}`}>
                            {d.zone} &middot; {d.estimatedHours}
                          </p>
                        </div>
                        <span className="text-xs font-bold num">₦{d.deliveryFee.toLocaleString()}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Desktop Navigation — Clean Editorial Underline Active State */}
          <nav className="hidden lg:flex items-center gap-1 xl:gap-2 shrink-0 h-full">
            {[
              { id: 'home', label: 'Home' },
              { id: 'shop', label: 'Shop' },
            ].map((item) => (
              <button
                key={item.id}
                onClick={() => handleNavClick(item.id)}
                className={`h-full px-2.5 text-[13px] whitespace-nowrap border-b-2 transition-colors ${
                  activeTab === item.id
                    ? 'border-[#0f3e2e] text-[#0f3e2e] font-bold'
                    : 'border-transparent text-stone-600 hover:text-stone-950 font-medium'
                }`}
              >
                {item.label}
              </button>
            ))}
            <button
              onClick={() => {
                handleNavClick('home');
                setTimeout(() => {
                  const el = document.getElementById('categories-section');
                  el?.scrollIntoView({ behavior: 'smooth' });
                }, 100);
              }}
              className="h-full px-2.5 text-[13px] font-medium whitespace-nowrap border-b-2 border-transparent text-stone-600 hover:text-stone-950 transition-colors"
            >
              Categories
            </button>
            <button
              onClick={() => handleNavClick('custom-list')}
              className={`h-full px-2.5 text-[13px] whitespace-nowrap flex items-center gap-1.5 border-b-2 transition-colors ${
                activeTab === 'custom-list'
                  ? 'border-[#0f3e2e] text-[#0f3e2e] font-bold'
                  : 'border-transparent text-stone-700 hover:text-[#0f3e2e] font-medium'
              }`}
            >
              <ClipboardList className="w-3.5 h-3.5 text-[#E67E22] shrink-0" />
              <span>Custom List</span>
            </button>
            <button
              onClick={() => handleNavClick('how-it-works')}
              className={`h-full px-2.5 text-[13px] whitespace-nowrap border-b-2 transition-colors ${
                activeTab === 'how-it-works'
                  ? 'border-[#0f3e2e] text-[#0f3e2e] font-bold'
                  : 'border-transparent text-stone-600 hover:text-stone-950 font-medium'
              }`}
            >
              How It Works
            </button>
            <button
              onClick={() => handleNavClick('contact')}
              className={`h-full px-2.5 text-[13px] whitespace-nowrap border-b-2 transition-colors ${
                activeTab === 'contact'
                  ? 'border-[#0f3e2e] text-[#0f3e2e] font-bold'
                  : 'border-transparent text-stone-600 hover:text-stone-950 font-medium'
              }`}
            >
              Contact
            </button>
          </nav>

          {/* Right Action Controls */}
          <div className="flex items-center gap-1 sm:gap-2 shrink-0 min-w-0">
            {showSearchInput ? (
              <form onSubmit={handleSearchSubmit} className="relative flex items-center">
                <input
                  type="text"
                  placeholder="Search foodstuffs..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  autoFocus
                  className="w-28 min-[380px]:w-36 sm:w-56 pl-7 sm:pl-8 pr-6 sm:pr-7 py-1.5 text-xs rounded-lg border border-stone-300 focus:outline-none focus:border-[#0f3e2e] bg-white"
                />
                <Search className="w-3.5 h-3.5 text-stone-400 absolute left-2 sm:left-2.5" />
                <button
                  type="button"
                  onClick={() => setShowSearchInput(false)}
                  className="absolute right-1.5 sm:right-2 text-stone-400 hover:text-stone-700"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </form>
            ) : (
              <button
                onClick={() => setShowSearchInput(true)}
                className="p-1.5 min-[360px]:p-2 rounded-lg text-stone-600 hover:text-stone-950 hover:bg-stone-200/60 transition-colors"
                title="Search foodstuffs"
                aria-label="Search foodstuffs"
              >
                <Search className="w-[18px] h-[18px]" />
              </button>
            )}

            <button
              onClick={() => handleNavClick('account')}
              className={`relative flex items-center gap-1.5 p-1.5 min-[360px]:p-2 sm:px-2.5 sm:py-2 rounded-lg transition-colors ${
                activeTab === 'account'
                  ? 'bg-[#0f3e2e] text-white'
                  : 'text-stone-600 hover:text-stone-950 hover:bg-stone-200/60'
              }`}
              title={firstName ? `Welcome back, ${customerProfile?.name} — My Orders & Lists` : 'My Orders & Market Lists'}
              aria-label="My Orders and Lists"
            >
              <User className="w-[18px] h-[18px] shrink-0" />
              {firstName && (
                <span className="hidden 2xl:inline text-xs font-semibold max-w-[90px] truncate">
                  {firstName}
                </span>
              )}
              {(pendingQuotationCount > 0 || activeOrdersCount > 0) && (
                <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-[#E67E22] rounded-full ring-2 ring-[#FCFAF6]" />
              )}
            </button>

            <button
              onClick={() => setIsCartOpen(true)}
              className="flex items-center gap-2 bg-[#0f3e2e] hover:bg-[#16533f] text-white px-2.5 min-[360px]:px-3 sm:px-3.5 py-2 rounded-lg transition-colors active:scale-[0.98]"
            >
              <div className="relative">
                <ShoppingBag className="w-4 h-4 text-emerald-200" />
                {cartCount > 0 && (
                  <span className="absolute -top-2 -right-2 bg-[#E67E22] text-white font-bold text-[10px] min-w-[16px] h-4 px-1 rounded-full flex items-center justify-center ring-2 ring-[#0f3e2e] num">
                    {cartCount}
                  </span>
                )}
              </div>
              <div className="hidden sm:flex items-baseline gap-1.5">
                <span className="text-[11px] font-medium text-emerald-200/90">Basket</span>
                <span className="text-xs font-bold num">
                  ₦{cartSubtotal.toLocaleString()}
                </span>
              </div>
            </button>

            <button
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
              className="lg:hidden p-2 rounded-lg text-stone-700 hover:text-stone-950 hover:bg-stone-200/60 transition-colors"
              aria-label="Toggle menu"
            >
              {isMobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>
      </div>

      {/* Slim Mobile Abuja District Bar (Always 1 tap away on phones — no digging into hamburger menu) */}
      <div className="lg:hidden bg-[#F6F2EA]/95 border-t border-stone-200/80 px-3 py-1.5">
        <div className="flex items-center justify-between gap-2 text-[11px]">
          <button
            type="button"
            onClick={() => setIsMobileDistrictOpen(!isMobileDistrictOpen)}
            className="flex items-center gap-1.5 min-w-0 text-left"
          >
            {isDetectingLocation ? (
              <Loader2 className="w-3.5 h-3.5 text-[#0f3e2e] animate-spin shrink-0" />
            ) : (
              <MapPin className="w-3.5 h-3.5 text-[#E67E22] shrink-0" />
            )}
            <span className="text-stone-500 shrink-0">Deliver to:</span>
            <span className="font-bold text-[#0f3e2e] truncate">
              {isDetectingLocation ? 'Locating...' : selectedDistrict.name}
            </span>
            <span className="text-stone-400 shrink-0 num">
              &middot; ₦{selectedDistrict.deliveryFee.toLocaleString()}
            </span>
            <ChevronDown
              className={`w-3.5 h-3.5 text-stone-400 shrink-0 transition-transform ${
                isMobileDistrictOpen ? 'rotate-180' : ''
              }`}
            />
          </button>

          <button
            type="button"
            disabled={isDetectingLocation}
            onClick={() => detectLocationDistrict(false)}
            className="inline-flex items-center gap-1 font-bold text-[#0f3e2e] bg-white border border-stone-200 px-2 py-1 rounded-md shrink-0 disabled:opacity-60"
            title="Auto-detect Abuja district from your GPS location"
          >
            <LocateFixed className="w-3 h-3 text-[#E67E22]" />
            <span>Auto</span>
          </button>
        </div>

        {isMobileDistrictOpen && (
          <div className="mt-2 bg-white rounded-xl border border-stone-200 shadow-lg p-1.5 max-h-60 overflow-y-auto divide-y divide-stone-100 animate-fade-in">
            {districts.map((d) => (
              <button
                key={d.id}
                type="button"
                onClick={() => {
                  setSelectedDistrict(d, 'manual');
                  setIsMobileDistrictOpen(false);
                }}
                className={`w-full text-left px-3 py-2 text-xs flex items-center justify-between transition-colors ${
                  selectedDistrict.id === d.id
                    ? 'bg-[#0f3e2e] text-white font-semibold rounded-lg'
                    : 'text-stone-700 hover:bg-[#F7F4EC]'
                }`}
              >
                <div>
                  <p>{d.name}</p>
                  <p className={`text-[10px] ${selectedDistrict.id === d.id ? 'text-emerald-200' : 'text-stone-400'}`}>
                    {d.zone} &middot; {d.estimatedHours}
                  </p>
                </div>
                <span className="text-xs font-bold num">₦{d.deliveryFee.toLocaleString()}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Mobile Drawer Menu */}
      {isMobileMenuOpen && (
        <div className="lg:hidden border-t border-stone-200 bg-white shadow-elevated animate-fade-in">
          <div className="px-4 py-3 bg-[#F6F2EA] border-b border-stone-200 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label className="text-[11px] font-bold uppercase tracking-wider text-stone-500">
                Abuja Delivery District
              </label>
              <button
                type="button"
                disabled={isDetectingLocation}
                onClick={() => {
                  detectLocationDistrict(false);
                }}
                className="inline-flex items-center gap-1 text-[11px] font-bold text-[#0f3e2e] hover:text-[#E67E22] transition-colors disabled:opacity-60"
              >
                {isDetectingLocation ? (
                  <Loader2 className="w-3 h-3 animate-spin" />
                ) : (
                  <LocateFixed className="w-3 h-3 text-[#E67E22]" />
                )}
                <span>{isDetectingLocation ? 'Locating...' : 'Auto-detect'}</span>
              </button>
            </div>
            <select
              value={selectedDistrict.id}
              onChange={(e) => {
                const found = districts.find(d => d.id === e.target.value);
                if (found) setSelectedDistrict(found);
              }}
              className="w-full bg-white border border-stone-300 rounded-lg p-2.5 text-xs font-medium text-stone-900 focus:outline-none focus:border-[#0f3e2e]"
            >
              {districts.map(d => (
                <option key={d.id} value={d.id}>
                  {d.name} ({d.zone}) — ₦{d.deliveryFee.toLocaleString()}
                </option>
              ))}
            </select>
          </div>

          <div className="divide-y divide-stone-100 px-2 py-1">
            {[
              { id: 'home', label: 'Home' },
              { id: 'shop', label: 'Shop Foodstuffs' },
              { id: 'custom-list', label: 'Custom Shopping List', accent: true },
              { id: 'account', label: 'My Orders & Quotations', badge: pendingQuotationCount + activeOrdersCount },
              { id: 'how-it-works', label: 'How It Works' },
              { id: 'contact', label: 'Contact & Support' },
            ].map((item) => (
              <button
                key={item.id}
                onClick={() => handleNavClick(item.id)}
                className={`w-full text-left px-3 py-3.5 text-sm flex items-center justify-between transition-colors ${
                  activeTab === item.id
                    ? 'text-[#0f3e2e] font-bold'
                    : 'text-stone-700 font-medium hover:text-stone-950'
                }`}
              >
                <span className="flex items-center gap-2">
                  {item.accent && <ClipboardList className="w-4 h-4 text-[#E67E22]" />}
                  <span>{item.label}</span>
                </span>
                <span className="flex items-center gap-2">
                  {item.badge ? (
                    <span className="text-[10px] font-bold bg-[#E67E22] text-white px-2 py-0.5 rounded-full num">
                      {item.badge} Active
                    </span>
                  ) : null}
                  <ArrowRight className="w-4 h-4 text-stone-400" />
                </span>
              </button>
            ))}
          </div>

          <div className="p-3 bg-[#F6F2EA] border-t border-stone-200 flex items-center gap-2">
            <a
              href={getSupportWhatsAppHref()}
              target="_blank"
              rel="noopener noreferrer"
              className="flex-1 bg-[#0f3e2e] hover:bg-[#16533f] text-white text-xs font-bold py-2.5 px-3 rounded-lg inline-flex items-center justify-center gap-1.5 transition-colors"
            >
              <MessageCircle className="w-3.5 h-3.5 text-emerald-300" />
              <span>Chat on WhatsApp</span>
            </a>
            <a
              href={getSupportPhoneHref()}
              className="bg-white hover:bg-stone-50 text-stone-800 border border-stone-300 text-xs font-bold py-2.5 px-3 rounded-lg inline-flex items-center justify-center gap-1.5 transition-colors shrink-0"
            >
              <Phone className="w-3.5 h-3.5 text-[#E67E22]" />
              <span>Call Desk</span>
            </a>
          </div>
        </div>
      )}
    </header>
  );
};
