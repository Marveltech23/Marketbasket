import React from 'react';
import { useApp } from '../context/AppContext';
import {
  BUSINESS_CONFIG,
  getSupportEmailHref,
  getSupportPhoneHref,
  getSupportWhatsAppHref,
} from '../lib/businessConfig';
import { Card, Tabs } from './ui';
import { ShieldCheck, FileText, ArrowLeft, Phone, Mail, MessageCircle } from 'lucide-react';

interface LegalPageProps {
  mode: 'privacy' | 'terms';
}

export const LegalPage: React.FC<LegalPageProps> = ({ mode }) => {
  const { setActiveTab, minOrder } = useApp();
  const isPrivacy = mode === 'privacy';

  return (
    <div className="py-10 sm:py-16 bg-canvas min-h-screen">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
          <button
            type="button"
            onClick={() => {
              setActiveTab('home');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="inline-flex items-center gap-1.5 min-h-[40px] text-[14px] font-medium text-brand hover:text-brand-hover transition-colors"
          >
            <ArrowLeft className="w-4 h-4" strokeWidth={1.75} />
            <span>Back to Home</span>
          </button>

          <Tabs
            ariaLabel="Legal document"
            items={[
              { id: 'privacy', label: 'Privacy Policy' },
              { id: 'terms', label: 'Terms & Refunds' },
            ]}
            activeId={mode}
            onChange={(id) => {
              setActiveTab(id);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />
        </div>

        <Card className="overflow-hidden">
          <article className="p-6 sm:p-10 space-y-8">
            <header className="border-b border-line pb-6">
              <div className="inline-flex items-center gap-2 text-[13px] font-medium text-ink-muted mb-2">
                {isPrivacy ? (
                  <ShieldCheck className="w-4 h-4 text-brand" strokeWidth={1.75} />
                ) : (
                  <FileText className="w-4 h-4 text-brand" strokeWidth={1.75} />
                )}
                <span>
                  {isPrivacy ? 'Nigeria Data Protection Act (NDPA) Notice' : 'Customer Service Agreement'}
                </span>
              </div>
              <h1 className="text-[24px] sm:text-[28px] font-semibold text-ink tracking-[-0.02em] leading-[1.15]">
                {isPrivacy ? 'Privacy Policy' : 'Terms of Service, Delivery & Refund Policy'}
              </h1>
              <p className="text-[13px] text-ink-muted mt-2">
                Effective Date: {new Date().getFullYear()} &middot; Applies to {BUSINESS_CONFIG.brandName} ({BUSINESS_CONFIG.city})
              </p>
            </header>

            {isPrivacy ? (
              <div className="space-y-6 text-[15px] text-ink-secondary leading-[1.6]">
                <section className="space-y-2">
                  <h2 className="text-[18px] font-semibold text-ink tracking-[-0.02em]">
                    1. Information We Collect
                  </h2>
                  <p>
                    To fulfil foodstuff orders and custom shopping lists across Abuja FCT, we collect only the details needed to shop, quote, and deliver accurately:
                  </p>
                  <ul className="list-disc pl-5 space-y-2">
                    <li>
                      <strong className="font-semibold text-ink">Contact &amp; Delivery Information:</strong> Your name, phone/WhatsApp number, email address, Abuja district, street address, landmark, and optional delivery instructions.
                    </li>
                    <li>
                      <strong className="font-semibold text-ink">Order &amp; Custom List Records:</strong> Items selected, custom shopping list notes, and any handwritten list photo you choose to attach (images are automatically sanitized to remove hidden GPS/camera EXIF metadata before storage).
                    </li>
                    <li>
                      <strong className="font-semibold text-ink">Optional District Detection:</strong> If you tap &ldquo;Auto-detect&rdquo; for your Abuja district, your browser asks permission for a one-time coordinate check to match your nearest delivery zone. We never track your background location.
                    </li>
                  </ul>
                </section>

                <section className="space-y-2">
                  <h2 className="text-[18px] font-semibold text-ink tracking-[-0.02em]">
                    2. How We Use Your Information
                  </h2>
                  <ul className="list-disc pl-5 space-y-2">
                    <li>To source your fresh foodstuffs, issue itemized quotations, coordinate Abuja dispatch riders, and verify safe handover using your 4-digit Delivery Confirmation PIN.</li>
                    <li>To send order, quotation, and dispatch updates via live tracker, WhatsApp, phone, or email.</li>
                    <li>
                      To send weekly Abuja seasonal price updates <strong className="font-semibold text-ink">only</strong> if you explicitly subscribe or opt in.
                    </li>
                  </ul>
                </section>

                <section className="space-y-2">
                  <h2 className="text-[18px] font-semibold text-ink tracking-[-0.02em]">
                    3. Data Protection &amp; Payment Security
                  </h2>
                  <p>
                    We do not sell, rent, or trade your personal details to third parties. Order records are stored in access-controlled encrypted databases with strict row-level security so customers only access their own orders. Online card, transfer, and USSD payments are handled securely by Paystack, a PCI-DSS compliant payment company. Support chats are handled by tawk.to; please never share a card number, PIN or one-time code in a chat. Food Basket never stores your full card number or CVV.
                  </p>
                </section>

                <section className="space-y-2">
                  <h2 className="text-[18px] font-semibold text-ink tracking-[-0.02em]">
                    4. Your Rights Under Nigeria NDPA
                  </h2>
                  <p>
                    You may request access to, correction of, or deletion of your customer contact details, saved addresses, or price-alert subscription at any time by contacting our Abuja customer care desk below.
                  </p>
                </section>
              </div>
            ) : (
              <div className="space-y-6 text-[15px] text-ink-secondary leading-[1.6]">
                <section className="space-y-2">
                  <h2 className="text-[18px] font-semibold text-ink tracking-[-0.02em]">
                    1. Opening Hours, Delivery Days &amp; Minimum Order
                  </h2>
                  <p>
                    Food Basket operates <strong className="font-semibold text-ink">{BUSINESS_CONFIG.operatingHours}</strong> across Abuja FCT districts. We deliver every <strong className="font-semibold text-ink">Wednesday and Saturday</strong>. Orders paid by Monday 8:00 PM go out on Wednesday, and orders paid by Thursday 8:00 PM go out on Saturday. If your payment is confirmed after a cut-off, your order goes out on the next delivery day. The minimum order is <strong className="font-semibold text-ink">₦{minOrder.toLocaleString()}</strong>.
                  </p>
                </section>

                <section className="space-y-2">
                  <h2 className="text-[18px] font-semibold text-ink tracking-[-0.02em]">
                    2. Pricing, Nigerian Measures &amp; Fresh Produce Variance
                  </h2>
                  <ul className="list-disc pl-5 space-y-2">
                    <li>
                      <strong className="font-semibold text-ink">Catalogue Orders:</strong> All catalogue prices are verified on our server at checkout and never silently increased after confirmation. The price you see is the full price you pay; there is no separate delivery charge and nothing to pay the rider.
                    </li>
                    <li>
                      <strong className="font-semibold text-ink">Traditional Measures:</strong> Items sold in Nigerian measures (Paint Bucket, Mudu, Derica, Tubers, Bunches, Heaps) are hand-picked for freshness and fullness. Natural agricultural weight/size variations apply to whole tubers, fruits, and live/fresh produce.
                    </li>
                    <li>
                      <strong className="font-semibold text-ink">Custom Shopping List Quotations:</strong> Because raw foodstuff prices fluctuate daily, every itemized quotation displays a clear validity expiry (typically 24 hours). You may adjust quantities or decline a quotation at no cost before paying.
                    </li>
                  </ul>
                </section>

                <section className="space-y-2">
                  <h2 className="text-[18px] font-semibold text-ink tracking-[-0.02em]">
                    3. Approval-First Substitutions &amp; Instant Refunds
                  </h2>
                  <ul className="list-disc pl-5 space-y-2">
                    <li>If an ordered item does not meet our freshness standard on the day of shopping, our Abuja personal shopper will contact you first before making any substitution.</li>
                    <li>If you decline a proposed substitute, or if an item arrives damaged or missing (reported within 4 hours of delivery for perishables), we issue an instant item refund or replacement on the next dispatch.</li>
                    <li>Refunds are processed back to your original payment method or bank account within 1–3 business days.</li>
                  </ul>
                </section>

                <section className="space-y-2">
                  <h2 className="text-[18px] font-semibold text-ink tracking-[-0.02em]">
                    4. 4-Digit Delivery Confirmation PIN
                  </h2>
                  <p>
                    Every active order generates a unique <strong className="font-semibold text-ink">4-digit Delivery Confirmation PIN</strong> visible in your live tracker. Please inspect your basket on arrival and share your PIN with the rider <strong className="font-semibold text-ink">only at physical handover</strong>. Sharing the PIN confirms safe receipt of your order.
                  </p>
                </section>
              </div>
            )}
          </article>

          {/* Direct Support Strip */}
          <footer className="px-6 sm:px-10 py-5 border-t border-line bg-subtle flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <p className="text-[14px] font-semibold text-ink">
                Questions about these terms or your data?
              </p>
              <p className="text-[13px] text-ink-muted mt-0.5">{BUSINESS_CONFIG.operatingHours}</p>
            </div>
            <div className="flex flex-wrap gap-2 text-[13px] font-medium">
              <a
                href={getSupportWhatsAppHref()}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[40px] bg-brand hover:bg-brand-hover text-ink-inverse px-4 py-2 rounded-control inline-flex items-center gap-2 transition-colors"
              >
                <MessageCircle className="w-4 h-4" strokeWidth={1.75} />
                <span>WhatsApp</span>
              </a>
              <a
                href={getSupportPhoneHref()}
                className="min-h-[40px] bg-surface hover:bg-canvas text-ink border border-line-strong px-4 py-2 rounded-control inline-flex items-center gap-2 transition-colors"
              >
                <Phone className="w-4 h-4 text-ink-secondary" strokeWidth={1.75} />
                <span>Call Desk</span>
              </a>
              <a
                href={getSupportEmailHref()}
                className="min-h-[40px] bg-surface hover:bg-canvas text-ink border border-line-strong px-4 py-2 rounded-control inline-flex items-center gap-2 transition-colors"
              >
                <Mail className="w-4 h-4 text-ink-secondary" strokeWidth={1.75} />
                <span>Email</span>
              </a>
            </div>
          </footer>
        </Card>
      </div>
    </div>
  );
};
