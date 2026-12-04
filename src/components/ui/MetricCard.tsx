import React from 'react';

interface MetricCardProps {
  label: string;
  value: string | number;
  subtext?: string;
  icon?: React.ReactNode;
  accent?: 'primary' | 'teal' | 'amber' | 'orange' | 'red' | 'green' | 'neutral';
  className?: string;
}

const ACCENT_CLASSES: Record<NonNullable<MetricCardProps['accent']>, string> = {
  primary: 'text-[#F59E0B] border-l-[#F59E0B]',
  teal: 'text-[#14B8A6] border-l-[#14B8A6]',
  amber: 'text-[#FBBF24] border-l-[#FBBF24]',
  orange: 'text-[#F97316] border-l-[#F97316]',
  red: 'text-[#EF4444] border-l-[#EF4444]',
  green: 'text-[#10B981] border-l-[#10B981]',
  neutral: 'text-[#F3F4F6] border-l-[#2A2F3A]'
};

export const MetricCard: React.FC<MetricCardProps> = ({
  label,
  value,
  subtext,
  icon,
  accent = 'primary',
  className = ''
}) => {
  const accentStyle = ACCENT_CLASSES[accent];
  const valueColor = accentStyle.split(' ')[0];

  return (
    <div
      className={`rounded-xl border border-[#2A2F3A] border-l-4 ${accentStyle.split(' ')[1]} bg-[#171A21] px-4 py-3 flex flex-col justify-between transition-colors hover:bg-[#1C2029] ${className}`}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-medium uppercase tracking-wider text-[#A1A8B3]">
          {label}
        </span>
        {icon && <span className="text-[#6E7685]">{icon}</span>}
      </div>
      <div className={`text-2xl font-bold font-mono tracking-tight mt-1.5 ${valueColor}`}>
        {value}
      </div>
      {subtext && (
        <div className="text-[11px] font-mono text-[#6E7685] mt-1 truncate">{subtext}</div>
      )}
    </div>
  );
};
