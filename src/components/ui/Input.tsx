import React from 'react';
import { cn } from './cn';

const baseControl =
  'w-full min-h-[44px] rounded-control border border-line-strong bg-surface px-3.5 py-2.5 text-[14px] text-ink placeholder:text-ink-muted ' +
  'transition-colors duration-150 ease-smooth ' +
  'focus:outline-none focus:border-brand focus:ring-2 focus:ring-brand/15 ' +
  'disabled:opacity-60 disabled:bg-subtle';

export interface FieldLabelProps extends React.LabelHTMLAttributes<HTMLLabelElement> {}

export const FieldLabel: React.FC<FieldLabelProps> = ({ className, ...props }) => (
  <label
    data-slot="label"
    className={cn('block text-[13px] font-medium text-ink-secondary mb-1.5', className)}
    {...props}
  />
);

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  hasError?: boolean;
}

export const Input: React.FC<InputProps> = ({ hasError, className, ...props }) => (
  <input
    data-slot="input"
    className={cn(
      baseControl,
      hasError && 'border-status-danger focus:border-status-danger focus:ring-status-danger/15',
      className
    )}
    {...props}
  />
);

export interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  hasError?: boolean;
}

export const Textarea: React.FC<TextareaProps> = ({ hasError, className, ...props }) => (
  <textarea
    data-slot="textarea"
    className={cn(
      baseControl,
      'min-h-[96px] resize-y leading-[1.5]',
      hasError && 'border-status-danger focus:border-status-danger focus:ring-status-danger/15',
      className
    )}
    {...props}
  />
);

export interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  hasError?: boolean;
}

export const Select: React.FC<SelectProps> = ({ hasError, className, ...props }) => (
  <select
    data-slot="select"
    className={cn(
      baseControl,
      hasError && 'border-status-danger focus:border-status-danger focus:ring-status-danger/15',
      className
    )}
    {...props}
  />
);
