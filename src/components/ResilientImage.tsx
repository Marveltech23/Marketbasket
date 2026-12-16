import React, { useState, useEffect } from 'react';
import { ShoppingBag } from 'lucide-react';

interface ResilientImageProps extends React.ImgHTMLAttributes<HTMLImageElement> {
  fallbackLabel?: string;
}

/**
 * Mobile-resilient image wrapper for slow Abuja connections or broken external stock links.
 * Renders a crisp tokenized neutral fallback instead of a broken browser image icon.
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
        aria-label={alt || fallbackLabel || 'Food Basket Fresh Foodstuff'}
        className={`bg-subtle flex flex-col items-center justify-center text-center p-4 select-none ${className}`}
      >
        <div className="w-10 h-10 rounded-control bg-surface border border-line flex items-center justify-center text-brand mb-2">
          <ShoppingBag className="w-5 h-5" strokeWidth={1.75} />
        </div>
        <p className="text-[13px] font-medium text-ink line-clamp-2 max-w-[160px]">
          {fallbackLabel || alt || 'Fresh Abuja Foodstuff'}
        </p>
        <p className="text-[11px] font-medium text-ink-muted mt-0.5">Food Basket</p>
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
