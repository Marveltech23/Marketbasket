import React from 'react';
import { useApp } from '../context/AppContext';
import { Card } from './ui';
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
      desc: 'Review exact prices and measures. The price you see is all you pay: delivery is free. For custom lists, we send an itemized quote for your approval first.',
    },
    {
      step: '03',
      title: 'We Shop for You',
      desc: 'Our trained personal shoppers carefully inspect every tuber, grain bag, and leaf for top quality and freshness.',
    },
    {
      step: '04',
      title: 'Delivered to Your Door',
      desc: 'Your foodstuffs are neatly packed into clean, sanitized crates and delivered free to your home or kitchen in Abuja every Wednesday and Saturday.',
    },
  ];

  return (
    <section className="py-16 sm:py-24 bg-surface border-b border-line">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Header (Left-aligned) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 pb-8 mb-10 border-b border-line items-end">
          <div className="lg:col-span-6">
            <p className="text-[13px] font-medium text-ink-muted mb-1.5">How It Works</p>
            <h2 className="text-[24px] sm:text-[28px] font-semibold text-ink tracking-[-0.02em] leading-[1.15]">
              From Shopping List to Kitchen, Effortlessly
            </h2>
          </div>
          <div className="lg:col-span-6">
            <p className="text-[15px] text-ink-secondary max-w-[52ch] lg:ml-auto leading-[1.5]">
              Skip heavy traffic, crowded aisles, and tedious haggling. We make stocking your Abuja kitchen as straightforward as sending a message.
            </p>
          </div>
        </div>

        {/* 4-Column Step Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {steps.map((item) => (
            <Card key={item.step} variant="subtle" className="p-6 flex flex-col justify-between gap-5">
              <span className="text-[14px] font-semibold text-brand num">{item.step}</span>
              <div>
                <h3 className="text-[18px] font-semibold text-ink tracking-[-0.02em] leading-[1.25]">
                  {item.title}
                </h3>
                <p className="text-[14px] text-ink-secondary mt-2 leading-[1.55]">{item.desc}</p>
              </div>
            </Card>
          ))}
        </div>

        {/* Action Bar */}
        <div className="mt-10 pt-6 border-t border-line flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <p className="text-[14px] text-ink-secondary">
            <strong className="font-semibold text-ink">Substitution Guarantee:</strong> If an item doesn&apos;t meet our freshness standard, we contact you first or refund it in full.
          </p>
          <button
            type="button"
            onClick={() => {
              setActiveTab('shop');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="inline-flex items-center gap-1.5 min-h-[40px] text-[14px] font-medium text-brand hover:text-brand-hover transition-colors shrink-0 self-start sm:self-auto group"
          >
            <span>Start Shopping Now</span>
            <ArrowRight
              className="w-4 h-4 transition-transform duration-200 ease-smooth group-hover:translate-x-0.5"
              strokeWidth={1.75}
            />
          </button>
        </div>
      </div>
    </section>
  );
};
