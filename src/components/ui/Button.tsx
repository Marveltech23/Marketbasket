import React from 'react';
import { cn } from './cn';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
export type ButtonSize = 'sm' | 'md' | 'lg';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  fullWidthOnMobile?: boolean;
}

const variantClasses: Record<ButtonVariant, string> = {
  primary:
    'bg-brand text-ink-inverse hover:bg-brand-hover border border-transparent shadow-subtle',
  secondary:
    'bg-surface text-ink hover:bg-subtle border border-line-strong',
  ghost:
    'bg-transparent text-ink-secondary hover:text-ink hover:bg-subtle border border-transparent',
  danger:
    'bg-status-danger text-ink-inverse hover:opacity-95 border border-transparent',
};

const sizeClasses: Record<ButtonSize, string> = {
  sm: 'min-h-[40px] sm:min-h-[36px] px-3.5 text-[13px] font-medium gap-1.5',
  md: 'min-h-[44px] px-5 py-2.5 text-[14px] font-medium gap-2',
  lg: 'min-h-[48px] px-6 py-3 text-[15px] font-medium gap-2',
};

export const Button: React.FC<ButtonProps> = ({
  variant = 'primary',
  size = 'md',
  fullWidthOnMobile = false,
  className,
  type = 'button',
  ...props
}) => {
  return (
    <button
      data-slot="button"
      type={type}
      className={cn(
        'inline-flex items-center justify-center rounded-control transition-all duration-200 ease-smooth',
        'active:scale-[0.985] disabled:opacity-55 disabled:pointer-events-none select-none',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 focus-visible:ring-offset-canvas',
        variantClasses[variant],
        sizeClasses[size],
        fullWidthOnMobile && 'w-full sm:w-auto',
        className
      )}
      {...props}
    />
  );
};
