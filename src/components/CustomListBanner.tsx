import React from 'react';
import { useApp } from '../context/AppContext';
import { ClipboardList, ArrowRight, ShieldCheck, CheckCircle2 } from 'lucide-react';

export const CustomListBanner: React.FC = () => {
  const { setActiveTab } = useApp();

  return (
    <section className="py-12 bg-[#FCFAF6]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="relative rounded-3xl overflow-hidden bg-gradient-to-r from-[#0f3e2e] via-[#154c39] to-[#0a2c20] text-white p-8 sm:p-12 shadow-elevated border border-emerald-900">
          
          {/* Background Decorative Accents */}
          <div className="absolute top-0 right-0 -mt-10 -mr-10 w-72 h-72 rounded-full bg-emerald-400/10 blur-2xl pointer-events-none" />
          <div className="absolute bottom-0 left-1/3 -mb-10 w-60 h-60 rounded-full bg-amber-400/10 blur-2xl pointer-events-none" />

          <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            
            {/* Left Content (8 cols) */}
            <div className="lg:col-span-8 space-y-4">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 backdrop-blur-md text-amber-300 text-xs font-bold border border-white/10">
                <ClipboardList className="w-3.5 h-3.5 text-[#E67E22]" />
                <span>Signature Service • Your List. Our Market Run.</span>
              </div>

              <h2 className="text-2xl sm:text-4xl font-black font-display tracking-tight text-white leading-tight">
                Can’t Find Everything on Your List?
              </h2>

              <p className="text-emerald-100 text-sm sm:text-base leading-relaxed max-w-2xl font-normal">
                Send us your shopping list, and we’ll source the items from local markets for you. You’ll receive an itemized quotation to review and approve before paying a single naira.
              </p>

              {/* Workflow Pill Steps */}
              <div className="pt-2 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs text-emerald-200">
                <div className="flex items-center gap-1.5">
                  <span className="w-5 h-5 rounded-full bg-emerald-800 text-amber-300 font-bold flex items-center justify-center text-[11px]">1</span>
                  <span>Send List</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="w-5 h-5 rounded-full bg-emerald-800 text-amber-300 font-bold flex items-center justify-center text-[11px]">2</span>
                  <span>We Price It</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="w-5 h-5 rounded-full bg-emerald-800 text-amber-300 font-bold flex items-center justify-center text-[11px]">3</span>
                  <span>You Approve</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="w-5 h-5 rounded-full bg-emerald-800 text-amber-300 font-bold flex items-center justify-center text-[11px]">4</span>
                  <span>We Deliver</span>
                </div>
              </div>
            </div>

            {/* Right Action (4 cols) */}
            <div className="lg:col-span-4 flex flex-col sm:flex-row lg:flex-col items-start lg:items-end justify-center gap-3">
              <button
                onClick={() => {
                  setActiveTab('custom-list');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="w-full sm:w-auto lg:w-full bg-[#E67E22] hover:bg-[#D35400] text-white font-bold text-sm px-6 py-4 rounded-xl shadow-lg hover:shadow-xl transition-all flex items-center justify-center gap-2 group active:scale-95"
              >
                <span>Create My Shopping List</span>
                <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
              </button>

              <div className="flex items-center gap-1.5 text-[11px] text-emerald-300">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Zero upfront charge on submission</span>
              </div>
            </div>

          </div>

        </div>
      </div>
    </section>
  );
};
