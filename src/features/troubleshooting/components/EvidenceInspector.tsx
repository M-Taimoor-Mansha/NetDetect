/**
 * NetDetect Phase 3, Stage 3.2, Checkpoint 4
 * EvidenceInspector Component
 *
 * Renders an expandable panel disclosing the full underlying evidence for a
 * diagnostic profile evaluation: metric names, formatted values, origins,
 * reliability status, evaluation category, and technical explanations.
 *
 * Design constraints:
 * - Only evidence extracted from real measurements is shown.
 * - No invented confidence percentages.
 * - Reliability degradation reasons are always disclosed.
 * - RTL-safe (Arabic, Urdu).
 */

import { useState, type FC } from 'react';
import { ChevronDown, ChevronUp, FlaskConical, Gauge, User, Info } from 'lucide-react';
import type { CriterionEvaluationResult } from '../types/decision.ts';
import type { DiagnosticEvidenceItem, EvidenceOrigin, EvidenceReliability } from '../types/troubleshooting.ts';
import type { Translations } from '../../../i18n/types.ts';
import { resolveTroubleshootingKey } from '../i18n/troubleshootingLabels.ts';
import { useI18n } from '../../../hooks/useI18n.ts';
import { cn } from '../../../lib/utils.ts';

export interface EvidenceInspectorProps {
  /** Profile-level criterion evaluation records (from decision engine output) */
  criterionResults: CriterionEvaluationResult[];
  /** Raw extracted evidence items for supplementary metrics */
  evidenceItems: DiagnosticEvidenceItem[];
  /** Accessible label for the section */
  profileTitle: string;
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function originIcon(origin: EvidenceOrigin) {
  if (origin === 'measured') return <Gauge className="w-3 h-3" aria-hidden="true" />;
  if (origin === 'derived') return <FlaskConical className="w-3 h-3" aria-hidden="true" />;
  return <User className="w-3 h-3" aria-hidden="true" />;
}

type TroubleshootingT = Translations['troubleshooting'];

function originLabel(origin: EvidenceOrigin, tr: TroubleshootingT): string {
  if (origin === 'measured') return tr.originMeasured;
  if (origin === 'derived') return tr.originDerived;
  return tr.originUserReported;
}

function reliabilityPillClasses(reliability: EvidenceReliability): string {
  if (reliability === 'reliable') return 'bg-nd-status-online-bg text-nd-status-online border-nd-status-online/30';
  if (reliability === 'degraded') return 'bg-nd-warn-bg text-nd-warn border-nd-warn/40';
  return 'bg-nd-offline-bg text-nd-offline border-nd-offline/30';
}

function reliabilityLabel(reliability: EvidenceReliability, tr: TroubleshootingT): string {
  if (reliability === 'reliable') return tr.reliabilityReliable;
  if (reliability === 'degraded') return tr.reliabilityDegraded;
  return tr.reliabilityUnavailable;
}

function statusRowClasses(status: CriterionEvaluationResult['status']): string {
  switch (status) {
    case 'satisfied': return 'border-s-2 border-nd-status-online bg-nd-status-online-bg/30';
    case 'contradicted': return 'border-s-2 border-nd-status-offline bg-nd-status-offline-bg/30';
    case 'missing': return 'border-s-2 border-nd-warn bg-nd-warn-bg/30';
    case 'invalid': return 'border-s-2 border-nd-amber bg-nd-amber-subtle/40';
    default: return 'border-s-2 border-nd-border bg-transparent';
  }
}

function statusDotClasses(status: CriterionEvaluationResult['status']): string {
  switch (status) {
    case 'satisfied': return 'bg-nd-status-online';
    case 'contradicted': return 'bg-nd-status-offline';
    case 'missing': return 'bg-nd-warn';
    case 'invalid': return 'bg-nd-amber';
    default: return 'bg-nd-text-tertiary';
  }
}

function humanStatus(status: CriterionEvaluationResult['status'], tr: TroubleshootingT): string {
  switch (status) {
    case 'satisfied': return tr.statusSupporting;
    case 'contradicted': return tr.statusContradicts;
    case 'missing': return tr.statusMissing;
    case 'invalid': return tr.statusInvalid;
    default: return tr.statusNeutral;
  }
}

// ─── Sub-component: single criterion row ─────────────────────────────────────

const CriterionRow: FC<{ criterion: CriterionEvaluationResult; t: Translations }> = ({ criterion, t }) => {
  const tr = t.troubleshooting;
  const label = resolveTroubleshootingKey(criterion.labelKey, t);
  return (
  <div
    className={cn(
      'px-3 py-2.5 rounded-md text-xs',
      statusRowClasses(criterion.status),
    )}
    aria-label={`${label}: ${humanStatus(criterion.status, tr)}`}
  >
    <div className="flex items-start justify-between gap-2 flex-wrap">
      <div className="flex items-center gap-2 min-w-0 flex-1">
        <span
          className={cn('w-2 h-2 rounded-full shrink-0 mt-0.5', statusDotClasses(criterion.status))}
          aria-hidden="true"
        />
        <span className="font-medium text-nd-text truncate">{label}</span>
        {criterion.disqualifier && (
          <span className="font-mono text-[9px] px-1 py-0.5 rounded bg-nd-amber/20 text-nd-amber-hover border border-nd-amber/30 uppercase tracking-wider shrink-0">
            {tr.disqualifierBadge}
          </span>
        )}
        {criterion.contradiction && (
          <span className="font-mono text-[9px] px-1 py-0.5 rounded bg-nd-status-offline-bg text-nd-status-offline border border-nd-status-offline/30 uppercase tracking-wider shrink-0">
            {tr.contradictionBadge}
          </span>
        )}
      </div>
      <div className="flex items-center gap-2 shrink-0">
        <span
          className={cn(
            'font-mono text-[9px] px-1.5 py-0.5 rounded border uppercase tracking-wider',
            reliabilityPillClasses(criterion.reliability),
          )}
        >
          {reliabilityLabel(criterion.reliability, tr)}
        </span>
        <span className="font-mono text-[10px] font-semibold text-nd-text bg-nd-bg px-1.5 py-0.5 rounded border border-nd-border">
          {criterion.measuredValueFormatted}
        </span>
      </div>
    </div>
    <div className="mt-1.5 ms-4 text-nd-text-secondary leading-relaxed">
      {resolveTroubleshootingKey(criterion.explanationKey, t)}
    </div>
    {criterion.correlationGroup && (
      <div className="mt-1 ms-4 text-nd-text-tertiary text-[10px] font-mono">
        {tr.correlationGroupLabel}: <span className="text-nd-teal">{criterion.correlationGroup}</span>
      </div>
    )}
  </div>
  );
};

// ─── Sub-component: raw evidence item row ─────────────────────────────────────

const EvidenceItemRow: FC<{ item: DiagnosticEvidenceItem; t: Translations }> = ({ item, t }) => {
  const tr = t.troubleshooting;
  return (
  <div className="px-3 py-2 rounded-md border border-nd-border-subtle bg-nd-surface text-xs flex items-start gap-3">
    <div className="text-nd-text-tertiary mt-0.5 shrink-0">{originIcon(item.origin)}</div>
    <div className="flex-1 min-w-0 space-y-0.5">
      <div className="flex items-center gap-2 flex-wrap">
        <span className="font-medium text-nd-text">{resolveTroubleshootingKey(item.labelKey, t)}</span>
        <span className="text-nd-text-tertiary text-[10px] font-mono">{originLabel(item.origin, tr)}</span>
        <span
          className={cn(
            'font-mono text-[9px] px-1.5 py-0.5 rounded border uppercase tracking-wider',
            reliabilityPillClasses(item.reliability),
          )}
        >
          {reliabilityLabel(item.reliability, tr)}
        </span>
      </div>
      <div className="font-mono text-nd-text font-semibold">{item.measuredValueFormatted}</div>
      <div className="text-nd-text-secondary">{resolveTroubleshootingKey(item.explanationKey, t)}</div>
      {item.reliabilityReasonKey && (
        <div className="text-nd-warn text-[10px]">
          <Info className="inline w-3 h-3 me-1" aria-hidden="true" />
          {resolveTroubleshootingKey(item.reliabilityReasonKey, t)}
        </div>
      )}
    </div>
  </div>
  );
};

// ─── Main component ───────────────────────────────────────────────────────────

export const EvidenceInspector: FC<EvidenceInspectorProps> = ({
  criterionResults,
  evidenceItems,
  profileTitle,
}) => {
  const { t } = useI18n();
  const [expanded, setExpanded] = useState(false);

  const hasAdditionalEvidence = evidenceItems.length > 0;

  return (
    <div className="border border-nd-border-subtle rounded-lg overflow-hidden">
      {/* Toggle button */}
      <button
        type="button"
        onClick={() => setExpanded(!expanded)}
        className={cn(
          'w-full flex items-center justify-between gap-3 px-4 py-3 text-xs font-medium transition-colors cursor-pointer',
          'text-nd-text-secondary hover:text-nd-text hover:bg-nd-surface-hover',
          'focus-visible:outline-2 focus-visible:outline-nd-teal focus-visible:outline-offset-0',
          expanded ? 'bg-nd-surface border-b border-nd-border-subtle' : 'bg-nd-bg-secondary/60',
        )}
        aria-expanded={expanded}
        aria-controls={`evidence-inspector-${profileTitle.replace(/\s+/g, '-')}`}
      >
        <div className="flex items-center gap-2">
          <FlaskConical className="w-3.5 h-3.5 text-nd-teal shrink-0" aria-hidden="true" />
          <span>
            {t.troubleshooting.inspectToggle} ({t.troubleshooting.criteriaCount.replace('{count}', String(criterionResults.length))}
            {hasAdditionalEvidence ? `, ${t.troubleshooting.metricsCount.replace('{count}', String(evidenceItems.length))}` : ''})
          </span>
        </div>
        {expanded
          ? <ChevronUp className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          : <ChevronDown className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        }
      </button>

      {/* Content panel */}
      {expanded && (
        <div
          id={`evidence-inspector-${profileTitle.replace(/\s+/g, '-')}`}
          className="bg-nd-surface px-4 py-4 space-y-4"
        >
          {/* Criteria evaluation records */}
          {criterionResults.length > 0 && (
            <section aria-label={t.troubleshooting.criteriaAria}>
              <h4 className="font-heading text-[11px] font-bold uppercase tracking-widest text-nd-text-tertiary mb-2">
                {t.troubleshooting.inspectCriteria}
              </h4>
              <div className="space-y-2">
                {criterionResults.map((cr) => (
                  <CriterionRow key={cr.criterionId} criterion={cr} t={t} />
                ))}
              </div>
            </section>
          )}

          {/* Raw evidence supplementary items */}
          {hasAdditionalEvidence && (
            <section aria-label={t.troubleshooting.measurementsAria}>
              <h4 className="font-heading text-[11px] font-bold uppercase tracking-widest text-nd-text-tertiary mb-2">
                {t.troubleshooting.inspectMeasurements}
              </h4>
              <div className="space-y-1.5">
                {evidenceItems.map((item) => (
                  <EvidenceItemRow key={item.id} item={item} t={t} />
                ))}
              </div>
            </section>
          )}

          {/* Technical disclaimer */}
          <p className="text-[10px] text-nd-text-tertiary leading-relaxed border-t border-nd-border-subtle pt-3">
            {t.troubleshooting.inspectDisclaimer}
          </p>
        </div>
      )}
    </div>
  );
};

