import { type FC } from 'react';
import { Check, ChevronRight } from 'lucide-react';
import { useI18n } from '../../../../hooks/useI18n.ts';
import { cn } from '../../../../lib/utils.ts';

export interface WizardProgressBarProps {
  currentStep: number;
  totalSteps?: number;
  onStepClick?: (step: number) => void;
}

export const WizardProgressBar: FC<WizardProgressBarProps> = ({
  currentStep,
  totalSteps = 4,
  onStepClick,
}) => {
  const { t, dir } = useI18n();
  const adv = t.advisor;
  const isRtl = dir === 'rtl';

  const steps = [
    { number: 1, title: adv.step1Nav },
    { number: 2, title: adv.step2Nav },
    { number: 3, title: adv.step3Nav },
    { number: 4, title: adv.step4Nav },
  ];

  const progressPercentage = Math.round(((currentStep - 1) / (totalSteps - 1)) * 100);

  return (
    <div
      className="w-full space-y-4"
      role="progressbar"
      aria-valuenow={currentStep}
      aria-valuemin={1}
      aria-valuemax={totalSteps}
      aria-label={adv.stepIndicator
        .replace('{current}', String(currentStep))
        .replace('{total}', String(totalSteps))}
    >
      {/* Visual Progress Track */}
      <div className="relative w-full h-1.5 bg-nd-border rounded-full overflow-hidden">
        <div
          className="h-full bg-nd-teal transition-all duration-300 ease-out rounded-full"
          style={{ width: `${progressPercentage}%` }}
        />
      </div>

      {/* Step Pills & Labels */}
      <nav aria-label="Advisor Wizard Steps" className="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-3">
        {steps.map((step) => {
          const isCompleted = step.number < currentStep;
          const isCurrent = step.number === currentStep;
          const isClickable = isCompleted && onStepClick;

          return (
            <button
              key={step.number}
              type="button"
              disabled={!isClickable}
              onClick={() => isClickable && onStepClick(step.number)}
              aria-current={isCurrent ? 'step' : undefined}
              className={cn(
                'flex items-center gap-2.5 p-2.5 rounded-lg border text-start transition-all',
                isCurrent && 'bg-nd-surface border-nd-teal shadow-xs ring-1 ring-nd-teal/30',
                isCompleted && 'bg-nd-surface/60 border-nd-border text-nd-text hover:border-nd-teal/40 cursor-pointer',
                !isCurrent && !isCompleted && 'bg-transparent border-nd-border/60 text-nd-text-tertiary cursor-not-allowed opacity-75'
              )}
            >
              {/* Badge Icon */}
              <div
                className={cn(
                  'w-6 h-6 rounded-full flex items-center justify-center text-xs font-mono font-bold shrink-0 transition-colors',
                  isCompleted && 'bg-nd-teal text-nd-surface',
                  isCurrent && 'bg-nd-forest text-nd-surface ring-2 ring-nd-forest/20',
                  !isCurrent && !isCompleted && 'bg-nd-bg-secondary text-nd-text-tertiary border border-nd-border'
                )}
              >
                {isCompleted ? (
                  <Check className="w-3.5 h-3.5 stroke-[2.5]" aria-hidden="true" />
                ) : (
                  step.number
                )}
              </div>

              {/* Title & Status */}
              <div className="min-w-0 flex-1">
                <p className="text-[10px] font-mono uppercase text-nd-text-tertiary tracking-wider truncate">
                  {adv.stepIndicator
                    .replace('{current}', String(step.number))
                    .replace('{total}', String(totalSteps))}
                </p>
                <p
                  className={cn(
                    'text-xs font-heading font-semibold truncate',
                    isCurrent ? 'text-nd-teal' : isCompleted ? 'text-nd-text' : 'text-nd-text-tertiary'
                  )}
                >
                  {step.title}
                </p>
              </div>

              {/* RTL safe Chevron for desktop */}
              {step.number < totalSteps && (
                <ChevronRight
                  className={cn(
                    'w-3.5 h-3.5 text-nd-text-tertiary hidden lg:block shrink-0',
                    isRtl && 'rotate-180'
                  )}
                  aria-hidden="true"
                />
              )}
            </button>
          );
        })}
      </nav>
    </div>
  );
};
