import React from 'react';
import { useApp } from '../context/AppContext';
import { 
  ShoppingBag, 
  ClipboardList, 
  ShieldCheck, 
  Clock, 
  MapPin, 
  Sparkles, 
  ArrowRight,
  CheckCircle2
} from 'lucide-react';

export const Hero: React.FC = () => {
  const { setActiveTab, setSelectedCategory } = useApp();

  return (
    <section className="relative overflow-hidden bg-gradient-to-b from-[#FCFAF6] via-[#F6F1E7] to-[#FCFAF6] py-12 md:py-20 border-b border-stone-200/60">
      
      {/* Background Decorative Circles */}
      <div className="absolute top-0 right-0 -mr-20 -mt-20 w-96 h-96 rounded-full bg-emerald-500/5 blur-3xl pointer-events-none" />
      <div className="absolute bottom-0 left-0 -ml-20 -mb-20 w-80 h-80 rounded-full bg-amber-500/5 blur-3xl pointer-events-none" />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          
          {/* Left Hero Content (7 Cols) */}
          <div className="lg:col-span-7 space-y-6 text-left">
            
            {/* Market Run Status Badge */}
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#EBF4EE] border border-emerald-200/80 text-[#0f3e2e] text-xs font-semibold shadow-xs">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping" />
              <span>Today’s Market Run Active: Sourcing directly at Utako & Wuse Markets</span>
            </div>

            {/* Main Headline */}
            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-black text-[#0f3e2e] font-display tracking-tight leading-[1.12]">
              Your Market, <br />
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#0f3e2e] via-[#1b5e43] to-[#E67E22]">
                Delivered.
              </span>
            </h1>

            {/* Supporting Text */}
            <p className="text-base sm:text-lg text-stone-600 font-normal leading-relaxed max-w-xl">
              Shop quality foodstuffs at fair prices without the market stress. Choose from our products or send us your shopping list. We’ll handle the buying and deliver to your doorstep in Abuja.
            </p>

            {/* Dual CTAs */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3.5 pt-2">
              <button
                onClick={() => setActiveTab('shop')}
                className="bg-[#0f3e2e] hover:bg-[#16533f] text-white px-7 py-3.5 rounded-xl font-bold text-sm shadow-md hover:shadow-lg transition-all flex items-center justify-center gap-2 group"
              >
                <ShoppingBag className="w-4 h-4 text-emerald-300 group-hover:scale-110 transition-transform" />
                <span>Shop Foodstuffs</span>
                <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
              </button>

              <button
                onClick={() => setActiveTab('custom-list')}
                className="bg-white hover:bg-stone-50 text-[#0f3e2e] border-2 border-[#0f3e2e]/20 hover:border-[#0f3e2e] px-7 py-3.5 rounded-xl font-bold text-sm shadow-xs transition-all flex items-center justify-center gap-2"
              >
                <ClipboardList className="w-4 h-4 text-[#E67E22]" />
                <span>Send Your Shopping List</span>
              </button>
            </div>

            {/* Trust Message */}
            <div className="pt-4 border-t border-stone-200/80 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs font-medium text-stone-600">
              <div className="flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>Serving households, restaurants & caterers across Abuja</span>
              </div>
              <div className="flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>No supermarket markups</span>
              </div>
              <div className="flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>Zero payment until quotation approved</span>
              </div>
            </div>

            {/* Popular quick tags */}
            <div className="flex items-center gap-2 pt-1 text-xs text-stone-500 overflow-x-auto pb-1">
              <span className="font-semibold text-stone-700 shrink-0">Quick picks:</span>
              {[
                { name: 'Benue Yam', cat: 'yam-potatoes' },
                { name: 'Ijebu Garri', cat: 'garri-swallow' },
                { name: 'Jos Tomatoes', cat: 'tomatoes-peppers' },
                { name: 'Nsukka Palm Oil', cat: 'palm-oil-vegetable-oil' },
                { name: 'Honey Beans', cat: 'rice-grains' },
              ].map((pill, i) => (
                <button
                  key={i}
                  onClick={() => {
                    setSelectedCategory(pill.cat);
                    setActiveTab('shop');
                  }}
                  className="px-2.5 py-1 rounded-full bg-stone-200/70 hover:bg-emerald-100 hover:text-[#0f3e2e] transition-colors shrink-0 text-[11px]"
                >
                  {pill.name}
                </button>
              ))}
            </div>

          </div>

          {/* Right Hero Visual Card (5 Cols) */}
          <div className="lg:col-span-5 relative">
            <div className="relative mx-auto max-w-md lg:max-w-none">
              
              {/* Main Image in Elegant Rounded Frame */}
              <div className="relative rounded-3xl overflow-hidden shadow-2xl border-4 border-white aspect-[4/3] sm:aspect-square">
                <img
                  src="https://images.unsplash.com/photo-1596560548464-f010549b84d7?auto=format&fit=crop&w=1000&q=85"
                  alt="Fresh Nigerian foodstuff market produce"
                  className="w-full h-full object-cover transform hover:scale-105 transition-transform duration-700"
                />
                
                {/* Gradient Overlay */}
                <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />

                {/* Overlay Badge */}
                <div className="absolute bottom-4 left-4 right-4 text-white p-3.5 bg-black/40 backdrop-blur-md rounded-2xl border border-white/20">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-[11px] font-semibold text-emerald-300 uppercase tracking-wider">
                        Hand-Inspected Produce
                      </p>
                      <p className="text-sm font-bold">Old Benue Yams & Fresh Jos Peppers</p>
                    </div>
                    <span className="text-xs font-bold px-2 py-1 rounded-md bg-[#0f3e2e] text-emerald-100 border border-emerald-500/30">
                      Utako Sourced
                    </span>
                  </div>
                </div>
              </div>

              {/* Floating Pill Card 1: Sourcing Team */}
              <div className="absolute -top-4 -left-4 sm:-left-6 bg-white rounded-2xl p-3 shadow-xl border border-stone-200/80 flex items-center gap-3 animate-bounce-gentle">
                <div className="w-10 h-10 rounded-xl bg-amber-100 flex items-center justify-center text-[#E67E22] shrink-0 font-bold">
                  🧺
                </div>
                <div>
                  <p className="text-xs font-bold text-stone-900">Custom Market Run</p>
                  <p className="text-[11px] text-stone-500">You send the list, we do the haggling</p>
                </div>
              </div>

              {/* Floating Pill Card 2: Abuja Delivery */}
              <div className="absolute -bottom-5 -right-4 sm:-right-6 bg-white rounded-2xl p-3 shadow-xl border border-stone-200/80 flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-emerald-100 flex items-center justify-center text-[#0f3e2e] shrink-0">
                  <MapPin className="w-5 h-5 text-emerald-700" />
                </div>
                <div>
                  <p className="text-xs font-bold text-stone-900">Doorstep Delivery</p>
                  <p className="text-[11px] text-stone-500">Maitama, Wuse, Gwarinpa & beyond</p>
                </div>
              </div>

            </div>
          </div>

        </div>
      </div>
    </section>
  );
};
