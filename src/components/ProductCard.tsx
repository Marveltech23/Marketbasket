import React, { useState, useEffect } from 'react';
import { Product, ProductVariant } from '../types';
import { useApp } from '../context/AppContext';
import { ResilientImage } from './ResilientImage';
import { Badge, Button } from './ui';
import { firstAvailableSize, isProductSoldOut, isSizeSoldOut } from '../lib/availability';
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
    firstAvailableSize(product) || {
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
      setSelectedVariant(refreshed || firstAvailableSize(product)!);
    }
  }, [product.variants]);

  const productSoldOut = isProductSoldOut(product);
  const sizeSoldOut = isSizeSoldOut(product, selectedVariant);
  const left = selectedVariant.leftForDelivery;

  const handleAddToCart = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (sizeSoldOut) return;

    addToCart(product, selectedVariant, quantity);
    setJustAdded(true);
    setTimeout(() => setJustAdded(false), 1500);
  };

  return (
    <article
      onClick={() => setSelectedProductForModal(product)}
      className="group bg-surface rounded-card border border-line hover:border-line-strong shadow-card hover:shadow-elevated transition-all duration-200 ease-smooth flex flex-col justify-between overflow-hidden cursor-pointer"
    >
      {/* Consistent 4:3 Photography Frame */}
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-subtle">
        <ResilientImage
          src={product.image}
          alt={product.name}
          fallbackLabel={product.localName || product.name}
          className="w-full h-full object-cover transition-transform duration-500 ease-smooth group-hover:scale-[1.03]"
          loading="lazy"
        />

        {product.localName && (
          <span className="absolute bottom-3 left-3 px-2.5 py-1 rounded-control bg-surface text-[12px] font-medium text-ink border border-line">
            {product.localName}
          </span>
        )}

        {inBasketCount > 0 && !productSoldOut && (
          <span className="absolute top-3 right-3 px-2.5 py-1 rounded-full bg-brand text-ink-inverse text-[11px] font-medium flex items-center gap-1 num">
            <Check className="w-3 h-3" strokeWidth={2} />
            <span>In Basket ({inBasketCount})</span>
          </span>
        )}

        {productSoldOut && (
          <div className="absolute inset-0 bg-ink/55 flex items-center justify-center p-4">
            <Badge tone="neutral" className="bg-surface text-ink border-line px-3 py-1">
              Sold out
            </Badge>
          </div>
        )}
      </div>

      {/* Product Details & Controls */}
      <div className="p-4 sm:p-5 flex flex-col flex-1 justify-between gap-4">
        <div>
          <h3 className="font-semibold text-[16px] sm:text-[18px] text-ink group-hover:text-brand transition-colors tracking-[-0.02em] leading-[1.25] line-clamp-2">
            {product.name}
          </h3>
          <p className="text-[14px] text-ink-secondary mt-1.5 line-clamp-2 leading-[1.45]">
            {product.description}
          </p>
        </div>

        <div
          className="pt-3.5 border-t border-line space-y-3.5"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Unit / Measure Selector */}
          <div>
            <div className="flex items-center justify-between text-[13px] text-ink-muted mb-1.5">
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
              className="w-full min-h-[40px] text-[13px] font-medium bg-canvas border border-line-strong hover:border-ink-muted rounded-control px-3 py-2 text-ink focus:outline-none focus:border-brand"
            >
              {product.variants.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.name} — ₦{v.price.toLocaleString()}
                  {isSizeSoldOut(product, v) ? ' (sold out)' : ''}
                </option>
              ))}
            </select>
            {!productSoldOut && (sizeSoldOut || left !== undefined) && (
              <p className={`text-[12px] mt-1.5 font-medium ${sizeSoldOut ? 'text-status-danger' : 'text-status-warning'}`}>
                {sizeSoldOut ? 'This size is sold out' : `Only ${left} left for this delivery`}
              </p>
            )}
          </div>

          {/* Price (Primary Ink) & Quantity + Add Row */}
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <p className="text-[18px] font-semibold text-ink num tracking-[-0.02em]">
              ₦{selectedVariant.price.toLocaleString()}
            </p>

            <div className="flex items-center gap-2 shrink-0 ml-auto">
              <div className="flex items-center border border-line-strong rounded-control bg-canvas h-11">
                <button
                  type="button"
                  onClick={() => setQuantity(Math.max(1, quantity - 1))}
                  className="w-10 h-full inline-flex items-center justify-center text-ink-secondary hover:text-ink transition-colors"
                  aria-label="Decrease quantity"
                >
                  <Minus className="w-3.5 h-3.5" strokeWidth={1.75} />
                </button>
                <span className="px-1.5 text-[14px] font-medium text-ink num min-w-[22px] text-center">
                  {quantity}
                </span>
                <button
                  type="button"
                  onClick={() => setQuantity(quantity + 1)}
                  className="w-10 h-full inline-flex items-center justify-center text-ink-secondary hover:text-ink transition-colors"
                  aria-label="Increase quantity"
                >
                  <Plus className="w-3.5 h-3.5" strokeWidth={1.75} />
                </button>
              </div>

              <Button
                size="sm"
                onClick={handleAddToCart}
                disabled={sizeSoldOut}
                className={
                  justAdded
                    ? 'bg-status-success hover:bg-status-success text-ink-inverse min-h-[44px] px-2.5 min-w-0'
                    : 'min-h-[44px] px-2.5 min-w-0'
                }
              >
                {justAdded ? (
                  <>
                    <Check className="w-3.5 h-3.5" strokeWidth={1.75} />
                    <span>Added</span>
                  </>
                ) : (
                  <>
                    <ShoppingBag className="w-3.5 h-3.5" strokeWidth={1.75} />
                    <span>Add</span>
                  </>
                )}
              </Button>
            </div>
          </div>
        </div>
      </div>
    </article>
  );
};
