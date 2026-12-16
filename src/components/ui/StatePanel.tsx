import React from 'react';
import { cn } from './cn';

export interface StatePanelProps {
  icon?: React.ReactNode;
  title: React.ReactNode;
  description?: React.ReactNode;
  action?: React.ReactNode;
  tone?: 'neutral' | 'error' | 'success';
  className?: string;
}

export const StatePanel: React.FC<StatePanelProps> = ({
  icon,
  title,
  description,
  action,
  tone = 'neutral',
  className,
}) => {
  const toneSurface =
    tone === 'error'
      ? 'bg-status-danger-bg border-status-danger-border'
      : tone === 'success'
      ? 'bg-status-success-bg border-status-success-border'
      : 'bg-surface border-line';

  return (
    <div
      data-slot="state-panel"
      className={cn(
        'rounded-card border px-6 py-12 text-center flex flex-col items-center justify-center',
        toneSurface,
        className
      )}
    >
      {icon && (
        <div className="w-12 h-12 rounded-card bg-subtle border border-line flex items-center justify-center text-ink-secondary mb-4">
          {icon}
        </div>
      )}
      <h3 className="text-[18px] font-semibold text-ink tracking-[-0.02em]">{title}</h3>
      {description && (
        <p className="text-[14px] text-ink-muted mt-1.5 max-w-md leading-[1.5]">{description}</p>
      )}
      {action && <div className="mt-5 flex flex-wrap items-center justify-center gap-3">{action}</div>}
    </div>
  );
};
