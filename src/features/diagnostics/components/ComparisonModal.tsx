/**
 * NetDetect Historical Comparison Modal
 * Phase 2 Stage 2.5
 */

import { useEffect, type FC } from 'react';
import {
  X,
  ArrowRight,
  TrendingUp,
  TrendingDown,
  Minus,
  HelpCircle,
  Calendar,
  Layers,
} from 'lucide-react';
import { useI18n } from '../../../hooks/useI18n.ts';
import { Button } from '../../../components/ui/Button.tsx';
import { Badge } from '../../../components/ui/Badge.tsx';
import type { HistoricalComparisonResult } from '../history/types.ts';

export interface ComparisonModalProps {
  comparison: HistoricalComparisonResult | null;
  isOpen: boolean;
  onClose: () => void;
}

export const ComparisonModal: FC<ComparisonModalProps> = ({
  comparison,
  isOpen,
  onClose,
}) => {
  const { t } = useI18n();
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    if (isOpen) {
      document.body.style.overflow = 'hidden';
      window.addEventListener('keydown', handleKeyDown);
    }
    return () => {
      document.body.style.overflow = 'unset';
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen || !comparison) return null;

  const { baselineRecord, currentRecord, elapsedBetween, metrics, summary } = comparison;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-nd-text/60 backdrop-blur-xs transition-opacity duration-200 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="comparison-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl max-h-[92vh] overflow-y-auto rounded-2xl bg-nd-bg border border-nd-border shadow-2xl relative my-auto p-6 sm:p-8 space-y-6"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-nd-border-subtle">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Badge variant="teal" size="sm">
                <Layers className="w-3.5 h-3.5 me-1" />
                {t.diagnostics.comparisonBadge}
              </Badge>
              <span className="text-xs font-mono text-nd-text-secondary">
                {t.diagnostics.comparisonSeparatedBy.replace('{elapsed}', elapsedBetween)}
              </span>
            </div>
            <h2
              id="comparison-modal-title"
              className="text-xl sm:text-2xl font-heading font-bold text-nd-text tracking-tight"
            >
              {t.diagnostics.comparisonTitle}
            </h2>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-nd-text-secondary hover:text-nd-text hover:bg-nd-surface transition-colors"
            aria-label={t.diagnostics.comparisonCloseAria}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Runs Metadata Side-by-Side */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs font-mono">
          <div className="p-3.5 rounded-xl bg-nd-surface border border-nd-border space-y-1">
            <span className="text-nd-text-tertiary block text-[11px] uppercase tracking-wider font-sans font-semibold">
              {t.diagnostics.comparisonBaselineLabel}
            </span>
            <div className="flex items-center gap-1.5 font-bold text-nd-text">
              <Calendar className="w-3.5 h-3.5 text-nd-teal" />
              <span>{baselineRecord.displayDate}</span>
            </div>
            <span className="text-[11px] text-nd-text-secondary block">
              {t.diagnostics.nodeLabel.replace('{value}', baselineRecord.nodeEndpoint)}
            </span>
          </div>

          <div className="p-3.5 rounded-xl bg-nd-surface border border-nd-border space-y-1">
            <span className="text-nd-text-tertiary block text-[11px] uppercase tracking-wider font-sans font-semibold">
              {t.diagnostics.comparisonCurrentLabel}
            </span>
            <div className="flex items-center gap-1.5 font-bold text-nd-text">
              <Calendar className="w-3.5 h-3.5 text-nd-teal" />
              <span>{currentRecord.displayDate}</span>
            </div>
            <span className="text-[11px] text-nd-text-secondary block">
              {t.diagnostics.nodeLabel.replace('{value}', currentRecord.nodeEndpoint)}
            </span>
          </div>
        </div>

        {/* Narrative Summary */}
        <div className="p-4 rounded-xl bg-nd-surface border border-nd-border text-xs text-nd-text leading-relaxed">
          <span className="font-heading font-bold block mb-1">{t.diagnostics.comparisonAssessmentHeading}</span>
          <p>{summary}</p>
        </div>

        {/* Detailed Metric Differential Table */}
        <div className="space-y-2">
          <span className="text-xs font-semibold text-nd-text-secondary tracking-wide uppercase font-sans">
            {t.diagnostics.comparisonDifferencesHeading}
          </span>

          <div className="space-y-2">
            {metrics.map((diff) => {
              const isImproved = diff.direction === 'improved';
              const isDegraded = diff.direction === 'degraded';
              const isUnchanged = diff.direction === 'unchanged';
              const isIncomparable = diff.direction === 'incomparable';

              return (
                <div
                  key={diff.key}
                  className="p-3 rounded-xl bg-nd-surface border border-nd-border-subtle flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                >
                  <div className="space-y-0.5 max-w-sm">
                    <span className="font-sans font-semibold text-nd-text block">
                      {diff.label}
                    </span>
                    <span className="text-[11px] text-nd-text-secondary block leading-snug">
                      {diff.explanation}
                    </span>
                  </div>

                  <div className="flex items-center gap-4 shrink-0 font-mono">
                    {/* Baseline -> Current Values */}
                    <div className="flex items-center gap-2 text-xs">
                      <span className="text-nd-text-secondary">{diff.formattedBaseline}</span>
                      <ArrowRight className="w-3 h-3 text-nd-text-tertiary" />
                      <span className="font-bold text-nd-text">{diff.formattedCurrent}</span>
                    </div>

                    {/* Direction Badge */}
                    <div className="w-24 text-end">
                      {isImproved && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-bold bg-nd-teal/10 text-nd-teal">
                          <TrendingUp className="w-3 h-3" />
                          {t.diagnostics.comparisonImproved}
                        </span>
                      )}
                      {isDegraded && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-bold bg-nd-offline/10 text-nd-offline">
                          <TrendingDown className="w-3 h-3" />
                          {t.diagnostics.comparisonDegraded}
                        </span>
                      )}
                      {isUnchanged && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-medium bg-nd-border-subtle text-nd-text-secondary">
                          <Minus className="w-3 h-3" />
                          {t.diagnostics.comparisonUnchanged}
                        </span>
                      )}
                      {isIncomparable && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-medium bg-nd-amber/15 text-nd-amber">
                          <HelpCircle className="w-3 h-3" />
                          {t.diagnostics.comparisonNa}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Modal Footer */}
        <div className="flex items-center justify-between pt-4 border-t border-nd-border-subtle">
          <span className="text-[11px] text-nd-text-tertiary font-mono">
            {t.diagnostics.comparisonFooterNote}
          </span>
          <Button variant="primary" size="sm" onClick={onClose}>
            {t.diagnostics.comparisonCloseBtn}
          </Button>
        </div>
      </div>
    </div>
  );
};

