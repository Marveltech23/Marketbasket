import React, { useState } from 'react';
import { Product, ProductVariant } from '../types';
import { useApp } from '../context/AppContext';
import { ShoppingBag, Eye, Check, Clock, Plus, Minus, Info } from 'lucide-react';

interface ProductCardProps {
  product: Product;
}

export const ProductCard: React.FC<ProductCardProps> = ({ product }) => {
  const { addToCart, setSelectedProductForModal } = useApp();
  
  // Local state for selected variant on the card
  const [selectedVariant, setSelectedVariant] = useState<ProductVariant>(
    product.variants[0] || {
      id: 'default',
      name: 'Standard Unit',
      unit: 'paint bucket',
      unitAmount: 1,
      price: 0,
      inStock: true
    }
  );
  const [quantity, setQuantity] = useState(1);
  const [justAdded, setJustAdded] = useState(false);

  const handleAddToCart = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!product.inStock || !selectedVariant.inStock) return;

    addToCart(product, selectedVariant, quantity);
    setJustAdded(true);
    setTimeout(() => setJustAdded(false), 1600);
  };

  const handleCardClick = () => {
    setSelectedProductForModal(product);
  };

  return (
    <div 
      onClick={handleCardClick}
      className="group bg-white rounded-2xl border border-stone-200/80 hover:border-emerald-300 shadow-xs hover:shadow-card transition-all duration-300 flex flex-col justify-between overflow-hidden cursor-pointer relative"
    >
      {/* Top Image Section */}
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-stone-100">
        <img
          src={product.image}
          alt={product.name}
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
          loading="lazy"
        />

        {/* Fresh Harvest pill overlay */}
        <div className="absolute top-2.5 left-2.5 flex flex-col gap-1 items-start">
          <span className="px-2 py-0.5 rounded-md text-[10px] font-extrabold uppercase tracking-wider bg-emerald-800/90 text-white backdrop-blur-md shadow-xs">
            Market Fresh
          </span>
          {product.localName && (
            <span className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-white/90 text-stone-800 backdrop-blur-md">
              {product.localName}
            </span>
          )}
        </div>

        {/* Quick View Button on hover */}
        <button
          onClick={(e) => {
            e.stopPropagation();
            setSelectedProductForModal(product);
          }}
          className="absolute top-2.5 right-2.5 w-8 h-8 rounded-full bg-white/90 hover:bg-white text-stone-700 hover:text-[#0f3e2e] shadow-sm flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
          title="View product details"
        >
          <Eye className="w-4 h-4" />
        </button>

        {/* Stock status overlay if out of stock */}
        {!product.inStock && (
          <div className="absolute inset-0 bg-stone-900/60 backdrop-blur-xs flex items-center justify-center p-4">
            <span className="px-3 py-1 rounded-full bg-red-600 text-white text-xs font-bold uppercase tracking-wider">
              Temporarily Unavailable
            </span>
          </div>
        )}
      </div>

      {/* Card Body */}
      <div className="p-4 flex flex-col flex-1 justify-between">
        <div>
          {/* Sourcing Location pill */}
          {product.sourcingOrigin && (
            <p className="text-[10px] font-medium text-emerald-800 line-clamp-1 mb-1">
              📍 {product.sourcingOrigin.split(',')[0]}
            </p>
          )}

          <h3 className="font-bold text-sm sm:text-base text-stone-900 group-hover:text-[#0f3e2e] transition-colors leading-snug line-clamp-2">
            {product.name}
          </h3>

          <p className="text-[11px] text-stone-500 mt-1 line-clamp-2 leading-relaxed">
            {product.description}
          </p>
        </div>

        {/* Variant & Unit Selector */}
        <div className="mt-3 pt-3 border-t border-stone-100" onClick={(e) => e.stopPropagation()}>
          <div className="flex items-center justify-between text-xs mb-1.5">
            <span className="text-[11px] font-semibold text-stone-600">Select Unit/Size:</span>
            <span className="text-[10px] text-stone-400 capitalize">
              {selectedVariant.unit}
            </span>
          </div>

          {/* Variants Dropdown or Pills */}
          <select
            value={selectedVariant.id}
            onChange={(e) => {
              const v = product.variants.find(item => item.id === e.target.value);
              if (v) setSelectedVariant(v);
            }}
            className="w-full text-xs font-medium bg-[#FCFAF6] border border-stone-300 rounded-lg p-2 text-stone-800 focus:outline-none focus:ring-1 focus:ring-[#0f3e2e]"
          >
            {product.variants.map((v) => (
              <option key={v.id} value={v.id}>
                {v.name} — ₦{v.price.toLocaleString()}
              </option>
            ))}
          </select>

          {/* Pricing & Cart Action */}
          <div className="mt-3 flex items-center justify-between gap-2">
            <div>
              <div className="flex items-baseline gap-1">
                <span className="text-base sm:text-lg font-black text-[#0f3e2e]">
                  ₦{selectedVariant.price.toLocaleString()}
                </span>
              </div>
              <span className="text-[10px] text-emerald-700 font-medium block -mt-1">
                market verified rate
              </span>
            </div>

            {/* Quantity and Add Button */}
            <div className="flex items-center gap-1.5">
              <div className="flex items-center border border-stone-200 rounded-lg bg-stone-50 overflow-hidden">
                <button
                  type="button"
                  onClick={() => setQuantity(Math.max(1, quantity - 1))}
                  className="px-2 py-1 text-stone-600 hover:bg-stone-200 transition-colors"
                  aria-label="Decrease quantity"
                >
                  <Minus className="w-3 h-3" />
                </button>
                <span className="px-2 text-xs font-bold text-stone-800">
                  {quantity}
                </span>
                <button
                  type="button"
                  onClick={() => setQuantity(quantity + 1)}
                  className="px-2 py-1 text-stone-600 hover:bg-stone-200 transition-colors"
                  aria-label="Increase quantity"
                >
                  <Plus className="w-3 h-3" />
                </button>
              </div>

              <button
                type="button"
                onClick={handleAddToCart}
                disabled={!product.inStock || !selectedVariant.inStock}
                className={`px-3 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all shadow-xs ${
                  justAdded 
                    ? 'bg-emerald-600 text-white' 
                    : 'bg-[#0f3e2e] hover:bg-[#16533f] text-white'
                }`}
                title="Add item to basket"
              >
                {justAdded ? (
                  <>
                    <Check className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Added</span>
                  </>
                ) : (
                  <>
                    <ShoppingBag className="w-3.5 h-3.5 text-emerald-300" />
                    <span>Add</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>

      </div>
    </div>
  );
};
