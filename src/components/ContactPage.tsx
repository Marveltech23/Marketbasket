import React, { useState } from 'react';
import { isLiveChatConfigured, openSupportChat } from '../lib/liveChat';
import { useApp } from '../context/AppContext';
import {
  BUSINESS_CONFIG,
  getSupportEmailHref,
  getSupportPhoneHref,
  getSupportWhatsAppHref,
} from '../lib/businessConfig';
import { Button, Card, FieldLabel, Input, Select, StatePanel, Textarea } from './ui';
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
    <div className="py-10 sm:py-16 bg-canvas min-h-screen">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Page Header */}
        <div className="pb-8 mb-10 border-b border-line max-w-2xl">
          <p className="text-[13px] font-medium text-ink-muted mb-1.5">
            Abuja Customer Care &amp; Operations
          </p>
          <h1 className="text-[26px] sm:text-[28px] font-semibold text-ink tracking-[-0.02em] leading-[1.15]">
            Contact &amp; Delivery Coverage
          </h1>
          <p className="text-[15px] text-ink-secondary mt-2 leading-[1.55]">
            Have questions about your foodstuff order, bulk restaurant supply, or delivery timing? Reach our Abuja order desk directly.
          </p>
        </div>

        {/* Direct Contact Strip */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5 pb-10 mb-12 border-b border-line">
          <Card variant="subtle" className="p-5 flex items-start gap-3.5">
            <Phone className="w-4 h-4 text-brand shrink-0 mt-1" strokeWidth={1.75} />
            <div className="min-w-0">
              <p className="text-[13px] font-medium text-ink-muted">Phone &amp; WhatsApp</p>
              <a
                href={getSupportPhoneHref()}
                className="text-[15px] font-semibold text-ink hover:text-brand underline decoration-line-strong underline-offset-4 mt-1 num inline-block"
              >
                {BUSINESS_CONFIG.supportPhoneDisplay}
              </a>
              <p className="text-[13px] text-ink-muted mt-1">{BUSINESS_CONFIG.operatingHours}</p>
              <a
                href={getSupportWhatsAppHref()}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-3 inline-flex items-center gap-2 min-h-[40px] bg-brand hover:bg-brand-hover text-ink-inverse font-medium px-3.5 py-2 rounded-control text-[13px] transition-colors"
              >
                <MessageCircle className="w-4 h-4" strokeWidth={1.75} />
                <span>Chat on WhatsApp</span>
              </a>
              {isLiveChatConfigured() && (
                <button
                  type="button"
                  onClick={() => void openSupportChat()}
                  className="mt-2 block text-[13px] font-medium text-brand hover:underline min-h-[36px]"
                >
                  Or chat with us live here
                </button>
              )}
            </div>
          </Card>

          <Card variant="subtle" className="p-5 flex items-start gap-3.5">
            <Mail className="w-4 h-4 text-brand shrink-0 mt-1" strokeWidth={1.75} />
            <div className="min-w-0">
              <p className="text-[13px] font-medium text-ink-muted">Email Support</p>
              <a
                href={getSupportEmailHref('Food Basket Inquiry')}
                className="text-[15px] font-semibold text-ink hover:text-brand underline decoration-line-strong underline-offset-4 mt-1 inline-block break-all"
              >
                {BUSINESS_CONFIG.supportEmail}
              </a>
              <p className="text-[13px] text-ink-muted mt-1">Replies within 1 business hour</p>
            </div>
          </Card>

          <Card variant="subtle" className="p-5 flex items-start gap-3.5">
            <MapPin className="w-4 h-4 text-brand shrink-0 mt-1" strokeWidth={1.75} />
            <div className="min-w-0">
              <p className="text-[13px] font-medium text-ink-muted">Operations Desk</p>
              <p className="text-[15px] font-semibold text-ink mt-1">Food Basket Dispatch Hub</p>
              <p className="text-[13px] text-ink-muted mt-1">Abuja, FCT, Nigeria</p>
            </div>
          </Card>
        </div>

        {/* Form & Policies Split */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
          {/* Left: Message Form (6 cols) */}
          <Card className="lg:col-span-6 p-6 sm:p-8">
            <h2 className="text-[20px] font-semibold text-ink tracking-[-0.02em]">
              Send a Message
            </h2>
            <p className="text-[14px] text-ink-muted mt-1 mb-6">
              Fill out the form below and our Abuja team will follow up promptly.
            </p>

            {sent ? (
              <StatePanel
                tone="success"
                icon={<CheckCircle2 className="w-5 h-5 text-status-success" strokeWidth={1.75} />}
                title="Message Received"
                description="Thank you for reaching out. Our Abuja customer care desk will respond shortly."
                action={
                  <Button variant="secondary" size="sm" onClick={() => setSent(false)}>
                    Send another message
                  </Button>
                }
              />
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <FieldLabel htmlFor="contact-name">Full Name *</FieldLabel>
                  <Input
                    id="contact-name"
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Hajiya Maryam"
                  />
                </div>

                <div>
                  <FieldLabel htmlFor="contact-email">Email Address *</FieldLabel>
                  <Input
                    id="contact-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="e.g. maryam@example.com"
                  />
                </div>

                <div>
                  <FieldLabel htmlFor="contact-subject">Subject</FieldLabel>
                  <Select
                    id="contact-subject"
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                  >
                    <option value="General Foodstuff Inquiry">General Foodstuff Inquiry</option>
                    <option value="Restaurant / Bulk Supply">Restaurant / Bulk Supply</option>
                    <option value="Custom Quotation Question">Custom Quotation Question</option>
                    <option value="Delivery Timing / Dispatch">Delivery Timing / Dispatch</option>
                  </Select>
                </div>

                <div>
                  <FieldLabel htmlFor="contact-message">Message *</FieldLabel>
                  <Textarea
                    id="contact-message"
                    rows={4}
                    required
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="How can we help with your foodstuff order today?"
                  />
                </div>

                <Button type="submit" size="lg" className="w-full">
                  <Send className="w-4 h-4" strokeWidth={1.75} />
                  <span>Send Message</span>
                </Button>
              </form>
            )}
          </Card>

          {/* Right: Policies & Abuja Delivery Schedule (6 cols) */}
          <div className="lg:col-span-6 space-y-10">
            <div className="space-y-3">
              <div className="flex items-center gap-2 text-ink font-semibold text-[18px] tracking-[-0.02em]">
                <RotateCcw className="w-4 h-4 text-brand shrink-0" strokeWidth={1.75} />
                <span>Transparent Substitution &amp; Refund Policy</span>
              </div>
              <p className="text-[14px] text-ink-secondary leading-[1.55]">
                If any item on your order does not meet our freshness standard on the day of shopping:
              </p>
              <ul className="space-y-3 text-[14px] text-ink-secondary pt-1">
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-brand shrink-0 mt-1" strokeWidth={1.75} />
                  <span>
                    <strong className="font-semibold text-ink">Approval First:</strong> We never swap a variety or measure without calling or messaging you first.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-brand shrink-0 mt-1" strokeWidth={1.75} />
                  <span>
                    <strong className="font-semibold text-ink">Instant Item Refund:</strong> Decline any substitute and receive an immediate refund for that item.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-brand shrink-0 mt-1" strokeWidth={1.75} />
                  <span>
                    <strong className="font-semibold text-ink">Locked Checkout Totals:</strong> Confirmed prices are never silently inflated.
                  </span>
                </li>
              </ul>
            </div>

            {/* Abuja Delivery Zones List */}
            <div className="pt-8 border-t border-line space-y-3">
              <div className="flex items-center gap-2 text-ink font-semibold text-[18px] tracking-[-0.02em]">
                <Truck className="w-4 h-4 text-brand shrink-0" strokeWidth={1.75} />
                <span>Abuja Delivery Coverage Zones</span>
              </div>
              <p className="text-[14px] text-ink-muted">
                We deliver across Abuja FCT via dedicated dispatch (custom fare confirmed per order):
              </p>

              <Card className="max-h-72 overflow-y-auto divide-y divide-line">
                {districts.map((d) => (
                  <div key={d.id} className="px-4 py-3 flex items-center justify-between gap-3">
                    <div>
                      <span className="text-[14px] font-medium text-ink">{d.name}</span>
                      <span className="text-[13px] text-ink-muted block">
                        {d.zone}
                      </span>
                    </div>
                    <span className="text-[12px] font-medium text-ink-secondary shrink-0">
                      Custom fare
                    </span>
                  </div>
                ))}
              </Card>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
