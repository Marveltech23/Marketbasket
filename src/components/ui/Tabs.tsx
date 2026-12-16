import React from 'react';
import { cn } from './cn';

export interface TabItem {
  id: string;
  label: string;
  count?: number;
  icon?: React.ReactNode;
}

export interface TabsProps {
  items: TabItem[];
  activeId: string;
  onChange: (id: string) => void;
  variant?: 'pills' | 'underline';
  className?: string;
  ariaLabel?: string;
}

export const Tabs: React.FC<TabsProps> = ({
  items,
  activeId,
  onChange,
  variant = 'pills',
  className,
  ariaLabel,
}) => {
  return (
    <div
      data-slot="tabs"
      role="tablist"
      aria-label={ariaLabel}
      className={cn(
        'flex items-center overflow-x-auto no-scrollbar -mx-1 px-1',
        variant === 'underline' ? 'gap-6 border-b border-line' : 'gap-2',
        className
      )}
    >
      {items.map((item) => {
        const isActive = item.id === activeId;
        if (variant === 'underline') {
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => onChange(item.id)}
              className={cn(
                'relative inline-flex items-center gap-2 min-h-[44px] pb-3 pt-2 text-[14px] whitespace-nowrap shrink-0 border-b-2 -mb-px transition-colors duration-150',
                isActive
                  ? 'border-brand text-ink font-semibold'
                  : 'border-transparent text-ink-muted hover:text-ink font-medium'
              )}
            >
              {item.icon}
              <span>{item.label}</span>
              {typeof item.count === 'number' && (
                <span
                  className={cn(
                    'text-[12px] px-1.5 py-0.5 rounded-full num',
                    isActive ? 'bg-brand-soft text-brand font-medium' : 'bg-subtle text-ink-muted'
                  )}
                >
                  {item.count}
                </span>
              )}
            </button>
          );
        }

        return (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => onChange(item.id)}
            className={cn(
              'inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-control text-[13px] whitespace-nowrap shrink-0 transition-colors duration-150 border',
              isActive
                ? 'bg-brand text-ink-inverse border-brand font-medium'
                : 'bg-surface text-ink-secondary border-line hover:border-line-strong hover:text-ink font-medium'
            )}
          >
            {item.icon}
            <span>{item.label}</span>
            {typeof item.count === 'number' && (
              <span
                className={cn(
                  'text-[12px] num',
                  isActive ? 'text-white/80' : 'text-ink-muted'
                )}
              >
                ({item.count})
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
};
