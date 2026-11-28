import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import {
  BUSINESS_CONFIG,
  getSupportEmailHref,
  getSupportPhoneHref,
  getSupportWhatsAppHref,
} from '../lib/businessConfig';
import {
  ShoppingBag,
  MapPin,
  Phone,
  Mail,
  MessageCircle,
  Clock,
  CheckCircle2,
  ArrowRight,
} from 'lucide-react';

export const Footer: React.FC = () => {
  const { categories, setActiveTab, setSelectedCategory, subscribeNewsletter } = useApp();
  const [email, setEmail] = useState('');
  const [subscribed, setSubscribed] = useState(false);

  const handleSubscribe = async (e: React.FormEvent) => {
    e.preventDefault();
    if (email) {
      await subscribeNewsletter(email);
      setSubscribed(true);
      setEmail('');
    }
  };

  return (
    <footer className="bg-[#0A261B] text-stone-300 border-t border-emerald-950">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-16 pb-10">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-10 pb-12 border-b border-white/10">
          {/* Brand Column (4 cols) */}
          <div className="md:col-span-5 lg:col-span-4 space-y-4">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-lg bg-emerald-800/80 border border-white/10 flex items-center justify-center text-white">
                <ShoppingBag className="w-4 h-4 text-emerald-200" />
              </div>
              <div>
                <span className="text-lg font-extrabold text-white font-display tracking-tight">
                  MarketBasket
                </span>
                <span className="block text-[10px] text-emerald-300/80 font-semibold uppercase tracking-[0.14em]">
                  Abuja, Nigeria
                </span>
              </div>
            </div>

            <p className="text-xs text-stone-300/80 leading-relaxed max-w-sm">
              Your Market, Delivered. Hand-picked raw foodstuffs, staples, and fresh produce delivered directly to households, caterers, and kitchens across Abuja.
            </p>

            <div className="pt-2 space-y-2 text-xs text-stone-300/90">
              <div className="flex items-center gap-2">
                <MapPin className="w-3.5 h-3.5 text-[#E67E22] shrink-0" />
                <span>Delivering across all Abuja FCT Districts</span>
              </div>
              <div className="flex items-center gap-2">
                <Clock className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <span>{BUSINESS_CONFIG.operatingHours}</span>
              </div>
              <div className="flex items-center gap-2 num">
                <Phone className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <a
                  href={getSupportPhoneHref()}
                  className="hover:text-white underline decoration-white/25 underline-offset-2 transition-colors"
                >
                  {BUSINESS_CONFIG.supportPhoneDisplay}
                </a>
              </div>
              <div className="flex items-center gap-2">
                <Mail className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <a
                  href={getSupportEmailHref()}
                  className="hover:text-white underline decoration-white/25 underline-offset-2 transition-colors"
                >
                  {BUSINESS_CONFIG.supportEmail}
                </a>
              </div>
              <div className="pt-1">
                <a
                  href={getSupportWhatsAppHref()}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 bg-emerald-800/70 hover:bg-emerald-700/80 border border-emerald-500/30 text-emerald-100 font-semibold px-3 py-1.5 rounded-lg text-[11px] transition-colors"
                >
                  <MessageCircle className="w-3.5 h-3.5 text-emerald-300" />
                  <span>Chat on WhatsApp</span>
                </a>
              </div>
            </div>
          </div>

          {/* Live Categories (3 cols) */}
          <div className="md:col-span-3 lg:col-span-3">
            <h4 className="text-[11px] font-bold text-white uppercase tracking-[0.14em] mb-4">
              Shop Categories
            </h4>
            <ul className="space-y-2.5 text-xs">
              {categories.slice(0, 6).map((cat) => (
                <li key={cat.id}>
                  <button
                    onClick={() => {
                      setSelectedCategory(cat.slug);
                      setActiveTab('shop');
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    className="text-stone-300/85 hover:text-white transition-colors text-left"
                  >
                    {cat.name}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          {/* Customer Services (2 cols) */}
          <div className="md:col-span-4 lg:col-span-2">
            <h4 className="text-[11px] font-bold text-white uppercase tracking-[0.14em] mb-4">
              Services
            </h4>
            <ul className="space-y-2.5 text-xs">
              <li>
                <button
                  onClick={() => {
                    setActiveTab('custom-list');
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className="text-[#F39C4F] hover:text-amber-200 font-semibold inline-flex items-center gap-1"
                >
                  <span>Custom Shopping List</span>
                  <ArrowRight className="w-3 h-3" />
                </button>
              </li>
              <li>
                <button
                  onClick={() => {
                    setActiveTab('how-it-works');
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className="text-stone-300/85 hover:text-white transition-colors"
                >
                  How It Works
                </button>
              </li>
              <li>
                <button
                  onClick={() => {
                    setActiveTab('account');
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className="text-stone-300/85 hover:text-white transition-colors"
                >
                  Track Active Order
                </button>
              </li>
              <li>
                <button
                  onClick={() => {
                    setActiveTab('contact');
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className="text-stone-300/85 hover:text-white transition-colors"
                >
                  Delivery Zones &amp; Bulk Supply
                </button>
              </li>
            </ul>
          </div>

          {/* Weekly Price Alerts (3 cols) */}
          <div className="md:col-span-12 lg:col-span-3 space-y-3">
            <h4 className="text-[11px] font-bold text-white uppercase tracking-[0.14em]">
              Weekly Price Dispatch
            </h4>
            <p className="text-xs text-stone-300/80 leading-relaxed">
              Get seasonal harvest availability and weekly Abuja foodstuff price updates by email.
            </p>
            {subscribed ? (
              <div className="p-3 rounded-lg bg-emerald-900/50 border border-emerald-700/60 text-emerald-200 text-xs flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-300" />
                <span>You&apos;re subscribed to weekly updates.</span>
              </div>
            ) : (
              <form onSubmit={handleSubscribe} className="flex gap-2">
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Email address"
                  className="flex-1 min-w-0 bg-white/5 border border-white/15 rounded-lg px-3 py-2 text-xs text-white placeholder:text-stone-400 focus:outline-none focus:border-emerald-400"
                />
                <button
                  type="submit"
                  className="bg-[#E67E22] hover:bg-[#D35400] text-white text-xs font-bold px-3.5 py-2 rounded-lg transition-colors shrink-0"
                >
                  Join
                </button>
              </form>
            )}
          </div>
        </div>

        {/* Bottom Copyright, Legal & Brand Attribution Bar */}
        <div className="pt-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-[11px] text-stone-400">
          <div className="flex flex-wrap items-center justify-center sm:justify-start gap-x-4 gap-y-1.5">
            <p>&copy; {new Date().getFullYear()} {BUSINESS_CONFIG.brandName}. All rights reserved.</p>
            <button
              type="button"
              onClick={() => {
                setActiveTab('privacy');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="hover:text-white underline decoration-white/25 underline-offset-2 transition-colors"
            >
              Privacy Policy
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveTab('terms');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="hover:text-white underline decoration-white/25 underline-offset-2 transition-colors"
            >
              Terms &amp; Refunds
            </button>
          </div>
          <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-emerald-200/90">
            POWERED BY <span className="text-[#F39C4F]">{BUSINESS_CONFIG.poweredBy}</span>
          </p>
        </div>
      </div>
    </footer>
  );
};
