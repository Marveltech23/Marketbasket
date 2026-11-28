import React from 'react';
import { useApp } from '../context/AppContext';
import {
  BUSINESS_CONFIG,
  getSupportEmailHref,
  getSupportPhoneHref,
  getSupportWhatsAppHref,
} from '../lib/businessConfig';
import { ShieldCheck, FileText, ArrowLeft, Phone, Mail, MessageCircle } from 'lucide-react';

interface LegalPageProps {
  mode: 'privacy' | 'terms';
}

export const LegalPage: React.FC<LegalPageProps> = ({ mode }) => {
  const { setActiveTab } = useApp();
  const isPrivacy = mode === 'privacy';

  return (
    <div className="py-10 sm:py-16 bg-[#FCFAF6] min-h-screen">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
          <button
            type="button"
            onClick={() => {
              setActiveTab('home');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0f3e2e] hover:text-[#E67E22] transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Home</span>
          </button>

          <div className="inline-flex rounded-lg border border-stone-200 bg-white p-1 text-xs font-bold">
            <button
              type="button"
              onClick={() => {
                setActiveTab('privacy');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className={`px-3 py-1.5 rounded-md transition-colors ${
                isPrivacy ? 'bg-[#0f3e2e] text-white' : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              Privacy Policy
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveTab('terms');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className={`px-3 py-1.5 rounded-md transition-colors ${
                !isPrivacy ? 'bg-[#0f3e2e] text-white' : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              Terms &amp; Refunds
            </button>
          </div>
        </div>

        <article className="bg-white rounded-2xl border border-stone-200 p-6 sm:p-10 space-y-8">
          <header className="border-b border-stone-200 pb-6">
            <div className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.14em] text-[#C85A17] mb-2">
              {isPrivacy ? <ShieldCheck className="w-4 h-4" /> : <FileText className="w-4 h-4" />}
              <span>{isPrivacy ? 'Nigeria Data Protection Act (NDPA) Notice' : 'Customer Service Agreement'}</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#0f3e2e] font-display tracking-tight">
              {isPrivacy ? 'Privacy Policy' : 'Terms of Service, Delivery & Refund Policy'}
            </h1>
            <p className="text-xs text-stone-500 mt-2">
              Effective Date: {new Date().getFullYear()} &middot; Applies to {BUSINESS_CONFIG.brandName} ({BUSINESS_CONFIG.city})
            </p>
          </header>

          {isPrivacy ? (
            <div className="space-y-6 text-xs sm:text-sm text-stone-700 leading-relaxed">
              <section className="space-y-2">
                <h2 className="text-base font-extrabold text-[#0f3e2e]">1. Information We Collect</h2>
                <p>
                  To fulfil foodstuff orders and custom shopping lists across Abuja FCT, we collect only the details needed to shop, quote, and deliver accurately:
                </p>
                <ul className="list-disc pl-5 space-y-1.5">
                  <li><strong>Contact &amp; Delivery Information:</strong> Your name, phone/WhatsApp number, email address, Abuja district, street address, landmark, and optional delivery instructions.</li>
                  <li><strong>Order &amp; Custom List Records:</strong> Items selected, custom shopping list notes, and any handwritten list photo you choose to attach (images are automatically sanitized to remove hidden GPS/camera EXIF metadata before storage).</li>
                  <li><strong>Optional District Detection:</strong> If you tap &ldquo;Auto-detect&rdquo; for your Abuja district, your browser asks permission for a one-time coordinate check to match your nearest delivery zone. We never track your background location.</li>
                </ul>
              </section>

              <section className="space-y-2">
                <h2 className="text-base font-extrabold text-[#0f3e2e]">2. How We Use Your Information</h2>
                <ul className="list-disc pl-5 space-y-1.5">
                  <li>To source your fresh foodstuffs, issue itemized quotations, coordinate Abuja dispatch riders, and verify safe handover using your 4-digit Delivery Confirmation PIN.</li>
                  <li>To send order, quotation, and dispatch updates via live tracker, WhatsApp, phone, or email.</li>
                  <li>To send weekly Abuja seasonal price updates <strong>only</strong> if you explicitly subscribe or opt in.</li>
                </ul>
              </section>

              <section className="space-y-2">
                <h2 className="text-base font-extrabold text-[#0f3e2e]">3. Data Protection &amp; Payment Security</h2>
                <p>
                  We do not sell, rent, or trade your personal details to third parties. Order records are stored in access-controlled encrypted databases with strict row-level security so customers only access their own orders. Online card, transfer, and USSD payments are handled securely via PCI-DSS compliant Nigerian payment processors — MarketBasket Abuja never stores your full card number or CVV.
                </p>
              </section>

              <section className="space-y-2">
                <h2 className="text-base font-extrabold text-[#0f3e2e]">4. Your Rights Under Nigeria NDPA</h2>
                <p>
                  You may request access to, correction of, or deletion of your customer contact details, saved addresses, or price-alert subscription at any time by contacting our Abuja customer care desk below.
                </p>
              </section>
            </div>
          ) : (
            <div className="space-y-6 text-xs sm:text-sm text-stone-700 leading-relaxed">
              <section className="space-y-2">
                <h2 className="text-base font-extrabold text-[#0f3e2e]">1. Abuja Operating Hours &amp; Delivery Windows</h2>
                <p>
                  MarketBasket Abuja operates <strong>{BUSINESS_CONFIG.operatingHours}</strong> across Abuja FCT districts. Orders confirmed before <strong>4:30 PM WAT</strong> (Monday–Saturday) qualify for same-day fresh selection and doorstep dispatch. Orders placed after 4:30 PM or on Sundays are scheduled for the next morning&rsquo;s fresh dispatch window.
                </p>
              </section>

              <section className="space-y-2">
                <h2 className="text-base font-extrabold text-[#0f3e2e]">2. Pricing, Nigerian Measures &amp; Fresh Produce Variance</h2>
                <ul className="list-disc pl-5 space-y-1.5">
                  <li><strong>Catalogue Orders:</strong> All catalogue prices and zone-based Abuja dispatch fees are verified on our server at checkout and never silently increased after confirmation.</li>
                  <li><strong>Traditional Measures:</strong> Items sold in Nigerian measures (Paint Bucket, Mudu, Derica, Tubers, Bunches, Heaps) are hand-picked for freshness and fullness. Natural agricultural weight/size variations apply to whole tubers, fruits, and live/fresh produce.</li>
                  <li><strong>Custom Shopping List Quotations:</strong> Because raw foodstuff prices fluctuate daily, every itemized quotation displays a clear validity expiry (typically 24 hours). You may adjust quantities or decline a quotation at no cost before paying.</li>
                </ul>
              </section>

              <section className="space-y-2">
                <h2 className="text-base font-extrabold text-[#0f3e2e]">3. Approval-First Substitutions &amp; Instant Refunds</h2>
                <ul className="list-disc pl-5 space-y-1.5">
                  <li>If an ordered item does not meet our freshness standard on the day of shopping, our Abuja personal shopper will contact you first before making any substitution.</li>
                  <li>If you decline a proposed substitute, or if an item arrives damaged or missing (reported within 4 hours of delivery for perishables), we issue an instant item refund or replacement on the next dispatch.</li>
                  <li>Refunds are processed back to your original payment method or bank account within 1–3 business days.</li>
                </ul>
              </section>

              <section className="space-y-2">
                <h2 className="text-base font-extrabold text-[#0f3e2e]">4. 4-Digit Delivery Confirmation PIN</h2>
                <p>
                  Every active order generates a unique <strong>4-digit Delivery Confirmation PIN</strong> visible in your live tracker. Please inspect your basket on arrival and share your PIN with the rider <strong>only at physical handover</strong>. Sharing the PIN confirms safe receipt of your order.
                </p>
              </section>
            </div>
          )}

          {/* Direct Support Strip */}
          <footer className="pt-6 border-t border-stone-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-[#FAF8F4] -mx-6 -mb-6 sm:-mx-10 sm:-mb-10 px-6 sm:px-10 py-5 rounded-b-2xl">
            <div className="text-xs">
              <p className="font-bold text-stone-900">Questions about these terms or your data?</p>
              <p className="text-stone-500 mt-0.5">{BUSINESS_CONFIG.operatingHours}</p>
            </div>
            <div className="flex flex-wrap gap-2 text-xs font-bold">
              <a
                href={getSupportWhatsAppHref()}
                target="_blank"
                rel="noopener noreferrer"
                className="bg-[#0f3e2e] hover:bg-[#16533f] text-white px-3.5 py-2 rounded-lg inline-flex items-center gap-1.5 transition-colors"
              >
                <MessageCircle className="w-3.5 h-3.5 text-emerald-300" />
                <span>WhatsApp</span>
              </a>
              <a
                href={getSupportPhoneHref()}
                className="bg-white hover:bg-stone-50 text-stone-800 border border-stone-300 px-3.5 py-2 rounded-lg inline-flex items-center gap-1.5 transition-colors"
              >
                <Phone className="w-3.5 h-3.5 text-[#E67E22]" />
                <span>Call Desk</span>
              </a>
              <a
                href={getSupportEmailHref()}
                className="bg-white hover:bg-stone-50 text-stone-800 border border-stone-300 px-3.5 py-2 rounded-lg inline-flex items-center gap-1.5 transition-colors"
              >
                <Mail className="w-3.5 h-3.5 text-[#0f3e2e]" />
                <span>Email</span>
              </a>
            </div>
          </footer>
        </article>
      </div>
    </div>
  );
};
