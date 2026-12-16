import React from 'react';
import { cn } from './cn';

export const TableContainer: React.FC<React.HTMLAttributes<HTMLDivElement>> = ({
  className,
  ...props
}) => (
  <div
    data-slot="table-container"
    className={cn(
      'w-full overflow-x-auto bg-surface border border-line rounded-card shadow-card',
      className
    )}
    style={{ WebkitOverflowScrolling: 'touch' }}
    {...props}
  />
);

export const Table: React.FC<React.TableHTMLAttributes<HTMLTableElement>> = ({
  className,
  ...props
}) => (
  <table
    data-slot="table"
    className={cn('w-full border-collapse text-left text-[14px] text-ink', className)}
    {...props}
  />
);

export const TableHead: React.FC<React.HTMLAttributes<HTMLTableSectionElement>> = ({
  className,
  ...props
}) => (
  <thead
    data-slot="table-head"
    className={cn('bg-subtle/70 border-b border-line text-[13px] font-medium text-ink-secondary', className)}
    {...props}
  />
);

export const TableBody: React.FC<React.HTMLAttributes<HTMLTableSectionElement>> = ({
  className,
  ...props
}) => <tbody data-slot="table-body" className={cn('divide-y divide-line', className)} {...props} />;

export const TableRow: React.FC<React.HTMLAttributes<HTMLTableRowElement>> = ({
  className,
  ...props
}) => (
  <tr
    data-slot="table-row"
    className={cn('transition-colors duration-150 hover:bg-subtle/40', className)}
    {...props}
  />
);

export const TableHeaderCell: React.FC<React.ThHTMLAttributes<HTMLTableCellElement>> = ({
  className,
  ...props
}) => <th className={cn('px-4 py-3 font-medium whitespace-nowrap', className)} {...props} />;

export const TableCell: React.FC<React.TdHTMLAttributes<HTMLTableCellElement>> = ({
  className,
  ...props
}) => <td className={cn('px-4 py-3.5 align-middle', className)} {...props} />;
