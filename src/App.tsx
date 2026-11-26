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
import { AdminLoginGate } from './components/AdminLoginGate';
import { ProductDetailModal } from './components/ProductDetailModal';
import { CartDrawer } from './components/CartDrawer';
import { CheckoutModal } from './components/CheckoutModal';
import { QuotationReviewModal } from './components/QuotationReviewModal';
import { Toast } from './components/Toast';
import { ErrorBoundary } from './components/ErrorBoundary';

const StorefrontContent: React.FC = () => {
  const { activeTab } = useApp();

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

const AppShell: React.FC = () => {
  const { isAdminRoute, isAdminAuthenticated } = useApp();

  // Dedicated Private Admin Route (/admin or #admin) — never exposed in storefront UI
  if (isAdminRoute) {
    return (
      <div className="min-h-screen flex flex-col bg-[#FAF8F5] text-stone-800 font-sans">
        {isAdminAuthenticated ? <AdminDashboard /> : <AdminLoginGate />}
        <Toast />
      </div>
    );
  }

  // Public Customer Storefront
  return (
    <div className="min-h-screen flex flex-col bg-[#FCFAF6] text-stone-800 font-sans">
      <Header />
      <div className="flex-1">
        <StorefrontContent />
      </div>
      <Footer />

      {/* Customer Slide-overs & Modals */}
      <ProductDetailModal />
      <CartDrawer />
      <CheckoutModal />
      <QuotationReviewModal />
      <Toast />
    </div>
  );
};

export const App: React.FC = () => {
  return (
    <ErrorBoundary>
      <AppProvider>
        <AppShell />
      </AppProvider>
    </ErrorBoundary>
  );
};

export default App;
