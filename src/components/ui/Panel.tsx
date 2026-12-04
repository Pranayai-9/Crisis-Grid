import React from 'react';

interface PanelProps {
  children: React.ReactNode;
  className?: string;
  elevated?: boolean;
  noPadding?: boolean;
}

export const Panel: React.FC<PanelProps> = ({
  children,
  className = '',
  elevated = false,
  noPadding = false
}) => {
  return (
    <div
      className={`rounded-xl border border-[#2A2F3A] ${
        elevated ? 'bg-[#1E222B]' : 'bg-[#171A21]'
      } ${noPadding ? '' : 'p-4'} shadow-sm ${className}`}
    >
      {children}
    </div>
  );
};
