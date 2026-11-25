import React, { useState, useMemo } from 'react';
import { useApp } from '../context/AppContext';
import { ProductCard } from './ProductCard';
import { 
  Search, 
  Filter, 
  SlidersHorizontal, 
  Sparkles, 
  ArrowUpDown, 
  AlertCircle,
  X,
  Check
} from 'lucide-react';

export const ShopPage: React.FC = () => {
  const { 
    products, 
    categories, 
    selectedCategory, 
    setSelectedCategory, 
    searchQuery, 
    setSearchQuery 
  } = useApp();

  const [sortBy, setSortBy] = useState<'popularity' | 'price-asc' | 'price-desc' | 'name'>('popularity');
  const [onlyInStock, setOnlyInStock] = useState(false);
  const [maxPrice, setMaxPrice] = useState<number>(100000);
  const [displayLimit, setDisplayLimit] = useState(12);

  // Filtered & Sorted Products
  const filteredProducts = useMemo(() => {
    return products.filter((p) => {
      // Category filter
      if (selectedCategory && p.category !== selectedCategory) {
        return false;
      }
      // Stock filter
      if (onlyInStock && !p.inStock) {
        return false;
      }
      // Price filter (based on lowest variant price)
      const minVariantPrice = Math.min(...p.variants.map(v => v.price));
      if (minVariantPrice > maxPrice) {
        return false;
      }
      // Search query filter (matches name, localName, or description)
      if (searchQuery.trim()) {
        const query = searchQuery.toLowerCase();
        const matchesName = p.name.toLowerCase().includes(query);
        const matchesLocal = p.localName?.toLowerCase().includes(query);
        const matchesDesc = p.description.toLowerCase().includes(query);
        const matchesCategory = p.category.toLowerCase().includes(query);
        if (!matchesName && !matchesLocal && !matchesDesc && !matchesCategory) {
          return false;
        }
      }
      return true;
    }).sort((a, b) => {
      const minPriceA = Math.min(...a.variants.map(v => v.price));
      const minPriceB = Math.min(...b.variants.map(v => v.price));

      if (sortBy === 'price-asc') return minPriceA - minPriceB;
      if (sortBy === 'price-desc') return minPriceB - minPriceA;
      if (sortBy === 'name') return a.name.localeCompare(b.name);
      // popularity
      return (b.isPopular ? 1 : 0) - (a.isPopular ? 1 : 0);
    });
  }, [products, selectedCategory, searchQuery, onlyInStock, maxPrice, sortBy]);

  const visibleProducts = filteredProducts.slice(0, displayLimit);

  return (
    <div className="py-10 bg-[#FCFAF6] min-h-screen">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* Page Header */}
        <div className="mb-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-[#E67E22] flex items-center gap-1.5 mb-1.5">
                <Sparkles className="w-3.5 h-3.5" />
                <span>Abuja Foodstuff Catalogue</span>
              </span>
              <h1 className="text-3xl sm:text-4xl font-black text-[#0f3e2e] font-display">
                Shop Fresh Foodstuffs
              </h1>
              <p className="text-xs sm:text-sm text-stone-600 mt-1 max-w-2xl">
                Browse staples and soup ingredients hand-picked from Utako and Wuse markets. Each product size and unit is accurately priced in Nigerian Naira (₦).
              </p>
            </div>

            {/* Price Guarantee Notice */}
            <div className="p-3 bg-emerald-50 rounded-2xl border border-emerald-200/80 text-xs text-emerald-900 max-w-sm flex items-start gap-2">
              <Sparkles className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
              <span>
                <strong>Freshness Guarantee:</strong> Hand-inspected produce sourced daily from Utako and Wuse wholesale terminals.
              </span>
            </div>
          </div>
        </div>

        {/* Filter Controls Bar */}
        <div className="bg-white rounded-2xl p-4 sm:p-5 border border-stone-200/80 shadow-xs mb-8 space-y-4">
          
          {/* Top row: Search and Sort */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
            
            {/* Search Input */}
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search foodstuffs (e.g. yam, garri, crayfish, palm oil)..."
                className="w-full pl-9 pr-8 py-2.5 text-xs rounded-xl border border-stone-300 focus:outline-none focus:ring-2 focus:ring-[#0f3e2e] bg-[#FCFAF6]"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery('')}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-600"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* Sort & Availability Controls */}
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-1.5 text-xs">
                <ArrowUpDown className="w-3.5 h-3.5 text-stone-400" />
                <span className="font-semibold text-stone-600">Sort by:</span>
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as any)}
                  className="p-2 rounded-xl border border-stone-300 bg-white font-medium text-stone-800 focus:ring-1 focus:ring-[#0f3e2e]"
                >
                  <option value="popularity">Popularity / Staples</option>
                  <option value="price-asc">Price: Low to High</option>
                  <option value="price-desc">Price: High to Low</option>
                  <option value="name">Name (A–Z)</option>
                </select>
              </div>

              <label className="flex items-center gap-2 cursor-pointer text-xs font-semibold text-stone-700 bg-stone-50 px-3 py-2 rounded-xl border border-stone-200">
                <input
                  type="checkbox"
                  checked={onlyInStock}
                  onChange={(e) => setOnlyInStock(e.target.checked)}
                  className="rounded text-[#0f3e2e] focus:ring-[#0f3e2e]"
                />
                <span>In Stock Only</span>
              </label>
            </div>
          </div>

          {/* Bottom row: Category Pills */}
          <div className="pt-3 border-t border-stone-100 flex items-center gap-2 overflow-x-auto pb-1">
            <button
              onClick={() => setSelectedCategory(null)}
              className={`px-3 py-1.5 rounded-full text-xs font-bold shrink-0 transition-all ${
                selectedCategory === null
                  ? 'bg-[#0f3e2e] text-white shadow-xs'
                  : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
              }`}
            >
              All Categories ({products.length})
            </button>

            {categories.map((cat) => {
              const isSelected = selectedCategory === cat.slug;
              return (
                <button
                  key={cat.id}
                  onClick={() => setSelectedCategory(isSelected ? null : cat.slug)}
                  className={`px-3 py-1.5 rounded-full text-xs font-semibold shrink-0 transition-all ${
                    isSelected
                      ? 'bg-[#0f3e2e] text-white shadow-xs'
                      : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
                  }`}
                >
                  {cat.name}
                </button>
              );
            })}
          </div>

        </div>

        {/* Results Count & Active Filters Indicator */}
        <div className="flex items-center justify-between text-xs text-stone-500 mb-6 px-1">
          <span>
            Showing <strong>{visibleProducts.length}</strong> of <strong>{filteredProducts.length}</strong> foodstuff products
            {selectedCategory && ` in ${categories.find(c => c.slug === selectedCategory)?.name}`}
          </span>

          {(selectedCategory || searchQuery || onlyInStock) && (
            <button
              onClick={() => {
                setSelectedCategory(null);
                setSearchQuery('');
                setOnlyInStock(false);
              }}
              className="font-bold text-[#E67E22] hover:underline"
            >
              Reset All Filters
            </button>
          )}
        </div>

        {/* Products Grid */}
        {visibleProducts.length === 0 ? (
          <div className="bg-white rounded-3xl p-12 text-center border border-stone-200 max-w-md mx-auto space-y-4">
            <div className="w-16 h-16 rounded-full bg-stone-100 flex items-center justify-center text-stone-400 mx-auto">
              <Search className="w-8 h-8" />
            </div>
            <div>
              <h3 className="font-bold text-stone-800 text-base">No matching foodstuffs found</h3>
              <p className="text-xs text-stone-500 mt-1">
                We couldn't find anything matching your search criteria.
              </p>
            </div>
            <button
              onClick={() => {
                setSelectedCategory(null);
                setSearchQuery('');
                setOnlyInStock(false);
              }}
              className="bg-[#0f3e2e] text-white text-xs font-bold px-4 py-2.5 rounded-xl"
            >
              Clear Filters
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {visibleProducts.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        )}

        {/* Load More Button if more products exist */}
        {filteredProducts.length > visibleProducts.length && (
          <div className="mt-12 text-center">
            <button
              onClick={() => setDisplayLimit(prev => prev + 8)}
              className="bg-white hover:bg-stone-50 text-[#0f3e2e] border-2 border-stone-300 font-bold text-xs px-8 py-3.5 rounded-xl shadow-xs transition-all hover:border-[#0f3e2e]"
            >
              Load More Foodstuffs ({filteredProducts.length - visibleProducts.length} remaining)
            </button>
          </div>
        )}

      </div>
    </div>
  );
};
