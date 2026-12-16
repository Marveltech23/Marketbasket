import React from 'react';
import { useApp } from '../context/AppContext';
import { Button, Card } from './ui';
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
    <section className="py-16 sm:py-24 bg-canvas border-b border-line">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Bento Feature Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6">
          {/* Primary Bento Anchor Compartment (7 cols) */}
          <div className="lg:col-span-7 bg-brand text-ink-inverse rounded-panel p-6 sm:p-10 flex flex-col justify-between gap-8">
            <div className="space-y-4">
              <p className="text-[13px] font-medium text-white/75">
                Signature Service &middot; Custom Market Run
              </p>

              <h2 className="text-[24px] sm:text-[30px] font-semibold text-ink-inverse tracking-[-0.02em] leading-[1.15] max-w-[26ch]">
                Can&apos;t Find Everything on Your Shopping List?
              </h2>

              <p className="text-[15px] text-white/85 leading-[1.55] max-w-[52ch]">
                Send us your full foodstuff list, and we&apos;ll handle the shopping and quality checks for you. You&apos;ll receive an itemized quotation to review and approve before paying a single naira.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center gap-4 pt-2">
              <Button
                variant="secondary"
                size="lg"
                fullWidthOnMobile
                onClick={() => {
                  setActiveTab('custom-list');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="bg-surface text-ink border-transparent hover:bg-subtle group"
              >
                <span>Create My Shopping List</span>
                <ArrowRight
                  className="w-4 h-4 transition-transform duration-200 ease-smooth group-hover:translate-x-0.5"
                  strokeWidth={1.75}
                />
              </Button>

              <div className="flex items-center gap-2 text-[13px] text-white/80">
                <ShieldCheck className="w-4 h-4 shrink-0" strokeWidth={1.75} />
                <span>Zero upfront charge on submission</span>
              </div>
            </div>
          </div>

          {/* Right Bento 2x2 Step Compartments (5 cols) */}
          <div className="lg:col-span-5 grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-5">
            {steps.map((s) => (
              <Card
                key={s.num}
                variant="bento"
                className="p-5 sm:p-6 flex flex-col justify-between gap-4"
              >
                <span className="text-[13px] font-semibold text-ink-muted num">{s.num}</span>
                <div>
                  <h3 className="text-[16px] font-semibold text-ink tracking-[-0.02em] leading-[1.25]">
                    {s.title}
                  </h3>
                  <p className="text-[14px] text-ink-secondary mt-1.5 leading-[1.5]">
                    {s.desc}
                  </p>
                </div>
              </Card>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};
