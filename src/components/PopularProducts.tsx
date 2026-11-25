import React from 'react';
import { useApp } from '../context/AppContext';
import { ProductCard } from './ProductCard';
import { ArrowRight } from 'lucide-react';

export const PopularProducts: React.FC = () => {
  const { products, setActiveTab, setSelectedCategory } = useApp();

  const flaggedPopular = products.filter((p) => p.isPopular);
  const popularItems = (flaggedPopular.length > 0 ? flaggedPopular : products).slice(0, 16);

  return (
    <section className="py-16 sm:py-20 bg-[#F4EFE6] border-y border-stone-200/80">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Editorial Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 mb-8 border-b border-stone-300/70">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#C85A17] mb-1.5">
              Daily Staples
            </p>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-[#0f3e2e] font-display tracking-tight">
              Popular Abuja Foodstuffs
            </h2>
            <p className="text-sm text-stone-600 mt-1.5 max-w-xl">
              Freshly inspected yams, clean stone-free grains, sweet Jos tomatoes and aromatic peppers hand-selected daily for Abuja kitchens.
            </p>
          </div>

          <button
            onClick={() => {
              setSelectedCategory(null);
              setActiveTab('shop');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="inline-flex items-center gap-2 bg-white hover:bg-[#0f3e2e] hover:text-white text-[#0f3e2e] border border-stone-300 hover:border-[#0f3e2e] font-bold text-xs px-4 py-2.5 rounded-lg transition-colors self-start md:self-end shrink-0"
          >
            <span className="num">View All Products ({products.length})</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Products Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {popularItems.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>

        {/* Subtle Bottom Notice (hairline-separated, no extra card) */}
        <div className="mt-10 pt-6 border-t border-stone-300/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-stone-600">
          <div className="flex items-center gap-2.5">
            <span className="w-2 h-2 rounded-full bg-[#0f3e2e] shrink-0" />
            <span>
              <strong className="text-stone-900">Fresh Daily Rates:</strong> Hand-selected daily for freshness and value across Abuja. Prices are locked upon checkout.
            </span>
          </div>

          <button
            onClick={() => {
              setActiveTab('custom-list');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="text-xs font-bold text-[#C85A17] hover:text-[#0f3e2e] transition-colors shrink-0 inline-flex items-center gap-1"
          >
            <span>Need an item not listed? Send your shopping list</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </section>
  );
};
