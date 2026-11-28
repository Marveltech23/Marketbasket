import React, { useState, useEffect } from 'react';
import { ShoppingBag } from 'lucide-react';

interface ResilientImageProps extends React.ImgHTMLAttributes<HTMLImageElement> {
  fallbackLabel?: string;
}

/**
 * Mobile-resilient image wrapper for slow Abuja connections or broken external stock links.
 * Renders a crisp branded cream/forest fallback instead of a broken browser image icon.
 */
export const ResilientImage: React.FC<ResilientImageProps> = ({
  src,
  alt,
  className = '',
  fallbackLabel,
  loading = 'lazy',
  decoding = 'async',
  ...rest
}) => {
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    setHasError(false);
  }, [src]);

  if (!src || hasError) {
    return (
      <div
        role="img"
        aria-label={alt || fallbackLabel || 'MarketBasket Abuja Fresh Foodstuff'}
        className={`bg-gradient-to-br from-[#F4EFE6] to-[#EBF4EE] flex flex-col items-center justify-center text-center p-4 select-none ${className}`}
      >
        <div className="w-10 h-10 rounded-xl bg-[#0f3e2e]/10 border border-[#0f3e2e]/15 flex items-center justify-center text-[#0f3e2e] mb-2">
          <ShoppingBag className="w-5 h-5" />
        </div>
        <p className="text-[11px] font-bold text-[#0f3e2e] line-clamp-2 max-w-[160px]">
          {fallbackLabel || alt || 'Fresh Abuja Foodstuff'}
        </p>
        <p className="text-[9px] font-semibold uppercase tracking-wider text-[#C85A17] mt-0.5">
          MarketBasket Abuja
        </p>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      loading={loading}
      decoding={decoding}
      onError={() => setHasError(true)}
      className={className}
      {...rest}
    />
  );
};
