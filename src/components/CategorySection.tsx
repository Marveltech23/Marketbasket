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
    <section id="categories-section" className="py-16 sm:py-24 bg-canvas">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 mb-10 border-b border-line">
          <div>
            <p className="text-[13px] font-medium text-ink-muted mb-1.5">
              Catalogue Departments
            </p>
            <h2 className="text-[24px] sm:text-[28px] font-semibold text-ink tracking-[-0.02em] leading-[1.15]">
              Shop by Category
            </h2>
          </div>

          <button
            type="button"
            onClick={() => {
              setSelectedCategory(null);
              setActiveTab('shop');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="inline-flex items-center gap-1.5 min-h-[40px] text-[14px] font-medium text-brand hover:text-brand-hover transition-colors self-start sm:self-end group"
          >
            <span>Browse Full Catalogue</span>
            <ArrowRight
              className="w-4 h-4 transition-transform duration-200 ease-smooth group-hover:translate-x-0.5"
              strokeWidth={1.75}
            />
          </button>
        </div>

        {/* Consistent Card-Based Category Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4 sm:gap-6">
          {categories.map((cat) => {
            const liveCount = products.filter(
              (p) => p.category === cat.id || p.category === cat.slug
            ).length;

            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => handleCategoryClick(cat.slug)}
                className="group text-left flex flex-col bg-surface border border-line rounded-card overflow-hidden shadow-card hover:border-line-strong hover:shadow-elevated transition-all duration-200 ease-smooth"
              >
                <div className="aspect-[4/3] w-full bg-subtle overflow-hidden">
                  <ResilientImage
                    src={cat.image}
                    alt={cat.name}
                    fallbackLabel={cat.name}
                    className="w-full h-full object-cover transition-transform duration-500 ease-smooth group-hover:scale-[1.03]"
                    loading="lazy"
                  />
                </div>

                <div className="p-3.5 sm:p-4 flex items-start justify-between gap-2 flex-1">
                  <div className="min-w-0">
                    <h3 className="font-medium text-[14px] sm:text-[15px] text-ink group-hover:text-brand transition-colors leading-[1.3]">
                      {cat.name}
                    </h3>
                    <p className="text-[13px] text-ink-muted mt-1 num">
                      {liveCount > 0
                        ? `${liveCount} ${liveCount === 1 ? 'item' : 'items'}`
                        : 'Available on order'}
                    </p>
                  </div>
                  <ArrowRight
                    className="w-4 h-4 text-ink-muted group-hover:text-brand group-hover:translate-x-0.5 transition-all shrink-0 mt-0.5"
                    strokeWidth={1.75}
                  />
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
};
