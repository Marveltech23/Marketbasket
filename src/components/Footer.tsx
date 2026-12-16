import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import {
  BUSINESS_CONFIG,
  getSupportEmailHref,
  getSupportPhoneHref,
  getSupportWhatsAppHref,
} from '../lib/businessConfig';
import { Button } from './ui';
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
    <footer className="bg-subtle text-ink-secondary border-t border-line">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-16 pb-10">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-10 pb-12 border-b border-line">
          {/* Brand Column (4 cols) */}
          <div className="md:col-span-5 lg:col-span-4 space-y-4">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-control bg-brand flex items-center justify-center text-ink-inverse">
                <ShoppingBag className="w-4 h-4" strokeWidth={1.75} />
              </div>
              <div>
                <span className="text-[18px] font-semibold text-ink tracking-[-0.02em] block leading-tight">
                  Food Basket
                </span>
                <span className="block text-[12px] text-ink-muted">Abuja, Nigeria</span>
              </div>
            </div>

            <p className="text-[14px] text-ink-secondary leading-[1.55] max-w-sm">
              Your Market, Delivered. Hand-picked raw foodstuffs, staples, and fresh produce delivered directly to households, caterers, and kitchens across Abuja.
            </p>

            <div className="pt-2 space-y-2.5 text-[14px] text-ink-secondary">
              <div className="flex items-center gap-2.5">
                <MapPin className="w-4 h-4 text-ink-muted shrink-0" strokeWidth={1.75} />
                <span>Delivering across all Abuja FCT Districts</span>
              </div>
              <div className="flex items-center gap-2.5">
                <Clock className="w-4 h-4 text-ink-muted shrink-0" strokeWidth={1.75} />
                <span>{BUSINESS_CONFIG.operatingHours}</span>
              </div>
              <div className="flex items-center gap-2.5 num">
                <Phone className="w-4 h-4 text-ink-muted shrink-0" strokeWidth={1.75} />
                <a
                  href={getSupportPhoneHref()}
                  className="hover:text-ink underline decoration-line-strong underline-offset-4 transition-colors"
                >
                  {BUSINESS_CONFIG.supportPhoneDisplay}
                </a>
              </div>
              <div className="flex items-center gap-2.5">
                <Mail className="w-4 h-4 text-ink-muted shrink-0" strokeWidth={1.75} />
                <a
                  href={getSupportEmailHref()}
                  className="hover:text-ink underline decoration-line-strong underline-offset-4 transition-colors"
                >
                  {BUSINESS_CONFIG.supportEmail}
                </a>
              </div>
              <div className="pt-2">
                <a
                  href={getSupportWhatsAppHref()}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 min-h-[40px] bg-surface hover:bg-canvas border border-line-strong text-ink font-medium px-3.5 py-2 rounded-control text-[13px] transition-colors"
                >
                  <MessageCircle className="w-4 h-4 text-brand" strokeWidth={1.75} />
                  <span>Chat on WhatsApp</span>
                </a>
              </div>
            </div>
          </div>

          {/* Live Categories (3 cols) */}
          <div className="md:col-span-3 lg:col-span-3">
            <h4 className="text-[13px] font-semibold text-ink mb-4">Shop Categories</h4>
            <ul className="space-y-2.5 text-[14px]">
              {categories.slice(0, 6).map((cat) => (
                <li key={cat.id}>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedCategory(cat.slug);
                      setActiveTab('shop');
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    className="text-ink-secondary hover:text-ink transition-colors text-left"
                  >
                    {cat.name}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          {/* Customer Services (2 cols) */}
          <div className="md:col-span-4 lg:col-span-2">
            <h4 className="text-[13px] font-semibold text-ink mb-4">Services</h4>
            <ul className="space-y-2.5 text-[14px]">
              <li>
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('custom-list');
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className="text-brand hover:text-brand-hover font-medium inline-flex items-center gap-1.5 text-left transition-colors"
                >
                  <span>Custom Shopping List</span>
                  <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.75} />
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('how-it-works');
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className="text-ink-secondary hover:text-ink transition-colors text-left"
                >
                  How It Works
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('account');
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className="text-ink-secondary hover:text-ink transition-colors text-left"
                >
                  Track Active Order
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('contact');
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className="text-ink-secondary hover:text-ink transition-colors text-left"
                >
                  Delivery Zones &amp; Bulk Supply
                </button>
              </li>
            </ul>
          </div>

          {/* Weekly Price Dispatch (3 cols) */}
          <div className="md:col-span-12 lg:col-span-3 space-y-3">
            <h4 className="text-[13px] font-semibold text-ink">Weekly Price Dispatch</h4>
            <p className="text-[14px] text-ink-secondary leading-[1.5]">
              Get seasonal harvest availability and weekly Abuja foodstuff price updates by email.
            </p>
            {subscribed ? (
              <div className="p-3.5 rounded-control bg-status-success-bg border border-status-success-border text-status-success text-[13px] flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" strokeWidth={1.75} />
                <span>You&apos;re subscribed to weekly updates.</span>
              </div>
            ) : (
              <form onSubmit={handleSubscribe} className="flex flex-col sm:flex-row gap-2">
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Email address"
                  aria-label="Email address for weekly price updates"
                  className="flex-1 min-w-0 min-h-[44px] bg-surface border border-line-strong rounded-control px-3.5 py-2 text-[14px] text-ink placeholder:text-ink-muted focus:outline-none focus:border-brand"
                />
                <Button type="submit" size="md" className="shrink-0">
                  Join
                </Button>
              </form>
            )}
          </div>
        </div>

        {/* Bottom Legal & Attribution Bar */}
        <div className="pt-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-[13px] text-ink-muted">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            <p>&copy; {new Date().getFullYear()} {BUSINESS_CONFIG.brandName}. All rights reserved.</p>
            <button
              type="button"
              onClick={() => {
                setActiveTab('privacy');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="hover:text-ink underline decoration-line-strong underline-offset-4 transition-colors"
            >
              Privacy Policy
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveTab('terms');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="hover:text-ink underline decoration-line-strong underline-offset-4 transition-colors"
            >
              Terms &amp; Refunds
            </button>
          </div>
          <p className="text-[12px] font-medium text-ink-muted">
            Powered by <span className="text-ink font-semibold">{BUSINESS_CONFIG.poweredBy}</span>
          </p>
        </div>
      </div>
    </footer>
  );
};
