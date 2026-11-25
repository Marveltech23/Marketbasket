import React from 'react';
import { Star, MessageSquareQuote } from 'lucide-react';

export const TestimonialsSection: React.FC = () => {
  const testimonials = [
    {
      name: 'Amina Bello',
      role: 'Working Mother & Civil Servant',
      location: 'Wuse 2, Abuja',
      comment: 'As someone working 8am to 5pm in Central Area, visiting Utako Market on Saturdays used to consume my entire weekend. With MarketBasket, I simply order my soup ingredients on Friday evening and they arrive sorted by Saturday noon.',
      rating: 5,
    },
    {
      name: 'Chef Anthony Nwachukwu',
      role: 'Head Chef, Taste of Home Bistro',
      location: 'Maitama, Abuja',
      comment: 'We require 50kg bags of stone-free rice and unadulterated Nsukka palm oil every Tuesday. The sourcing team actually understands quality; no bad batches or adulterated red oil.',
      rating: 5,
    },
    {
      name: 'Fatima Al-Hassan',
      role: 'Home Caterer & Event Planner',
      location: 'Gwarinpa Estate, Abuja',
      comment: 'The custom shopping list feature is a lifesaver. I wrote down rare soup thickeners and live snails for a client wedding and received an itemized quotation within 25 minutes. No surprises.',
      rating: 5,
    },
  ];

  return (
    <section className="py-16 bg-[#F8F5EE] border-b border-stone-200/70">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        
        <div className="text-center max-w-2xl mx-auto mb-12">
          <h2 className="text-2xl sm:text-3xl font-black text-[#0f3e2e] font-display">
            Built for Real Abuja Lifestyles
          </h2>
          <p className="text-xs sm:text-sm text-stone-600 mt-2">
            How MarketBasket transforms weekend routines for busy professionals, families, and commercial kitchens across the Federal Capital Territory.
          </p>
        </div>

        {/* Testimonials Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {testimonials.map((t, index) => (
            <div
              key={index}
              className="bg-white rounded-2xl p-6 border border-stone-200 shadow-xs flex flex-col justify-between"
            >
              <div>
                {/* Stars & Quote Icon */}
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-1 text-amber-400">
                    {[...Array(t.rating)].map((_, i) => (
                      <Star key={i} className="w-4 h-4 fill-amber-400 text-amber-400" />
                    ))}
                  </div>
                  <MessageSquareQuote className="w-6 h-6 text-emerald-200" />
                </div>

                <p className="text-xs text-stone-700 leading-relaxed italic">
                  "{t.comment}"
                </p>
              </div>

              <div className="mt-6 pt-4 border-t border-stone-100 flex items-center justify-between">
                <div>
                  <h4 className="text-xs font-bold text-stone-900">{t.name}</h4>
                  <p className="text-[10px] text-stone-500">{t.role}</p>
                </div>
                <span className="text-[10px] font-semibold text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded">
                  {t.location}
                </span>
              </div>
            </div>
          ))}
        </div>

      </div>
    </section>
  );
};
