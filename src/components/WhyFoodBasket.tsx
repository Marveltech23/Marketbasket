import React from 'react';
import { Card } from './ui';
import {
  ShieldCheck,
  Scale,
  Truck,
  ChefHat,
  SearchCheck,
  Clock,
} from 'lucide-react';

export const WhyFoodBasket: React.FC = () => {
  const benefits = [
    {
      title: 'Zero Market Stress',
      desc: 'Skip heavy traffic, scorching sun, crowded aisles, and parking hassles. We handle the entire legwork for you.',
      icon: Clock,
      span: 'lg:col-span-7',
    },
    {
      title: 'Transparent Pricing',
      desc: 'Fair, honest daily foodstuff rates with clear itemized breakdowns and zero hidden supermarket inflation.',
      icon: Scale,
      span: 'lg:col-span-5',
    },
    {
      title: 'Flexible Custom Lists',
      desc: 'Need a specific variety of garri, fresh snails, or regional soup leaves? Specify exactly how you like your food.',
      icon: SearchCheck,
      span: 'lg:col-span-4',
    },
    {
      title: 'Inspected Before Dispatch',
      desc: 'Every tuber is tested for firmness, grains are checked clean, and fresh peppers are hand-sorted before packing.',
      icon: ShieldCheck,
      span: 'lg:col-span-4',
    },
    {
      title: 'Abuja-Wide Doorstep Delivery',
      desc: 'From Maitama and Wuse to Gwarinpa, Apo, and Kubwa, our dispatch network coordinates timely drop-offs.',
      icon: Truck,
      span: 'lg:col-span-4',
    },
    {
      title: 'Homes & Commercial Kitchens',
      desc: 'Whether cooking for a family of four or restocking a restaurant kitchen, we handle both retail measures and bulk bags.',
      icon: ChefHat,
      span: 'lg:col-span-12',
    },
  ];

  return (
    <section className="py-16 sm:py-24 bg-canvas border-b border-line">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <div className="max-w-2xl mb-10 sm:mb-12">
          <p className="text-[13px] font-medium text-ink-muted mb-1.5">Why Food Basket</p>
          <h2 className="text-[24px] sm:text-[28px] font-semibold text-ink tracking-[-0.02em] leading-[1.15]">
            The Thoughtful Way to Buy Foodstuffs in Abuja
          </h2>
          <p className="text-[15px] text-ink-secondary mt-2.5 leading-[1.55] max-w-[56ch]">
            We treat your food shopping with the care of family — honest weights and measures, genuine freshness, and respect for your time.
          </p>
        </div>

        {/* Asymmetrical Bento Feature Grid (Collapses to 1-col on mobile) */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-5">
          {benefits.map((b) => {
            const Icon = b.icon;
            return (
              <Card
                key={b.title}
                variant="bento"
                className={`p-6 sm:p-7 flex flex-col justify-between gap-5 ${b.span}`}
              >
                <div className="w-10 h-10 rounded-control bg-brand-soft border border-brand-border flex items-center justify-center text-brand shrink-0">
                  <Icon className="w-5 h-5" strokeWidth={1.75} />
                </div>
                <div>
                  <h3 className="text-[18px] font-semibold text-ink tracking-[-0.02em] leading-[1.25]">
                    {b.title}
                  </h3>
                  <p className="text-[14px] text-ink-secondary mt-2 leading-[1.55] max-w-[62ch]">
                    {b.desc}
                  </p>
                </div>
              </Card>
            );
          })}
        </div>
      </div>
    </section>
  );
};
