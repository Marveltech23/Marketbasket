import React from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { Header } from './components/Header';
import { Footer } from './components/Footer';
import { Hero } from './components/Hero';
import { CategorySection } from './components/CategorySection';
import { PopularProducts } from './components/PopularProducts';
import { CustomListBanner } from './components/CustomListBanner';
import { HowItWorksSection } from './components/HowItWorksSection';
import { WhyMarketBasket } from './components/WhyMarketBasket';
import { TestimonialsSection } from './components/TestimonialsSection';
import { ShopPage } from './components/ShopPage';
import { CustomShoppingListPage } from './components/CustomShoppingListPage';
import { AccountPage } from './components/AccountPage';
import { ContactPage } from './components/ContactPage';
import { AdminDashboard } from './components/AdminDashboard';
import { ProductDetailModal } from './components/ProductDetailModal';
import { CartDrawer } from './components/CartDrawer';
import { CheckoutModal } from './components/CheckoutModal';
import { QuotationReviewModal } from './components/QuotationReviewModal';
import { Toast } from './components/Toast';

const MainContent: React.FC = () => {
  const { activeTab, isAdminMode } = useApp();

  if (isAdminMode) {
    return <AdminDashboard />;
  }

  switch (activeTab) {
    case 'shop':
      return <ShopPage />;
    case 'custom-list':
      return <CustomShoppingListPage />;
    case 'account':
      return <AccountPage />;
    case 'how-it-works':
      return (
        <div className="py-6">
          <HowItWorksSection />
          <WhyMarketBasket />
        </div>
      );
    case 'contact':
      return <ContactPage />;
    case 'home':
    default:
      return (
        <main>
          <Hero />
          <CategorySection />
          <PopularProducts />
          <CustomListBanner />
          <HowItWorksSection />
          <WhyMarketBasket />
          <TestimonialsSection />
        </main>
      );
  }
};

const FloatingModeSwitcher: React.FC = () => {
  const { isAdminMode, setIsAdminMode } = useApp();

  return (
    <div className="fixed bottom-6 left-6 z-40">
      <button
        onClick={() => {
          setIsAdminMode(!isAdminMode);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        className={`px-4 py-2.5 rounded-full text-xs font-bold shadow-2xl border flex items-center gap-2.5 transition-all transform hover:scale-105 active:scale-95 ${
          isAdminMode
            ? 'bg-amber-400 text-stone-950 border-amber-500 ring-4 ring-amber-400/30'
            : 'bg-[#0f3e2e] text-emerald-100 border-emerald-700 hover:bg-[#16533f] ring-4 ring-emerald-950/20'
        }`}
        title="Toggle between Storefront and Staff Operations Desk"
      >
        <span className={`w-2 h-2 rounded-full ${isAdminMode ? 'bg-stone-950' : 'bg-emerald-400 animate-ping'}`} />
        <span>{isAdminMode ? '✕ Return to Storefront' : '🛡️ Admin Operations Desk'}</span>
      </button>
    </div>
  );
};

export const App: React.FC = () => {
  return (
    <AppProvider>
      <div className="min-h-screen flex flex-col bg-[#FCFAF6] text-stone-800 font-sans">
        <Header />
        <div className="flex-1">
          <MainContent />
        </div>
        <Footer />

        {/* Persistent Floating Mode Switcher */}
        <FloatingModeSwitcher />

        {/* Global Slide-overs & Modals */}
        <ProductDetailModal />
        <CartDrawer />
        <CheckoutModal />
        <QuotationReviewModal />
        <Toast />
      </div>
    </AppProvider>
  );
};

export default App;
