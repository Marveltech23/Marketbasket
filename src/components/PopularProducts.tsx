import React from 'react';
import { useApp } from '../context/AppContext';
import { ProductCard } from './ProductCard';
import { Button } from './ui';
import { ArrowRight } from 'lucide-react';

export const PopularProducts: React.FC = () => {
  const { products, setActiveTab, setSelectedCategory } = useApp();

  const flaggedPopular = products.filter((p) => p.isPopular);
  const popularItems = (flaggedPopular.length > 0 ? flaggedPopular : products).slice(0, 16);

  return (
    <section className="py-16 sm:py-24 bg-subtle border-y border-line">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 mb-10 border-b border-line">
          <div>
            <p className="text-[13px] font-medium text-ink-muted mb-1.5">Daily Staples</p>
            <h2 className="text-[24px] sm:text-[28px] font-semibold text-ink tracking-[-0.02em] leading-[1.15]">
              Popular Abuja Foodstuffs
            </h2>
            <p className="text-[15px] text-ink-secondary mt-2 max-w-[58ch] leading-[1.5]">
              Freshly inspected yams, clean stone-free grains, sweet Jos tomatoes and aromatic peppers hand-selected daily for Abuja kitchens.
            </p>
          </div>

          <Button
            variant="secondary"
            fullWidthOnMobile
            onClick={() => {
              setSelectedCategory(null);
              setActiveTab('shop');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="shrink-0"
          >
            <span className="num">View All Products ({products.length})</span>
            <ArrowRight className="w-4 h-4" strokeWidth={1.75} />
          </Button>
        </div>

        {/* Products Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 sm:gap-6">
          {popularItems.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>

        {/* Quiet Footer Notice */}
        <div className="mt-10 pt-6 border-t border-line flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-[14px] text-ink-secondary">
          <div className="flex items-start sm:items-center gap-2.5">
            <span className="w-1.5 h-1.5 rounded-full bg-brand shrink-0 mt-2 sm:mt-0" aria-hidden="true" />
            <span>
              <strong className="font-semibold text-ink">Fresh Daily Rates:</strong> Hand-selected daily for freshness and value across Abuja. Prices are locked upon checkout.
            </span>
          </div>

          <button
            type="button"
            onClick={() => {
              setActiveTab('custom-list');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="text-[14px] font-medium text-brand hover:text-brand-hover transition-colors shrink-0 inline-flex items-center gap-1.5 self-start sm:self-auto"
          >
            <span>Need an item not listed? Send your shopping list</span>
            <ArrowRight className="w-4 h-4" strokeWidth={1.75} />
          </button>
        </div>
      </div>
    </section>
  );
};
