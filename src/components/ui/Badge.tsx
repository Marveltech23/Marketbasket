import React from 'react';
import { cn } from './cn';

export type BadgeTone = 'neutral' | 'brand' | 'success' | 'info' | 'warning' | 'danger';

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  tone?: BadgeTone;
}

const toneClasses: Record<BadgeTone, string> = {
  neutral: 'bg-subtle text-ink-secondary border-line',
  brand: 'bg-brand-soft text-brand border-brand-border',
  success: 'bg-status-success-bg text-status-success border-status-success-border',
  info: 'bg-status-info-bg text-status-info border-status-info-border',
  warning: 'bg-status-warning-bg text-status-warning border-status-warning-border',
  danger: 'bg-status-danger-bg text-status-danger border-status-danger-border',
};

export const Badge: React.FC<BadgeProps> = ({
  tone = 'neutral',
  className,
  ...props
}) => {
  return (
    <span
      data-slot="badge"
      className={cn(
        'inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-[11px] font-medium leading-4 whitespace-nowrap',
        toneClasses[tone],
        className
      )}
      {...props}
    />
  );
};
