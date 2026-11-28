import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import {
  BUSINESS_CONFIG,
  getSupportEmailHref,
  getSupportPhoneHref,
  getSupportWhatsAppHref,
} from '../lib/businessConfig';
import {
  Phone,
  Mail,
  MapPin,
  Send,
  CheckCircle2,
  RotateCcw,
  Truck,
  MessageCircle,
} from 'lucide-react';

export const ContactPage: React.FC = () => {
  const { districts, submitContactInquiry } = useApp();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [subject, setSubject] = useState('General Foodstuff Inquiry');
  const [message, setMessage] = useState('');
  const [sent, setSent] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.trim() || !message.trim()) return;
    await submitContactInquiry({
      name: name.trim(),
      email: email.trim(),
      subject,
      message: message.trim(),
    });
    setSent(true);
    setName('');
    setEmail('');
    setMessage('');
  };

  return (
    <div className="py-10 sm:py-16 bg-[#FCFAF6] min-h-screen">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Editorial Page Header */}
        <div className="pb-8 mb-10 border-b border-stone-200 max-w-2xl">
          <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#C85A17] mb-1.5">
            Abuja Customer Care &amp; Operations
          </p>
          <h1 className="text-3xl sm:text-4xl font-extrabold text-[#0f3e2e] font-display tracking-tight">
            Contact &amp; Delivery Coverage
          </h1>
          <p className="text-sm text-stone-600 mt-2 leading-relaxed">
            Have questions about your foodstuff order, bulk restaurant supply, or delivery timing? Reach our Abuja order desk directly.
          </p>
        </div>

        {/* Hairline-Divided Direct Contact Strip (No 3 Repetitive Cards) */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 md:gap-0 md:divide-x md:divide-stone-200 pb-10 mb-12 border-b border-stone-200 text-xs">
          <div className="md:pr-8 flex items-start gap-3">
            <Phone className="w-4 h-4 text-[#0f3e2e] shrink-0 mt-0.5" />
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-stone-400">
                Phone &amp; WhatsApp
              </p>
              <a
                href={getSupportPhoneHref()}
                className="text-sm font-bold text-stone-900 hover:text-[#0f3e2e] underline decoration-stone-300 underline-offset-2 mt-1 num inline-block"
              >
                {BUSINESS_CONFIG.supportPhoneDisplay}
              </a>
              <p className="text-stone-500 mt-0.5">{BUSINESS_CONFIG.operatingHours}</p>
              <a
                href={getSupportWhatsAppHref()}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-2 inline-flex items-center gap-1.5 bg-[#0f3e2e] hover:bg-[#16533f] text-white font-bold px-3 py-1.5 rounded-lg text-[11px] transition-colors"
              >
                <MessageCircle className="w-3.5 h-3.5 text-emerald-300" />
                <span>Chat on WhatsApp</span>
              </a>
            </div>
          </div>

          <div className="md:px-8 flex items-start gap-3">
            <Mail className="w-4 h-4 text-[#0f3e2e] shrink-0 mt-0.5" />
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-stone-400">
                Email Support
              </p>
              <a
                href={getSupportEmailHref('MarketBasket Abuja Inquiry')}
                className="text-sm font-bold text-stone-900 hover:text-[#0f3e2e] underline decoration-stone-300 underline-offset-2 mt-1 inline-block break-all"
              >
                {BUSINESS_CONFIG.supportEmail}
              </a>
              <p className="text-stone-500 mt-0.5">Replies within 1 business hour</p>
            </div>
          </div>

          <div className="md:pl-8 flex items-start gap-3">
            <MapPin className="w-4 h-4 text-[#E67E22] shrink-0 mt-0.5" />
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-stone-400">
                Operations Desk
              </p>
              <p className="text-sm font-bold text-stone-900 mt-1">MarketBasket Dispatch Hub</p>
              <p className="text-stone-500 mt-0.5">Abuja, FCT, Nigeria</p>
            </div>
          </div>
        </div>

        {/* Asymmetric 12-Col Form & Policies Split */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
          {/* Left: Clean Message Form (6 cols) */}
          <div className="lg:col-span-6 bg-white rounded-xl border border-stone-200 p-6 sm:p-8">
            <h2 className="text-lg font-extrabold text-[#0f3e2e]">Send a Message</h2>
            <p className="text-xs text-stone-500 mt-1 mb-6">
              Fill out the form below and our Abuja team will follow up promptly.
            </p>

            {sent ? (
              <div className="p-6 rounded-lg bg-[#EBF4EE] border border-emerald-200 space-y-2">
                <div className="flex items-center gap-2 text-[#0f3e2e] font-bold text-sm">
                  <CheckCircle2 className="w-5 h-5" />
                  <span>Message Received</span>
                </div>
                <p className="text-xs text-stone-700 leading-relaxed">
                  Thank you for reaching out. Our Abuja customer care desk will respond shortly.
                </p>
                <button
                  type="button"
                  onClick={() => setSent(false)}
                  className="text-xs font-bold text-[#0f3e2e] underline pt-2 inline-block"
                >
                  Send another message
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4 text-xs">
                <div>
                  <label className="block text-stone-700 font-semibold mb-1.5">Full Name *</label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Hajiya Maryam"
                    className="w-full px-3 py-2.5 rounded-lg border border-stone-300 focus:outline-none focus:border-[#0f3e2e]"
                  />
                </div>

                <div>
                  <label className="block text-stone-700 font-semibold mb-1.5">Email Address *</label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="e.g. maryam@example.com"
                    className="w-full px-3 py-2.5 rounded-lg border border-stone-300 focus:outline-none focus:border-[#0f3e2e]"
                  />
                </div>

                <div>
                  <label className="block text-stone-700 font-semibold mb-1.5">Subject</label>
                  <select
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-lg border border-stone-300 bg-white font-medium focus:outline-none focus:border-[#0f3e2e]"
                  >
                    <option value="General Foodstuff Inquiry">General Foodstuff Inquiry</option>
                    <option value="Restaurant / Bulk Supply">Restaurant / Bulk Supply</option>
                    <option value="Custom Quotation Question">Custom Quotation Question</option>
                    <option value="Delivery Timing / Dispatch">Delivery Timing / Dispatch</option>
                  </select>
                </div>

                <div>
                  <label className="block text-stone-700 font-semibold mb-1.5">Message *</label>
                  <textarea
                    rows={4}
                    required
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="How can we help with your foodstuff order today?"
                    className="w-full px-3 py-2.5 rounded-lg border border-stone-300 focus:outline-none focus:border-[#0f3e2e]"
                  />
                </div>

                <button
                  type="submit"
                  className="w-full bg-[#0f3e2e] hover:bg-[#16533f] text-white py-3 rounded-lg font-bold text-xs transition-colors flex items-center justify-center gap-2"
                >
                  <Send className="w-3.5 h-3.5 text-emerald-200" />
                  <span>Send Message</span>
                </button>
              </form>
            )}
          </div>

          {/* Right: Policies & Abuja Delivery Schedule (6 cols) */}
          <div className="lg:col-span-6 space-y-10">
            {/* Substitution & Refund Policy */}
            <div className="space-y-3">
              <div className="flex items-center gap-2 text-[#0f3e2e] font-bold text-sm">
                <RotateCcw className="w-4 h-4 text-[#E67E22]" />
                <span>Transparent Substitution &amp; Refund Policy</span>
              </div>
              <p className="text-xs text-stone-600 leading-relaxed">
                If any item on your order does not meet our freshness standard on the day of shopping:
              </p>
              <ul className="space-y-2.5 text-xs text-stone-700 pt-1">
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[#0f3e2e] shrink-0 mt-0.5" />
                  <span>
                    <strong className="text-stone-900">Approval First:</strong> We never swap a variety or measure without calling or messaging you first.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[#0f3e2e] shrink-0 mt-0.5" />
                  <span>
                    <strong className="text-stone-900">Instant Item Refund:</strong> Decline any substitute and receive an immediate refund for that item.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[#0f3e2e] shrink-0 mt-0.5" />
                  <span>
                    <strong className="text-stone-900">Locked Checkout Totals:</strong> Confirmed prices are never silently inflated.
                  </span>
                </li>
              </ul>
            </div>

            {/* Abuja Delivery Zones Table */}
            <div className="pt-8 border-t border-stone-200 space-y-3">
              <div className="flex items-center gap-2 text-[#0f3e2e] font-bold text-sm">
                <Truck className="w-4 h-4 text-[#0f3e2e]" />
                <span>Abuja Delivery Zones &amp; Dispatch Fees</span>
              </div>
              <p className="text-xs text-stone-500">
                Flat zone-based dispatch fees across Abuja FCT:
              </p>

              <div className="max-h-64 overflow-y-auto bg-white border border-stone-200 rounded-xl divide-y divide-stone-100 text-xs">
                {districts.map((d) => (
                  <div key={d.id} className="px-4 py-2.5 flex items-center justify-between">
                    <div>
                      <span className="font-semibold text-stone-900">{d.name}</span>
                      <span className="text-[11px] text-stone-400 block">
                        {d.zone} &middot; {d.estimatedHours}
                      </span>
                    </div>
                    <span className="font-bold text-[#0f3e2e] num">
                      ₦{d.deliveryFee.toLocaleString()}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
