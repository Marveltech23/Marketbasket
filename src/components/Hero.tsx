import React from 'react';
import { useApp } from '../context/AppContext';
import { ResilientImage } from './ResilientImage';
import { Button, Card } from './ui';
import {
  ShoppingBag,
  ClipboardList,
  ArrowRight,
  MapPin,
} from 'lucide-react';

export const Hero: React.FC = () => {
  const { products, setActiveTab, setSelectedProductForModal } = useApp();

  return (
    <section className="bg-canvas border-b border-line">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-20 lg:py-24">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
          {/* Left Editorial Column (7 cols) */}
          <div className="lg:col-span-7 space-y-6 text-left">
            <p className="inline-flex items-center gap-2 text-[13px] font-medium text-ink-secondary">
              <span className="w-1.5 h-1.5 rounded-full bg-brand shrink-0" aria-hidden="true" />
              <span>Abuja Daily Foodstuff Delivery</span>
            </p>

            <h1 className="text-[34px] sm:text-[46px] lg:text-[54px] font-semibold text-ink tracking-[-0.02em] leading-[1.1]">
              Your Market,
              <br />
              <span className="text-brand">Delivered.</span>
            </h1>

            <p className="text-[15px] sm:text-[16px] text-ink-secondary leading-[1.55] max-w-[54ch]">
              Shop fresh raw foodstuffs at honest prices without the market stress. Choose from our daily catalogue or send us your custom shopping list — we handle the selection and deliver directly to your doorstep across Abuja.
            </p>

            {/* Primary & Secondary CTAs */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-2">
              <Button
                size="lg"
                fullWidthOnMobile
                onClick={() => setActiveTab('shop')}
                className="group"
              >
                <ShoppingBag className="w-4 h-4" strokeWidth={1.75} />
                <span>Shop Foodstuffs</span>
                <ArrowRight
                  className="w-4 h-4 transition-transform duration-200 ease-smooth group-hover:translate-x-0.5"
                  strokeWidth={1.75}
                />
              </Button>

              <Button
                variant="secondary"
                size="lg"
                fullWidthOnMobile
                onClick={() => setActiveTab('custom-list')}
              >
                <ClipboardList className="w-4 h-4 text-brand" strokeWidth={1.75} />
                <span>Send Custom Shopping List</span>
              </Button>
            </div>

            {/* Quiet Commitments Row */}
            <div className="pt-8 border-t border-line grid grid-cols-1 sm:grid-cols-3 gap-6">
              <div>
                <p className="text-[14px] font-semibold text-ink">Households &amp; Kitchens</p>
                <p className="text-[13px] text-ink-muted mt-0.5">Retail measures &amp; bulk bags</p>
              </div>
              <div>
                <p className="text-[14px] font-semibold text-ink">Honest Daily Pricing</p>
                <p className="text-[13px] text-ink-muted mt-0.5">No supermarket markups</p>
              </div>
              <div>
                <p className="text-[14px] font-semibold text-ink">Approve Before Paying</p>
                <p className="text-[13px] text-ink-muted mt-0.5">Itemized quotes on custom lists</p>
              </div>
            </div>

            {/* Live Quick-Pick Links */}
            {products.length > 0 && (
              <div className="flex items-center gap-2 pt-1 overflow-x-auto no-scrollbar pb-1">
                <span className="text-[13px] font-medium text-ink-muted shrink-0">Popular:</span>
                {products.slice(0, 5).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setSelectedProductForModal(item)}
                    className="min-h-[36px] px-3 py-1.5 rounded-control bg-surface border border-line hover:border-line-strong text-ink-secondary hover:text-ink font-medium transition-colors shrink-0 text-[13px]"
                  >
                    {item.localName || item.name}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Right Framed Editorial Photography Column (5 cols) */}
          <div className="lg:col-span-5">
            <Card variant="bento" className="overflow-hidden">
              <div className="aspect-[4/3] w-full bg-subtle overflow-hidden">
                <ResilientImage
                  src="https://gwkirywuejlnynvudzhf.supabase.co/storage/v1/object/public/catalog-images/hero/nigerian-foodstuffs-hero-6c983b16.jpg"
                  alt="Fresh Nigerian raw foodstuffs including yams, Jos tomatoes, ata rodo peppers, okra, red onions, egusi, crayfish, and leafy greens"
                  fallbackLabel="Fresh Abuja Foodstuffs"
                  loading="eager"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="p-5 flex items-start justify-between gap-4 bg-surface border-t border-line">
                <div className="min-w-0">
                  <p className="text-[12px] font-medium text-ink-muted">Hand-Inspected Daily</p>
                  <p className="text-[16px] font-semibold text-ink mt-1 leading-[1.3]">
                    Fresh Yams, Grains, Oils &amp; Soup Ingredients
                  </p>
                </div>
                <div className="inline-flex items-center gap-1.5 text-[12px] font-medium text-ink-secondary bg-subtle px-2.5 py-1.5 rounded-control border border-line shrink-0">
                  <MapPin className="w-3.5 h-3.5 text-brand" strokeWidth={1.75} />
                  <span>Abuja FCT</span>
                </div>
              </div>
            </Card>
          </div>
        </div>
      </div>
    </section>
  );
};
