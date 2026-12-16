import React, { useEffect } from 'react';
import { X } from 'lucide-react';
import { cn } from './cn';

export interface ModalProps {
  open: boolean;
  onClose: () => void;
  title?: React.ReactNode;
  subtitle?: React.ReactNode;
  maxWidthClass?: string;
  headerActions?: React.ReactNode;
  footer?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  bodyClassName?: string;
}

export const Modal: React.FC<ModalProps> = ({
  open,
  onClose,
  title,
  subtitle,
  maxWidthClass = 'max-w-xl',
  headerActions,
  footer,
  children,
  className,
  bodyClassName,
}) => {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      data-slot="modal-backdrop"
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-[60] flex items-center justify-center bg-ink/45 p-4 animate-fade-in"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        data-slot="modal"
        className={cn(
          'w-full max-h-[90vh] flex flex-col bg-surface border border-line rounded-panel shadow-elevated overflow-hidden',
          maxWidthClass,
          className
        )}
      >
        {(title || headerActions) && (
          <div className="shrink-0 px-5 sm:px-6 py-4 border-b border-line flex items-start justify-between gap-4 bg-surface">
            <div className="min-w-0">
              {title && (
                <h2 className="text-[18px] sm:text-[20px] font-semibold text-ink tracking-[-0.02em] leading-[1.2]">
                  {title}
                </h2>
              )}
              {subtitle && (
                <p className="text-[13px] text-ink-muted mt-1 leading-[1.4]">{subtitle}</p>
              )}
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {headerActions}
              <button
                type="button"
                onClick={onClose}
                aria-label="Close modal"
                className="min-h-[40px] min-w-[40px] rounded-control inline-flex items-center justify-center text-ink-muted hover:text-ink hover:bg-subtle transition-colors"
              >
                <X className="w-5 h-5" strokeWidth={1.75} />
              </button>
            </div>
          </div>
        )}

        <div className={cn('flex-1 min-h-0 overflow-y-auto px-5 sm:px-6 py-5', bodyClassName)}>
          {children}
        </div>

        {footer && (
          <div className="shrink-0 px-5 sm:px-6 py-4 border-t border-line bg-subtle/60 flex flex-wrap items-center justify-end gap-3">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
};
