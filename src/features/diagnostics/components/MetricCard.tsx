/**
 * NetDetect Diagnostics Metric Card Component
 * Phase 2 Stage 2.4
 */

import type { FC, ReactNode } from 'react';
import { useI18n } from '../../../hooks/useI18n.ts';
import { Badge } from '../../../components/ui/Badge.tsx';

export interface MetricCardProps {
  label: string;
  value: string | number | null | undefined;
  unit?: string;
  subValue?: string;
  badge?: {
    text: string;
    variant: 'teal' | 'amber' | 'neutral' | 'outline';
  };
  icon?: ReactNode;
  isActive?: boolean;
  isUnavailable?: boolean;
  quotaWarning?: boolean;
  footnote?: string;
}

export const MetricCard: FC<MetricCardProps> = ({
  label,
  value,
  unit,
  subValue,
  badge,
  icon,
  isActive = false,
  isUnavailable = false,
  quotaWarning = false,
  footnote,
}) => {
  const { t } = useI18n();
  const displayValue = isUnavailable
    ? t.diagnostics.metricUnavailable
    : value === null || value === undefined
    ? '—'
    : typeof value === 'number'
    ? value.toLocaleString(undefined, { maximumFractionDigits: 2 })
    : value;

  return (
    <div
      className={`p-4 sm:p-5 rounded-lg border transition-colors duration-150 ${
        isActive
          ? 'bg-nd-surface border-nd-forest ring-1 ring-nd-forest/25'
          : 'bg-nd-surface border-nd-border'
      }`}
    >
      {/* Header: Label, Icon, and Badge */}
      <div className="flex items-center justify-between gap-2 mb-2">
        <span className="text-[11px] font-semibold text-nd-text-secondary tracking-wider uppercase">
          {label}
        </span>
        <div className="flex items-center gap-1.5">
          {badge && (
            <Badge variant={badge.variant} size="sm">
              {badge.text}
            </Badge>
          )}
          {icon && <span className="text-nd-forest opacity-90">{icon}</span>}
        </div>
      </div>

      {/* Primary Measurement Value */}
      <div className="flex items-baseline gap-1.5">
        <span
          className={`font-mono font-bold tracking-tight ${
            isUnavailable
              ? 'text-base sm:text-lg text-nd-text-tertiary font-sans font-medium'
              : 'text-2xl sm:text-3xl text-nd-text'
          }`}
          aria-label={`${label}: ${displayValue} ${unit ?? ''}`}
        >
          {displayValue}
        </span>
        {unit && !isUnavailable && (
          <span className="text-xs sm:text-sm font-mono font-medium text-nd-text-secondary">
            {unit}
          </span>
        )}
      </div>

      {/* Sub-value or Context Description */}
      {subValue && (
        <p className="mt-1 text-xs font-mono text-nd-text-secondary truncate">
          {subValue}
        </p>
      )}

      {/* Quota Ceiling or Limitation Flag */}
      {quotaWarning && (
        <p className="mt-1.5 text-[11px] font-medium text-nd-amber flex items-center gap-1">
          <span className="w-1.5 h-1.5 rounded-full bg-nd-amber shrink-0" />
          <span>{t.diagnostics.metricQuotaWarning}</span>
        </p>
      )}

      {/* Technical Footnote */}
      {footnote && (
        <p className="mt-1 text-[11px] text-nd-text-tertiary leading-tight">
          {footnote}
        </p>
      )}
    </div>
  );
};

