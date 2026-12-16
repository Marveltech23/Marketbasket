import React from 'react';
import { cn } from './cn';

export type CardVariant = 'default' | 'subtle' | 'bento';

export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: CardVariant;
  interactive?: boolean;
}

const variantClasses: Record<CardVariant, string> = {
  default: 'bg-surface border border-line rounded-card shadow-card',
  subtle: 'bg-subtle border border-line/70 rounded-card',
  bento: 'bg-surface border border-line rounded-panel shadow-card',
};

export const Card: React.FC<CardProps> = ({
  variant = 'default',
  interactive = false,
  className,
  ...props
}) => {
  return (
    <div
      data-slot="card"
      className={cn(
        variantClasses[variant],
        interactive &&
          'transition-all duration-200 ease-smooth hover:border-line-strong hover:shadow-elevated',
        className
      )}
      {...props}
    />
  );
};

export const CardHeader: React.FC<React.HTMLAttributes<HTMLDivElement>> = ({
  className,
  ...props
}) => (
  <div
    data-slot="card-header"
    className={cn('px-5 py-4 border-b border-line', className)}
    {...props}
  />
);

export const CardBody: React.FC<React.HTMLAttributes<HTMLDivElement>> = ({
  className,
  ...props
}) => <div data-slot="card-body" className={cn('p-5 sm:p-6', className)} {...props} />;

export const CardFooter: React.FC<React.HTMLAttributes<HTMLDivElement>> = ({
  className,
  ...props
}) => (
  <div
    data-slot="card-footer"
    className={cn('px-5 py-4 border-t border-line bg-subtle/50 rounded-b-card', className)}
    {...props}
  />
);
