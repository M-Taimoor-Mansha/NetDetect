import { useState, type FC } from 'react';
import { useI18n } from '../../../../hooks/useI18n.ts';
import { WizardProgressBar } from './WizardProgressBar.tsx';
import { Step1NetworkSetup, type Step1Values } from './Step1NetworkSetup.tsx';
import { Step2Requirements, type Step2Values } from './Step2Requirements.tsx';
import { Step3CurrentEquipment, type Step3Values } from './Step3CurrentEquipment.tsx';
import { Step4PreferencesAndDiagnostics, type Step4Values } from './Step4PreferencesAndDiagnostics.tsx';
import { AdvisorResultsView } from './AdvisorResultsView.tsx';
import { generateEquipmentRecommendations, type RecommendationEngineInput } from '../recommendationEngine.ts';
import type { DiagnosticAdvisorInput, AdvisorRecommendationResult } from '../types.ts';
import { cn } from '../../../../lib/utils.ts';

export interface AdvisorWizardProps {
  diagnosticFindings?: DiagnosticAdvisorInput[];
  onComplete: (result: AdvisorRecommendationResult, input: RecommendationEngineInput) => void;
}

const DEFAULT_STEP1: Step1Values = {};
const DEFAULT_STEP2: Step2Values = {};
const DEFAULT_STEP3: Step3Values = { mode: 'unknown' };
const DEFAULT_STEP4: Step4Values = {};

export const AdvisorWizard: FC<AdvisorWizardProps> = ({
  diagnosticFindings = [],
  onComplete,
}) => {
  const { t } = useI18n();
  const adv = t.advisor;

  const [step, setStep] = useState(1);
  const [view, setView] = useState<'wizard' | 'results'>('wizard');
  const [recommendationResult, setRecommendationResult] = useState<AdvisorRecommendationResult | null>(null);
  const [step1, setStep1] = useState<Step1Values>(DEFAULT_STEP1);
  const [step2, setStep2] = useState<Step2Values>(DEFAULT_STEP2);
  const [step3, setStep3] = useState<Step3Values>(DEFAULT_STEP3);
  const [step4, setStep4] = useState<Step4Values>(DEFAULT_STEP4);
  const [validationError, setValidationError] = useState('');
  const [isCalculating, setIsCalculating] = useState(false);

  const totalSteps = 4;

  /** Advance to the next step, with per-step validation */
  const goNext = () => {
    setValidationError('');

    if (step === 1) {
      if (!step1.preferredCategory) {
        setValidationError(adv.validationErrorRequired);
        return;
      }
    }

    if (step === 2) {
      const wanDown = step2.wanDownMbps;
      if (wanDown !== undefined && wanDown < 10) {
        setValidationError(adv.validationErrorWan);
        return;
      }
    }

    if (step < totalSteps) {
      setStep((s) => s + 1);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const goBack = () => {
    setValidationError('');
    if (step > 1) {
      setStep((s) => s - 1);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const goToStep = (s: number) => {
    if (s >= 1 && s < step) {
      setValidationError('');
      setStep(s);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleSubmit = () => {
    setValidationError('');
    setIsCalculating(true);

    // Build the recommendation engine input from wizard state
    const input: RecommendationEngineInput = {
      requirements: {
        preferredCategory: step1.preferredCategory,
        wanThroughputDownMbps: step2.wanDownMbps,
        wanThroughputUpMbps: step2.wanUpMbps,
        minLanPortCount: step2.lanPortCount,
        minLanPortSpeedMbps: step2.lanPortSpeedMbps,
        minWifiGeneration: step2.minWifiGeneration,
        requiredBands: step2.requiredBands,
        sqmRequired: step2.sqmRequired,
        sqmTargetThroughputMbps: step2.sqmTargetMbps,
        ipv6Required: step2.ipv6Required,
        vlanRequired: step2.vlanRequired,
        wireguardRequired: step2.wireguardRequired,
        openwrtRequired: step2.openwrtRequired,
        openwrtMinTier: step2.openwrtMinTier,
        targetBudgetUsd: step4.targetBudgetUsd,
        hardConstraints: step2.hardConstraints,
      },
      currentEquipment:
        step3.mode === 'unknown'
          ? undefined
          : {
              catalogModelId:
                step3.mode === 'catalog' ? step3.catalogModelId : undefined,
              customItem:
                step3.mode === 'custom'
                  ? {
                      manufacturer: step3.customItem?.manufacturer,
                      model: step3.customItem?.model,
                      wanPortSpeedMbps: step3.customItem?.wanPortSpeedMbps,
                      lanPortSpeedMbps: step3.customItem?.lanPortSpeedMbps,
                      wifiGeneration: step3.customItem?.wifiGeneration,
                      sqmCapable: step3.customItem?.sqmCapable,
                    }
                  : undefined,
            },
      diagnosticFindings: diagnosticFindings.length > 0 ? diagnosticFindings : undefined,
    };

    // generateEquipmentRecommendations is a pure sync function — no await needed
    try {
      const result = generateEquipmentRecommendations(input);
      setRecommendationResult(result);
      setView('results');
      onComplete?.(result, input);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } finally {
      setIsCalculating(false);
    }
  };

  const handleReset = () => {
    setStep(1);
    setStep1(DEFAULT_STEP1);
    setStep2(DEFAULT_STEP2);
    setStep3(DEFAULT_STEP3);
    setStep4(DEFAULT_STEP4);
    setValidationError('');
    setIsCalculating(false);
    setRecommendationResult(null);
    setView('wizard');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  if (view === 'results' && recommendationResult) {
    return (
      <AdvisorResultsView
        result={recommendationResult}
        onEditAnswers={() => {
          setStep(1);
          setView('wizard');
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onStartOver={handleReset}
      />
    );
  }

  return (
    <div className="space-y-6">
      {/* Wizard header */}
      <div className="space-y-1">
        <h3 className="font-heading font-extrabold text-2xl sm:text-3xl text-nd-text">
          {adv.wizardTitle}
        </h3>
        <p className="text-sm text-nd-text-secondary">{adv.wizardSubtitle}</p>
      </div>

      {/* Progress bar */}
      <WizardProgressBar
        currentStep={step}
        totalSteps={totalSteps}
        onStepClick={goToStep}
      />

      {/* Step content area */}
      <div className="min-h-[400px]">
        {step === 1 && (
          <Step1NetworkSetup
            values={step1}
            onChange={(u) => { setStep1((p) => ({ ...p, ...u })); setValidationError(''); }}
            error={validationError}
          />
        )}
        {step === 2 && (
          <Step2Requirements
            values={step2}
            onChange={(u) => { setStep2((p) => ({ ...p, ...u })); setValidationError(''); }}
            category={step1.preferredCategory}
            error={validationError}
          />
        )}
        {step === 3 && (
          <Step3CurrentEquipment
            values={step3}
            onChange={(u) => { setStep3((p) => ({ ...p, ...u })); setValidationError(''); }}
          />
        )}
        {step === 4 && (
          <Step4PreferencesAndDiagnostics
            values={step4}
            onChange={(u) => { setStep4((p) => ({ ...p, ...u })); setValidationError(''); }}
            allValues={{ step1, step2, step3, step4 }}
            diagnosticFindings={diagnosticFindings}
            onEdit={goToStep}
            onSubmit={handleSubmit}
            isCalculating={isCalculating}
          />
        )}
      </div>

      {/* Navigation footer */}
      <div className="flex items-center justify-between gap-4 pt-2 border-t border-nd-border">
        <div className="flex items-center gap-3">
          {step > 1 && (
            <button
              type="button"
              onClick={goBack}
              disabled={isCalculating}
              className={cn(
                'px-4 py-2 rounded-lg text-sm font-heading font-semibold transition-all',
                'bg-nd-surface border border-nd-border text-nd-text-secondary hover:text-nd-text hover:border-nd-teal/40',
                'focus-visible:outline-2 focus-visible:outline-nd-teal focus-visible:outline-offset-1',
                'disabled:opacity-50 disabled:cursor-not-allowed'
              )}
            >
              {adv.btnBack}
            </button>
          )}

          {/* Reset button */}
          <button
            type="button"
            onClick={handleReset}
            disabled={isCalculating}
            className={cn(
              'px-4 py-2 rounded-lg text-sm font-heading font-semibold transition-all',
              'text-nd-text-tertiary hover:text-nd-text-secondary',
              'focus-visible:outline-2 focus-visible:outline-nd-teal focus-visible:outline-offset-1',
              'disabled:opacity-50 disabled:cursor-not-allowed'
            )}
          >
            {adv.btnReset}
          </button>
        </div>

        <div className="flex-1" />

        {/* Next button (not shown on step 4 — Step4 has its own submit) */}
        {step < 4 && (
          <button
            type="button"
            onClick={goNext}
            disabled={isCalculating}
            className={cn(
              'px-6 py-2.5 rounded-xl font-heading font-bold text-sm transition-all',
              'bg-nd-forest text-nd-surface hover:bg-nd-forest/90 active:scale-[0.98]',
              'focus-visible:outline-2 focus-visible:outline-nd-forest focus-visible:outline-offset-2',
              'disabled:opacity-50 disabled:cursor-not-allowed'
            )}
          >
            {adv.btnNext}
          </button>
        )}
      </div>
    </div>
  );
};
