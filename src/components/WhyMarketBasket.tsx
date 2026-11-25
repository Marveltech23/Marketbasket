import React from 'react';
import { 
  Sparkles, 
  ShieldCheck, 
  Scale, 
  CheckCircle2, 
  Truck, 
  ChefHat, 
  HeartHandshake,
  SearchCheck
} from 'lucide-react';

export const WhyMarketBasket: React.FC = () => {
  const benefits = [
    {
      title: 'Convenient Market Shopping',
      desc: 'Skip the heavy traffic along Utako, scorching sun, wet muddy market alleys, and parking hassles. We handle the entire legwork for you.',
      icon: <Sparkles className="w-5 h-5 text-emerald-700" />,
    },
    {
      title: 'Transparent Pricing',
      desc: 'We price our items against real wholesale market benchmarks. You get itemized breakdowns without hidden supermarket inflation.',
      icon: <Scale className="w-5 h-5 text-emerald-700" />,
    },
    {
      title: 'Flexible Shopping Lists',
      desc: 'Need a specific variety of Ijebu garri, live forest snails, or special soup leaves? Our custom list feature lets you specify exactly how you like your food.',
      icon: <SearchCheck className="w-5 h-5 text-emerald-700" />,
    },
    {
      title: 'Quality Checks Before Dispatch',
      desc: 'Our trained shoppers do not simply pick what is in front of them. Every tuber is tested for firmness, grains are checked for weevils, and peppers are sorted.',
      icon: <ShieldCheck className="w-5 h-5 text-emerald-700" />,
    },
    {
      title: 'Doorstep Delivery Across Abuja',
      desc: 'From Maitama and Wuse to Gwarinpa, Apo, and Kubwa, our dispatch network coordinates timely drop-offs directly to your kitchen.',
      icon: <Truck className="w-5 h-5 text-emerald-700" />,
    },
    {
      title: 'Built for Households & Food Businesses',
      desc: 'Whether you are cooking for a family of four or restocking a bustling restaurant kitchen, we accommodate retail measures and wholesale bags alike.',
      icon: <ChefHat className="w-5 h-5 text-emerald-700" />,
    },
  ];

  return (
    <section className="py-16 sm:py-20 bg-[#FCFAF6]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* Header */}
        <div className="text-center max-w-2xl mx-auto mb-14">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 text-emerald-800 text-xs font-bold uppercase tracking-wider mb-2">
            <HeartHandshake className="w-3.5 h-3.5 text-[#E67E22]" />
            <span>Why Choose MarketBasket</span>
          </span>
          <h2 className="text-3xl font-black text-[#0f3e2e] font-display tracking-tight">
            The Thoughtful Way to Shop in Abuja
          </h2>
          <p className="text-sm text-stone-600 mt-2 leading-relaxed">
            We treat your food shopping with the care of family. Honest prices, genuine market freshness, and respect for your time.
          </p>
        </div>

        {/* 6-box Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {benefits.map((b, idx) => (
            <div
              key={idx}
              className="bg-white p-6 rounded-2xl border border-stone-200/80 shadow-xs hover:shadow-card transition-all duration-300 flex flex-col justify-between"
            >
              <div>
                <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-100 flex items-center justify-center mb-4">
                  {b.icon}
                </div>
                <h3 className="font-bold text-base text-stone-900 mb-2">
                  {b.title}
                </h3>
                <p className="text-xs text-stone-600 leading-relaxed">
                  {b.desc}
                </p>
              </div>

              <div className="mt-4 pt-3 border-t border-stone-100 flex items-center gap-1.5 text-[11px] font-semibold text-emerald-800">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                <span>Verified Market Standard</span>
              </div>
            </div>
          ))}
        </div>

      </div>
    </section>
  );
};
