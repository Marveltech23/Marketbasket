import React, { useState, useMemo } from 'react';
import { useApp } from '../context/AppContext';
import { ProductCard } from './ProductCard';
import { Search, ArrowUpDown, X } from 'lucide-react';

export const ShopPage: React.FC = () => {
  const {
    products,
    categories,
    selectedCategory,
    setSelectedCategory,
    searchQuery,
    setSearchQuery,
  } = useApp();

  const [sortBy, setSortBy] = useState<'popularity' | 'price-asc' | 'price-desc' | 'name'>('popularity');
  const [onlyInStock, setOnlyInStock] = useState(false);
  const [maxPrice] = useState<number>(10000000);
  const [displayLimit, setDisplayLimit] = useState(24);

  const filteredProducts = useMemo(() => {
    const activeCatObj = selectedCategory
      ? categories.find((c) => c.slug === selectedCategory || c.id === selectedCategory)
      : null;

    return products
      .filter((p) => {
        if (selectedCategory) {
          const matchesCat =
            p.category === selectedCategory ||
            (activeCatObj && (p.category === activeCatObj.id || p.category === activeCatObj.slug));
          if (!matchesCat) return false;
        }
        if (onlyInStock && !p.inStock) return false;

        const minVariantPrice =
          p.variants.length > 0 ? Math.min(...p.variants.map((v) => v.price)) : 0;
        if (minVariantPrice > maxPrice) return false;

        if (searchQuery.trim()) {
          const query = searchQuery.toLowerCase();
          const matchesName = p.name.toLowerCase().includes(query);
          const matchesLocal = p.localName?.toLowerCase().includes(query);
          const matchesDesc = p.description.toLowerCase().includes(query);
          const matchesCategory = p.category.toLowerCase().includes(query);
          if (!matchesName && !matchesLocal && !matchesDesc && !matchesCategory) return false;
        }
        return true;
      })
      .sort((a, b) => {
        const minPriceA = a.variants.length > 0 ? Math.min(...a.variants.map((v) => v.price)) : 0;
        const minPriceB = b.variants.length > 0 ? Math.min(...b.variants.map((v) => v.price)) : 0;

        if (sortBy === 'price-asc') return minPriceA - minPriceB;
        if (sortBy === 'price-desc') return minPriceB - minPriceA;
        if (sortBy === 'name') return a.name.localeCompare(b.name);
        return (b.isPopular ? 1 : 0) - (a.isPopular ? 1 : 0);
      });
  }, [products, categories, selectedCategory, searchQuery, onlyInStock, maxPrice, sortBy]);

  const visibleProducts = filteredProducts.slice(0, displayLimit);
  const activeCategoryName = selectedCategory
    ? categories.find((c) => c.slug === selectedCategory || c.id === selectedCategory)?.name
    : null;

  return (
    <div className="py-10 sm:py-14 bg-[#FCFAF6] min-h-screen">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Editorial Page Header */}
        <div className="pb-8 mb-8 border-b border-stone-200 flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#C85A17] mb-1.5">
              Abuja Foodstuff Catalogue
            </p>
            <h1 className="text-3xl sm:text-4xl font-extrabold text-[#0f3e2e] font-display tracking-tight">
              {activeCategoryName || 'Shop Fresh Foodstuffs'}
            </h1>
            <p className="text-sm text-stone-600 mt-1.5 max-w-2xl">
              Browse fresh staples and soup ingredients hand-picked daily for Abuja homes. Each product size and measure is accurately priced in Nigerian Naira (₦).
            </p>
          </div>

          <p className="text-xs text-stone-500 max-w-xs md:text-right leading-relaxed">
            <strong className="text-stone-800">Freshness Guarantee:</strong> Hand-inspected produce packed hygienically for doorstep delivery.
          </p>
        </div>

        {/* Hairline Filter Toolbar (not a heavy rounded card) */}
        <div className="space-y-4 mb-8">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
            {/* Search Input */}
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search foodstuffs (yam, garri, crayfish, palm oil)..."
                className="w-full pl-9 pr-8 py-2.5 text-xs rounded-lg border border-stone-300 focus:outline-none focus:border-[#0f3e2e] bg-white"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery('')}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-700"
                  aria-label="Clear search"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* Sort & Stock Toggle */}
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-2 text-xs">
                <ArrowUpDown className="w-3.5 h-3.5 text-stone-400" />
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as any)}
                  aria-label="Sort products"
                  className="px-3 py-2 rounded-lg border border-stone-300 bg-white font-medium text-stone-800 focus:outline-none focus:border-[#0f3e2e]"
                >
                  <option value="popularity">Sort: Popular Staples</option>
                  <option value="price-asc">Price: Low to High</option>
                  <option value="price-desc">Price: High to Low</option>
                  <option value="name">Name (A–Z)</option>
                </select>
              </div>

              <label className="flex items-center gap-2 cursor-pointer text-xs font-medium text-stone-700 bg-white px-3 py-2 rounded-lg border border-stone-300">
                <input
                  type="checkbox"
                  checked={onlyInStock}
                  onChange={(e) => setOnlyInStock(e.target.checked)}
                  className="rounded accent-[#0f3e2e]"
                />
                <span>In Stock Only</span>
              </label>
            </div>
          </div>

          {/* Category Filter Strip */}
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-2 border-b border-stone-200">
            <button
              onClick={() => setSelectedCategory(null)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold shrink-0 transition-colors num ${
                selectedCategory === null
                  ? 'bg-[#0f3e2e] text-white'
                  : 'text-stone-600 hover:text-stone-950 hover:bg-stone-200/60'
              }`}
            >
              All Categories ({products.length})
            </button>

            {categories.map((cat) => {
              const isSelected = selectedCategory === cat.slug || selectedCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  onClick={() => setSelectedCategory(isSelected ? null : cat.slug)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold shrink-0 transition-colors ${
                    isSelected
                      ? 'bg-[#0f3e2e] text-white'
                      : 'text-stone-600 hover:text-stone-950 hover:bg-stone-200/60'
                  }`}
                >
                  {cat.name}
                </button>
              );
            })}
          </div>
        </div>

        {/* Results Meta */}
        <div className="flex items-center justify-between text-xs text-stone-500 mb-6">
          <span className="num">
            Showing <strong className="text-stone-900">{visibleProducts.length}</strong> of{' '}
            <strong className="text-stone-900">{filteredProducts.length}</strong> foodstuffs
            {activeCategoryName && ` in ${activeCategoryName}`}
          </span>

          {(selectedCategory || searchQuery || onlyInStock) && (
            <button
              onClick={() => {
                setSelectedCategory(null);
                setSearchQuery('');
                setOnlyInStock(false);
              }}
              className="font-bold text-[#C85A17] hover:underline"
            >
              Reset Filters
            </button>
          )}
        </div>

        {/* Product Grid or Refined Empty State */}
        {visibleProducts.length === 0 ? (
          <div className="py-16 text-center border-y border-stone-200 max-w-lg mx-auto space-y-4">
            <p className="text-base font-bold text-stone-900">No matching foodstuffs found</p>
            <p className="text-xs text-stone-500">
              Try clearing your search filter or send us a Custom Shopping List and we&apos;ll source it for you.
            </p>
            <button
              onClick={() => {
                setSelectedCategory(null);
                setSearchQuery('');
                setOnlyInStock(false);
              }}
              className="bg-[#0f3e2e] hover:bg-[#16533f] text-white text-xs font-bold px-5 py-2.5 rounded-lg transition-colors"
            >
              Clear All Filters
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
            {visibleProducts.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        )}

        {filteredProducts.length > visibleProducts.length && (
          <div className="mt-12 text-center">
            <button
              onClick={() => setDisplayLimit((prev) => prev + 12)}
              className="bg-white hover:bg-[#0f3e2e] hover:text-white text-[#0f3e2e] border border-stone-300 hover:border-[#0f3e2e] font-bold text-xs px-7 py-3 rounded-lg transition-colors num"
            >
              Load More ({filteredProducts.length - visibleProducts.length} remaining)
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
