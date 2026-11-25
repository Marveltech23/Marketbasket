import React from 'react';
import { useApp } from '../context/AppContext';
import { ProductCard } from './ProductCard';
import { ArrowRight, Sparkles, TrendingUp } from 'lucide-react';

export const PopularProducts: React.FC = () => {
  const { products, setActiveTab, setSelectedCategory } = useApp();

  // Filter popular or staple products
  const popularItems = products.filter(p => p.isPopular).slice(0, 8);

  return (
    <section className="py-16 bg-[#F8F5EE] border-y border-stone-200/70">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* Section Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between mb-10 gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#E67E22] mb-2">
              <TrendingUp className="w-3.5 h-3.5" />
              <span>Daily Market Favorites</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-black text-[#0f3e2e] font-display tracking-tight">
              Popular Abuja Foodstuffs
            </h2>
            <p className="text-sm text-stone-600 mt-1 max-w-xl">
              Freshly inspected yams, clean stone-free grains, sweet Jos tomatoes and aromatic peppers sourced daily from Utako and Wuse wholesale sheds.
            </p>
          </div>

          <button
            onClick={() => {
              setSelectedCategory(null);
              setActiveTab('shop');
            }}
            className="inline-flex items-center gap-2 bg-white hover:bg-stone-50 text-[#0f3e2e] border border-stone-300 font-bold text-xs px-4 py-2.5 rounded-xl shadow-xs transition-all self-start md:self-end"
          >
            <span>View All Products ({products.length})</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Products Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {popularItems.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>

        {/* Live Market Price Notice */}
        <div className="mt-10 p-4 rounded-2xl bg-white border border-stone-200/80 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-stone-600 shadow-xs">
          <div className="flex items-center gap-3">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 shrink-0" />
            <span>
              <strong>Live Abuja Market Rates:</strong> Sourced daily from Utako and Wuse wholesale markets. Prices are locked upon checkout.
            </span>
          </div>

          <button
            onClick={() => setActiveTab('custom-list')}
            className="text-xs font-bold text-[#E67E22] hover:underline shrink-0"
          >
            Need an item not listed? Send your shopping list →
          </button>
        </div>

      </div>
    </section>
  );
};
