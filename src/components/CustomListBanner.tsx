import React from 'react';
import { useApp } from '../context/AppContext';
import { ArrowRight, ShieldCheck } from 'lucide-react';

export const CustomListBanner: React.FC = () => {
  const { setActiveTab } = useApp();

  const steps = [
    { num: '01', title: 'Send Your List', desc: 'Type out items, measures, and preferred varieties.' },
    { num: '02', title: 'Receive Itemized Quote', desc: 'We verify live daily prices and delivery fee.' },
    { num: '03', title: 'Approve & Pay', desc: 'Zero payment until you review and approve.' },
    { num: '04', title: 'Doorstep Delivery', desc: 'Hand-picked, packed hygienically, and dispatched.' },
  ];

  return (
    <section className="bg-[#0f3e2e] text-white border-y border-emerald-950">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
          {/* Left Editorial Statement (7 cols) */}
          <div className="lg:col-span-7 space-y-5">
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#F39C4F]">
              Signature Service &middot; Custom Market Run
            </p>

            <h2 className="text-3xl sm:text-4xl font-extrabold font-display tracking-tight leading-[1.1] max-w-xl">
              Can&apos;t Find Everything on Your Shopping List?
            </h2>

            <p className="text-sm sm:text-base text-emerald-100/85 leading-relaxed max-w-xl">
              Send us your full foodstuff list, and we&apos;ll handle the shopping and quality checks for you. You&apos;ll receive an itemized quotation to review and approve before paying a single naira.
            </p>

            <div className="pt-2 flex flex-col sm:flex-row sm:items-center gap-4">
              <button
                onClick={() => {
                  setActiveTab('custom-list');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="bg-[#E67E22] hover:bg-[#D35400] text-white font-bold text-sm px-6 py-3.5 rounded-lg transition-colors inline-flex items-center justify-center gap-2 group"
              >
                <span>Create My Shopping List</span>
                <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
              </button>

              <div className="flex items-center gap-2 text-xs text-emerald-200/90">
                <ShieldCheck className="w-4 h-4 text-emerald-300 shrink-0" />
                <span>Zero upfront charge on submission</span>
              </div>
            </div>
          </div>

          {/* Right Architectural Numbered Steps (5 cols) */}
          <div className="lg:col-span-5 divide-y divide-white/15 border-t border-b border-white/15">
            {steps.map((s) => (
              <div key={s.num} className="py-4 flex items-baseline gap-4">
                <span className="text-xs font-bold text-[#F39C4F] num shrink-0">
                  {s.num}
                </span>
                <div>
                  <h3 className="text-sm font-bold text-white">{s.title}</h3>
                  <p className="text-xs text-emerald-100/75 mt-0.5 leading-relaxed">
                    {s.desc}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};
