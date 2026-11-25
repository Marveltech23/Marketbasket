import React from 'react';
import { useApp } from '../context/AppContext';
import { ArrowRight } from 'lucide-react';

export const HowItWorksSection: React.FC = () => {
  const { setActiveTab } = useApp();

  const steps = [
    {
      step: '01',
      title: 'Choose Your Foodstuffs',
      desc: 'Browse our online catalogue of fresh foodstuffs or type out a custom shopping list with your preferred varieties and quantities.',
    },
    {
      step: '02',
      title: 'Confirm Your Order',
      desc: 'Review exact prices, measures, and transparent Abuja delivery fees. For custom lists, we send an itemized quote for your approval first.',
    },
    {
      step: '03',
      title: 'We Shop for You',
      desc: 'Our trained personal shoppers carefully inspect every tuber, grain bag, and leaf for top quality and freshness.',
    },
    {
      step: '04',
      title: 'Delivered to Your Door',
      desc: 'Your foodstuffs are neatly packed into clean, sanitized crates and dispatched straight to your home or kitchen in Abuja.',
    },
  ];

  return (
    <section className="py-16 sm:py-24 bg-white border-b border-stone-200/90">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Asymmetric Header */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 pb-10 mb-10 border-b border-stone-200 items-end">
          <div className="lg:col-span-6">
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#C85A17] mb-1.5">
              How It Works
            </p>
            <h2 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold text-[#0f3e2e] font-display tracking-tight">
              From Shopping List to Kitchen, Effortlessly
            </h2>
          </div>
          <div className="lg:col-span-6 lg:text-right">
            <p className="text-sm text-stone-600 max-w-md lg:ml-auto leading-relaxed">
              Skip heavy traffic, crowded aisles, and tedious haggling. We make stocking your Abuja kitchen as straightforward as sending a message.
            </p>
          </div>
        </div>

        {/* Hairline-Ruled Horizontal 4-Step Editorial Strip (no repetitive card boxes) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8 lg:gap-0 lg:divide-x lg:divide-stone-200">
          {steps.map((item, index) => (
            <div
              key={item.step}
              className={`${index > 0 ? 'lg:pl-8' : ''} ${index < 3 ? 'lg:pr-8' : ''} pt-2 sm:pt-0 space-y-3`}
            >
              <span className="block text-3xl sm:text-4xl font-extrabold text-[#0f3e2e]/20 font-display num">
                {item.step}
              </span>
              <h3 className="text-base font-bold text-stone-900">
                {item.title}
              </h3>
              <p className="text-xs sm:text-[13px] text-stone-600 leading-relaxed">
                {item.desc}
              </p>
            </div>
          ))}
        </div>

        {/* Clean Action Bar */}
        <div className="mt-12 pt-8 border-t border-stone-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <p className="text-xs text-stone-500">
            <strong className="text-stone-900">Substitution Guarantee:</strong> If an item doesn&apos;t meet our freshness standard, we contact you first or refund it in full.
          </p>
          <button
            onClick={() => {
              setActiveTab('shop');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="inline-flex items-center gap-2 text-xs font-bold text-[#0f3e2e] hover:text-[#E67E22] transition-colors shrink-0 group"
          >
            <span>Start Shopping Now</span>
            <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
          </button>
        </div>
      </div>
    </section>
  );
};
