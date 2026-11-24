/**
 * NetDetect Phase 3, Stage 3.2, Checkpoint 4
 * TroubleshootingView Component
 *
 * Main troubleshooting UI. Accepts the latest completed FullDiagnosticReport,
 * normalizes it, extracts evidence, evaluates all 12 profiles via the
 * DeterministicDecisionEngine, then presents grouped findings:
 *
 *  1. Actionable findings (high / medium / low confidence) — primary section
 *  2. Contradicted findings — secondary section (evidence of absence)
 *  3. Not-detected findings — collapsed/tab section
 *  4. Undetermined findings — requires more data section
 *
 * Design constraints:
 *  - No invented confidence percentages.
 *  - No external AI API calls.
 *  - No Checkpoint 5 remediation checklists.
 *  - RTL-safe (Arabic, Urdu).
 */

import { useState, useMemo, type FC } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  HelpCircle,
  XCircle,
  ChevronDown,
  ChevronRight,
  Activity,
} from 'lucide-react';
import type { FullDiagnosticReport } from '../../diagnostics/types/dashboard.ts';
import type { UserReportedContext } from '../types/troubleshooting.ts';
import type { ProfileEvaluationResult } from '../types/decision.ts';
import { normalizeSourceTelemetry, extractNavigationDnsTiming } from '../engine/sourceNormalizer.ts';
import { extractDiagnosticEvidence } from '../engine/evidenceExtractor.ts';
import { DeterministicDecisionEngine } from '../engine/decisionEngine.ts';
import { ALL_TROUBLESHOOTING_PROFILES } from '../rules/profileDefinitions.ts';
import { ProblemCard } from './ProblemCard.tsx';
import { Button } from '../../../components/ui/Button.tsx';
import { Badge } from '../../../components/ui/Badge.tsx';
import { useI18n } from '../../../hooks/useI18n.ts';
import { cn } from '../../../lib/utils.ts';

export interface TroubleshootingViewProps {
  report: FullDiagnosticReport | null;
  onRunDiagnostics?: () => void;
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function humanProfileTitle(profileId: string): string {
  return profileId
    .split('-')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}

type FindingGroup = 'actionable' | 'contradicted' | 'not-detected' | 'undetermined';

function classifyResult(r: ProfileEvaluationResult): FindingGroup {
  if (r.isActionable) return 'actionable';
  if (r.verdict === 'contradicted') return 'contradicted';
  if (r.verdict === 'not-detected') return 'not-detected';
  return 'undetermined';
}

// ─── Empty/No-report state ────────────────────────────────────────────────────

const NoReportState: FC<{ onRunDiagnostics?: () => void }> = ({ onRunDiagnostics }) => {
  const { t } = useI18n();

  return (
    <div className="flex flex-col items-center justify-center py-20 text-center space-y-6 max-w-md mx-auto">
      <div className="w-16 h-16 rounded-2xl bg-nd-forest-subtle border border-nd-forest/20 flex items-center justify-center">
        <Activity className="w-8 h-8 text-nd-forest" aria-hidden="true" />
      </div>
      <div className="space-y-2">
        <h3 className="font-heading font-bold text-xl text-nd-text">
          {t.troubleshooting.noReportTitle}
        </h3>
        <p className="text-sm text-nd-text-secondary leading-relaxed">
          {t.troubleshooting.noReportDesc}
        </p>
      </div>
      {onRunDiagnostics && (
        <Button variant="forest" size="lg" onClick={onRunDiagnostics}>
          <Activity className="w-4 h-4" aria-hidden="true" />
          {t.troubleshooting.noReportCta}
        </Button>
      )}
      <p className="text-xs text-nd-text-tertiary max-w-xs leading-relaxed">
        {t.troubleshooting.noReportPrivacy}
      </p>
    </div>
  );
};

// ─── Collapsible section wrapper ──────────────────────────────────────────────

const CollapsibleSection: FC<{
  title: string;
  count: number;
  icon: FC<{ className?: string }>;
  iconClassName?: string;
  children: React.ReactNode;
  defaultOpen?: boolean;
}> = ({ title, count, icon: Icon, iconClassName = 'text-nd-text-tertiary', children, defaultOpen = false }) => {
  const [open, setOpen] = useState(defaultOpen);

  return (
    <div className="border border-nd-border rounded-xl overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className={cn(
          'w-full flex items-center justify-between gap-3 px-5 py-4 text-sm font-medium transition-colors cursor-pointer',
          'hover:bg-nd-surface-hover focus-visible:outline-2 focus-visible:outline-nd-teal focus-visible:outline-offset-0',
          open ? 'bg-nd-surface border-b border-nd-border' : 'bg-nd-bg-secondary/50',
        )}
        aria-expanded={open}
      >
        <div className="flex items-center gap-2.5">
          <Icon className={cn('w-4 h-4 shrink-0', iconClassName)} aria-hidden="true" />
          <span className="font-heading font-semibold text-nd-text">{title}</span>
          <span className="font-mono text-xs text-nd-text-tertiary">({count})</span>
        </div>
        {open
          ? <ChevronDown className="w-4 h-4 shrink-0 text-nd-text-tertiary" aria-hidden="true" />
          : <ChevronRight className="w-4 h-4 shrink-0 text-nd-text-tertiary" aria-hidden="true" />
        }
      </button>
      {open && (
        <div className="bg-nd-surface px-5 py-5 space-y-4">
          {children}
        </div>
      )}
    </div>
  );
};

// ─── Summary row ─────────────────────────────────────────────────────────────

const SummaryBar: FC<{
  actionableCount: number;
  contradictedCount: number;
  notDetectedCount: number;
  undeterminedCount: number;
  reportTimestamp: string;
}> = ({ actionableCount, contradictedCount, notDetectedCount, undeterminedCount, reportTimestamp }) => {
  const { t } = useI18n();
  const date = new Date(reportTimestamp).toLocaleString(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  });

  return (
    <div className="bg-nd-surface border border-nd-border rounded-xl px-5 py-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <p className="font-heading font-bold text-sm text-nd-text">
            {t.troubleshooting.analysisComplete}
          </p>
          <p className="text-xs text-nd-text-secondary font-mono">
            {t.troubleshooting.sessionPrefix} {date}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {actionableCount > 0 && (
            <span className="inline-flex items-center gap-1.5 font-mono text-[11px] px-2.5 py-1 rounded border bg-nd-status-offline-bg text-nd-status-offline border-nd-status-offline/30">
              <AlertTriangle className="w-3 h-3" aria-hidden="true" />
              {actionableCount} {t.troubleshooting.summaryActionable}
            </span>
          )}
          {contradictedCount > 0 && (
            <span className="inline-flex items-center gap-1.5 font-mono text-[11px] px-2.5 py-1 rounded border bg-nd-teal-subtle text-nd-teal border-nd-teal/30">
              <XCircle className="w-3 h-3" aria-hidden="true" />
              {contradictedCount} {t.troubleshooting.summaryContradicted}
            </span>
          )}
          {notDetectedCount > 0 && (
            <span className="inline-flex items-center gap-1.5 font-mono text-[11px] px-2.5 py-1 rounded border bg-nd-status-online-bg text-nd-status-online border-nd-status-online/30">
              <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
              {notDetectedCount} {t.troubleshooting.summaryNotDetected}
            </span>
          )}
          {undeterminedCount > 0 && (
            <span className="inline-flex items-center gap-1.5 font-mono text-[11px] px-2.5 py-1 rounded border bg-nd-bg-secondary text-nd-text-secondary border-nd-border">
              <HelpCircle className="w-3 h-3" aria-hidden="true" />
              {undeterminedCount} {t.troubleshooting.summaryUndetermined}
            </span>
          )}
        </div>
      </div>
    </div>
  );
};

// ─── Honest-analysis disclaimer ───────────────────────────────────────────────

const MethodologyDisclaimer: FC = () => {
  const { t } = useI18n();

  return (
    <div className="border border-nd-border-subtle rounded-lg px-4 py-3 bg-nd-bg-secondary/40 text-[11px] text-nd-text-secondary leading-relaxed space-y-1.5">
      <p className="font-medium text-nd-text text-xs">{t.troubleshooting.methodologyTitle}</p>
      <p>{t.troubleshooting.methodologyDesc1}</p>
      <p>{t.troubleshooting.methodologyDesc2}</p>
    </div>
  );
};

// ─── Context input panel (user-reported) ─────────────────────────────────────

interface ContextPanelProps {
  context: UserReportedContext;
  onChange: (ctx: UserReportedContext) => void;
}

const ContextPanel: FC<ContextPanelProps> = ({ context, onChange }) => {
  const { t } = useI18n();
  const selectClass =
    'w-full text-sm border border-nd-border rounded-md px-3 py-2 bg-nd-surface text-nd-text focus:outline-2 focus:outline-nd-forest cursor-pointer';

  return (
    <div className="bg-nd-surface border border-nd-border rounded-xl px-5 py-4 space-y-4">
      <div>
        <h3 className="font-heading font-semibold text-sm text-nd-text">
          {t.troubleshooting.contextTitle}{' '}
          <span className="font-normal text-nd-text-secondary">{t.troubleshooting.contextSubtitle}</span>
        </h3>
        <p className="text-xs text-nd-text-secondary mt-0.5">
          Answers are used only locally. Nothing is transmitted to external servers.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {/* Connection mode */}
        <div className="space-y-1.5">
          <label htmlFor="ctx-connection-mode" className="block text-xs font-medium text-nd-text">
            {t.troubleshooting.ctxConnectionLabel}
          </label>
          <select
            id="ctx-connection-mode"
            className={selectClass}
            value={context.connectionMode ?? ''}
            onChange={(e) =>
              onChange({
                ...context,
                connectionMode: (e.target.value || undefined) as UserReportedContext['connectionMode'],
              })
            }
          >
            <option value="">{t.troubleshooting.ctxNotSure}</option>
            <option value="wired">{t.troubleshooting.ctxWired}</option>
            <option value="wifi">{t.troubleshooting.ctxWifi}</option>
            <option value="cellular-hotspot">{t.troubleshooting.ctxCellular}</option>
            <option value="unsure">{t.troubleshooting.ctxUnsure}</option>
          </select>
        </div>

        {/* Subscribed tier */}
        <div className="space-y-1.5">
          <label htmlFor="ctx-plan-tier" className="block text-xs font-medium text-nd-text">
            {t.troubleshooting.ctxPlanLabel}
          </label>
          <select
            id="ctx-plan-tier"
            className={selectClass}
            value={context.subscribedTierDownMbps !== undefined ? String(context.subscribedTierDownMbps) : ''}
            onChange={(e) => {
              const val = e.target.value;
              onChange({
                ...context,
                subscribedTierDownMbps: val === '' ? undefined :
                  val === 'sub-100' || val === '100-300' || val === '300-500' || val === 'gigabit-plus' || val === 'unsure'
                    ? val as UserReportedContext['subscribedTierDownMbps']
                    : undefined,
              });
            }}
          >
            <option value="">{t.troubleshooting.ctxNotSure}</option>
            <option value="sub-100">{t.troubleshooting.ctxPlanSub100}</option>
            <option value="100-300">{t.troubleshooting.ctxPlan100300}</option>
            <option value="300-500">{t.troubleshooting.ctxPlan300500}</option>
            <option value="gigabit-plus">{t.troubleshooting.ctxPlanGigabit}</option>
            <option value="unsure">{t.troubleshooting.ctxPlanUnknown}</option>
          </select>
        </div>

        {/* Reported symptom */}
        <div className="space-y-1.5">
          <label htmlFor="ctx-symptom" className="block text-xs font-medium text-nd-text">
            {t.troubleshooting.ctxSymptomLabel}
          </label>
          <select
            id="ctx-symptom"
            className={selectClass}
            value={context.reportedSymptom ?? ''}
            onChange={(e) =>
              onChange({
                ...context,
                reportedSymptom: (e.target.value || undefined) as UserReportedContext['reportedSymptom'],
              })
            }
          >
            <option value="">{t.troubleshooting.ctxSymptomNone}</option>
            <option value="gaming-lag">{t.troubleshooting.ctxSymptomGaming}</option>
            <option value="video-call-drops">{t.troubleshooting.ctxSymptomVideo}</option>
            <option value="slow-downloads">{t.troubleshooting.ctxSymptomSlow}</option>
            <option value="general-sluggishness">{t.troubleshooting.ctxSymptomGeneral}</option>
            <option value="none">{t.troubleshooting.ctxSymptomNoIssue}</option>
          </select>
        </div>
      </div>
    </div>
  );
};

// ─── Main component ───────────────────────────────────────────────────────────

const engine = new DeterministicDecisionEngine();

export const TroubleshootingView: FC<TroubleshootingViewProps> = ({ report, onRunDiagnostics }) => {
  const { t } = useI18n();
  const [userContext, setUserContext] = useState<UserReportedContext>({});

  // Run the full analysis pipeline whenever report or userContext changes
  const analysisResult = useMemo(() => {
    if (!report) return null;

    const dnsTiming = extractNavigationDnsTiming();
    const telemetry = normalizeSourceTelemetry(report, {
      dnsLookupMs: dnsTiming.dnsLookupMs,
      isDnsTimingCached: dnsTiming.isDnsTimingCached,
    });

    const evidenceSet = extractDiagnosticEvidence(telemetry, { userContext });

    const evaluations: ProfileEvaluationResult[] = ALL_TROUBLESHOOTING_PROFILES.map((rule) =>
      engine.evaluateProfile(rule, evidenceSet),
    );

    return { telemetry, evidenceSet, evaluations };
  }, [report, userContext]);

  // Group results by finding category
  const grouped = useMemo(() => {
    if (!analysisResult) return null;
    const groups: Record<FindingGroup, ProfileEvaluationResult[]> = {
      actionable: [],
      contradicted: [],
      'not-detected': [],
      undetermined: [],
    };
    for (const r of analysisResult.evaluations) {
      groups[classifyResult(r)].push(r);
    }
    return groups;
  }, [analysisResult]);

  if (!report) {
    return (
      <div className="max-w-[1240px] mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <NoReportState onRunDiagnostics={onRunDiagnostics} />
      </div>
    );
  }

  if (!grouped || !analysisResult) return null;

  return (
    <div className="max-w-[1240px] mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6">

      {/* Section header */}
      <div className="space-y-2">
        <div className="flex items-center gap-2">
          <Badge variant="teal" size="md">{t.troubleshooting.engineBadge}</Badge>
          <Badge variant="neutral" size="sm">{t.troubleshooting.engineSubBadge}</Badge>
        </div>
        <h2 className="font-heading font-extrabold text-2xl sm:text-3xl text-nd-text tracking-tight">
          {t.troubleshooting.viewTitle}
        </h2>
        <p className="text-sm text-nd-text-secondary leading-relaxed max-w-2xl">
          {t.troubleshooting.viewSubtitle}
        </p>
      </div>

      {/* Summary bar */}
      <SummaryBar
        actionableCount={grouped.actionable.length}
        contradictedCount={grouped.contradicted.length}
        notDetectedCount={grouped['not-detected'].length}
        undeterminedCount={grouped.undetermined.length}
        reportTimestamp={report.timestamp}
      />

      {/* Optional user context input */}
      <ContextPanel context={userContext} onChange={setUserContext} />

      {/* Actionable findings — always visible */}
      {grouped.actionable.length > 0 ? (
        <section aria-label="Actionable findings" className="space-y-4">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-nd-status-offline shrink-0" aria-hidden="true" />
            <h3 className="font-heading font-bold text-base text-nd-text">
              {t.troubleshooting.sectionActionable} ({grouped.actionable.length})
            </h3>
          </div>
          <div className="space-y-4">
            {grouped.actionable.map((r) => (
              <ProblemCard
                key={r.profileId}
                result={r}
                evidenceItems={analysisResult.evidenceSet.items}
              />
            ))}
          </div>
        </section>
      ) : (
        <div className="flex items-center gap-3 p-4 rounded-xl border border-nd-status-online/30 bg-nd-status-online-bg/40">
          <CheckCircle2 className="w-5 h-5 text-nd-status-online shrink-0" aria-hidden="true" />
          <div>
            <p className="font-medium text-sm text-nd-text">{t.troubleshooting.sectionNoActionable}</p>
            <p className="text-xs text-nd-text-secondary mt-0.5">
              {t.troubleshooting.sectionNoActionableDesc}
            </p>
          </div>
        </div>
      )}

      {/* Contradicted — data says problem absent */}
      {grouped.contradicted.length > 0 && (
        <CollapsibleSection
          title={t.troubleshooting.sectionContradicted}
          count={grouped.contradicted.length}
          icon={XCircle}
          iconClassName="text-nd-teal"
          defaultOpen={grouped.actionable.length === 0}
        >
          <p className="text-xs text-nd-text-secondary">
            {t.troubleshooting.sectionContradictedDesc}
          </p>
          <div className="space-y-3">
            {grouped.contradicted.map((r) => (
              <ProblemCard
                key={r.profileId}
                result={r}
                evidenceItems={analysisResult.evidenceSet.items}
                compact
              />
            ))}
          </div>
        </CollapsibleSection>
      )}

      {/* Not detected — below threshold, all evidence valid */}
      {grouped['not-detected'].length > 0 && (
        <CollapsibleSection
          title={t.troubleshooting.sectionNotDetected}
          count={grouped['not-detected'].length}
          icon={CheckCircle2}
          iconClassName="text-nd-status-online"
        >
          <p className="text-xs text-nd-text-secondary">
            {t.troubleshooting.sectionNotDetectedDesc}
          </p>
          <div className="space-y-3">
            {grouped['not-detected'].map((r) => (
              <ProblemCard
                key={r.profileId}
                result={r}
                evidenceItems={analysisResult.evidenceSet.items}
                compact
              />
            ))}
          </div>
        </CollapsibleSection>
      )}

      {/* Undetermined — missing/invalid data */}
      {grouped.undetermined.length > 0 && (
        <CollapsibleSection
          title={t.troubleshooting.sectionUndetermined}
          count={grouped.undetermined.length}
          icon={HelpCircle}
          iconClassName="text-nd-text-tertiary"
        >
          <p className="text-xs text-nd-text-secondary">
            {t.troubleshooting.sectionUndeterminedDesc}
          </p>
          <div className="space-y-3">
            {grouped.undetermined.map((r) => (
              <ProblemCard
                key={r.profileId}
                result={r}
                evidenceItems={analysisResult.evidenceSet.items}
                compact
              />
            ))}
          </div>
        </CollapsibleSection>
      )}

      {/* Methodology disclaimer */}
      <MethodologyDisclaimer />

      {/* Profile list footer */}
      <p className="text-[11px] text-nd-text-tertiary text-center font-mono">
        {humanProfileTitle('elevated-base-latency')} · Jitter · Message Loss · Downlink Bufferbloat ·
        Uplink Bufferbloat · 100 Mbps Bottleneck · Asymmetric Upload · DNS Delay ·
        Intermittent Drops · Wireless Degradation · Gaming · Video Collaboration
      </p>
    </div>
  );
};

