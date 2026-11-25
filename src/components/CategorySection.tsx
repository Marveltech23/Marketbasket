import React from 'react';
import { useApp } from '../context/AppContext';
import { ArrowRight, Sparkles } from 'lucide-react';

export const CategorySection: React.FC = () => {
  const { categories, setSelectedCategory, setActiveTab } = useApp();

  const handleCategoryClick = (categorySlug: string) => {
    setSelectedCategory(categorySlug);
    setActiveTab('shop');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <section id="categories-section" className="py-16 bg-[#FCFAF6]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* Section Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between mb-10 gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#E67E22] mb-2">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Explore Abuja Foodstuffs</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-black text-[#0f3e2e] font-display tracking-tight">
              Shop by Category
            </h2>
            <p className="text-sm text-stone-600 mt-1 max-w-xl">
              From pantry staples and traditional swallows to fresh farm harvests and authentic regional soup ingredients.
            </p>
          </div>

          <button
            onClick={() => {
              setSelectedCategory(null);
              setActiveTab('shop');
            }}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0f3e2e] hover:text-[#16533f] group self-start md:self-end pb-1 border-b-2 border-[#0f3e2e]/20 hover:border-[#0f3e2e] transition-all"
          >
            <span>View Full Catalogue</span>
            <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
          </button>
        </div>

        {/* Categories Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6">
          {categories.map((cat) => {
            const isMeat = cat.id === 'meat-poultry';

            return (
              <div
                key={cat.id}
                onClick={() => handleCategoryClick(cat.slug)}
                className="group relative cursor-pointer rounded-2xl overflow-hidden bg-white border border-stone-200/80 shadow-xs hover:shadow-card transition-all duration-300 flex flex-col h-full transform hover:-translate-y-1"
              >
                {/* Image Container */}
                <div className="relative aspect-[4/3] w-full overflow-hidden bg-stone-100">
                  <img
                    src={cat.image}
                    alt={cat.name}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    loading="lazy"
                  />
                  
                  {/* Subtle Gradient */}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/10 to-transparent" />

                  {/* Seasonal or Item count Badge */}
                  <div className="absolute top-2.5 right-2.5">
                    {isMeat ? (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500 text-white shadow-xs">
                        Morning Market
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-black/40 backdrop-blur-md text-white border border-white/20">
                        {cat.itemCount}+ Items
                      </span>
                    )}
                  </div>
                </div>

                {/* Content */}
                <div className="p-4 flex flex-col flex-1 justify-between">
                  <div>
                    <h3 className="font-bold text-sm sm:text-base text-stone-900 group-hover:text-[#0f3e2e] transition-colors leading-snug">
                      {cat.name}
                    </h3>
                    <p className="text-[11px] text-stone-500 mt-1 line-clamp-2 leading-relaxed">
                      {cat.description}
                    </p>
                  </div>

                  <div className="mt-3 pt-3 border-t border-stone-100 flex items-center justify-between text-xs font-semibold text-[#0f3e2e]">
                    <span className="group-hover:underline">Browse Items</span>
                    <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform text-[#E67E22]" />
                  </div>
                </div>
              </div>
            );
          })}
        </div>

      </div>
    </section>
  );
};
