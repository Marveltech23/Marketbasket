import React from 'react';
import {
  ShieldCheck,
  Scale,
  Truck,
  ChefHat,
  SearchCheck,
  Sparkles,
} from 'lucide-react';

export const WhyMarketBasket: React.FC = () => {
  const benefits = [
    {
      title: 'Zero Market Stress',
      desc: 'Skip heavy traffic, scorching sun, crowded aisles, and parking hassles. We handle the entire legwork for you.',
      icon: <Sparkles className="w-4 h-4 text-[#0f3e2e]" />,
    },
    {
      title: 'Transparent Pricing',
      desc: 'Fair, honest daily foodstuff rates with clear itemized breakdowns and zero hidden supermarket inflation.',
      icon: <Scale className="w-4 h-4 text-[#0f3e2e]" />,
    },
    {
      title: 'Flexible Custom Lists',
      desc: 'Need a specific variety of garri, fresh snails, or regional soup leaves? Specify exactly how you like your food.',
      icon: <SearchCheck className="w-4 h-4 text-[#0f3e2e]" />,
    },
    {
      title: 'Inspected Before Dispatch',
      desc: 'Every tuber is tested for firmness, grains are checked clean, and fresh peppers are hand-sorted before packing.',
      icon: <ShieldCheck className="w-4 h-4 text-[#0f3e2e]" />,
    },
    {
      title: 'Abuja-Wide Doorstep Delivery',
      desc: 'From Maitama and Wuse to Gwarinpa, Apo, and Kubwa, our dispatch network coordinates timely drop-offs.',
      icon: <Truck className="w-4 h-4 text-[#0f3e2e]" />,
    },
    {
      title: 'Homes & Commercial Kitchens',
      desc: 'Whether cooking for a family of four or restocking a restaurant kitchen, we handle both retail measures and bulk bags.',
      icon: <ChefHat className="w-4 h-4 text-[#0f3e2e]" />,
    },
  ];

  return (
    <section className="py-16 sm:py-24 bg-[#FCFAF6] border-b border-stone-200/90">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Asymmetric 12-Col Editorial Split (No 6 Identical Cards!) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-start">
          {/* Sticky Left Thesis (4 cols) */}
          <div className="lg:col-span-4 lg:sticky lg:top-28 space-y-4">
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#C85A17]">
              Why MarketBasket
            </p>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-[#0f3e2e] font-display tracking-tight leading-[1.15]">
              The Thoughtful Way to Buy Foodstuffs in Abuja
            </h2>
            <p className="text-sm text-stone-600 leading-relaxed">
              We treat your food shopping with the care of family — honest weights and measures, genuine freshness, and respect for your time.
            </p>
          </div>

          {/* Right Hairline-Divided 2-Col Spec List (8 cols) */}
          <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-x-10 gap-y-0">
            {benefits.map((b, idx) => (
              <div
                key={idx}
                className="py-6 border-t border-stone-200 flex items-start gap-3.5"
              >
                <div className="w-8 h-8 rounded-lg bg-[#EBF4EE] flex items-center justify-center shrink-0 mt-0.5">
                  {b.icon}
                </div>
                <div>
                  <h3 className="font-bold text-sm sm:text-[15px] text-stone-900">
                    {b.title}
                  </h3>
                  <p className="text-xs sm:text-[13px] text-stone-600 mt-1 leading-relaxed">
                    {b.desc}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};
