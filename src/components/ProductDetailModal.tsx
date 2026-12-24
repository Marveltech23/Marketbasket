import React, { useState, useEffect } from 'react';
import { useApp } from '../context/AppContext';
import { ProductVariant } from '../types';
import { ResilientImage } from './ResilientImage';
import { firstAvailableSize, isSizeSoldOut } from '../lib/availability';
import { Badge, Button, FieldLabel, Input } from './ui';
import {
  X,
  ShoppingBag,
  Check,
  ShieldCheck,
  Calendar,
  AlertCircle,
  Plus,
  Minus,
} from 'lucide-react';

export const ProductDetailModal: React.FC = () => {
  const {
    selectedProductForModal,
    setSelectedProductForModal,
    addToCart,
    products,
  } = useApp();

  const product = selectedProductForModal
    ? products.find((p) => p.id === selectedProductForModal.id) || selectedProductForModal
    : null;

  const [selectedVariant, setSelectedVariant] = useState<ProductVariant | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [instructions, setInstructions] = useState('');
  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const [added, setAdded] = useState(false);

  useEffect(() => {
    if (product && product.variants.length > 0) {
      setSelectedVariant(firstAvailableSize(product) ?? product.variants[0]);
      setQuantity(1);
      setInstructions('');
      setActiveImageIndex(0);
      setAdded(false);
    }
  }, [product?.id]);

  useEffect(() => {
    if (product && product.variants.length > 0) {
      setSelectedVariant((curr) => {
        const match = curr ? product.variants.find((v) => v.id === curr.id) : null;
        return match || product.variants[0];
      });
    }
  }, [product?.variants]);

  useEffect(() => {
    if (!product) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelectedProductForModal(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [product, setSelectedProductForModal]);

  if (!product || !selectedVariant) return null;

  const images = [product.image, ...(product.additionalImages || [])];

  const sizeSoldOut = isSizeSoldOut(product, selectedVariant);

  const handleAdd = () => {
    addToCart(product, selectedVariant, quantity, instructions);
    setAdded(true);
    setTimeout(() => {
      setAdded(false);
      setSelectedProductForModal(null);
    }, 1200);
  };

  const relatedProducts = products
    .filter((p) => p.category === product.category && p.id !== product.id)
    .slice(0, 3);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={product.name}
      className="fixed inset-0 z-[60] bg-ink/45 flex items-center justify-center p-4 sm:p-6 animate-fade-in"
      onClick={() => setSelectedProductForModal(null)}
    >
      <div
        className="relative bg-surface w-full max-w-4xl max-h-[88vh] rounded-panel shadow-elevated overflow-hidden border border-line flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Close Button */}
        <button
          type="button"
          onClick={() => setSelectedProductForModal(null)}
          className="absolute top-4 right-4 z-10 min-h-[40px] min-w-[40px] rounded-control bg-surface hover:bg-subtle border border-line text-ink-secondary hover:text-ink flex items-center justify-center transition-colors"
          aria-label="Close modal"
        >
          <X className="w-4 h-4" strokeWidth={1.75} />
        </button>

        <div className="flex-1 min-h-0 overflow-y-auto">
          <div className="grid grid-cols-1 md:grid-cols-12">
            {/* Left Column: Image Gallery (5 cols) */}
            <div className="md:col-span-5 bg-subtle p-5 sm:p-6 flex flex-col justify-between border-b md:border-b-0 md:border-r border-line gap-4">
              <div>
                <div className="relative aspect-[4/3] w-full rounded-card overflow-hidden bg-surface border border-line">
                  <ResilientImage
                    src={images[activeImageIndex]}
                    alt={product.name}
                    fallbackLabel={product.localName || product.name}
                    className="w-full h-full object-cover"
                  />
                </div>

                {images.length > 1 && (
                  <div className="flex gap-2 mt-3">
                    {images.map((img, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => setActiveImageIndex(idx)}
                        className={`w-14 h-14 rounded-control overflow-hidden border-2 transition-all ${
                          activeImageIndex === idx
                            ? 'border-brand'
                            : 'border-transparent opacity-70 hover:opacity-100'
                        }`}
                      >
                        <img src={img} alt="Thumbnail" className="w-full h-full object-cover" />
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Freshness & Quality Notice */}
              <div className="p-4 rounded-card bg-surface border border-line space-y-1.5">
                <div className="flex items-center gap-2 text-[13px] font-semibold text-ink">
                  <ShieldCheck className="w-4 h-4 text-brand shrink-0" strokeWidth={1.75} />
                  <span>Freshness &amp; Quality Checked</span>
                </div>
                <p className="text-[13px] text-ink-muted leading-[1.45]">
                  Hand-inspected by our Abuja quality team and packed hygienically for doorstep delivery.
                </p>
              </div>
            </div>

            {/* Right Column: Details & Configuration (7 cols) */}
            <div className="md:col-span-7 p-5 sm:p-7 flex flex-col justify-between gap-6">
              <div className="space-y-4">
                {/* Category & Refresh Date */}
                <div className="flex flex-wrap items-center justify-between gap-2 pr-10">
                  <Badge tone="neutral" className="capitalize">
                    {product.category.replace(/-/g, ' ')}
                  </Badge>
                  <span className="text-[13px] text-ink-muted inline-flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5" strokeWidth={1.75} />
                    <span>Price updated {new Date(product.lastPriceUpdated).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' })}</span>
                  </span>
                </div>

                {/* Title & Local Name */}
                <div>
                  <h2 className="text-[24px] sm:text-[26px] font-semibold text-ink tracking-[-0.02em] leading-[1.15]">
                    {product.name}
                  </h2>
                  {product.localName && (
                    <p className="text-[14px] font-medium text-ink-muted mt-1">
                      Known as: {product.localName}
                    </p>
                  )}
                </div>

                {/* Description */}
                <p className="text-[15px] text-ink-secondary leading-[1.55]">
                  {product.description}
                </p>

                {/* Storage Tip */}
                {product.storageTips && (
                  <div className="p-3.5 bg-subtle rounded-card border border-line text-[13px] text-ink-secondary leading-[1.5]">
                    <span className="font-semibold text-ink">Storage Advice:</span>{' '}
                    {product.storageTips}
                  </div>
                )}

                {/* Variant Picker */}
                <div className="space-y-2 pt-1">
                  <FieldLabel>Available Measurement Units &amp; Packages:</FieldLabel>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {product.variants.map((v) => {
                      const isSelected = selectedVariant.id === v.id;
                      return (
                        <button
                          key={v.id}
                          type="button"
                          onClick={() => setSelectedVariant(v)}
                          className={`text-left p-3.5 rounded-card border transition-colors ${
                            isSelected
                              ? 'border-brand bg-brand-soft'
                              : 'border-line bg-surface hover:border-line-strong'
                          }`}
                        >
                          <div className="text-[14px] font-semibold text-ink">{v.name}</div>
                          <div className="flex items-center justify-between mt-1.5">
                            <span className="text-[13px] text-ink-muted capitalize">{v.unit}</span>
                            <span className="text-[15px] font-semibold text-ink num">
                              ₦{v.price.toLocaleString()}
                            </span>
                          </div>
                          {isSizeSoldOut(product, v) ? (
                            <span className="text-[12px] font-medium text-status-danger">Sold out</span>
                          ) : (
                            v.leftForDelivery !== undefined && (
                              <span className="text-[12px] font-medium text-status-warning">
                                Only {v.leftForDelivery} left for this delivery
                              </span>
                            )
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Market Shopper Instructions */}
                <div>
                  <FieldLabel htmlFor="modal-shopper-instructions">
                    Specific Market Shopper Instructions (Optional):
                  </FieldLabel>
                  <Input
                    id="modal-shopper-instructions"
                    type="text"
                    value={instructions}
                    onChange={(e) => setInstructions(e.target.value)}
                    placeholder="e.g. 'Select very firm yams', 'Blend-ready clean peppers', 'Cut into halves'"
                  />
                </div>

                {/* Market Fluctuation Notice */}
                <div className="flex items-start gap-2.5 text-[13px] text-ink-muted bg-subtle p-3.5 rounded-card border border-line">
                  <AlertCircle className="w-4 h-4 text-ink-secondary shrink-0 mt-0.5" strokeWidth={1.75} />
                  <span>
                    Market prices and availability fluctuate based on daily harvest in Abuja. Confirmed prices are locked at checkout.
                  </span>
                </div>
              </div>

              {/* Bottom Actions: Qty & Add to Cart */}
              <div className="pt-5 border-t border-line flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <span className="text-[13px] text-ink-muted block">
                    Total for {quantity} item(s):
                  </span>
                  <span className="text-[24px] font-semibold text-ink num tracking-[-0.02em]">
                    ₦{(selectedVariant.price * quantity).toLocaleString()}
                  </span>
                </div>

                <div className="flex items-center gap-3 w-full sm:w-auto">
                  <div className="flex items-center border border-line-strong rounded-control bg-canvas h-11 shrink-0">
                    <button
                      type="button"
                      onClick={() => setQuantity(Math.max(1, quantity - 1))}
                      aria-label="Decrease quantity"
                      className="w-10 h-full inline-flex items-center justify-center text-ink-secondary hover:text-ink transition-colors"
                    >
                      <Minus className="w-4 h-4" strokeWidth={1.75} />
                    </button>
                    <span className="px-3 text-[15px] font-medium text-ink num">{quantity}</span>
                    <button
                      type="button"
                      onClick={() => setQuantity(quantity + 1)}
                      aria-label="Increase quantity"
                      className="w-10 h-full inline-flex items-center justify-center text-ink-secondary hover:text-ink transition-colors"
                    >
                      <Plus className="w-4 h-4" strokeWidth={1.75} />
                    </button>
                  </div>

                  <Button
                    size="md"
                    onClick={handleAdd}
                    disabled={sizeSoldOut}
                    className={`flex-1 sm:flex-initial ${
                      added ? 'bg-status-success hover:bg-status-success' : ''
                    }`}
                  >
                    {added ? (
                      <>
                        <Check className="w-4 h-4" strokeWidth={1.75} />
                        <span>Added to Basket</span>
                      </>
                    ) : (
                      <>
                        <ShoppingBag className="w-4 h-4" strokeWidth={1.75} />
                        <span>Add to Basket</span>
                      </>
                    )}
                  </Button>
                </div>
              </div>
            </div>
          </div>

          {/* Related Products Bar inside Modal */}
          {relatedProducts.length > 0 && (
            <div className="bg-subtle border-t border-line p-5 sm:p-6">
              <h4 className="text-[13px] font-semibold text-ink-secondary mb-3">
                Frequently Bought Together:
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {relatedProducts.map((rel) => (
                  <button
                    key={rel.id}
                    type="button"
                    onClick={() => setSelectedProductForModal(rel)}
                    className="bg-surface p-3 rounded-card border border-line hover:border-line-strong flex items-center gap-3 text-left transition-colors"
                  >
                    <ResilientImage
                      src={rel.image}
                      alt={rel.name}
                      fallbackLabel={rel.name}
                      className="w-12 h-12 rounded-control object-cover shrink-0 bg-subtle"
                    />
                    <div className="min-w-0">
                      <p className="text-[14px] font-medium text-ink truncate">{rel.name}</p>
                      <p className="text-[13px] font-semibold text-ink num mt-0.5">
                        ₦{rel.variants[0]?.price.toLocaleString()}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
