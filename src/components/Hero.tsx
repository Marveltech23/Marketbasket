import React from 'react';
import { useApp } from '../context/AppContext';
import { ResilientImage } from './ResilientImage';
import {
  ShoppingBag,
  ClipboardList,
  ArrowRight,
  MapPin,
} from 'lucide-react';

export const Hero: React.FC = () => {
  const { products, setActiveTab, setSelectedProductForModal } = useApp();

  return (
    <section className="bg-[#FCFAF6] border-b border-stone-200/90">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 lg:py-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          {/* Left Editorial Column (7 cols) */}
          <div className="lg:col-span-7 space-y-6">
            <div className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.14em] text-[#C85A17]">
              <span className="w-2 h-2 rounded-full bg-[#0f3e2e]" />
              <span>Abuja Daily Foodstuff Delivery</span>
            </div>

            <h1 className="text-4xl sm:text-5xl lg:text-[56px] font-extrabold text-[#0f3e2e] font-display tracking-[-0.03em] leading-[1.06]">
              Your Market,
              <br />
              <span className="text-[#E67E22]">Delivered.</span>
            </h1>

            <p className="text-sm sm:text-base lg:text-[17px] text-stone-600 leading-relaxed max-w-xl">
              Shop fresh raw foodstuffs at honest prices without the market stress. Choose from our daily catalogue or send us your custom shopping list — we handle the selection and deliver directly to your doorstep across Abuja.
            </p>

            {/* Primary & Secondary CTAs */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-1">
              <button
                onClick={() => setActiveTab('shop')}
                className="bg-[#0f3e2e] hover:bg-[#16533f] text-white px-6 py-3.5 rounded-lg font-bold text-sm transition-colors flex items-center justify-center gap-2 group"
              >
                <ShoppingBag className="w-4 h-4 text-emerald-200" />
                <span>Shop Foodstuffs</span>
                <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
              </button>

              <button
                onClick={() => setActiveTab('custom-list')}
                className="bg-white hover:bg-[#F6F2EA] text-[#0f3e2e] border border-stone-300 hover:border-[#0f3e2e] px-6 py-3.5 rounded-lg font-bold text-sm transition-colors flex items-center justify-center gap-2"
              >
                <ClipboardList className="w-4 h-4 text-[#E67E22]" />
                <span>Send Custom Shopping List</span>
              </button>
            </div>

            {/* Hairline-divided Commitments (no pill clutter) */}
            <div className="pt-6 border-t border-stone-200 grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
              <div>
                <p className="font-bold text-stone-900">Households &amp; Kitchens</p>
                <p className="text-stone-500 mt-0.5">Retail measures &amp; bulk bags</p>
              </div>
              <div>
                <p className="font-bold text-stone-900">Honest Daily Pricing</p>
                <p className="text-stone-500 mt-0.5">No supermarket markups</p>
              </div>
              <div>
                <p className="font-bold text-stone-900">Approve Before Paying</p>
                <p className="text-stone-500 mt-0.5">Itemized quotes on custom lists</p>
              </div>
            </div>

            {/* Live Quick-Pick Links */}
            {products.length > 0 && (
              <div className="flex items-center gap-2 pt-1 text-xs overflow-x-auto no-scrollbar pb-1">
                <span className="text-[11px] font-bold uppercase tracking-wider text-stone-400 shrink-0">
                  Popular:
                </span>
                {products.slice(0, 5).map((item) => (
                  <button
                    key={item.id}
                    onClick={() => setSelectedProductForModal(item)}
                    className="px-2.5 py-1 rounded-md bg-white border border-stone-200 hover:border-[#0f3e2e] text-stone-700 hover:text-[#0f3e2e] font-medium transition-colors shrink-0 text-[11px]"
                  >
                    {item.localName || item.name}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Right Editorial Photography Column (5 cols) */}
          <div className="lg:col-span-5">
            <div className="relative rounded-xl overflow-hidden bg-stone-200 aspect-[4/3.6] sm:aspect-[4/4.1] border border-stone-200/80">
              <ResilientImage
                src="https://images.unsplash.com/photo-1596560548464-f010549b84d7?auto=format&fit=crop&w=1000&q=85"
                alt="Fresh Nigerian raw foodstuffs and farm produce"
                fallbackLabel="Fresh Abuja Foodstuffs"
                loading="eager"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent p-5 pt-14 text-white">
                <div className="flex items-end justify-between gap-4">
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-amber-300">
                      Hand-Inspected Daily
                    </p>
                    <p className="text-sm sm:text-base font-bold mt-0.5 leading-snug">
                      Fresh Yams, Grains, Oils &amp; Soup Ingredients
                    </p>
                  </div>
                  <div className="hidden sm:flex items-center gap-1.5 text-[11px] text-emerald-100 shrink-0 bg-black/40 backdrop-blur-sm px-2.5 py-1 rounded-md border border-white/15">
                    <MapPin className="w-3 h-3 text-[#E67E22]" />
                    <span>Abuja FCT</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
