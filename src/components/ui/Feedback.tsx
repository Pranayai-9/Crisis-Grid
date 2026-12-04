import React from 'react';
import { AlertTriangle, Inbox, Loader2 } from 'lucide-react';

export const ProgressBar: React.FC<{
  value: number;
  max?: number;
  colorClass?: string;
  heightClass?: string;
}> = ({ value, max = 100, colorClass = 'bg-[#38BDF8]', heightClass = 'h-1.5' }) => {
  const pct = Math.max(0, Math.min(100, (value / Math.max(1, max)) * 100));
  return (
    <div className={`w-full rounded-full bg-[#080E18] border border-[#26374B]/70 overflow-hidden ${heightClass}`}>
      <div
        className={`h-full rounded-full transition-all duration-300 ${colorClass}`}
        style={{ width: `${pct}%` }}
      />
    </div>
  );
};

export const EmptyState: React.FC<{
  title: string;
  description: string;
  action?: React.ReactNode;
}> = ({ title, description, action }) => (
  <div className="rounded-xl border border-dashed border-[#26374B] bg-[#0D1624]/60 p-8 text-center flex flex-col items-center justify-center">
    <Inbox className="w-8 h-8 text-[#71839A] mb-2" />
    <div className="text-sm font-semibold text-[#EAF1F8]">{title}</div>
    <p className="text-xs text-[#71839A] mt-1 max-w-md">{description}</p>
    {action && <div className="mt-4">{action}</div>}
  </div>
);

export const LoadingState: React.FC<{ label?: string }> = ({
  label = 'Synchronizing with CrisisGrid backend...'
}) => (
  <div className="rounded-xl border border-[#26374B] bg-[#111D2C] p-6 flex items-center justify-center gap-3 text-xs font-mono text-[#A3B2C5]">
    <Loader2 className="w-4 h-4 animate-spin text-[#38BDF8]" />
    <span>{label}</span>
  </div>
);

export const ErrorBanner: React.FC<{
  title?: string;
  message: string;
  onRetry?: () => void;
}> = ({ title = 'Backend Communication Notice', message, onRetry }) => (
  <div
    role="alert"
    className="rounded-lg border border-[#F43F5E]/40 bg-[#F43F5E]/10 px-4 py-3 flex items-center justify-between gap-3 text-xs"
  >
    <div className="flex items-start gap-2.5">
      <AlertTriangle className="w-4 h-4 text-[#F43F5E] shrink-0 mt-0.5" />
      <div>
        <div className="font-semibold text-[#EAF1F8]">{title}</div>
        <div className="text-[#A3B2C5] mt-0.5">{message}</div>
      </div>
    </div>
    {onRetry && (
      <button
        onClick={onRetry}
        className="px-3 py-1 rounded-md bg-[#162437] border border-[#26374B] text-[#EAF1F8] hover:border-[#38BDF8] cursor-pointer shrink-0 font-mono"
      >
        Retry
      </button>
    )}
  </div>
);
