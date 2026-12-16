import React from 'react';
import { useApp } from '../context/AppContext';
import { CheckCircle2, AlertCircle, Info } from 'lucide-react';

export const Toast: React.FC = () => {
  const { toast } = useApp();

  if (!toast) return null;

  const styles = {
    success: {
      bar: 'border-l-status-success',
      icon: <CheckCircle2 className="w-4 h-4 text-status-success shrink-0 mt-0.5" strokeWidth={1.75} />,
    },
    error: {
      bar: 'border-l-status-danger',
      icon: <AlertCircle className="w-4 h-4 text-status-danger shrink-0 mt-0.5" strokeWidth={1.75} />,
    },
    warning: {
      bar: 'border-l-status-warning',
      icon: <AlertCircle className="w-4 h-4 text-status-warning shrink-0 mt-0.5" strokeWidth={1.75} />,
    },
    info: {
      bar: 'border-l-status-info',
      icon: <Info className="w-4 h-4 text-status-info shrink-0 mt-0.5" strokeWidth={1.75} />,
    },
  }[toast.type];

  return (
    <div className="fixed bottom-[132px] inset-x-4 sm:inset-x-auto sm:right-5 lg:top-5 lg:bottom-auto z-[70] sm:max-w-sm animate-fade-in">
      <div
        role="status"
        aria-live="polite"
        className={`flex items-start gap-3 px-4 py-3.5 rounded-card bg-surface border border-line border-l-4 ${styles.bar} shadow-elevated text-ink`}
      >
        {styles.icon}
        <p className="text-[13px] font-medium leading-[1.45]">{toast.message}</p>
      </div>
    </div>
  );
};
