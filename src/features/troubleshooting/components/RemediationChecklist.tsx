/**
 * NetDetect Phase 3, Stage 3.2, Checkpoint 5
 * RemediationChecklist Component
 *
 * Provides a profile-specific, prioritized, safe troubleshooting checklist
 * for actionable diagnostic findings (high, medium, or low confidence).
 *
 * Constraints & Guarantees:
 * - Only shown for actionable findings.
 * - Local-only checkbox persistence via localStorage.
 * - Safe, non-destructive, reversible steps.
 * - Highlights actions requiring ISP or equipment manufacturer intervention.
 * - RTL-safe layout.
 */

import { useState, type FC } from 'react';
import {
  CheckSquare2,
  Square,
  ChevronDown,
  ChevronUp,
  ShieldCheck,
  AlertCircle,
  Wrench,
} from 'lucide-react';
import type { TroubleshootingProfileId } from '../types/troubleshooting.ts';
import type { ProfileVerdict } from '../types/decision.ts';
import { REMEDIATION_PROFILES, type RemediationStep } from '../remediation/remediationProfiles.ts';
import { useI18n } from '../../../hooks/useI18n.ts';
import { cn } from '../../../lib/utils.ts';

export interface RemediationChecklistProps {
  profileId: TroubleshootingProfileId;
  verdict: ProfileVerdict;
  className?: string;
}

const STORAGE_PREFIX = 'nd-remediation-';

function loadStoredChecked(profileId: string): Set<string> {
  if (typeof window === 'undefined') return new Set();
  try {
    const raw = localStorage.getItem(`${STORAGE_PREFIX}${profileId}`);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return new Set(parsed);
      }
    }
  } catch {
    // Ignore storage parse errors
  }
  return new Set();
}

function persistChecked(profileId: string, checked: Set<string>): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(
      `${STORAGE_PREFIX}${profileId}`,
      JSON.stringify(Array.from(checked)),
    );
  } catch {
    // Ignore storage quota or access errors
  }
}

export const RemediationChecklist: FC<RemediationChecklistProps> = ({
  profileId,
  verdict,
  className,
}) => {
  const { t } = useI18n();
  const profile = REMEDIATION_PROFILES[profileId];
  const [checkedState, setCheckedState] = useState<{ profileId: string; ids: Set<string> }>(() => ({
    profileId,
    ids: loadStoredChecked(profileId),
  }));
  const [expanded, setExpanded] = useState<boolean>(true);

  const checkedIds = checkedState.profileId === profileId ? checkedState.ids : loadStoredChecked(profileId);

  if (!profile) return null;

  // Only actionable verdicts display remediation guidance
  const isActionable =
    verdict === 'high-confidence' ||
    verdict === 'medium-confidence' ||
    verdict === 'low-confidence';

  if (!isActionable) return null;

  const toggleStep = (stepId: string) => {
    setCheckedState((prev) => {
      const base = prev.profileId === profileId ? prev.ids : loadStoredChecked(profileId);
      const next = new Set(base);
      if (next.has(stepId)) {
        next.delete(stepId);
      } else {
        next.add(stepId);
      }
      persistChecked(profileId, next);
      return { profileId, ids: next };
    });
  };

  const completedCount = profile.steps.filter((s) => checkedIds.has(s.id)).length;
  const totalCount = profile.steps.length;

  return (
    <div
      className={cn(
        'border border-nd-border rounded-xl overflow-hidden bg-nd-surface',
        className,
      )}
      aria-label={t.troubleshooting.remediationChecklistAria.replace('{title}', profile.title)}
    >
      {/* Header with expand/collapse */}
      <button
        type="button"
        onClick={() => setExpanded(!expanded)}
        className={cn(
          'w-full flex items-center justify-between gap-3 px-5 py-3.5 text-start transition-colors cursor-pointer',
          'hover:bg-nd-surface-hover focus-visible:outline-2 focus-visible:outline-nd-teal focus-visible:outline-offset-0',
          expanded ? 'border-b border-nd-border bg-nd-surface' : 'bg-nd-bg-secondary/40',
        )}
        aria-expanded={expanded}
        aria-controls={`remediation-body-${profileId}`}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <Wrench className="w-4 h-4 text-nd-teal shrink-0" aria-hidden="true" />
          <div className="min-w-0">
            <h4 className="font-heading font-bold text-sm text-nd-text leading-tight truncate">
              {t.troubleshooting.remediationTitle}
            </h4>
            <p className="text-xs text-nd-text-secondary mt-0.5">
              {t.troubleshooting.remediationSubtitle} ({completedCount} / {totalCount})
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-nd-teal-subtle text-nd-teal border border-nd-teal/30">
            {completedCount}/{totalCount}
          </span>
          {expanded ? (
            <ChevronUp className="w-4 h-4 text-nd-text-tertiary" aria-hidden="true" />
          ) : (
            <ChevronDown className="w-4 h-4 text-nd-text-tertiary" aria-hidden="true" />
          )}
        </div>
      </button>

      {/* Checklist Content */}
      {expanded && (
        <div id={`remediation-body-${profileId}`} className="px-5 py-4 space-y-4">
          <p className="text-xs text-nd-text-secondary leading-relaxed">
            {profile.summary}
          </p>

          <div className="space-y-3" role="list" aria-label={t.troubleshooting.remediationTitle}>
            {profile.steps.map((step: RemediationStep, index: number) => {
              const isChecked = checkedIds.has(step.id);

              return (
                <div
                  key={step.id}
                  role="listitem"
                  className={cn(
                    'p-3 rounded-lg border transition-all text-xs',
                    isChecked
                      ? 'border-nd-status-online/40 bg-nd-status-online-bg/20 opacity-80'
                      : 'border-nd-border-subtle bg-nd-bg-secondary/30 hover:border-nd-border',
                  )}
                >
                  <div className="flex items-start gap-3">
                    {/* Checkbox */}
                    <button
                      type="button"
                      role="checkbox"
                      onClick={() => toggleStep(step.id)}
                      className="mt-0.5 p-1 rounded text-nd-text-tertiary hover:text-nd-teal transition-colors cursor-pointer shrink-0 focus-visible:outline-2 focus-visible:outline-nd-teal focus-visible:outline-offset-1"
                      aria-checked={isChecked}
                      aria-label={`Mark step ${index + 1} as ${isChecked ? 'incomplete' : 'complete'}`}
                    >
                      {isChecked ? (
                        <CheckSquare2 className="w-4 h-4 text-nd-status-online" aria-hidden="true" />
                      ) : (
                        <Square className="w-4 h-4" aria-hidden="true" />
                      )}
                    </button>

                    <div className="flex-1 min-w-0 space-y-1.5">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-heading font-semibold text-nd-text text-xs">
                          Step {index + 1}: {step.what}
                        </span>
                        {step.requiresIsp && (
                          <span className="font-mono text-[9px] uppercase px-1.5 py-0.5 rounded bg-nd-warn-bg text-nd-warn border border-nd-warn/40 tracking-wider">
                            {t.troubleshooting.remediationRequiresIsp}
                          </span>
                        )}
                        {step.requiresManufacturer && (
                          <span className="font-mono text-[9px] uppercase px-1.5 py-0.5 rounded bg-nd-teal-subtle text-nd-teal border border-nd-teal/30 tracking-wider">
                            {t.troubleshooting.remediationRequiresHardware}
                          </span>
                        )}
                      </div>

                      <p className="text-nd-text-secondary leading-relaxed">
                        <strong className="text-nd-text font-medium">{t.troubleshooting.remediationWhy}: </strong>
                        {step.why}
                      </p>

                      <p className="text-nd-text-secondary leading-relaxed">
                        <strong className="text-nd-text font-medium">{t.troubleshooting.remediationHow}: </strong>
                        {step.how}
                      </p>

                      {step.checkAfter && (
                        <div className="flex items-center gap-1.5 text-nd-teal text-[11px] font-mono mt-1">
                          <ShieldCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span>{t.troubleshooting.remediationVerification}: {step.checkAfter}</span>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Footer Disclaimer */}
          <div className="pt-2 border-t border-nd-border-subtle flex items-start gap-2 text-[11px] text-nd-text-tertiary leading-relaxed">
            <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-nd-text-tertiary" aria-hidden="true" />
            <span>
              {profile.disclaimer ?? t.troubleshooting.remediationDisclaimer}
            </span>
          </div>
        </div>
      )}
    </div>
  );
};
