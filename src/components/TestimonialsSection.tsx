import React from 'react';
import { Home, UtensilsCrossed, Users, ShieldCheck } from 'lucide-react';

export const TestimonialsSection: React.FC = () => {
  const buyerProfiles = [
    {
      icon: Home,
      segment: 'Working Households',
      areas: 'Wuse 2 · Maitama · Central Area · Utako',
      headline: 'Skip the crowded weekend market run',
      detail:
        'Order weekly soup ingredients, tubers, grains, and cooking oils from your phone. Same-day dispatch runs Monday to Saturday for orders placed before 4:30 PM.',
      promise: 'Freshness inspected before packing',
    },
    {
      icon: UtensilsCrossed,
      segment: 'Caterers & Kitchens',
      areas: 'Gwarinpa · Jabi · Garki · Asokoro',
      headline: 'Bulk bags & custom ingredient lists priced fast',
      detail:
        'Upload your handwritten or typed event market list for 50kg rice bags, palm oil kegs, seafood, and soup thickeners. Review an itemized quotation before paying a kobo.',
      promise: 'Approve every price before payment',
    },
    {
      icon: Users,
      segment: 'Families & Gifting',
      areas: 'Lugbe · Kubwa · Apo · Lokogoma · Life Camp',
      headline: 'Send foodstuffs home with verified handover',
      detail:
        'Order for parents or family across Abuja FCT and track every stage live. Each delivery is secured with a 4-digit confirmation PIN shared only at physical handover.',
      promise: '4-digit PIN verified doorstep delivery',
    },
  ];

  return (
    <section className="py-16 sm:py-24 bg-[#F4EFE6]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="max-w-xl mb-12">
          <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#C85A17] mb-1.5">
            Who We Serve Across Abuja FCT
          </p>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-[#0f3e2e] font-display tracking-tight">
            Built for Abuja Households, Caterers &amp; Busy Kitchens
          </h2>
        </div>

        {/* Editorial Top-Hairline Columns (Authentic Service Commitments — Zero Invented Reviews) */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-10 md:gap-8">
          {buyerProfiles.map((item) => {
            const Icon = item.icon;
            return (
              <article
                key={item.segment}
                className="pt-6 border-t border-stone-300/90 flex flex-col justify-between gap-6"
              >
                <div className="space-y-3">
                  <div className="inline-flex items-center gap-2 text-[#0f3e2e]">
                    <span className="w-7 h-7 rounded-lg bg-[#0f3e2e]/10 flex items-center justify-center">
                      <Icon className="w-3.5 h-3.5 text-[#0f3e2e]" />
                    </span>
                    <span className="text-[11px] font-bold uppercase tracking-wider text-[#C85A17]">
                      {item.segment}
                    </span>
                  </div>

                  <h3 className="text-base font-extrabold text-stone-900 leading-snug">
                    {item.headline}
                  </h3>

                  <p className="text-sm text-stone-700 leading-relaxed">
                    {item.detail}
                  </p>
                </div>

                <div className="text-xs space-y-1.5 pt-2 border-t border-stone-200/80">
                  <p className="font-bold text-[#0f3e2e] flex items-center gap-1.5">
                    <ShieldCheck className="w-3.5 h-3.5 text-[#E67E22] shrink-0" />
                    <span>{item.promise}</span>
                  </p>
                  <p className="text-[11px] text-stone-500">{item.areas}</p>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
};
