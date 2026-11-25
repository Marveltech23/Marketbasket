import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { 
  ShoppingBag, 
  MapPin, 
  Phone, 
  Mail, 
  Clock, 
  ShieldCheck, 
  CheckCircle2, 
  ArrowRight,
  Heart
} from 'lucide-react';

export const Footer: React.FC = () => {
  const { setActiveTab, setSelectedCategory, showToast } = useApp();
  const [email, setEmail] = useState('');
  const [subscribed, setSubscribed] = useState(false);

  const handleSubscribe = (e: React.FormEvent) => {
    e.preventDefault();
    if (email) {
      setSubscribed(true);
      showToast('Thank you for subscribing to MarketBasket Abuja market updates!', 'success');
      setEmail('');
    }
  };

  return (
    <footer className="bg-[#0b291e] text-stone-300 pt-16 pb-12 border-t border-emerald-950">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* Main 4-column Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-10 mb-12">
          
          {/* Brand Col */}
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-700/80 flex items-center justify-center text-white shadow-sm">
                <ShoppingBag className="w-5 h-5 text-emerald-200" />
              </div>
              <div>
                <span className="text-xl font-black text-white font-display tracking-tight">MarketBasket</span>
                <span className="block text-[10px] text-emerald-400 font-semibold uppercase tracking-wider">Abuja, Nigeria</span>
              </div>
            </div>

            <p className="text-xs text-stone-400 leading-relaxed">
              Your Market, Delivered. MarketBasket handles the stress of navigating crowded Abuja foodstuffs markets. We hand-pick fresh raw ingredients from Utako and Wuse markets and deliver safely to your doorstep.
            </p>

            <div className="pt-2 text-xs text-stone-400 space-y-1.5">
              <div className="flex items-center gap-2">
                <MapPin className="w-3.5 h-3.5 text-[#E67E22] shrink-0" />
                <span>Serving all Abuja FCT Districts</span>
              </div>
              <div className="flex items-center gap-2">
                <Clock className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <span>Mon – Sat: 7:00 AM – 6:30 PM</span>
              </div>
              <div className="flex items-center gap-2">
                <Phone className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <span>+234 (0) 803 821 0044 / WhatsApp</span>
              </div>
            </div>
          </div>

          {/* Quick Shop Links */}
          <div>
            <h4 className="text-sm font-bold text-white uppercase tracking-wider mb-4 border-b border-emerald-900/60 pb-2">
              Popular Foodstuffs
            </h4>
            <ul className="space-y-2 text-xs">
              <li>
                <button 
                  onClick={() => { setSelectedCategory('rice-grains'); setActiveTab('shop'); }}
                  className="hover:text-emerald-300 transition-colors"
                >
                  Benue & Abakaliki Rice
                </button>
              </li>
              <li>
                <button 
                  onClick={() => { setSelectedCategory('yam-potatoes'); setActiveTab('shop'); }}
                  className="hover:text-emerald-300 transition-colors"
                >
                  Benue White & Yellow Yams
                </button>
              </li>
              <li>
                <button 
                  onClick={() => { setSelectedCategory('garri-swallow'); setActiveTab('shop'); }}
                  className="hover:text-emerald-300 transition-colors"
                >
                  Ijebu White & Edo Yellow Garri
                </button>
              </li>
              <li>
                <button 
                  onClick={() => { setSelectedCategory('tomatoes-peppers'); setActiveTab('shop'); }}
                  className="hover:text-emerald-300 transition-colors"
                >
                  Fresh Jos Tomatoes & Ata Rodo
                </button>
              </li>
              <li>
                <button 
                  onClick={() => { setSelectedCategory('palm-oil-vegetable-oil'); setActiveTab('shop'); }}
                  className="hover:text-emerald-300 transition-colors"
                >
                  Pure Traditional Red Palm Oil
                </button>
              </li>
              <li>
                <button 
                  onClick={() => { setSelectedCategory('dried-fish-seafood'); setActiveTab('shop'); }}
                  className="hover:text-emerald-300 transition-colors"
                >
                  Calabar Clean Sand-Free Crayfish
                </button>
              </li>
            </ul>
          </div>

          {/* Customer Journey & Policies */}
          <div>
            <h4 className="text-sm font-bold text-white uppercase tracking-wider mb-4 border-b border-emerald-900/60 pb-2">
              Customer Services
            </h4>
            <ul className="space-y-2 text-xs">
              <li>
                <button 
                  onClick={() => setActiveTab('custom-list')}
                  className="text-amber-300 hover:text-amber-200 font-semibold flex items-center gap-1"
                >
                  <span>Submit Custom Shopping List</span>
                  <ArrowRight className="w-3 h-3" />
                </button>
              </li>
              <li>
                <button 
                  onClick={() => setActiveTab('how-it-works')}
                  className="hover:text-emerald-300 transition-colors"
                >
                  How MarketBasket Works
                </button>
              </li>
              <li>
                <button 
                  onClick={() => setActiveTab('account')}
                  className="hover:text-emerald-300 transition-colors"
                >
                  Track Active Order / Quotations
                </button>
              </li>
              <li>
                <button 
                  onClick={() => setActiveTab('contact')}
                  className="hover:text-emerald-300 transition-colors"
                >
                  Delivery Coverage & Pricing Zones
                </button>
              </li>
              <li>
                <button 
                  onClick={() => setActiveTab('contact')}
                  className="hover:text-emerald-300 transition-colors"
                >
                  Substitution & Refund Guarantee
                </button>
              </li>
              <li>
                <button 
                  onClick={() => setActiveTab('contact')}
                  className="hover:text-emerald-300 transition-colors"
                >
                  Restaurants & Catering Bulk Supply
                </button>
              </li>
            </ul>
          </div>

          {/* Newsletter & Abuja Trust */}
          <div>
            <h4 className="text-sm font-bold text-white uppercase tracking-wider mb-4 border-b border-emerald-900/60 pb-2">
              Market Price Updates
            </h4>
            <p className="text-xs text-stone-400 mb-3 leading-relaxed">
              Foodstuff prices fluctuate regularly in Abuja markets. Join our weekly price pulse to know when yams, tomatoes, and beans are most affordable.
            </p>

            {subscribed ? (
              <div className="bg-emerald-900/40 border border-emerald-800 p-3 rounded-xl flex items-center gap-2 text-xs text-emerald-300">
                <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
                <span>You're signed up for Abuja market updates!</span>
              </div>
            ) : (
              <form onSubmit={handleSubscribe} className="space-y-2">
                <div className="relative">
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="Enter your email address"
                    className="w-full bg-[#071d15] border border-emerald-900 rounded-lg px-3 py-2 text-xs text-white placeholder-stone-500 focus:outline-none focus:ring-1 focus:ring-emerald-400"
                  />
                </div>
                <button
                  type="submit"
                  className="w-full bg-[#E67E22] hover:bg-[#D35400] text-white text-xs font-bold py-2 px-3 rounded-lg transition-colors flex items-center justify-center gap-1.5 shadow-sm"
                >
                  <span>Subscribe for Price Alerts</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </form>
            )}

            <div className="mt-4 pt-4 border-t border-emerald-950 flex items-center gap-2 text-[11px] text-stone-400">
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
              <span>Paystack-secured payment workflow</span>
            </div>
          </div>
        </div>

        {/* Copyright & Disclaimer Bar */}
        <div className="pt-6 border-t border-emerald-950 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-stone-400">
          <div>
            © {new Date().getFullYear()} MarketBasket Technologies Ltd. Abuja, FCT, Nigeria. All rights reserved.
          </div>
          <div className="flex items-center gap-4 text-[11px]">
            <span className="hover:text-stone-300 cursor-pointer" onClick={() => setActiveTab('contact')}>Privacy Policy</span>
            <span>•</span>
            <span className="hover:text-stone-300 cursor-pointer" onClick={() => setActiveTab('contact')}>Terms & Conditions</span>
            <span>•</span>
            <span className="hover:text-stone-300 cursor-pointer" onClick={() => setActiveTab('contact')}>Delivery Zones</span>
          </div>
        </div>

      </div>
    </footer>
  );
};
