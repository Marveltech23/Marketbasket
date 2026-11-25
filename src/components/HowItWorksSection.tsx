import React from 'react';
import { useApp } from '../context/AppContext';
import { 
  ShoppingBag, 
  CheckCircle2, 
  Store, 
  Truck, 
  ClipboardCheck, 
  ArrowRight,
  ShieldAlert
} from 'lucide-react';

export const HowItWorksSection: React.FC = () => {
  const { setActiveTab } = useApp();

  const steps = [
    {
      step: '01',
      title: 'Choose Your Foodstuffs',
      desc: 'Browse our online catalogue of fresh foodstuffs or type out a custom market list with your preferred varieties and quantities.',
      icon: <ShoppingBag className="w-6 h-6 text-[#0f3e2e]" />,
      badge: 'Flexible Ordering',
    },
    {
      step: '02',
      title: 'Confirm Your Order',
      desc: 'Review exact prices, quantities, and transparent Abuja delivery fees. For custom lists, we issue an itemized quotation for your review.',
      icon: <CheckCircle2 className="w-6 h-6 text-[#0f3e2e]" />,
      badge: 'Price Approval First',
    },
    {
      step: '03',
      title: 'We Shop for You',
      desc: 'Our trained shoppers head into Utako, Wuse, or Dutse markets to inspect every tuber, bag, and leaf for quality and freshness.',
      icon: <Store className="w-6 h-6 text-[#0f3e2e]" />,
      badge: 'Hand-Inspected',
    },
    {
      step: '04',
      title: 'Get It Delivered',
      desc: 'Your groceries are neatly packed into sanitized crates and dispatched straight to your home or restaurant kitchen in Abuja.',
      icon: <Truck className="w-6 h-6 text-[#0f3e2e]" />,
      badge: 'Doorstep Dispatch',
    },
  ];

  return (
    <section className="py-16 sm:py-24 bg-white border-b border-stone-200/70">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* Section Heading */}
        <div className="text-center max-w-3xl mx-auto mb-16">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 text-emerald-800 text-xs font-bold uppercase tracking-wider mb-3">
            <ClipboardCheck className="w-3.5 h-3.5 text-[#E67E22]" />
            <span>Stress-Free Grocery Process</span>
          </span>
          <h2 className="text-3xl sm:text-4xl font-black text-[#0f3e2e] font-display tracking-tight">
            How MarketBasket Works
          </h2>
          <p className="text-stone-600 text-sm sm:text-base mt-2 leading-relaxed">
            Skip the heavy traffic, wet muddy aisles, and tedious price bargaining. We make buying food in Abuja as effortless as sending a message.
          </p>
        </div>

        {/* 4 Steps Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8 relative">
          {steps.map((item, index) => (
            <div
              key={index}
              className="relative bg-[#FCFAF6] rounded-2xl p-6 border border-stone-200/80 hover:border-emerald-300 shadow-xs hover:shadow-card transition-all duration-300 flex flex-col justify-between"
            >
              <div>
                {/* Step Number & Icon */}
                <div className="flex items-center justify-between mb-4">
                  <div className="w-12 h-12 rounded-xl bg-white border border-stone-200 shadow-xs flex items-center justify-center">
                    {item.icon}
                  </div>
                  <span className="text-3xl font-black text-stone-200 font-display">
                    {item.step}
                  </span>
                </div>

                <span className="inline-block text-[10px] font-bold uppercase tracking-wider text-[#E67E22] bg-amber-50 px-2 py-0.5 rounded mb-2">
                  {item.badge}
                </span>

                <h3 className="text-base font-bold text-stone-900 mb-2">
                  {item.title}
                </h3>

                <p className="text-xs text-stone-600 leading-relaxed">
                  {item.desc}
                </p>
              </div>

              {/* Progress Line Connector on desktop */}
              {index < 3 && (
                <div className="hidden lg:block absolute -right-4 top-1/2 -translate-y-1/2 z-10">
                  <ArrowRight className="w-4 h-4 text-stone-300" />
                </div>
              )}
            </div>
          ))}
        </div>

        {/* Custom List Workflow Callout Box */}
        <div className="mt-12 bg-[#F6F2E9] rounded-2xl p-6 sm:p-8 border border-amber-200/80 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-xl bg-[#E67E22] text-white flex items-center justify-center shrink-0 shadow-md">
              <ClipboardCheck className="w-6 h-6" />
            </div>
            <div>
              <h4 className="text-base font-bold text-stone-900">
                Important Rule for Custom Shopping Lists
              </h4>
              <p className="text-xs sm:text-sm text-stone-600 mt-1 leading-relaxed max-w-2xl">
                Unlike pre-catalogued items, custom lists are not charged automatically upon submission. Our team first visits the market, prepares a verified itemized quotation with expiry, and only moves into shopping after you review and approve it.
              </p>
            </div>
          </div>

          <button
            onClick={() => {
              setActiveTab('custom-list');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="shrink-0 bg-[#0f3e2e] hover:bg-[#16533f] text-white font-bold text-xs px-5 py-3 rounded-xl transition-all shadow-sm"
          >
            Try Custom List Now →
          </button>
        </div>

      </div>
    </section>
  );
};
