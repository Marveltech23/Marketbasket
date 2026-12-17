import React, { useState, useEffect, useRef } from 'react';
import { useApp } from '../context/AppContext';
import { getAbujaOperatingStatus } from '../lib/abujaHours';
import {
  BUSINESS_CONFIG,
  getSupportPhoneHref,
  getSupportWhatsAppHref,
} from '../lib/businessConfig';
import { Button, Input, Select, Badge } from './ui';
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
  Loader2,
  Check,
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
    customerProfile,
  } = useApp();

  const firstName = customerProfile?.name?.trim().split(/\s+/)[0] || '';
  const abujaHours = getAbujaOperatingStatus();

  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isDistrictPickerOpen, setIsDistrictPickerOpen] = useState(false);
  const [showSearchInput, setShowSearchInput] = useState(false);
  const [isLocationConfirmed, setIsLocationConfirmed] = useState<boolean>(() => {
    try {
      return sessionStorage.getItem('mb_location_confirmed_v1') === '1';
    } catch {
      return false;
    }
  });
  const districtPickerRef = useRef<HTMLDivElement>(null);

  const confirmSelectedLocation = () => {
    setIsLocationConfirmed(true);
    try {
      sessionStorage.setItem('mb_location_confirmed_v1', '1');
    } catch {
      /* ignore */
    }
    setIsDistrictPickerOpen(false);
  };

  useEffect(() => {
    if (!isDistrictPickerOpen && !showSearchInput && !isMobileMenuOpen) return;

    const handlePointerDown = (event: MouseEvent) => {
      if (
        isDistrictPickerOpen &&
        districtPickerRef.current &&
        !districtPickerRef.current.contains(event.target as Node)
      ) {
        setIsDistrictPickerOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsDistrictPickerOpen(false);
        setShowSearchInput(false);
        setIsMobileMenuOpen(false);
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isDistrictPickerOpen, showSearchInput, isMobileMenuOpen]);

  const pendingQuotationCount = customRequests.filter(
    (r) => r.status === 'quotation_ready' && r.quotation?.status === 'awaiting_customer_approval'
  ).length;
  const activeOrdersCount = orders.filter(
    (o) => o.orderStatus !== 'delivered' && o.orderStatus !== 'cancelled'
  ).length;

  const handleNavClick = (tab: string) => {
    setActiveTab(tab);
    setIsMobileMenuOpen(false);
    setIsDistrictPickerOpen(false);
    setShowSearchInput(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      setActiveTab('shop');
      setShowSearchInput(false);
      setIsMobileMenuOpen(false);
    }
  };

  return (
    <header className="sticky top-0 z-40 bg-canvas border-b border-line">
      {/* Quiet Utility Announcement Bar + Abuja Delivery Location */}
      <div className="bg-subtle text-ink-secondary text-[12px] py-2 px-4 sm:px-6 lg:px-8 border-b border-line">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <span
              className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                abujaHours.isSameDayAvailable ? 'bg-status-success' : 'bg-status-warning'
              }`}
              aria-hidden="true"
            />
            <span className="truncate">{abujaHours.shortBanner}</span>
          </div>

          <div className="hidden md:flex items-center gap-4 lg:gap-5 text-ink-secondary shrink-0">
            {/* Desktop / Tablet Delivery Location Selector */}
            <div ref={districtPickerRef} className="relative">
              <button
                type="button"
                onClick={() => setIsDistrictPickerOpen((prev) => !prev)}
                aria-expanded={isDistrictPickerOpen}
                aria-haspopup="listbox"
                className="inline-flex items-center gap-2 h-8 px-3 rounded-control text-[12px] font-medium text-ink-secondary hover:text-ink hover:bg-canvas border border-line bg-surface transition-colors whitespace-nowrap"
                title={`Delivery location: ${selectedDistrict.name} — Click to confirm or change Abuja location`}
              >
                {isDetectingLocation ? (
                  <Loader2 className="w-3.5 h-3.5 text-brand animate-spin shrink-0" strokeWidth={1.75} />
                ) : (
                  <MapPin className="w-3.5 h-3.5 text-brand shrink-0" strokeWidth={1.75} />
                )}
                <span className="text-ink-muted hidden xl:inline">
                  {isLocationConfirmed ? 'Delivering to' : 'Confirm location:'}
                </span>
                <span className="font-semibold text-ink max-w-[140px] truncate">
                  {isDetectingLocation ? 'Locating...' : selectedDistrict.name}
                </span>
                {!isDetectingLocation && (
                  <span
                    className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                      isLocationConfirmed || districtSource === 'gps'
                        ? 'bg-status-success'
                        : 'bg-status-warning'
                    }`}
                    title={
                      isLocationConfirmed || districtSource === 'gps'
                        ? 'Delivery location confirmed'
                        : 'Please confirm your Abuja delivery location'
                    }
                  />
                )}
                <ChevronDown
                  className={`w-3.5 h-3.5 text-ink-muted shrink-0 transition-transform ${
                    isDistrictPickerOpen ? 'rotate-180' : ''
                  }`}
                  strokeWidth={1.75}
                />
              </button>

              {isDistrictPickerOpen && (
                <div className="absolute right-0 mt-2 w-80 bg-surface rounded-card shadow-elevated border border-line p-2 z-50 animate-fade-in">
                  <div className="px-3 py-2.5 border-b border-line mb-1.5 space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-[13px] font-semibold text-ink">Confirm Abuja Location</p>
                        <p className="text-[12px] text-ink-muted">
                          Select your area &middot; dispatch fare is custom-quoted per order
                        </p>
                      </div>
                      {districtSource === 'gps' && <Badge tone="success">Auto</Badge>}
                    </div>
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={isDetectingLocation}
                      onClick={async () => {
                        const detected = await detectLocationDistrict(false);
                        if (detected) confirmSelectedLocation();
                      }}
                      className="w-full"
                    >
                      {isDetectingLocation ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" strokeWidth={1.75} />
                      ) : (
                        <LocateFixed className="w-3.5 h-3.5 text-brand" strokeWidth={1.75} />
                      )}
                      <span>
                        {isDetectingLocation ? 'Detecting your Abuja zone...' : 'Use my current location'}
                      </span>
                    </Button>
                  </div>
                  <div className="max-h-56 overflow-y-auto divide-y divide-line/60">
                    {districts.map((d) => (
                      <button
                        key={d.id}
                        type="button"
                        onClick={() => {
                          setSelectedDistrict(d);
                          confirmSelectedLocation();
                        }}
                        className={`w-full text-left px-3 py-2.5 text-[13px] flex items-center justify-between gap-2 rounded-control transition-colors ${
                          selectedDistrict.id === d.id
                            ? 'bg-brand text-ink-inverse font-medium'
                            : 'hover:bg-subtle text-ink'
                        }`}
                      >
                        <div>
                          <p>{d.name}</p>
                          <p
                            className={`text-[12px] ${
                              selectedDistrict.id === d.id ? 'text-white/75' : 'text-ink-muted'
                            }`}
                          >
                            {d.zone} &middot; {d.estimatedHours}
                          </p>
                        </div>
                        {selectedDistrict.id === d.id && (
                          <Check className="w-4 h-4 shrink-0" strokeWidth={2} />
                        )}
                      </button>
                    ))}
                  </div>
                  <div className="pt-2 mt-1.5 border-t border-line px-1">
                    <Button
                      variant="primary"
                      size="sm"
                      className="w-full"
                      onClick={confirmSelectedLocation}
                    >
                      <Check className="w-3.5 h-3.5" strokeWidth={2} />
                      <span>Confirm {selectedDistrict.name}</span>
                    </Button>
                  </div>
                </div>
              )}
            </div>

            <span className="hidden lg:block h-3.5 w-px bg-line-strong" aria-hidden="true" />

            <a
              href={getSupportPhoneHref()}
              className="hidden lg:inline-flex items-center gap-1.5 font-medium num hover:text-ink transition-colors whitespace-nowrap"
            >
              <Phone className="w-3.5 h-3.5 text-ink-muted shrink-0" strokeWidth={1.75} />
              <span>Order Desk: {BUSINESS_CONFIG.supportPhoneDisplay}</span>
            </a>
            <a
              href={getSupportWhatsAppHref()}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 font-medium text-brand hover:text-brand-hover transition-colors whitespace-nowrap"
            >
              <MessageCircle className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} />
              <span>WhatsApp</span>
            </a>
          </div>
        </div>
      </div>

      {/* Main Navigation Bar */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16 lg:h-[72px] gap-4 lg:gap-6">
          {/* Brand Wordmark */}
          <button
            type="button"
            onClick={() => handleNavClick('home')}
            className="flex items-center gap-2.5 text-left group shrink-0 min-h-[44px]"
          >
            <div className="w-9 h-9 rounded-control bg-brand flex items-center justify-center text-ink-inverse group-hover:bg-brand-hover transition-colors shrink-0">
              <ShoppingBag className="w-4 h-4" strokeWidth={1.75} />
            </div>
            <div className="min-w-0">
              <div className="flex items-baseline gap-1.5">
                <span className="text-[16px] sm:text-[18px] font-semibold tracking-[-0.02em] text-ink whitespace-nowrap">
                  Food Basket
                </span>
                <span className="hidden sm:inline-block text-[11px] font-medium uppercase tracking-[0.06em] text-ink-muted">
                  Abuja
                </span>
              </div>
              <p className="hidden sm:block text-[12px] text-ink-muted leading-tight whitespace-nowrap">
                Your Market, Delivered.
              </p>
            </div>
          </button>

          {/* Desktop Navigation */}
          <nav
            aria-label="Primary navigation"
            className="hidden lg:flex items-center gap-0.5 xl:gap-1.5 shrink-0 h-full"
          >
            {[
              { id: 'home', label: 'Home' },
              { id: 'shop', label: 'Shop' },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.id)}
                className={`h-full px-2.5 xl:px-3.5 text-[13.5px] xl:text-[14px] whitespace-nowrap border-b-2 transition-colors ${
                  activeTab === item.id
                    ? 'border-brand text-ink font-semibold'
                    : 'border-transparent text-ink-secondary hover:text-ink font-medium'
                }`}
              >
                {item.label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => {
                handleNavClick('home');
                setTimeout(() => {
                  const el = document.getElementById('categories-section');
                  el?.scrollIntoView({ behavior: 'smooth' });
                }, 100);
              }}
              className="h-full px-2.5 xl:px-3.5 text-[13.5px] xl:text-[14px] font-medium whitespace-nowrap border-b-2 border-transparent text-ink-secondary hover:text-ink transition-colors"
            >
              Categories
            </button>
            <button
              type="button"
              onClick={() => handleNavClick('custom-list')}
              className={`h-full px-2.5 xl:px-3.5 text-[13.5px] xl:text-[14px] whitespace-nowrap flex items-center gap-1.5 border-b-2 transition-colors ${
                activeTab === 'custom-list'
                  ? 'border-brand text-ink font-semibold'
                  : 'border-transparent text-ink-secondary hover:text-ink font-medium'
              }`}
            >
              <ClipboardList className="w-3.5 h-3.5 text-brand shrink-0" strokeWidth={1.75} />
              <span>Custom List</span>
            </button>
            <button
              type="button"
              onClick={() => handleNavClick('how-it-works')}
              className={`h-full px-2.5 xl:px-3.5 text-[13.5px] xl:text-[14px] whitespace-nowrap border-b-2 transition-colors ${
                activeTab === 'how-it-works'
                  ? 'border-brand text-ink font-semibold'
                  : 'border-transparent text-ink-secondary hover:text-ink font-medium'
              }`}
            >
              How It Works
            </button>
            <button
              type="button"
              onClick={() => handleNavClick('contact')}
              className={`h-full px-2.5 xl:px-3.5 text-[13.5px] xl:text-[14px] whitespace-nowrap border-b-2 transition-colors ${
                activeTab === 'contact'
                  ? 'border-brand text-ink font-semibold'
                  : 'border-transparent text-ink-secondary hover:text-ink font-medium'
              }`}
            >
              Contact
            </button>
          </nav>

          {/* Right Action Controls (Mobile: Basket + Menu only; Desktop: Search, Account, Basket) */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {/* Desktop Search Toggle */}
            <button
              type="button"
              onClick={() => setShowSearchInput((prev) => !prev)}
              aria-expanded={showSearchInput}
              className={`hidden lg:inline-flex min-h-[40px] min-w-[40px] rounded-control items-center justify-center transition-colors ${
                showSearchInput
                  ? 'bg-subtle text-ink'
                  : 'text-ink-secondary hover:text-ink hover:bg-subtle'
              }`}
              title="Search foodstuffs"
              aria-label="Search foodstuffs"
            >
              {showSearchInput ? (
                <X className="w-[18px] h-[18px]" strokeWidth={1.75} />
              ) : (
                <Search className="w-[18px] h-[18px]" strokeWidth={1.75} />
              )}
            </button>

            {/* Desktop Account / Tracking */}
            <button
              type="button"
              onClick={() => handleNavClick('account')}
              className={`hidden lg:inline-flex items-center gap-2 min-h-[40px] px-2.5 rounded-control transition-colors ${
                activeTab === 'account'
                  ? 'bg-brand text-ink-inverse'
                  : 'text-ink-secondary hover:text-ink hover:bg-subtle'
              }`}
              title={
                firstName
                  ? `Welcome back, ${customerProfile?.name} — My Orders & Lists`
                  : 'My Orders & Market Lists'
              }
              aria-label="My Orders and Lists"
            >
              <span className="relative inline-flex shrink-0">
                <User className="w-[18px] h-[18px]" strokeWidth={1.75} />
                {(pendingQuotationCount > 0 || activeOrdersCount > 0) && (
                  <span
                    className={`absolute -top-0.5 -right-0.5 w-2 h-2 bg-status-warning rounded-full ring-2 ${
                      activeTab === 'account' ? 'ring-brand' : 'ring-canvas'
                    }`}
                    aria-label="Active orders or quotations"
                  />
                )}
              </span>
              {firstName && (
                <span className="hidden xl:inline text-[13px] font-medium max-w-[96px] truncate">
                  {firstName}
                </span>
              )}
            </button>

            {/* Basket Button (Always visible on desktop & mobile, >= 44px on mobile) */}
            <button
              type="button"
              onClick={() => setIsCartOpen(true)}
              aria-label={`Open basket, ${cartCount} items, ₦${cartSubtotal.toLocaleString()}`}
              className="inline-flex items-center gap-2 sm:gap-2.5 min-h-[44px] lg:min-h-[40px] bg-brand hover:bg-brand-hover text-ink-inverse px-3 sm:px-3.5 rounded-control transition-colors active:scale-[0.985] whitespace-nowrap"
            >
              <span className="relative inline-flex items-center shrink-0">
                <ShoppingBag className="w-4 h-4" strokeWidth={1.75} />
                {cartCount > 0 && (
                  <span className="ml-1.5 text-[12px] font-semibold bg-white/15 text-ink-inverse px-1.5 py-0.5 rounded-full leading-none num">
                    {cartCount}
                  </span>
                )}
              </span>
              <span className="hidden sm:inline-flex items-baseline gap-1.5 text-[13px]">
                <span className="text-white/75 font-normal">Basket</span>
                <span className="font-semibold num">₦{cartSubtotal.toLocaleString()}</span>
              </span>
            </button>

            {/* Mobile Menu Button (>= 44px) */}
            <button
              type="button"
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
              className="lg:hidden min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-control text-ink hover:bg-subtle border border-line bg-surface transition-colors shrink-0"
              aria-label="Toggle menu"
              aria-expanded={isMobileMenuOpen}
            >
              {isMobileMenuOpen ? (
                <X className="w-5 h-5" strokeWidth={1.75} />
              ) : (
                <Menu className="w-5 h-5" strokeWidth={1.75} />
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Desktop Drop-down Search Bar (Never shifts or squeezes navigation links) */}
      {showSearchInput && (
        <div className="hidden lg:block border-t border-line bg-surface animate-fade-in">
          <div className="max-w-7xl mx-auto px-6 lg:px-8 py-3">
            <form onSubmit={handleSearchSubmit} className="max-w-xl mx-auto flex items-center gap-2">
              <div className="relative flex-1">
                <Search
                  className="w-4 h-4 text-ink-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  strokeWidth={1.75}
                />
                <input
                  type="text"
                  placeholder="Search foodstuffs..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  autoFocus
                  aria-label="Search foodstuffs"
                  className="w-full pl-10 pr-9 h-10 text-[14px] rounded-control border border-line-strong focus:outline-none focus:border-brand bg-canvas text-ink placeholder:text-ink-muted"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    aria-label="Clear search"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-ink-muted hover:text-ink p-1"
                  >
                    <X className="w-4 h-4" strokeWidth={1.75} />
                  </button>
                )}
              </div>
              <Button type="submit" size="md">
                Search
              </Button>
            </form>
          </div>
        </div>
      )}

      {/* Mobile Drawer Menu (Search, District Picker, Navigation, Contact) */}
      {isMobileMenuOpen && (
        <div className="lg:hidden border-t border-line bg-surface shadow-elevated max-h-[calc(100dvh-100px)] overflow-y-auto animate-fade-in">
          {/* Mobile Search */}
          <div className="px-4 pt-4 pb-3 border-b border-line">
            <form onSubmit={handleSearchSubmit} className="relative flex items-center gap-2">
              <div className="relative flex-1">
                <Search
                  className="w-4 h-4 text-ink-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  strokeWidth={1.75}
                />
                <Input
                  type="text"
                  placeholder="Search foodstuffs..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-10"
                />
              </div>
              <Button type="submit" size="md">
                Search
              </Button>
            </form>
          </div>

          {/* Mobile Abuja Delivery District */}
          <div className="px-4 py-3.5 bg-subtle border-b border-line space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="mobile-district-select"
                className="text-[12px] font-medium text-ink-secondary flex items-center gap-1.5"
              >
                <MapPin className="w-3.5 h-3.5 text-ink-muted" strokeWidth={1.75} />
                <span>Abuja Delivery District</span>
              </label>
              <button
                type="button"
                disabled={isDetectingLocation}
                onClick={() => detectLocationDistrict(false)}
                className="inline-flex items-center gap-1.5 text-[12px] font-medium text-brand hover:text-brand-hover min-h-[36px] px-2 transition-colors disabled:opacity-60"
              >
                {isDetectingLocation ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" strokeWidth={1.75} />
                ) : (
                  <LocateFixed className="w-3.5 h-3.5" strokeWidth={1.75} />
                )}
                <span>{isDetectingLocation ? 'Locating...' : 'Auto-detect'}</span>
              </button>
            </div>
            <Select
              id="mobile-district-select"
              value={selectedDistrict.id}
              onChange={(e) => {
                const found = districts.find((d) => d.id === e.target.value);
                if (found) {
                  setSelectedDistrict(found);
                  confirmSelectedLocation();
                }
              }}
            >
              {districts.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name} ({d.zone} &middot; {d.estimatedHours})
                </option>
              ))}
            </Select>
          </div>

          {/* Navigation Links */}
          <div className="divide-y divide-line px-4">
            {[
              { id: 'home', label: 'Home' },
              { id: 'shop', label: 'Shop Foodstuffs' },
              { id: 'custom-list', label: 'Custom Shopping List', accent: true },
              {
                id: 'account',
                label: 'My Orders & Quotations',
                badge: pendingQuotationCount + activeOrdersCount,
              },
              { id: 'how-it-works', label: 'How It Works' },
              { id: 'contact', label: 'Contact & Support' },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.id)}
                className={`w-full text-left min-h-[48px] py-3 text-[15px] flex items-center justify-between transition-colors ${
                  activeTab === item.id
                    ? 'text-brand font-semibold'
                    : 'text-ink font-medium hover:text-brand'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  {item.accent && (
                    <ClipboardList className="w-4 h-4 text-brand shrink-0" strokeWidth={1.75} />
                  )}
                  <span>{item.label}</span>
                </span>
                <span className="flex items-center gap-2">
                  {item.badge ? (
                    <Badge tone="warning">{item.badge} Active</Badge>
                  ) : null}
                  <ArrowRight className="w-4 h-4 text-ink-muted" strokeWidth={1.75} />
                </span>
              </button>
            ))}
          </div>

          {/* Direct Support Row */}
          <div className="p-4 bg-subtle border-t border-line flex items-center gap-2.5">
            <a
              href={getSupportWhatsAppHref()}
              target="_blank"
              rel="noopener noreferrer"
              className="flex-1 min-h-[44px] bg-brand hover:bg-brand-hover text-ink-inverse text-[13px] font-medium px-3.5 rounded-control inline-flex items-center justify-center gap-2 transition-colors"
            >
              <MessageCircle className="w-4 h-4" strokeWidth={1.75} />
              <span>Chat on WhatsApp</span>
            </a>
            <a
              href={getSupportPhoneHref()}
              className="min-h-[44px] bg-surface hover:bg-canvas text-ink border border-line-strong text-[13px] font-medium px-4 rounded-control inline-flex items-center justify-center gap-2 transition-colors shrink-0"
            >
              <Phone className="w-4 h-4 text-ink-secondary" strokeWidth={1.75} />
              <span>Call Desk</span>
            </a>
          </div>
        </div>
      )}
    </header>
  );
};
