import React from 'react';
import { Card } from './ui';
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
    <section className="py-16 sm:py-24 bg-subtle">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="max-w-xl mb-10 sm:mb-12">
          <p className="text-[13px] font-medium text-ink-muted mb-1.5">
            Who We Serve Across Abuja FCT
          </p>
          <h2 className="text-[24px] sm:text-[28px] font-semibold text-ink tracking-[-0.02em] leading-[1.15]">
            Built for Abuja Households, Caterers &amp; Busy Kitchens
          </h2>
        </div>

        {/* Bento / Card Buyer Profile Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5 sm:gap-6">
          {buyerProfiles.map((item) => {
            const Icon = item.icon;
            return (
              <Card
                key={item.segment}
                variant="bento"
                className="p-6 sm:p-7 flex flex-col justify-between gap-6"
              >
                <div className="space-y-4">
                  <div className="inline-flex items-center gap-2.5">
                    <span className="w-9 h-9 rounded-control bg-brand-soft border border-brand-border flex items-center justify-center text-brand shrink-0">
                      <Icon className="w-4 h-4" strokeWidth={1.75} />
                    </span>
                    <span className="text-[13px] font-medium text-ink-secondary">
                      {item.segment}
                    </span>
                  </div>

                  <h3 className="text-[18px] font-semibold text-ink tracking-[-0.02em] leading-[1.25]">
                    {item.headline}
                  </h3>

                  <p className="text-[14px] text-ink-secondary leading-[1.55]">
                    {item.detail}
                  </p>
                </div>

                <div className="space-y-1.5 pt-4 border-t border-line">
                  <p className="text-[13px] font-medium text-ink flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-brand shrink-0" strokeWidth={1.75} />
                    <span>{item.promise}</span>
                  </p>
                  <p className="text-[13px] text-ink-muted">{item.areas}</p>
                </div>
              </Card>
            );
          })}
        </div>
      </div>
    </section>
  );
};
