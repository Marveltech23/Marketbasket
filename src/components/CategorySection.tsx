import React from 'react';
import { useApp } from '../context/AppContext';
import { ResilientImage } from './ResilientImage';
import { ArrowRight } from 'lucide-react';

export const CategorySection: React.FC = () => {
  const { categories, products, setSelectedCategory, setActiveTab } = useApp();

  const handleCategoryClick = (categorySlug: string) => {
    setSelectedCategory(categorySlug);
    setActiveTab('shop');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <section id="categories-section" className="py-16 sm:py-20 bg-[#FCFAF6]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Editorial Section Header */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 mb-8 border-b border-stone-200">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#C85A17] mb-1.5">
              Catalogue Departments
            </p>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-[#0f3e2e] font-display tracking-tight">
              Shop by Category
            </h2>
          </div>

          <button
            onClick={() => {
              setSelectedCategory(null);
              setActiveTab('shop');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0f3e2e] hover:text-[#E67E22] transition-colors self-start sm:self-end group"
          >
            <span>Browse Full Catalogue</span>
            <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
          </button>
        </div>

        {/* Clean Borderless-Feel Editorial Grid (5 cols desktop, 2 cols mobile) */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-x-4 gap-y-7 sm:gap-x-5 sm:gap-y-8">
          {categories.map((cat) => {
            const liveCount = products.filter(
              (p) => p.category === cat.id || p.category === cat.slug
            ).length;

            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => handleCategoryClick(cat.slug)}
                className="group text-left flex flex-col focus:outline-none"
              >
                <div className="relative aspect-[4/3] w-full rounded-xl overflow-hidden bg-stone-200/80 border border-stone-200/80">
                  <ResilientImage
                    src={cat.image}
                    alt={cat.name}
                    fallbackLabel={cat.name}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    loading="lazy"
                  />
                </div>

                <div className="pt-2.5 flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="font-bold text-xs sm:text-sm text-stone-900 group-hover:text-[#0f3e2e] transition-colors leading-snug">
                      {cat.name}
                    </h3>
                    <p className="text-[11px] text-stone-500 mt-0.5 num">
                      {liveCount > 0
                        ? `${liveCount} ${liveCount === 1 ? 'item' : 'items'}`
                        : 'Available on order'}
                    </p>
                  </div>
                  <ArrowRight className="w-3.5 h-3.5 text-stone-300 group-hover:text-[#E67E22] group-hover:translate-x-0.5 transition-all shrink-0 mt-0.5" />
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
};
