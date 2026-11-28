import React, { useState, useEffect } from 'react';
import { useApp } from '../context/AppContext';
import { ProductVariant } from '../types';
import { ResilientImage } from './ResilientImage';
import { 
  X, 
  ShoppingBag, 
  Check, 
  ShieldCheck, 
  MapPin, 
  Calendar, 
  AlertCircle, 
  Plus, 
  Minus,
  Sparkles
} from 'lucide-react';

export const ProductDetailModal: React.FC = () => {
  const { 
    selectedProductForModal, 
    setSelectedProductForModal, 
    addToCart, 
    products 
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
      setSelectedVariant(product.variants[0]);
      setQuantity(1);
      setInstructions('');
      setActiveImageIndex(0);
      setAdded(false);
    }
  }, [product?.id]);

  // Keep selected variant live-updated if Admin edits prices/units while modal is open
  useEffect(() => {
    if (product && product.variants.length > 0) {
      setSelectedVariant((curr) => {
        const match = curr ? product.variants.find((v) => v.id === curr.id) : null;
        return match || product.variants[0];
      });
    }
  }, [product?.variants]);

  if (!product || !selectedVariant) return null;

  const images = [product.image, ...(product.additionalImages || [])];

  const handleAdd = () => {
    addToCart(product, selectedVariant, quantity, instructions);
    setAdded(true);
    setTimeout(() => {
      setAdded(false);
      setSelectedProductForModal(null);
    }, 1200);
  };

  // Related products from same category
  const relatedProducts = products
    .filter(p => p.category === product.category && p.id !== product.id)
    .slice(0, 3);

  return (
    <div
      className="fixed inset-0 z-50 overflow-y-auto bg-black/50 backdrop-blur-[2px] flex items-center justify-center p-4 sm:p-6 animate-fade-in"
      onClick={() => setSelectedProductForModal(null)}
    >
      <div
        className="relative bg-white w-full max-w-4xl rounded-2xl shadow-2xl overflow-hidden border border-stone-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Close Button */}
        <button
          onClick={() => setSelectedProductForModal(null)}
          className="absolute top-4 right-4 z-10 w-9 h-9 rounded-lg bg-white/90 hover:bg-white border border-stone-200 text-stone-700 hover:text-stone-950 flex items-center justify-center transition-colors"
          aria-label="Close modal"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-0">
          {/* Left Column: Image Gallery (5 cols) */}
          <div className="md:col-span-5 bg-[#F6F2EA] p-6 flex flex-col justify-between border-b md:border-b-0 md:border-r border-stone-200">
            <div>
              <div className="relative aspect-square w-full rounded-xl overflow-hidden bg-white border border-stone-200/80">
                <ResilientImage
                  src={images[activeImageIndex]}
                  alt={product.name}
                  fallbackLabel={product.localName || product.name}
                  className="w-full h-full object-cover"
                />
              </div>

              {/* Thumbnails if multiple images */}
              {images.length > 1 && (
                <div className="flex gap-2 mt-3">
                  {images.map((img, idx) => (
                    <button
                      key={idx}
                      onClick={() => setActiveImageIndex(idx)}
                      className={`w-14 h-14 rounded-lg overflow-hidden border-2 transition-all ${
                        activeImageIndex === idx ? 'border-[#0f3e2e] shadow-sm' : 'border-transparent opacity-70 hover:opacity-100'
                      }`}
                    >
                      <img src={img} alt="Thumbnail" className="w-full h-full object-cover" />
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Freshness & Quality Card */}
            <div className="mt-4 p-3 rounded-xl bg-white border border-stone-200/80 text-xs text-stone-600 space-y-1">
              <div className="flex items-center gap-1.5 font-bold text-[#0f3e2e]">
                <ShieldCheck className="w-3.5 h-3.5 text-[#E67E22]" />
                <span>Freshness &amp; Quality Checked</span>
              </div>
              <p className="text-[11px] text-stone-500">
                Hand-inspected daily by our Abuja quality team and packed hygienically for doorstep delivery.
              </p>
            </div>
          </div>

          {/* Right Column: Details & Configuration (7 cols) */}
          <div className="md:col-span-7 p-6 sm:p-8 flex flex-col justify-between">
            <div className="space-y-4">
              
              {/* Category & Status */}
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-emerald-800 bg-emerald-50 px-2.5 py-1 rounded-full border border-emerald-100">
                  {product.category.replace(/-/g, ' ')}
                </span>
                <span className="text-[11px] text-stone-500 flex items-center gap-1">
                  <Calendar className="w-3.5 h-3.5 text-stone-400" />
                  <span>Price refreshed today</span>
                </span>
              </div>

              {/* Title & Local Name */}
              <div>
                <h2 className="text-2xl sm:text-3xl font-black text-[#0f3e2e] font-display">
                  {product.name}
                </h2>
                {product.localName && (
                  <p className="text-sm font-semibold text-[#E67E22] mt-0.5">
                    Known as: {product.localName}
                  </p>
                )}
              </div>

              {/* Description */}
              <p className="text-xs sm:text-sm text-stone-600 leading-relaxed">
                {product.description}
              </p>

              {/* Storage Tip */}
              {product.storageTips && (
                <div className="p-3 bg-[#FAF6EC] rounded-xl border border-amber-200/60 text-xs text-amber-900">
                  <span className="font-bold">Storage Advice:</span> {product.storageTips}
                </div>
              )}

              {/* Variant Picker */}
              <div className="space-y-2 pt-2">
                <label className="block text-xs font-bold text-stone-800 uppercase tracking-wide">
                  Available Measurement Units & Packages:
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {product.variants.map((v) => {
                    const isSelected = selectedVariant.id === v.id;
                    return (
                      <button
                        key={v.id}
                        type="button"
                        onClick={() => setSelectedVariant(v)}
                        className={`text-left p-3 rounded-xl border text-xs transition-all ${
                          isSelected
                            ? 'border-[#0f3e2e] bg-[#EBF4EE] ring-1 ring-[#0f3e2e]'
                            : 'border-stone-200 bg-white hover:border-stone-300'
                        }`}
                      >
                        <div className="font-bold text-stone-900">{v.name}</div>
                        <div className="flex items-center justify-between mt-1">
                          <span className="text-[11px] text-stone-500 capitalize">{v.unit}</span>
                          <span className="font-extrabold text-[#0f3e2e] text-sm">
                            ₦{v.price.toLocaleString()}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Market Shopper Instructions */}
              <div>
                <label className="block text-xs font-bold text-stone-800 mb-1">
                  Specific Market Shopper Instructions (Optional):
                </label>
                <input
                  type="text"
                  value={instructions}
                  onChange={(e) => setInstructions(e.target.value)}
                  placeholder="e.g. 'Select very firm yams', 'Blend-ready clean peppers', 'Cut into halves'"
                  className="w-full text-xs p-2.5 rounded-xl border border-stone-300 bg-stone-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0f3e2e]"
                />
              </div>

              {/* Market Fluctuation Notice */}
              <div className="flex items-start gap-2 text-[11px] text-stone-500 bg-stone-50 p-2.5 rounded-xl border border-stone-200/60">
                <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <span>Market prices and availability fluctuate based on daily harvest in Abuja. Confirmed prices are locked at checkout.</span>
              </div>

            </div>

            {/* Bottom Actions: Qty & Add to Cart */}
            <div className="pt-6 mt-6 border-t border-stone-200 flex flex-wrap items-center justify-between gap-4">
              <div>
                <span className="text-[11px] font-semibold text-stone-500 block">Total for {quantity} item(s):</span>
                <span className="text-2xl font-black text-[#0f3e2e]">
                  ₦{(selectedVariant.price * quantity).toLocaleString()}
                </span>
              </div>

              <div className="flex items-center gap-3">
                {/* Quantity Controls */}
                <div className="flex items-center border border-stone-300 rounded-xl bg-white overflow-hidden shadow-xs">
                  <button
                    onClick={() => setQuantity(Math.max(1, quantity - 1))}
                    className="p-2.5 text-stone-600 hover:bg-stone-100 transition-colors"
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                  <span className="px-3 text-sm font-bold text-stone-900">
                    {quantity}
                  </span>
                  <button
                    onClick={() => setQuantity(quantity + 1)}
                    className="p-2.5 text-stone-600 hover:bg-stone-100 transition-colors"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>

                {/* Add to Basket Button */}
                <button
                  onClick={handleAdd}
                  disabled={!product.inStock || !selectedVariant.inStock}
                  className={`px-6 py-3 rounded-xl font-bold text-sm flex items-center gap-2 transition-all shadow-md ${
                    added 
                      ? 'bg-emerald-600 text-white' 
                      : 'bg-[#0f3e2e] hover:bg-[#16533f] text-white active:scale-95'
                  }`}
                >
                  {added ? (
                    <>
                      <Check className="w-4 h-4" />
                      <span>Added to Basket</span>
                    </>
                  ) : (
                    <>
                      <ShoppingBag className="w-4 h-4 text-emerald-300" />
                      <span>Add to Basket</span>
                    </>
                  )}
                </button>
              </div>
            </div>

          </div>
        </div>

        {/* Related Products Bar inside Modal */}
        {relatedProducts.length > 0 && (
          <div className="bg-[#FAF8F5] border-t border-stone-200 p-6">
            <h4 className="text-xs font-bold text-stone-700 uppercase tracking-wider mb-3">
              Frequently Bought Together:
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {relatedProducts.map(rel => (
                <div
                  key={rel.id}
                  onClick={() => setSelectedProductForModal(rel)}
                  className="bg-white p-2.5 rounded-xl border border-stone-200/80 flex items-center gap-3 cursor-pointer hover:border-emerald-300 transition-all"
                >
                  <img src={rel.image} alt={rel.name} className="w-12 h-12 rounded-lg object-cover" />
                  <div className="overflow-hidden">
                    <p className="text-xs font-bold text-stone-900 truncate">{rel.name}</p>
                    <p className="text-xs font-bold text-[#0f3e2e]">
                      ₦{rel.variants[0]?.price.toLocaleString()}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

      </div>
    </div>
  );
};
