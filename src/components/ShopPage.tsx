import React, { useState, useMemo } from 'react';
import { useApp } from '../context/AppContext';
import { ProductCard } from './ProductCard';
import { isProductSoldOut } from '../lib/availability';
import { Button, Input, Select, StatePanel, Tabs } from './ui';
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
        if (onlyInStock && isProductSoldOut(p)) return false;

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

  const categoryTabs = useMemo(
    () => [
      { id: '__all__', label: 'All Categories', count: products.length },
      ...categories.map((cat) => ({ id: cat.slug, label: cat.name })),
    ],
    [categories, products.length]
  );

  const activeCategoryTabId = useMemo(() => {
    if (!selectedCategory) return '__all__';
    const matched = categories.find(
      (c) => c.slug === selectedCategory || c.id === selectedCategory
    );
    return matched ? matched.slug : '__all__';
  }, [categories, selectedCategory]);

  return (
    <div className="py-10 sm:py-16 bg-canvas min-h-screen">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Page Header */}
        <div className="pb-8 mb-8 border-b border-line flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div>
            <p className="text-[13px] font-medium text-ink-muted mb-1.5">
              Abuja Foodstuff Catalogue
            </p>
            <h1 className="text-[26px] sm:text-[28px] font-semibold text-ink tracking-[-0.02em] leading-[1.15]">
              {activeCategoryName || 'Shop Fresh Foodstuffs'}
            </h1>
            <p className="text-[15px] text-ink-secondary mt-2 max-w-[60ch] leading-[1.5]">
              Browse fresh staples and soup ingredients hand-picked for Abuja homes. Each product size and measure is accurately priced in Nigerian Naira (₦).
            </p>
          </div>

          <p className="text-[13px] text-ink-muted max-w-xs leading-[1.5]">
            <strong className="font-semibold text-ink">Freshness Guarantee:</strong> Hand-inspected produce packed hygienically for doorstep delivery.
          </p>
        </div>

        {/* Filter Toolbar */}
        <div className="space-y-4 mb-8">
          <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
            {/* Search Input */}
            <div className="relative flex-1 max-w-md">
              <Search
                className="w-4 h-4 text-ink-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                strokeWidth={1.75}
              />
              <Input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search foodstuffs (yam, garri, crayfish, palm oil)..."
                aria-label="Search foodstuffs"
                className="pl-10 pr-9"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 text-ink-muted hover:text-ink"
                  aria-label="Clear search"
                >
                  <X className="w-4 h-4" strokeWidth={1.75} />
                </button>
              )}
            </div>

            {/* Sort & Stock Toggle */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
              <div className="flex items-center gap-2">
                <ArrowUpDown className="w-4 h-4 text-ink-muted shrink-0 hidden sm:block" strokeWidth={1.75} />
                <Select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
                  aria-label="Sort products"
                  className="sm:w-52"
                >
                  <option value="popularity">Sort: Popular Staples</option>
                  <option value="price-asc">Price: Low to High</option>
                  <option value="price-desc">Price: High to Low</option>
                  <option value="name">Name (A–Z)</option>
                </Select>
              </div>

              <label className="flex items-center gap-2.5 cursor-pointer min-h-[44px] text-[14px] font-medium text-ink bg-surface px-3.5 rounded-control border border-line-strong shrink-0">
                <input
                  type="checkbox"
                  checked={onlyInStock}
                  onChange={(e) => setOnlyInStock(e.target.checked)}
                  className="w-4 h-4 rounded accent-brand"
                />
                <span>In Stock Only</span>
              </label>
            </div>
          </div>

          {/* Horizontal-Scrolling Category Filter Strip */}
          <div className="pb-3 border-b border-line">
            <Tabs
              ariaLabel="Filter by category"
              items={categoryTabs}
              activeId={activeCategoryTabId}
              onChange={(id) => {
                if (id === '__all__') {
                  setSelectedCategory(null);
                } else {
                  setSelectedCategory(activeCategoryTabId === id ? null : id);
                }
              }}
            />
          </div>
        </div>

        {/* Results Meta */}
        <div className="flex items-center justify-between text-[14px] text-ink-muted mb-6">
          <span className="num">
            Showing <strong className="font-semibold text-ink">{visibleProducts.length}</strong> of{' '}
            <strong className="font-semibold text-ink">{filteredProducts.length}</strong> foodstuffs
            {activeCategoryName && ` in ${activeCategoryName}`}
          </span>

          {(selectedCategory || searchQuery || onlyInStock) && (
            <button
              type="button"
              onClick={() => {
                setSelectedCategory(null);
                setSearchQuery('');
                setOnlyInStock(false);
              }}
              className="text-[13px] font-medium text-brand hover:underline"
            >
              Reset Filters
            </button>
          )}
        </div>

        {/* Product Grid or No-Results State */}
        {visibleProducts.length === 0 ? (
          <div className="max-w-lg mx-auto py-8">
            <StatePanel
              icon={<Search className="w-5 h-5" strokeWidth={1.75} />}
              title="No matching foodstuffs found"
              description="Try clearing your search filter or send us a Custom Shopping List and we'll source it for you."
              action={
                <Button
                  onClick={() => {
                    setSelectedCategory(null);
                    setSearchQuery('');
                    setOnlyInStock(false);
                  }}
                >
                  Clear All Filters
                </Button>
              }
            />
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5 sm:gap-6">
            {visibleProducts.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        )}

        {filteredProducts.length > visibleProducts.length && (
          <div className="mt-12 text-center">
            <Button
              variant="secondary"
              size="lg"
              fullWidthOnMobile
              onClick={() => setDisplayLimit((prev) => prev + 12)}
              className="num"
            >
              Load More ({filteredProducts.length - visibleProducts.length} remaining)
            </Button>
          </div>
        )}
      </div>
    </div>
  );
};
