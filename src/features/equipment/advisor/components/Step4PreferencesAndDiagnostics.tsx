import { type FC } from 'react';
import { AlertTriangle, Wifi, Link, Zap, Edit3, Loader2 } from 'lucide-react';
import { useI18n } from '../../../../hooks/useI18n.ts';
import type { DiagnosticAdvisorInput } from '../types.ts';
import type { Step1Values } from './Step1NetworkSetup.tsx';
import type { Step2Values } from './Step2Requirements.tsx';
import type { Step3Values } from './Step3CurrentEquipment.tsx';
import { cn } from '../../../../lib/utils.ts';

export interface Step4Values {
  targetBudgetUsd?: number;
}

export interface WizardState {
  step1: Step1Values;
  step2: Step2Values;
  step3: Step3Values;
  step4: Step4Values;
}

export interface Step4PreferencesAndDiagnosticsProps {
  values: Step4Values;
  onChange: (updates: Partial<Step4Values>) => void;
  allValues: WizardState;
  diagnosticFindings: DiagnosticAdvisorInput[];
  onEdit: (step: number) => void;
  onSubmit: () => void;
  isCalculating?: boolean;
}

const BUDGET_PRESETS = [
  { value: 100, key: 'budgetPreset100' },
  { value: 200, key: 'budgetPreset200' },
  { value: 350, key: 'budgetPreset350' },
  { value: 500, key: 'budgetPreset500' },
] as const;

type DiagnosticKey = 'downlink-bufferbloat' | 'uplink-bufferbloat' | 'potential-100mbps-link-bottleneck' | 'wifi-channel-interference' | 'dns-resolution-latency';

const DIAGNOSTIC_MAP: Record<DiagnosticKey, { titleKey: string; explanationKey: string; icon: typeof AlertTriangle }> = {
  'downlink-bufferbloat': { titleKey: 'diagnosticBufferbloatDetected', explanationKey: 'diagnosticBufferbloatExplanation', icon: AlertTriangle },
  'uplink-bufferbloat': { titleKey: 'diagnosticBufferbloatDetected', explanationKey: 'diagnosticBufferbloatExplanation', icon: AlertTriangle },
  'potential-100mbps-link-bottleneck': { titleKey: 'diagnosticLinkBottleneckDetected', explanationKey: 'diagnosticLinkBottleneckExplanation', icon: Link },
  'wifi-channel-interference': { titleKey: 'diagnosticWifiInterferenceDetected', explanationKey: 'diagnosticWifiInterferenceExplanation', icon: Wifi },
  'dns-resolution-latency': { titleKey: 'diagnosticDnsLatencyDetected', explanationKey: 'diagnosticDnsLatencyExplanation', icon: Zap },
};

export const Step4PreferencesAndDiagnostics: FC<Step4PreferencesAndDiagnosticsProps> = ({
  values,
  onChange,
  allValues,
  diagnosticFindings,
  onEdit,
  onSubmit,
  isCalculating = false,
}) => {
  const { t } = useI18n();
  const adv = t.advisor;

  const { step1, step2, step3 } = allValues;

  /** Format a throughput value or return "Not specified" */
  const fmtMbps = (v: number | undefined) =>
    v !== undefined ? `${v} Mbps` : adv.notSpecified;

  /** Format a boolean or return "Not specified" */
  const fmtBool = (v: boolean | undefined) =>
    v === true ? adv.enabled : v === false ? adv.disabled : adv.notSpecified;

  return (
    <div className="space-y-8 animate-in fade-in duration-200">
      {/* Step Introduction */}
      <div>
        <h3 className="font-heading font-extrabold text-xl sm:text-2xl text-nd-text">
          {adv.step4Title}
        </h3>
        <p className="text-sm text-nd-text-secondary mt-1">{adv.step4Subtitle}</p>
      </div>

      {/* 1. Budget */}
      <fieldset className="space-y-4">
        <div>
          <legend className="font-heading font-bold text-sm text-nd-text">{adv.budgetTitle}</legend>
          <p className="text-xs text-nd-text-secondary mt-0.5">{adv.budgetDesc}</p>
        </div>

        <div className="flex flex-wrap gap-2" role="group" aria-label={adv.budgetTitle}>
          {BUDGET_PRESETS.map(({ value, key }) => (
            <button
              key={value}
              type="button"
              onClick={() => onChange({ targetBudgetUsd: value })}
              aria-pressed={values.targetBudgetUsd === value}
              className={cn(
                'px-3 py-1.5 rounded-lg border text-xs font-mono font-semibold transition-all cursor-pointer',
                'focus-visible:outline-2 focus-visible:outline-nd-teal focus-visible:outline-offset-1',
                values.targetBudgetUsd === value
                  ? 'bg-nd-teal text-nd-surface border-nd-teal'
                  : 'bg-nd-surface/50 border-nd-border text-nd-text-secondary hover:border-nd-teal/50 hover:text-nd-text'
              )}
            >
              {adv[key as keyof typeof adv] as string}
            </button>
          ))}
          {/* No limit */}
          <button
            type="button"
            onClick={() => onChange({ targetBudgetUsd: undefined })}
            aria-pressed={values.targetBudgetUsd === undefined}
            className={cn(
              'px-3 py-1.5 rounded-lg border text-xs font-mono font-semibold transition-all cursor-pointer',
              'focus-visible:outline-2 focus-visible:outline-nd-teal focus-visible:outline-offset-1',
              values.targetBudgetUsd === undefined
                ? 'bg-nd-teal text-nd-surface border-nd-teal'
                : 'bg-nd-surface/50 border-nd-border text-nd-text-secondary hover:border-nd-teal/50 hover:text-nd-text'
            )}
          >
            {adv.budgetNoLimit}
          </button>
        </div>

        {/* Custom budget */}
        <div className="space-y-1">
          <label htmlFor="custom-budget" className="block text-xs font-semibold text-nd-text">
            {adv.customBudgetLabel}
          </label>
          <input
            id="custom-budget"
            type="number"
            min={1}
            max={5000}
            step={1}
            value={values.targetBudgetUsd ?? ''}
            onChange={(e) =>
              onChange({ targetBudgetUsd: e.target.value ? Number(e.target.value) : undefined })
            }
            placeholder="e.g. 250"
            className={cn(
              'w-36 px-3 py-2 rounded-lg border text-sm font-mono bg-nd-surface text-nd-text',
              'border-nd-border focus:outline-none focus:border-nd-teal focus:ring-1 focus:ring-nd-teal/30',
              'placeholder:text-nd-text-tertiary'
            )}
          />
        </div>
      </fieldset>

      {/* 2. Diagnostic findings */}
      <section aria-labelledby="diag-title">
        <div className="mb-3">
          <h4 id="diag-title" className="font-heading font-bold text-sm text-nd-text">
            {adv.diagnosticFindingsTitle}
          </h4>
          <p className="text-xs text-nd-text-secondary mt-0.5">{adv.diagnosticFindingsDesc}</p>
        </div>

        {diagnosticFindings.length === 0 ? (
          <div className="p-4 rounded-xl bg-nd-bg-secondary border border-nd-border text-sm text-nd-text-secondary">
            <p className="font-semibold text-nd-text">{adv.diagnosticFindingsEmpty}</p>
            <p className="text-xs mt-0.5">{adv.diagnosticFindingsEmptyDesc}</p>
          </div>
        ) : (
          <ul className="space-y-2">
            {diagnosticFindings.map((finding) => {
              const mapped = DIAGNOSTIC_MAP[finding.profileId as DiagnosticKey];
              const Icon = mapped?.icon ?? AlertTriangle;
              const title = mapped ? (adv[mapped.titleKey as keyof typeof adv] as string) : finding.profileId;
              const explanation = mapped ? (adv[mapped.explanationKey as keyof typeof adv] as string) : '';
              return (
                <li
                  key={`${finding.profileId}-${finding.verdict}`}
                  className="flex items-start gap-3 p-3 rounded-xl bg-nd-status-offline-bg border border-nd-status-offline/20"
                >
                  <Icon className="w-4 h-4 text-nd-status-offline shrink-0 mt-0.5" aria-hidden="true" />
                  <div className="space-y-0.5 min-w-0">
                    <p className="text-xs font-bold text-nd-text">{title}</p>
                    {explanation && <p className="text-xs text-nd-text-secondary">{explanation}</p>}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* 3. Review Summary */}
      <section aria-labelledby="review-title">
        <div className="mb-3">
          <h4 id="review-title" className="font-heading font-bold text-sm text-nd-text">
            {adv.reviewTitle}
          </h4>
          <p className="text-xs text-nd-text-secondary mt-0.5">{adv.reviewSubtitle}</p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {/* Setup card */}
          <ReviewCard title={adv.reviewSetupCard} onEdit={() => onEdit(1)}>
            <ReviewRow label={adv.reviewCategory} value={step1.preferredCategory ?? adv.notSpecified} />
            <ReviewRow label={adv.reviewWorkload} value={step1.workload ?? adv.notSpecified} />
            <ReviewRow label={adv.reviewScale} value={step1.deploymentScale ?? adv.notSpecified} />
          </ReviewCard>

          {/* Requirements card */}
          <ReviewCard title={adv.reviewRequirementsCard} onEdit={() => onEdit(2)}>
            <ReviewRow label={adv.reviewThroughput} value={`↓ ${fmtMbps(step2.wanDownMbps)} / ↑ ${fmtMbps(step2.wanUpMbps)}`} />
            <ReviewRow label={adv.reviewLan} value={step2.lanPortCount ? `${step2.lanPortCount} ports` : adv.notSpecified} />
            <ReviewRow label={adv.reviewWifi} value={step2.minWifiGeneration ?? adv.notSpecified} />
            <ReviewRow label={adv.reviewSqm} value={fmtBool(step2.sqmRequired)} />
          </ReviewCard>

          {/* Current hardware card */}
          <ReviewCard title={adv.reviewCurrentHardwareCard} onEdit={() => onEdit(3)}>
            {step3.mode === 'catalog' && step3.catalogModelId ? (
              <ReviewRow label={adv.reviewCurrentDevice} value={step3.catalogModelId} />
            ) : step3.mode === 'custom' && step3.customItem?.model ? (
              <ReviewRow
                label={adv.reviewCurrentDevice}
                value={`${step3.customItem.manufacturer ?? ''} ${step3.customItem.model}`.trim()}
              />
            ) : (
              <ReviewRow label={adv.reviewCurrentDevice} value={adv.notSpecified} />
            )}
            <ReviewRow label={adv.reviewMode} value={step3.mode} />
          </ReviewCard>

          {/* Preferences card */}
          <ReviewCard title={adv.reviewPreferencesCard} onEdit={() => onEdit(4)}>
            <ReviewRow
              label={adv.reviewBudget}
              value={values.targetBudgetUsd ? `$${values.targetBudgetUsd}` : adv.budgetNoLimit}
            />
            <ReviewRow
              label={adv.reviewDiagnostics}
              value={diagnosticFindings.length > 0 ? `${diagnosticFindings.length}` : '0'}
            />
          </ReviewCard>
        </div>
      </section>

      {/* Submit button */}
      <div className="flex justify-end">
        <button
          type="button"
          onClick={onSubmit}
          disabled={isCalculating}
          className={cn(
            'flex items-center gap-2 px-6 py-3 rounded-xl font-heading font-bold text-sm transition-all',
            'bg-nd-forest text-nd-surface hover:bg-nd-forest/90 active:scale-[0.98]',
            'focus-visible:outline-2 focus-visible:outline-nd-forest focus-visible:outline-offset-2',
            'disabled:opacity-50 disabled:cursor-not-allowed'
          )}
          aria-busy={isCalculating}
        >
          {isCalculating && <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />}
          {adv.btnCalculate}
        </button>
      </div>
    </div>
  );
};

/** Reusable review card */
const ReviewCard: FC<{ title: string; onEdit: () => void; children: React.ReactNode }> = ({
  title,
  onEdit,
  children,
}) => {
  const { t } = useI18n();
  return (
    <div className="p-4 rounded-xl bg-nd-surface border border-nd-border space-y-2">
      <div className="flex items-center justify-between gap-2">
        <h5 className="font-heading font-bold text-xs text-nd-text uppercase tracking-wider">{title}</h5>
        <button
          type="button"
          onClick={onEdit}
          className="flex items-center gap-1 text-xs text-nd-teal hover:text-nd-forest transition-colors font-semibold focus-visible:outline-none"
          aria-label={`${t.advisor.btnEditStep} ${title}`}
        >
          <Edit3 className="w-3 h-3" aria-hidden="true" />
          {t.advisor.btnEditStep}
        </button>
      </div>
      <div className="space-y-1">{children}</div>
    </div>
  );
};

/** Reusable review row */
const ReviewRow: FC<{ label: string; value: string }> = ({ label, value }) => (
  <div className="flex items-baseline gap-2 text-xs">
    <span className="text-nd-text-secondary shrink-0">{label}:</span>
    <span className="font-mono text-nd-text font-semibold truncate">{value}</span>
  </div>
);
