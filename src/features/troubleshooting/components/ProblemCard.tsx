/**
 * NetDetect Phase 3, Stage 3.2, Checkpoint 4
 * ProblemCard Component
 *
 * Renders the finding for a single diagnostic profile:
 *   - Profile title and brief description
 *   - Verdict badge (HIGH / MEDIUM / LOW / UNDETERMINED / CONTRADICTED / NOT DETECTED)
 *   - Verdict summary and reason explanation
 *   - Supporting evidence chips
 *   - Contradictory evidence chips
 *   - Collapsible EvidenceInspector (full criteria breakdown)
 *   - Technical disclaimer where appropriate
 *
 * Design constraints:
 *   - Only actionable verdicts (high / medium / low confidence) are shown by default
 *     in the main findings list; callers control visibility.
 *   - No invented confidence percentages.
 *   - RTL-safe (Arabic, Urdu).
 *   - Checkpoint 5 (remediation checklists) is intentionally absent.
 */

import { type FC } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  XCircle,
  HelpCircle,
  MinusCircle,
  ShieldAlert,
} from 'lucide-react';
import type { ProfileEvaluationResult, ProfileVerdict } from '../types/decision.ts';
import type { DiagnosticEvidenceItem } from '../types/troubleshooting.ts';
import { EvidenceInspector } from './EvidenceInspector.tsx';
import { RemediationChecklist } from './RemediationChecklist.tsx';
import { FeedbackWidget } from './FeedbackWidget.tsx';
import { resolveTroubleshootingKey } from '../i18n/troubleshootingLabels.ts';
import { useI18n } from '../../../hooks/useI18n.ts';
import { cn } from '../../../lib/utils.ts';

export interface ProblemCardProps {
  result: ProfileEvaluationResult;
  evidenceItems: DiagnosticEvidenceItem[];
  /** When true, renders a compact summary without full criteria breakdown */
  compact?: boolean;
}

// ─── Verdict Metadata ─────────────────────────────────────────────────────────

interface VerdictStyle {
  label: string;
  icon: FC<{ className?: string }>;
  pillClasses: string;
  headerClasses: string;
  borderClasses: string;
}

function verdictStyle(verdict: ProfileVerdict): VerdictStyle {
  switch (verdict) {
    case 'high-confidence':
      return {
        label: 'HIGH CONFIDENCE',
        icon: ({ className }) => <AlertTriangle className={className} aria-hidden="true" />,
        pillClasses: 'bg-nd-status-offline-bg text-nd-status-offline border-nd-status-offline/40',
        headerClasses: 'bg-nd-status-offline-bg/30',
        borderClasses: 'border-nd-status-offline/40',
      };
    case 'medium-confidence':
      return {
        label: 'MEDIUM CONFIDENCE',
        icon: ({ className }) => <AlertTriangle className={className} aria-hidden="true" />,
        pillClasses: 'bg-nd-warn-bg text-nd-warn border-nd-warn/50',
        headerClasses: 'bg-nd-warn-bg/30',
        borderClasses: 'border-nd-warn/40',
      };
    case 'low-confidence':
      return {
        label: 'LOW CONFIDENCE',
        icon: ({ className }) => <ShieldAlert className={className} aria-hidden="true" />,
        pillClasses: 'bg-nd-amber-subtle text-nd-amber-hover border-nd-amber/40',
        headerClasses: 'bg-nd-amber-subtle/40',
        borderClasses: 'border-nd-amber/30',
      };
    case 'contradicted':
      return {
        label: 'CONTRADICTED',
        icon: ({ className }) => <XCircle className={className} aria-hidden="true" />,
        pillClasses: 'bg-nd-teal-subtle text-nd-teal border-nd-teal/30',
        headerClasses: 'bg-nd-teal-subtle/40',
        borderClasses: 'border-nd-teal/30',
      };
    case 'not-detected':
      return {
        label: 'NOT DETECTED',
        icon: ({ className }) => <CheckCircle2 className={className} aria-hidden="true" />,
        pillClasses: 'bg-nd-status-online-bg text-nd-status-online border-nd-status-online/40',
        headerClasses: 'bg-nd-status-online-bg/30',
        borderClasses: 'border-nd-status-online/30',
      };
    default: // undetermined
      return {
        label: 'UNDETERMINED',
        icon: ({ className }) => <HelpCircle className={className} aria-hidden="true" />,
        pillClasses: 'bg-nd-bg-secondary text-nd-text-secondary border-nd-border',
        headerClasses: 'bg-nd-bg-secondary/60',
        borderClasses: 'border-nd-border',
      };
  }
}

// ─── Evidence chip group ───────────────────────────────────────────────────────

const EvidenceChipGroup: FC<{
  items: { criterionId: string; labelKey: string; measuredValueFormatted: string; }[];
  variant: 'supporting' | 'contradicting' | 'missing';
}> = ({ items, variant }) => {
  const { t } = useI18n();
  if (items.length === 0) return null;

  const chipClasses = {
    supporting: 'bg-nd-status-online-bg text-nd-status-online border-nd-status-online/30',
    contradicting: 'bg-nd-status-offline-bg text-nd-status-offline border-nd-status-offline/30',
    missing: 'bg-nd-warn-bg text-nd-warn border-nd-warn/40',
  }[variant];

  const label = {
    supporting: t.troubleshooting.statusSupporting,
    contradicting: t.troubleshooting.statusContradicts,
    missing: t.troubleshooting.statusMissing,
  }[variant];

  const DotIcon: FC = () => (
    <span
      className={cn(
        'w-1.5 h-1.5 rounded-full inline-block shrink-0',
        variant === 'supporting' ? 'bg-nd-status-online' :
        variant === 'contradicting' ? 'bg-nd-status-offline' : 'bg-nd-warn',
      )}
      aria-hidden="true"
    />
  );

  return (
    <div>
      <div className="font-heading text-[10px] font-bold uppercase tracking-widest text-nd-text-tertiary mb-1.5">
        {label}
      </div>
      <div className="flex flex-wrap gap-1.5" role="list" aria-label={label}>
        {items.map((item) => (
          <div
            key={item.criterionId}
            role="listitem"
            className={cn(
              'inline-flex items-center gap-1.5 font-mono text-[10px] px-2 py-1 rounded border',
              chipClasses,
            )}
          >
            <DotIcon />
            <span>{resolveTroubleshootingKey(item.labelKey, t)}</span>
            {item.measuredValueFormatted && item.measuredValueFormatted !== '—' && (
              <span className="opacity-70">· {item.measuredValueFormatted}</span>
            )}
          </div>
        ))}
      </div>
    </div>
  );
};

// ─── Main component ───────────────────────────────────────────────────────────

function humanProfileTitle(profileId: string): string {
  return profileId
    .split('-')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}

export const ProblemCard: FC<ProblemCardProps> = ({ result, evidenceItems, compact = false }) => {
  const { t } = useI18n();
  const style = verdictStyle(result.verdict);
  const VerdictIcon = style.icon;
  const title = humanProfileTitle(result.profileId);

  const verdictLabel = (() => {
    switch (result.verdict) {
      case 'high-confidence': return t.troubleshooting.verdictHigh;
      case 'medium-confidence': return t.troubleshooting.verdictMedium;
      case 'low-confidence': return t.troubleshooting.verdictLow;
      case 'contradicted': return t.troubleshooting.verdictContradicted;
      case 'not-detected': return t.troubleshooting.verdictNotDetected;
      default: return t.troubleshooting.verdictUndetermined;
    }
  })();

  // All satisfied criteria are shown as supporting evidence
  const supportingChips = result.satisfiedCriteria.map((c) => ({
    criterionId: c.criterionId,
    labelKey: c.labelKey,
    measuredValueFormatted: c.measuredValueFormatted,
  }));

  // Contradicted criteria
  const contradictingChips = result.contradictedCriteria.map((c) => ({
    criterionId: c.criterionId,
    labelKey: c.labelKey,
    measuredValueFormatted: c.measuredValueFormatted,
  }));

  // Missing criteria (only show for actionable verdicts — helps user understand gaps)
  const missingChips = result.isActionable
    ? []
    : result.missingCriteria.map((c) => ({
        criterionId: c.criterionId,
        labelKey: c.labelKey,
        measuredValueFormatted: c.measuredValueFormatted,
      }));

  return (
    <article
      className={cn(
        'rounded-xl border overflow-hidden transition-shadow duration-200 hover:shadow-md',
        style.borderClasses,
      )}
      aria-label={`${title}: ${style.label}`}
    >
      {/* Card header */}
      <div className={cn('px-5 py-4 border-b', style.headerClasses, style.borderClasses)}>
        <div className="flex items-start justify-between gap-3 flex-wrap">
          <div className="flex items-start gap-3 min-w-0">
            <VerdictIcon
              className={cn(
                'w-5 h-5 mt-0.5 shrink-0',
                result.verdict === 'high-confidence' ? 'text-nd-status-offline' :
                result.verdict === 'medium-confidence' ? 'text-nd-warn' :
                result.verdict === 'low-confidence' ? 'text-nd-amber-hover' :
                result.verdict === 'contradicted' ? 'text-nd-teal' :
                result.verdict === 'not-detected' ? 'text-nd-status-online' :
                'text-nd-text-tertiary',
              )}
            />
            <div>
              <h3 className="font-heading font-bold text-base text-nd-text leading-tight">
                {title}
              </h3>
              <p className="text-xs text-nd-text-secondary mt-0.5">
                {resolveTroubleshootingKey(result.verdictReasonKey, t)}
              </p>
            </div>
          </div>
          {/* Verdict badge */}
          <span
            className={cn(
              'inline-flex items-center font-mono font-bold text-[10px] uppercase tracking-widest px-2.5 py-1 rounded border shrink-0',
              style.pillClasses,
            )}
            aria-label={verdictLabel}
          >
            {verdictLabel}
          </span>
        </div>
      </div>

      {/* Card body */}
      <div className="bg-nd-surface px-5 py-4 space-y-4">

        {/* Verdict summary */}
        <p className="text-sm text-nd-text leading-relaxed">
          {resolveTroubleshootingKey(result.summaryVerdictKey, t)}
        </p>

        {/* Evidence chips */}
        {!compact && (
          <div className="space-y-3">
            <EvidenceChipGroup items={supportingChips} variant="supporting" />
            <EvidenceChipGroup items={contradictingChips} variant="contradicting" />
            <EvidenceChipGroup items={missingChips} variant="missing" />
          </div>
        )}

        {/* Corroboration context for high confidence */}
        {result.verdict === 'high-confidence' && result.satisfiedCorroboratingGroups.length > 0 && (
          <div className="text-[10px] font-mono text-nd-teal border-t border-nd-border-subtle pt-2.5">
            {result.satisfiedCorroboratingGroups.length} {t.troubleshooting.corrobGroupsConfirmed}:{' '}
            {result.satisfiedCorroboratingGroups.join(', ')}
          </div>
        )}

        {/* Actionable Remediation Guidance & Checklist (Checkpoint 5) */}
        {!compact && result.isActionable && (
          <div className="space-y-3 pt-1">
            <RemediationChecklist profileId={result.profileId} verdict={result.verdict} />
            <FeedbackWidget profileId={result.profileId} />
          </div>
        )}

        {/* Evidence Inspector — collapsible criteria breakdown */}
        {!compact && (
          <EvidenceInspector
            criterionResults={[
              ...result.satisfiedCriteria,
              ...result.contradictedCriteria,
              ...result.missingCriteria,
              ...result.invalidCriteria,
              ...result.neutralCriteria,
            ]}
            evidenceItems={evidenceItems}
            profileTitle={title}
          />
        )}

        {/* Undetermined / Missing disclaimer */}
        {result.verdict === 'undetermined' && !compact && (
          <div className="flex items-start gap-2 text-[11px] text-nd-text-secondary border border-nd-border rounded-md p-3 bg-nd-bg-secondary/40">
            <MinusCircle className="w-3.5 h-3.5 text-nd-text-tertiary shrink-0 mt-0.5" aria-hidden="true" />
            <span>
              {t.troubleshooting.undeterminedNotice}
            </span>
          </div>
        )}
      </div>
    </article>
  );
};

