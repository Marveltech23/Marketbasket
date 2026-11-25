import React from 'react';
import { Star } from 'lucide-react';

export const TestimonialsSection: React.FC = () => {
  const testimonials = [
    {
      name: 'Amina Bello',
      role: 'Working Mother & Civil Servant',
      location: 'Wuse 2, Abuja',
      comment:
        'As someone working 8am to 5pm in Central Area, spending Saturdays in crowded markets used to consume my entire weekend. With MarketBasket, I order my soup ingredients on Friday evening and they arrive sorted by Saturday noon.',
      rating: 5,
    },
    {
      name: 'Chef Anthony Nwachukwu',
      role: 'Head Chef, Taste of Home Bistro',
      location: 'Maitama, Abuja',
      comment:
        'We require 50kg bags of stone-free rice and unadulterated Nsukka palm oil every Tuesday. The MarketBasket team actually understands quality; no bad batches or adulterated red oil.',
      rating: 5,
    },
    {
      name: 'Fatima Al-Hassan',
      role: 'Home Caterer & Event Planner',
      location: 'Gwarinpa Estate, Abuja',
      comment:
        'The custom shopping list feature is a lifesaver. I wrote down rare soup thickeners and live snails for a client wedding and received an itemized quotation within 25 minutes. No surprises.',
      rating: 5,
    },
  ];

  return (
    <section className="py-16 sm:py-24 bg-[#F4EFE6]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="max-w-xl mb-12">
          <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#C85A17] mb-1.5">
            Customer Voices
          </p>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-[#0f3e2e] font-display tracking-tight">
            Trusted by Abuja Households &amp; Kitchens
          </h2>
        </div>

        {/* Editorial Pull-Quotes with Top Hairlines (No Card Boxes) */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-10 md:gap-8">
          {testimonials.map((t, index) => (
            <figure
              key={index}
              className="pt-6 border-t border-stone-300/90 flex flex-col justify-between gap-6"
            >
              <div className="space-y-4">
                <div className="flex items-center gap-0.5 text-[#E67E22]" aria-label={`${t.rating} out of 5 stars`}>
                  {[...Array(t.rating)].map((_, i) => (
                    <Star key={i} className="w-3.5 h-3.5 fill-[#E67E22] text-[#E67E22]" />
                  ))}
                </div>

                <blockquote className="text-sm text-stone-800 leading-relaxed">
                  &ldquo;{t.comment}&rdquo;
                </blockquote>
              </div>

              <figcaption className="text-xs">
                <p className="font-bold text-stone-900">{t.name}</p>
                <p className="text-stone-500 mt-0.5">
                  {t.role} &middot; {t.location}
                </p>
              </figcaption>
            </figure>
          ))}
        </div>
      </div>
    </section>
  );
};
