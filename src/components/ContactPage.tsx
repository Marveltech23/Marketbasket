import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { 
  Phone, 
  Mail, 
  MapPin, 
  Clock, 
  ShieldCheck, 
  CheckCircle2, 
  Send, 
  HelpCircle,
  Truck,
  RotateCcw
} from 'lucide-react';

export const ContactPage: React.FC = () => {
  const { districts, showToast } = useApp();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [subject, setSubject] = useState('General Foodstuff Inquiry');
  const [message, setMessage] = useState('');
  const [sent, setSent] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSent(true);
    showToast('Your message has been sent to our Abuja customer support desk', 'success');
  };

  return (
    <div className="py-12 bg-[#FCFAF6] min-h-screen">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* Header */}
        <div className="text-center max-w-2xl mx-auto mb-12">
          <span className="text-xs font-bold uppercase tracking-wider text-[#E67E22] block mb-1">
            Abuja Customer Care & Operations
          </span>
          <h1 className="text-3xl sm:text-4xl font-black text-[#0f3e2e] font-display">
            Contact & Support
          </h1>
          <p className="text-xs sm:text-sm text-stone-600 mt-2">
            Have questions about local market sourcing, wholesale restaurant orders, or delivery timing? We are here to help.
          </p>
        </div>

        {/* 3 Contact Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-12">
          <div className="bg-white p-6 rounded-3xl border border-stone-200/80 shadow-xs flex items-start gap-4">
            <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-[#0f3e2e] flex items-center justify-center shrink-0">
              <Phone className="w-6 h-6" />
            </div>
            <div>
              <h3 className="font-bold text-sm text-stone-900">Phone & WhatsApp</h3>
              <p className="text-xs text-stone-600 mt-1 font-mono">+234 (0) 803 821 0044</p>
              <p className="text-[11px] text-stone-400 mt-0.5">Direct line to market desk</p>
            </div>
          </div>

          <div className="bg-white p-6 rounded-3xl border border-stone-200/80 shadow-xs flex items-start gap-4">
            <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-[#0f3e2e] flex items-center justify-center shrink-0">
              <Mail className="w-6 h-6" />
            </div>
            <div>
              <h3 className="font-bold text-sm text-stone-900">Email Support</h3>
              <p className="text-xs text-stone-600 mt-1">support@marketbasket.ng</p>
              <p className="text-[11px] text-stone-400 mt-0.5">Replies within 1 hour</p>
            </div>
          </div>

          <div className="bg-white p-6 rounded-3xl border border-stone-200/80 shadow-xs flex items-start gap-4">
            <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-[#0f3e2e] flex items-center justify-center shrink-0">
              <MapPin className="w-6 h-6 text-[#E67E22]" />
            </div>
            <div>
              <h3 className="font-bold text-sm text-stone-900">Abuja Operations Hub</h3>
              <p className="text-xs text-stone-600 mt-1">Wuse 2 & Utako Produce Yard</p>
              <p className="text-[11px] text-stone-400 mt-0.5">Abuja, FCT, Nigeria</p>
            </div>
          </div>
        </div>

        {/* Form and Policies Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start mb-16">
          
          {/* Contact Form (6 cols) */}
          <div className="lg:col-span-6 bg-white rounded-3xl border border-stone-200 shadow-xs p-6 sm:p-8">
            <h2 className="text-lg font-bold text-stone-900 mb-1">Send a Message</h2>
            <p className="text-xs text-stone-500 mb-6">Fill the form below and our team will get back to you promptly.</p>

            {sent ? (
              <div className="p-6 bg-emerald-50 rounded-2xl border border-emerald-200 text-center space-y-3">
                <CheckCircle2 className="w-10 h-10 text-emerald-600 mx-auto" />
                <h3 className="text-sm font-bold text-emerald-950">Thank You!</h3>
                <p className="text-xs text-stone-600">Your message has been received. Our team will contact you shortly.</p>
                <button
                  type="button"
                  onClick={() => setSent(false)}
                  className="text-xs font-bold text-[#0f3e2e] underline pt-2"
                >
                  Send another message
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4 text-xs">
                <div>
                  <label className="block text-stone-700 font-semibold mb-1">Your Full Name *</label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Hajiya Maryam"
                    className="w-full p-2.5 rounded-xl border border-stone-300 focus:ring-2 focus:ring-[#0f3e2e] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-stone-700 font-semibold mb-1">Email Address *</label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="e.g. maryam@example.com"
                    className="w-full p-2.5 rounded-xl border border-stone-300 focus:ring-2 focus:ring-[#0f3e2e] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-stone-700 font-semibold mb-1">Subject</label>
                  <select
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    className="w-full p-2.5 rounded-xl border border-stone-300 bg-white font-medium"
                  >
                    <option value="General Foodstuff Inquiry">General Foodstuff Inquiry</option>
                    <option value="Restaurant / Bulk Sourcing">Restaurant / Bulk Sourcing</option>
                    <option value="Custom Quotation Question">Custom Quotation Question</option>
                    <option value="Delivery Delay / Dispatch">Delivery Delay / Dispatch</option>
                  </select>
                </div>

                <div>
                  <label className="block text-stone-700 font-semibold mb-1">Your Message *</label>
                  <textarea
                    rows={4}
                    required
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="How can we assist you with your market run today?"
                    className="w-full p-2.5 rounded-xl border border-stone-300 focus:ring-2 focus:ring-[#0f3e2e] focus:outline-none"
                  />
                </div>

                <button
                  type="submit"
                  className="w-full bg-[#0f3e2e] hover:bg-[#16533f] text-white py-3 rounded-xl font-bold text-xs shadow-md transition-all flex items-center justify-center gap-2"
                >
                  <Send className="w-4 h-4 text-emerald-300" />
                  <span>Send Message</span>
                </button>
              </form>
            )}
          </div>

          {/* Business & Delivery Policies (6 cols) */}
          <div className="lg:col-span-6 space-y-6">
            
            {/* Substitution & Refund Policy Card */}
            <div className="bg-white rounded-3xl border border-stone-200 shadow-xs p-6 sm:p-8 space-y-3">
              <div className="flex items-center gap-2 text-emerald-900 font-bold text-sm">
                <RotateCcw className="w-5 h-5 text-[#E67E22]" />
                <span>Our Transparent Substitution & Refund Policy</span>
              </div>
              <p className="text-xs text-stone-600 leading-relaxed">
                We believe in 100% transparency. If an item requested or ordered is unavailable at the market:
              </p>
              <ul className="space-y-2 text-xs text-stone-600">
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <span><strong>Customer Approval Required:</strong> We never swap an item or change a size without calling or messaging you first.</span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <span><strong>Prompt Refund:</strong> If you decline a substitute, you are credited immediately for that specific item.</span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <span><strong>No Hidden Price Increases:</strong> Your confirmed total is never silently inflated.</span>
                </li>
              </ul>
            </div>

            {/* Abuja Delivery Zones Table Card */}
            <div className="bg-white rounded-3xl border border-stone-200 shadow-xs p-6 space-y-3">
              <div className="flex items-center gap-2 text-stone-900 font-bold text-sm">
                <Truck className="w-5 h-5 text-emerald-700" />
                <span>Delivery Coverage & Pricing Across Abuja</span>
              </div>
              <p className="text-[11px] text-stone-500">
                Dispatch rates are calculated transparently based on distance from central distribution hubs:
              </p>

              <div className="max-h-52 overflow-y-auto border border-stone-200 rounded-xl divide-y divide-stone-100 text-xs">
                {districts.map(d => (
                  <div key={d.id} className="p-2.5 flex items-center justify-between">
                    <div>
                      <span className="font-semibold text-stone-800">{d.name}</span>
                      <span className="text-[10px] text-stone-400 block">{d.zone} • {d.estimatedHours}</span>
                    </div>
                    <span className="font-bold text-[#0f3e2e]">₦{d.deliveryFee.toLocaleString()}</span>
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
