import React, { useState, useEffect } from 'react';
import { Product, ProductVariant } from '../types';
import { useApp } from '../context/AppContext';
import { ResilientImage } from './ResilientImage';
import { ShoppingBag, Check, Plus, Minus } from 'lucide-react';

interface ProductCardProps {
  product: Product;
}

export const ProductCard: React.FC<ProductCardProps> = ({ product }) => {
  const { cart, addToCart, setSelectedProductForModal } = useApp();

  const inBasketCount = cart
    .filter((c) => c.productId === product.id)
    .reduce((sum, c) => sum + c.quantity, 0);

  const [selectedVariant, setSelectedVariant] = useState<ProductVariant>(
    product.variants[0] || {
      id: 'default',
      name: 'Standard Unit',
      unit: 'paint bucket',
      unitAmount: 1,
      price: 0,
      inStock: true,
    }
  );
  const [quantity, setQuantity] = useState(1);
  const [justAdded, setJustAdded] = useState(false);

  useEffect(() => {
    if (product.variants && product.variants.length > 0) {
      const refreshed = product.variants.find((v) => v.id === selectedVariant.id);
      setSelectedVariant(refreshed || product.variants[0]);
    }
  }, [product.variants]);

  const handleAddToCart = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!product.inStock || !selectedVariant.inStock) return;

    addToCart(product, selectedVariant, quantity);
    setJustAdded(true);
    setTimeout(() => setJustAdded(false), 1500);
  };

  return (
    <article
      onClick={() => setSelectedProductForModal(product)}
      className="group bg-white rounded-xl border border-stone-200/90 hover:border-stone-300 transition-colors flex flex-col justify-between overflow-hidden cursor-pointer"
    >
      {/* Clean Photography */}
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-stone-100">
        <ResilientImage
          src={product.image}
          alt={product.name}
          fallbackLabel={product.localName || product.name}
          className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-500"
          loading="lazy"
        />

        {product.localName && (
          <span className="absolute bottom-2.5 left-2.5 px-2 py-0.5 rounded bg-white/92 backdrop-blur-xs text-[10px] font-semibold text-stone-800 border border-black/5">
            {product.localName}
          </span>
        )}

        {inBasketCount > 0 && product.inStock && (
          <span className="absolute top-2.5 right-2.5 px-2 py-0.5 rounded-full bg-[#0f3e2e] text-white text-[10px] font-bold shadow-xs flex items-center gap-1 num">
            <Check className="w-3 h-3 text-emerald-300" />
            <span>In Basket ({inBasketCount})</span>
          </span>
        )}

        {!product.inStock && (
          <div className="absolute inset-0 bg-stone-950/60 flex items-center justify-center p-4">
            <span className="px-3 py-1 rounded bg-white text-stone-900 text-[11px] font-bold uppercase tracking-wider">
              Out of Stock
            </span>
          </div>
        )}
      </div>

      {/* Product Details & Controls */}
      <div className="p-4 flex flex-col flex-1 justify-between gap-3">
        <div>
          <h3 className="font-bold text-sm sm:text-[15px] text-stone-900 group-hover:text-[#0f3e2e] transition-colors leading-snug line-clamp-2">
            {product.name}
          </h3>
          <p className="text-xs text-stone-500 mt-1 line-clamp-2 leading-relaxed">
            {product.description}
          </p>
        </div>

        <div className="pt-3 border-t border-stone-100 space-y-3" onClick={(e) => e.stopPropagation()}>
          {/* Unit / Measure Selector */}
          <div>
            <div className="flex items-center justify-between text-[11px] text-stone-500 mb-1">
              <span>Measure</span>
              <span className="capitalize">{selectedVariant.unit}</span>
            </div>
            <select
              value={selectedVariant.id}
              onChange={(e) => {
                const v = product.variants.find((item) => item.id === e.target.value);
                if (v) setSelectedVariant(v);
              }}
              aria-label={`Select measure for ${product.name}`}
              className="w-full text-xs font-medium bg-[#FAF8F4] border border-stone-200 hover:border-stone-300 rounded-lg px-2.5 py-2 text-stone-800 focus:outline-none focus:border-[#0f3e2e]"
            >
              {product.variants.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.name} — ₦{v.price.toLocaleString()}
                </option>
              ))}
            </select>
          </div>

          {/* Price & Add Row (wraps cleanly on 320px phones or large ₦1,000,000+ totals) */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-base sm:text-lg font-extrabold text-[#0f3e2e] num">
              ₦{selectedVariant.price.toLocaleString()}
            </p>

            <div className="flex items-center gap-1.5 shrink-0 ml-auto">
              <div className="flex items-center border border-stone-200 rounded-lg bg-[#FAF8F4] h-8">
                <button
                  type="button"
                  onClick={() => setQuantity(Math.max(1, quantity - 1))}
                  className="px-2 h-full text-stone-600 hover:text-stone-950 transition-colors"
                  aria-label="Decrease quantity"
                >
                  <Minus className="w-3 h-3" />
                </button>
                <span className="px-1.5 text-xs font-bold text-stone-900 num min-w-[20px] text-center">
                  {quantity}
                </span>
                <button
                  type="button"
                  onClick={() => setQuantity(quantity + 1)}
                  className="px-2 h-full text-stone-600 hover:text-stone-950 transition-colors"
                  aria-label="Increase quantity"
                >
                  <Plus className="w-3 h-3" />
                </button>
              </div>

              <button
                type="button"
                onClick={handleAddToCart}
                disabled={!product.inStock || !selectedVariant.inStock}
                className={`h-8 px-3 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors ${
                  justAdded
                    ? 'bg-emerald-700 text-white'
                    : !product.inStock || !selectedVariant.inStock
                    ? 'bg-stone-100 text-stone-400 cursor-not-allowed'
                    : 'bg-[#0f3e2e] hover:bg-[#16533f] text-white'
                }`}
              >
                {justAdded ? (
                  <>
                    <Check className="w-3.5 h-3.5" />
                    <span>Added</span>
                  </>
                ) : (
                  <>
                    <ShoppingBag className="w-3.5 h-3.5" />
                    <span>Add</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
    </article>
  );
};
