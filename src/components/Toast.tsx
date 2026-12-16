import React from 'react';
import { useApp } from '../context/AppContext';
import { CheckCircle2, AlertCircle, Info } from 'lucide-react';

export const Toast: React.FC = () => {
  const { toast } = useApp();

  if (!toast) return null;

  const styles = {
    success: {
      bar: 'border-l-[#0f3e2e]',
      icon: <CheckCircle2 className="w-4 h-4 text-[#0f3e2e] shrink-0 mt-0.5" />,
    },
    error: {
      bar: 'border-l-rose-600',
      icon: <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />,
    },
    warning: {
      bar: 'border-l-[#E67E22]',
      icon: <AlertCircle className="w-4 h-4 text-[#E67E22] shrink-0 mt-0.5" />,
    },
    info: {
      bar: 'border-l-[#0f3e2e]',
      icon: <Info className="w-4 h-4 text-[#0f3e2e] shrink-0 mt-0.5" />,
    },
  }[toast.type];

  return (
    <div className="fixed bottom-[126px] inset-x-3 sm:inset-x-auto sm:right-5 lg:top-5 lg:bottom-auto z-[70] sm:max-w-sm animate-fade-in">
      <div
        role="status"
        className={`flex items-start gap-3 px-4 py-3.5 rounded-lg bg-white border border-stone-200 border-l-4 ${styles.bar} shadow-elevated text-stone-800`}
      >
        {styles.icon}
        <p className="text-xs sm:text-[13px] font-medium leading-snug">{toast.message}</p>
      </div>
    </div>
  );
};
