import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { 
  ShoppingBag, 
  MapPin, 
  Search, 
  User, 
  Menu, 
  X, 
  ClipboardList, 
  ShieldCheck, 
  ArrowRight,
  ChevronDown,
  Sparkles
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
    isAdminMode,
    setIsAdminMode,
    searchQuery,
    setSearchQuery,
    customRequests,
    orders
  } = useApp();

  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isDistrictPickerOpen, setIsDistrictPickerOpen] = useState(false);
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
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-stone-200/80 shadow-xs">
      {/* Top Banner Notice */}
      <div className="bg-[#0f3e2e] text-[#e8f5ed] text-xs py-1.5 px-4">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 font-medium">
            <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold bg-[#E67E22] text-white tracking-wider">
              MARKET RUNS ACTIVE
            </span>
            <span>Abuja’s Dedicated Foodstuff Sourcing & Delivery Service • Sourced fresh from Utako, Wuse & Dei-Dei Markets</span>
          </div>

          <div className="flex items-center gap-4 text-xs">
            <button 
              onClick={() => setIsAdminMode(!isAdminMode)}
              className={`flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold transition-all shadow-sm ${
                isAdminMode 
                  ? 'bg-amber-400 text-stone-900 ring-2 ring-white/50' 
                  : 'bg-amber-400 hover:bg-amber-300 text-stone-900 font-extrabold'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-950" />
              <span>{isAdminMode ? '✕ Return to Storefront' : '🛡️ Open Admin Portal'}</span>
            </button>
            <span className="hidden sm:inline text-emerald-300/60">•</span>
            <span className="hidden sm:inline text-emerald-200/90">
              Hotline: +234 803 821 0044
            </span>
          </div>
        </div>
      </div>

      {/* Main Header Bar */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-20 gap-4">
          
          {/* Brand Logo & Tagline */}
          <div className="flex items-center gap-3">
            <button 
              onClick={() => handleNavClick('home')}
              className="flex items-center gap-3 text-left group"
            >
              <div className="w-11 h-11 rounded-xl bg-[#0f3e2e] flex items-center justify-center text-white shadow-md group-hover:bg-[#16533f] transition-colors">
                <ShoppingBag className="w-6 h-6 text-emerald-300" />
              </div>
              <div>
                <div className="flex items-center gap-1.5">
                  <span className="text-xl sm:text-2xl font-black tracking-tight text-[#0f3e2e] font-display">
                    MarketBasket
                  </span>
                  <span className="hidden md:inline-block px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider bg-emerald-100 text-[#0f3e2e] rounded">
                    Abuja
                  </span>
                </div>
                <p className="text-[11px] font-medium text-stone-500 italic tracking-tight -mt-0.5">
                  Your Market, Delivered.
                </p>
              </div>
            </button>

            {/* Location Selector Pill */}
            <div className="relative hidden lg:block ml-4">
              <button
                onClick={() => setIsDistrictPickerOpen(!isDistrictPickerOpen)}
                className="flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-medium bg-[#F7F4EC] hover:bg-[#EFE8DA] text-stone-700 border border-stone-200/70 transition-all"
                title="Change Abuja delivery district"
              >
                <MapPin className="w-3.5 h-3.5 text-[#E67E22]" />
                <span className="text-stone-500">Delivering to:</span>
                <span className="font-semibold text-stone-900">{selectedDistrict.name}</span>
                <ChevronDown className="w-3.5 h-3.5 text-stone-400" />
              </button>

              {/* District Picker Dropdown */}
              {isDistrictPickerOpen && (
                <div className="absolute left-0 mt-2 w-72 bg-white rounded-xl shadow-xl border border-stone-200 p-2 z-50 animate-fade-in">
                  <div className="px-3 py-2 border-b border-stone-100 mb-1">
                    <p className="text-xs font-bold text-stone-900">Select Your Abuja District</p>
                    <p className="text-[11px] text-stone-500">Delivery fees vary accurately by zone</p>
                  </div>
                  <div className="max-h-60 overflow-y-auto space-y-1 py-1">
                    {districts.map(d => (
                      <button
                        key={d.id}
                        onClick={() => {
                          setSelectedDistrict(d);
                          setIsDistrictPickerOpen(false);
                        }}
                        className={`w-full text-left px-3 py-2 rounded-lg text-xs flex items-center justify-between transition-colors ${
                          selectedDistrict.id === d.id
                            ? 'bg-[#0f3e2e] text-white font-semibold'
                            : 'hover:bg-stone-100 text-stone-700'
                        }`}
                      >
                        <div>
                          <p>{d.name}</p>
                          <p className={`text-[10px] ${selectedDistrict.id === d.id ? 'text-emerald-200' : 'text-stone-400'}`}>
                            {d.zone} • {d.estimatedHours}
                          </p>
                        </div>
                        <span className="text-xs font-bold">₦{d.deliveryFee.toLocaleString()}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Desktop Navigation Links */}
          <nav className="hidden lg:flex items-center gap-0.5 xl:gap-1.5">
            <button
              onClick={() => handleNavClick('home')}
              className={`px-2.5 xl:px-3 py-1.5 xl:py-2 rounded-lg text-xs xl:text-sm font-medium transition-colors ${
                activeTab === 'home' 
                  ? 'text-[#0f3e2e] font-bold bg-[#EBF4EE]' 
                  : 'text-stone-600 hover:text-stone-900 hover:bg-stone-50'
              }`}
            >
              Home
            </button>
            <button
              onClick={() => handleNavClick('shop')}
              className={`px-2.5 xl:px-3 py-1.5 xl:py-2 rounded-lg text-xs xl:text-sm font-medium transition-colors ${
                activeTab === 'shop' 
                  ? 'text-[#0f3e2e] font-bold bg-[#EBF4EE]' 
                  : 'text-stone-600 hover:text-stone-900 hover:bg-stone-50'
              }`}
            >
              Shop Foodstuffs
            </button>
            <button
              onClick={() => {
                handleNavClick('home');
                setTimeout(() => {
                  const el = document.getElementById('categories-section');
                  el?.scrollIntoView({ behavior: 'smooth' });
                }, 100);
              }}
              className="px-2.5 xl:px-3 py-1.5 xl:py-2 rounded-lg text-xs xl:text-sm font-medium text-stone-600 hover:text-stone-900 hover:bg-stone-50 transition-colors"
            >
              Categories
            </button>
            <button
              onClick={() => handleNavClick('custom-list')}
              className={`relative px-2.5 xl:px-3.5 py-1.5 xl:py-2 rounded-lg text-xs xl:text-sm font-medium flex items-center gap-1.5 transition-all ${
                activeTab === 'custom-list'
                  ? 'text-[#0f3e2e] font-bold bg-[#EBF4EE] ring-1 ring-emerald-200'
                  : 'text-stone-700 hover:text-[#0f3e2e] hover:bg-stone-50'
              }`}
            >
              <ClipboardList className="w-4 h-4 text-[#E67E22]" />
              <span>Custom List</span>
              <span className="hidden xl:inline-block text-[10px] font-bold uppercase tracking-wider bg-amber-100 text-amber-800 px-1.5 py-0.5 rounded-full">
                Market Run
              </span>
            </button>
            <button
              onClick={() => handleNavClick('how-it-works')}
              className={`px-2.5 xl:px-3 py-1.5 xl:py-2 rounded-lg text-xs xl:text-sm font-medium transition-colors ${
                activeTab === 'how-it-works' 
                  ? 'text-[#0f3e2e] font-bold bg-[#EBF4EE]' 
                  : 'text-stone-600 hover:text-stone-900 hover:bg-stone-50'
              }`}
            >
              How It Works
            </button>
            <button
              onClick={() => handleNavClick('contact')}
              className={`px-2.5 xl:px-3 py-1.5 xl:py-2 rounded-lg text-xs xl:text-sm font-medium transition-colors ${
                activeTab === 'contact' 
                  ? 'text-[#0f3e2e] font-bold bg-[#EBF4EE]' 
                  : 'text-stone-600 hover:text-stone-900 hover:bg-stone-50'
              }`}
            >
              Contact
            </button>
            <button
              onClick={() => {
                setIsAdminMode(true);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="ml-1 px-2.5 xl:px-3 py-1.5 rounded-xl text-xs font-bold text-amber-950 bg-amber-100 hover:bg-amber-200 border border-amber-300 transition-all flex items-center gap-1.5 shadow-xs"
              title="Open Staff Operations Portal"
            >
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-800" />
              <span>Admin</span>
              <span className="text-[9px] uppercase px-1 py-0.2 bg-amber-400 text-stone-950 rounded font-black">
                Staff
              </span>
            </button>
          </nav>
            >
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-800" />
              <span>Admin Desk</span>
              <span className="text-[9px] uppercase px-1 py-0.2 bg-amber-400 text-stone-950 rounded font-black">
                Staff
              </span>
            </button>
          </nav>

          {/* Right Header Controls */}
          <div className="flex items-center gap-2 sm:gap-3">
            {/* Search Bar or Search Button */}
            {showSearchInput ? (
              <form onSubmit={handleSearchSubmit} className="relative flex items-center">
                <input
                  type="text"
                  placeholder="Search yam, garri, peppers..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  autoFocus
                  className="w-48 sm:w-64 pl-9 pr-8 py-2 text-xs rounded-full border border-stone-300 focus:outline-none focus:ring-2 focus:ring-[#0f3e2e] focus:border-transparent bg-stone-50"
                />
                <Search className="w-4 h-4 text-stone-400 absolute left-3" />
                <button 
                  type="button" 
                  onClick={() => setShowSearchInput(false)}
                  className="absolute right-2 text-stone-400 hover:text-stone-600"
                >
                  <X className="w-4 h-4" />
                </button>
              </form>
            ) : (
              <button
                onClick={() => setShowSearchInput(true)}
                className="p-2.5 rounded-full text-stone-600 hover:text-stone-900 hover:bg-stone-100 transition-colors"
                title="Search foodstuffs"
              >
                <Search className="w-5 h-5" />
              </button>
            )}

            {/* Account / Tracking Button */}
            <button
              onClick={() => handleNavClick('account')}
              className={`relative p-2.5 rounded-full transition-colors ${
                activeTab === 'account' 
                  ? 'bg-[#0f3e2e] text-white' 
                  : 'text-stone-600 hover:text-stone-900 hover:bg-stone-100'
              }`}
              title="Customer Account & Order Tracking"
            >
              <User className="w-5 h-5" />
              {(pendingQuotationCount > 0 || activeOrdersCount > 0) && (
                <span className="absolute top-1 right-1 w-2.5 h-2.5 bg-[#E67E22] rounded-full ring-2 ring-white animate-pulse" />
              )}
            </button>

            {/* Cart Trigger Button */}
            <button
              onClick={() => setIsCartOpen(true)}
              className="flex items-center gap-2.5 bg-[#0f3e2e] hover:bg-[#16533f] text-white px-3.5 sm:px-4 py-2.5 rounded-full shadow-sm hover:shadow-md transition-all active:scale-95 group"
            >
              <div className="relative">
                <ShoppingBag className="w-5 h-5 text-emerald-300" />
                {cartCount > 0 && (
                  <span className="absolute -top-2 -right-2 bg-[#E67E22] text-white font-bold text-[10px] w-5 h-5 rounded-full flex items-center justify-center ring-2 ring-[#0f3e2e]">
                    {cartCount}
                  </span>
                )}
              </div>
              <div className="hidden sm:block text-left pr-1">
                <p className="text-[10px] font-semibold text-emerald-200 uppercase tracking-wider leading-none">Basket</p>
                <p className="text-xs font-bold leading-tight mt-0.5">
                  ₦{cartSubtotal.toLocaleString()}
                </p>
              </div>
            </button>

            {/* Mobile Hamburger Menu */}
            <button
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
              className="lg:hidden p-2.5 rounded-xl text-stone-600 hover:text-stone-900 hover:bg-stone-100 transition-colors"
              aria-label="Toggle menu"
            >
              {isMobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Drawer Menu */}
      {isMobileMenuOpen && (
        <div className="lg:hidden border-t border-stone-200 bg-white shadow-xl animate-fade-in">
          {/* Mobile District Selector */}
          <div className="p-4 bg-[#F8F5EE] border-b border-stone-200">
            <label className="text-xs font-semibold text-stone-700 block mb-1">
              Select Abuja Delivery District:
            </label>
            <select
              value={selectedDistrict.id}
              onChange={(e) => {
                const found = districts.find(d => d.id === e.target.value);
                if (found) setSelectedDistrict(found);
              }}
              className="w-full bg-white border border-stone-300 rounded-lg p-2.5 text-xs font-medium text-stone-800 focus:ring-2 focus:ring-[#0f3e2e]"
            >
              {districts.map(d => (
                <option key={d.id} value={d.id}>
                  {d.name} ({d.zone}) — ₦{d.deliveryFee.toLocaleString()}
                </option>
              ))}
            </select>
          </div>

          <div className="p-4 space-y-2">
            <button
              onClick={() => handleNavClick('home')}
              className={`w-full text-left px-4 py-3 rounded-xl text-sm font-semibold flex items-center justify-between ${
                activeTab === 'home' ? 'bg-[#0f3e2e] text-white' : 'text-stone-700 hover:bg-stone-50'
              }`}
            >
              <span>Home</span>
              <ArrowRight className="w-4 h-4 opacity-70" />
            </button>
            <button
              onClick={() => handleNavClick('shop')}
              className={`w-full text-left px-4 py-3 rounded-xl text-sm font-semibold flex items-center justify-between ${
                activeTab === 'shop' ? 'bg-[#0f3e2e] text-white' : 'text-stone-700 hover:bg-stone-50'
              }`}
            >
              <span>Shop Foodstuffs</span>
              <ArrowRight className="w-4 h-4 opacity-70" />
            </button>
            <button
              onClick={() => handleNavClick('custom-list')}
              className={`w-full text-left px-4 py-3 rounded-xl text-sm font-semibold flex items-center justify-between ${
                activeTab === 'custom-list' ? 'bg-[#0f3e2e] text-white' : 'bg-amber-50/80 text-amber-900 border border-amber-200/50'
              }`}
            >
              <div className="flex items-center gap-2">
                <ClipboardList className="w-4 h-4 text-[#E67E22]" />
                <span>Custom Shopping List</span>
              </div>
              <span className="text-[10px] font-bold bg-[#E67E22] text-white px-2 py-0.5 rounded-full">
                Market Run
              </span>
            </button>
            <button
              onClick={() => handleNavClick('account')}
              className={`w-full text-left px-4 py-3 rounded-xl text-sm font-semibold flex items-center justify-between ${
                activeTab === 'account' ? 'bg-[#0f3e2e] text-white' : 'text-stone-700 hover:bg-stone-50'
              }`}
            >
              <div className="flex items-center gap-2">
                <User className="w-4 h-4" />
                <span>My Orders & Quotations</span>
              </div>
              {(pendingQuotationCount > 0 || activeOrdersCount > 0) && (
                <span className="text-[10px] font-bold bg-[#E67E22] text-white px-2 py-0.5 rounded-full">
                  {pendingQuotationCount + activeOrdersCount} Active
                </span>
              )}
            </button>
            <button
              onClick={() => handleNavClick('how-it-works')}
              className={`w-full text-left px-4 py-3 rounded-xl text-sm font-semibold flex items-center justify-between ${
                activeTab === 'how-it-works' ? 'bg-[#0f3e2e] text-white' : 'text-stone-700 hover:bg-stone-50'
              }`}
            >
              <span>How It Works</span>
              <ArrowRight className="w-4 h-4 opacity-70" />
            </button>
            <button
              onClick={() => handleNavClick('contact')}
              className={`w-full text-left px-4 py-3 rounded-xl text-sm font-semibold flex items-center justify-between ${
                activeTab === 'contact' ? 'bg-[#0f3e2e] text-white' : 'text-stone-700 hover:bg-stone-50'
              }`}
            >
              <span>Contact & Support</span>
              <ArrowRight className="w-4 h-4 opacity-70" />
            </button>

            {/* Staff Mode Switcher in Mobile Drawer */}
            <div className="pt-4 border-t border-stone-200 mt-2">
              <button
                onClick={() => {
                  setIsAdminMode(!isAdminMode);
                  setIsMobileMenuOpen(false);
                }}
                className={`w-full py-3 px-4 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition-all ${
                  isAdminMode 
                    ? 'bg-amber-400 text-stone-900 shadow-sm' 
                    : 'bg-stone-100 text-stone-700 hover:bg-stone-200'
                }`}
              >
                <ShieldCheck className="w-4 h-4 text-emerald-800" />
                <span>{isAdminMode ? 'Exit Staff Portal' : 'Switch to Staff & Admin Dashboard'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </header>
  );
};
