/**
 * NetDetect Application Readiness Score Card Component
 * Phase 2 Stage 2.5
 */

import { useState, type FC } from 'react';
import {
  Gamepad2,
  Video,
  ChevronDown,
  ChevronUp,
  ShieldCheck,
  AlertCircle,
  HelpCircle,
  Sparkles,
} from 'lucide-react';
import { useI18n } from '../../../hooks/useI18n.ts';
import { Badge } from '../../../components/ui/Badge.tsx';
import type { ReadinessScoreResult } from '../readiness/types.ts';

export interface ReadinessScoreCardProps {
  readiness: ReadinessScoreResult;
}

export const ReadinessScoreCard: FC<ReadinessScoreCardProps> = ({ readiness }) => {
  const { t } = useI18n();
  const [isExpanded, setIsExpanded] = useState(false);

  const isGaming = readiness.application === 'gaming';
  const Icon = isGaming ? Gamepad2 : Video;
  const isInsufficient = readiness.score === null || readiness.tier === 'insufficient-data';

  // Badge variant based on tier
  const badgeVariant = isInsufficient
    ? 'neutral'
    : readiness.tier === 'excellent'
    ? 'teal'
    : readiness.tier === 'good'
    ? 'teal'
    : readiness.tier === 'fair'
    ? 'amber'
    : 'outline';

  // Score color
  const scoreColor = isInsufficient
    ? 'text-nd-text-tertiary'
    : readiness.score! >= 75
    ? 'text-nd-online'
    : readiness.score! >= 50
    ? 'text-nd-amber'
    : 'text-nd-offline';

  return (
    <div className="bg-nd-surface border border-nd-border rounded-lg p-5 space-y-4">
      {/* Header with Title and Tier Badge */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-md bg-nd-bg-secondary border border-nd-border text-nd-forest shrink-0">
            <Icon className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-heading font-semibold text-nd-text">
              {readiness.title}
            </h3>
            <span className="text-xs text-nd-text-tertiary">
              {t.diagnostics.readinessConfidence.replace('{percent}', String(readiness.confidencePercent))}
            </span>
          </div>
        </div>

        <Badge variant={badgeVariant} size="sm">
          {readiness.tierLabel}
        </Badge>
      </div>

      {/* Main Score and Tier Explanation */}
      <div className="flex items-baseline justify-between pt-1">
        <div className="flex items-baseline gap-2">
          {isInsufficient ? (
            <span className="text-2xl font-mono font-bold text-nd-text-tertiary">
              {t.diagnostics.readinessUnavailable}
            </span>
          ) : (
            <>
              <span className={`text-4xl font-mono font-bold tracking-tight ${scoreColor}`}>
                {readiness.score}
              </span>
              <span className="text-xs font-mono text-nd-text-secondary">/ 100</span>
            </>
          )}
        </div>

        <div className="flex items-center gap-1.5 text-xs text-nd-text-tertiary">
          <ShieldCheck className="w-3.5 h-3.5 text-nd-online" />
          <span>{t.diagnostics.readinessRealMetrics}</span>
        </div>
      </div>

      {/* Narrative Description */}
      <p className="text-xs text-nd-text-secondary leading-relaxed">
        {readiness.tierDescription}
      </p>

      {/* Collapsible Factor Breakdown & Transparency */}
      <div className="pt-2 border-t border-nd-border">
        <button
          type="button"
          onClick={() => setIsExpanded((prev) => !prev)}
          className="w-full flex items-center justify-between text-xs font-medium text-nd-forest hover:underline py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-nd-forest rounded cursor-pointer"
          aria-expanded={isExpanded}
        >
          <span className="flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-nd-text-tertiary" />
            <span>{isExpanded ? t.diagnostics.readinessHideBreakdown : t.diagnostics.readinessViewBreakdown}</span>
          </span>
          {isExpanded ? <ChevronUp className="w-4 h-4 text-nd-text-tertiary" /> : <ChevronDown className="w-4 h-4 text-nd-text-tertiary" />}
        </button>

        {isExpanded && (
          <div className="mt-3 space-y-3 pt-2">
            {/* Factor table */}
            <div className="space-y-2">
              {readiness.factors.map((factor, idx) => (
                <div
                  key={idx}
                  className="p-2.5 rounded-lg bg-nd-bg-secondary/40 border border-nd-border-subtle text-xs space-y-1"
                >
                  <div className="flex items-center justify-between font-mono">
                    <span className="font-semibold text-nd-text font-sans">
                      {factor.name} {t.diagnostics.readinessWeightSuffix.replace('{percent}', String(factor.weightPercent))}
                    </span>
                    <span
                      className={`text-[11px] font-bold px-1.5 py-0.5 rounded ${
                        factor.rating === 'optimal'
                          ? 'bg-nd-teal/10 text-nd-teal'
                          : factor.rating === 'acceptable'
                          ? 'bg-nd-teal/10 text-nd-teal'
                          : factor.rating === 'degraded'
                          ? 'bg-nd-amber/15 text-nd-amber'
                          : factor.rating === 'poor'
                          ? 'bg-nd-offline/10 text-nd-offline'
                          : 'bg-nd-border-subtle text-nd-text-tertiary'
                      }`}
                    >
                      {factor.measuredValue}
                    </span>
                  </div>
                  <p className="text-[11px] text-nd-text-secondary leading-normal">
                    {factor.detail}
                  </p>
                </div>
              ))}
            </div>

            {/* Limitations Notice */}
            {readiness.limitations.length > 0 && (
              <div className="p-3 rounded-lg bg-nd-amber-subtle/30 border border-nd-amber/30 space-y-1.5 text-xs">
                <div className="flex items-center gap-1.5 font-semibold text-nd-amber">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>{t.diagnostics.readinessCaveatsHeading}</span>
                </div>
                <ul className="list-disc list-inside space-y-1 text-nd-text-secondary text-[11px] leading-relaxed">
                  {readiness.limitations.map((note, idx) => (
                    <li key={idx}>{note}</li>
                  ))}
                </ul>
              </div>
            )}

            <div className="flex items-center gap-1 text-[11px] text-nd-text-tertiary pt-1">
              <HelpCircle className="w-3 h-3 shrink-0" />
              <span>
                {t.diagnostics.readinessHeuristicDisclaimer}
              </span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

