import React, { Suspense, lazy } from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { Header } from './components/Header';
import { Footer } from './components/Footer';
import { Hero } from './components/Hero';
import { CategorySection } from './components/CategorySection';
import { PopularProducts } from './components/PopularProducts';
import { CustomListBanner } from './components/CustomListBanner';
import { HowItWorksSection } from './components/HowItWorksSection';
import { WhyFoodBasket } from './components/WhyFoodBasket';
import { TestimonialsSection } from './components/TestimonialsSection';
import { ShopPage } from './components/ShopPage';
import { CustomShoppingListPage } from './components/CustomShoppingListPage';
import { AccountPage } from './components/AccountPage';
import { ContactPage } from './components/ContactPage';
import { LegalPage } from './components/LegalPage';
import { ProductDetailModal } from './components/ProductDetailModal';
import { CartDrawer } from './components/CartDrawer';
import { CheckoutModal } from './components/CheckoutModal';
import { QuotationReviewModal } from './components/QuotationReviewModal';
import { OrderPaymentModal } from './components/OrderPaymentModal';
import { MobileBottomNav } from './components/MobileBottomNav';
import { Toast } from './components/Toast';
import { ErrorBoundary } from './components/ErrorBoundary';

// Code-split private Operations Desk so storefront customers never download the Admin bundle on mobile
const AdminDashboard = lazy(() =>
  import('./components/AdminDashboard').then((m) => ({ default: m.AdminDashboard }))
);
const AdminLoginGate = lazy(() =>
  import('./components/AdminLoginGate').then((m) => ({ default: m.AdminLoginGate }))
);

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
          <WhyFoodBasket />
        </div>
      );
    case 'contact':
      return <ContactPage />;
    case 'privacy':
      return <LegalPage mode="privacy" />;
    case 'terms':
      return <LegalPage mode="terms" />;
    case 'home':
    default:
      return (
        <main>
          <Hero />
          <CategorySection />
          <PopularProducts />
          <CustomListBanner />
          <HowItWorksSection />
          <WhyFoodBasket />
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
      <div className="min-h-screen flex flex-col bg-canvas text-ink font-sans">
        <Suspense
          fallback={
            <div className="min-h-screen flex items-center justify-center bg-brand text-ink-inverse text-[14px] font-medium">
              Loading Food Basket Operations Desk...
            </div>
          }
        >
          {isAdminAuthenticated ? <AdminDashboard /> : <AdminLoginGate />}
        </Suspense>
        <Toast />
      </div>
    );
  }

  // Public Customer Storefront
  return (
    <div className="min-h-screen flex flex-col bg-canvas text-ink font-sans pb-[68px] lg:pb-0 overflow-x-clip max-w-full">
      <Header />
      <div className="flex-1">
        <StorefrontContent />
      </div>
      <Footer />

      {/* Mobile Bottom Navigation & Floating Basket */}
      <MobileBottomNav />

      {/* Customer Slide-overs & Modals */}
      <ProductDetailModal />
      <CartDrawer />
      <CheckoutModal />
      <QuotationReviewModal />
      <OrderPaymentModal />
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
