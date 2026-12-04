import React from 'react';

export type RiskLevel = 'LOW' | 'MODERATE' | 'HIGH' | 'VERY HIGH' | 'CRITICAL' | 'Low' | 'Moderate' | 'High' | 'Very High' | 'Critical';

const RISK_STYLES: Record<string, string> = {
  LOW: 'bg-[#10B981]/15 text-[#10B981] border-[#10B981]/40',
  MODERATE: 'bg-[#FBBF24]/15 text-[#FBBF24] border-[#FBBF24]/40',
  HIGH: 'bg-[#F97316]/15 text-[#FB923C] border-[#F97316]/40',
  'VERY HIGH': 'bg-[#F97316]/20 text-[#FB923C] border-[#F97316]/50',
  CRITICAL: 'bg-[#EF4444]/15 text-[#F87171] border-[#EF4444]/40'
};

export const RiskBadge: React.FC<{ level: string; className?: string }> = ({
  level,
  className = ''
}) => {
  const key = level.toUpperCase();
  const style = RISK_STYLES[key] || RISK_STYLES.LOW;
  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded-md border text-[11px] font-mono font-semibold uppercase tracking-wide ${style} ${className}`}
    >
      {level}
    </span>
  );
};

interface StatusBadgeProps {
  label: string;
  variant?: 'ok' | 'info' | 'warn' | 'crit' | 'neutral';
  dot?: boolean;
  className?: string;
}

const STATUS_VARIANTS: Record<NonNullable<StatusBadgeProps['variant']>, string> = {
  ok: 'bg-[#10B981]/15 text-[#34D399] border-[#10B981]/35',
  info: 'bg-[#F59E0B]/15 text-[#FBBF24] border-[#F59E0B]/35',
  warn: 'bg-[#F97316]/15 text-[#FB923C] border-[#F97316]/35',
  crit: 'bg-[#EF4444]/15 text-[#F87171] border-[#EF4444]/35',
  neutral: 'bg-[#1E222B] text-[#A1A8B3] border-[#2A2F3A]'
};

const DOT_COLORS: Record<NonNullable<StatusBadgeProps['variant']>, string> = {
  ok: 'bg-[#10B981]',
  info: 'bg-[#F59E0B]',
  warn: 'bg-[#F97316]',
  crit: 'bg-[#EF4444]',
  neutral: 'bg-[#6E7685]'
};

export const StatusBadge: React.FC<StatusBadgeProps> = ({
  label,
  variant = 'neutral',
  dot = false,
  className = ''
}) => {
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md border text-[11px] font-mono font-medium ${STATUS_VARIANTS[variant]} ${className}`}
    >
      {dot && <span className={`w-1.5 h-1.5 rounded-full ${DOT_COLORS[variant]}`} />}
      {label}
    </span>
  );
};
