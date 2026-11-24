import { type FC } from 'react';
import { CheckCircle2, AlertTriangle, HelpCircle, XCircle, ShieldCheck } from 'lucide-react';
import { useI18n } from '../../../../hooks/useI18n.ts';
import type { AdvisorOutcome } from '../types.ts';
import { cn } from '../../../../lib/utils.ts';

export interface OutcomeBannerProps {
  outcome: AdvisorOutcome;
  sufficiencyPercentage: number;
  unmetCount: number;
}

export const OutcomeBanner: FC<OutcomeBannerProps> = ({
  outcome,
  sufficiencyPercentage,
  unmetCount,
}) => {
  const { t } = useI18n();
  const adv = t.advisor;

  if (outcome === 'no-upgrade-needed') {
    return (
      <section
        role="region"
        aria-label={adv.outcomeSufficientTitle}
        className={cn(
          'p-5 sm:p-6 rounded-2xl border transition-all',
          'bg-nd-forest/5 border-nd-teal/40 text-nd-text'
        )}
      >
        <div className="flex flex-col sm:flex-row items-start gap-4">
          <div className="p-2.5 rounded-xl bg-nd-teal/15 text-nd-teal shrink-0">
            <CheckCircle2 className="w-6 h-6 stroke-[2.2]" aria-hidden="true" />
          </div>

          <div className="space-y-2 flex-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="px-2.5 py-0.5 rounded-full text-xs font-heading font-bold uppercase tracking-wider bg-nd-teal text-nd-surface">
                {adv.outcomeSufficientTitle}
              </span>
              <span className="font-mono text-xs font-semibold px-2 py-0.5 rounded bg-nd-teal/10 text-nd-teal">
                {adv.sufficiencyScoreLabel}: {sufficiencyPercentage.toFixed(1)}%
              </span>
            </div>

            <h3 className="font-heading font-extrabold text-lg sm:text-xl text-nd-text leading-tight">
              {adv.outcomeSufficientTitle}
            </h3>

            <p className="text-sm text-nd-text-secondary leading-relaxed">
              {adv.outcomeSufficientDesc.replace('{percent}', sufficiencyPercentage.toFixed(1))}
            </p>

            <div className="flex items-start gap-2 pt-2 border-t border-nd-border/60 text-xs text-nd-text-tertiary">
              <ShieldCheck className="w-4 h-4 text-nd-teal shrink-0 mt-0.5" aria-hidden="true" />
              <span>{adv.sufficiencyHeuristicNote}</span>
            </div>
          </div>
        </div>
      </section>
    );
  }

  if (outcome === 'upgrade-recommended') {
    return (
      <section
        role="region"
        aria-label={adv.outcomeUpgradeTitle}
        className={cn(
          'p-5 sm:p-6 rounded-2xl border transition-all',
          'bg-nd-amber/5 border-nd-amber/40 text-nd-text'
        )}
      >
        <div className="flex flex-col sm:flex-row items-start gap-4">
          <div className="p-2.5 rounded-xl bg-nd-amber/15 text-nd-amber shrink-0">
            <AlertTriangle className="w-6 h-6 stroke-[2.2]" aria-hidden="true" />
          </div>

          <div className="space-y-2 flex-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="px-2.5 py-0.5 rounded-full text-xs font-heading font-bold uppercase tracking-wider bg-nd-amber text-nd-surface">
                {adv.outcomeUpgradeTitle}
              </span>
              {unmetCount > 0 && (
                <span className="font-mono text-xs font-semibold px-2 py-0.5 rounded bg-nd-status-offline-bg text-nd-status-offline border border-nd-status-offline/30">
                  {unmetCount} {adv.failedLabel}
                </span>
              )}
            </div>

            <h3 className="font-heading font-extrabold text-lg sm:text-xl text-nd-text leading-tight">
              {adv.outcomeUpgradeTitle}
            </h3>

            <p className="text-sm text-nd-text-secondary leading-relaxed">
              {adv.outcomeUpgradeDesc.replace('{unmetCount}', String(unmetCount))}
            </p>

            <div className="flex items-start gap-2 pt-2 border-t border-nd-border/60 text-xs text-nd-text-tertiary">
              <ShieldCheck className="w-4 h-4 text-nd-amber shrink-0 mt-0.5" aria-hidden="true" />
              <span>{adv.sufficiencyHeuristicNote}</span>
            </div>
          </div>
        </div>
      </section>
    );
  }

  if (outcome === 'no-suitable-match') {
    return (
      <section
        role="region"
        aria-label={adv.outcomeNoMatchTitle}
        className={cn(
          'p-5 sm:p-6 rounded-2xl border transition-all',
          'bg-nd-status-offline-bg border-nd-status-offline/30 text-nd-text'
        )}
      >
        <div className="flex flex-col sm:flex-row items-start gap-4">
          <div className="p-2.5 rounded-xl bg-nd-status-offline/15 text-nd-status-offline shrink-0">
            <XCircle className="w-6 h-6 stroke-[2.2]" aria-hidden="true" />
          </div>

          <div className="space-y-2 flex-1 min-w-0">
            <span className="px-2.5 py-0.5 rounded-full text-xs font-heading font-bold uppercase tracking-wider bg-nd-status-offline text-nd-surface">
              {adv.outcomeNoMatchTitle}
            </span>

            <h3 className="font-heading font-extrabold text-lg sm:text-xl text-nd-text leading-tight">
              {adv.outcomeNoMatchTitle}
            </h3>

            <p className="text-sm text-nd-text-secondary leading-relaxed">
              {adv.outcomeNoMatchDesc}
            </p>

            <div className="flex items-start gap-2 pt-2 border-t border-nd-border/60 text-xs text-nd-text-tertiary">
              <ShieldCheck className="w-4 h-4 text-nd-status-offline shrink-0 mt-0.5" aria-hidden="true" />
              <span>{adv.sufficiencyHeuristicNote}</span>
            </div>
          </div>
        </div>
      </section>
    );
  }

  // Insufficient data
  return (
    <section
      role="region"
      aria-label={adv.outcomeInsufficientTitle}
      className={cn(
        'p-5 sm:p-6 rounded-2xl border transition-all',
        'bg-nd-surface border-nd-border text-nd-text'
      )}
    >
      <div className="flex flex-col sm:flex-row items-start gap-4">
        <div className="p-2.5 rounded-xl bg-nd-bg-secondary text-nd-text-secondary shrink-0">
          <HelpCircle className="w-6 h-6 stroke-[2.2]" aria-hidden="true" />
        </div>

        <div className="space-y-2 flex-1 min-w-0">
          <span className="px-2.5 py-0.5 rounded-full text-xs font-heading font-bold uppercase tracking-wider bg-nd-text-secondary text-nd-surface">
            {adv.outcomeInsufficientTitle}
          </span>

          <h3 className="font-heading font-extrabold text-lg sm:text-xl text-nd-text leading-tight">
            {adv.outcomeInsufficientTitle}
          </h3>

          <p className="text-sm text-nd-text-secondary leading-relaxed">
            {adv.outcomeInsufficientDesc}
          </p>
        </div>
      </div>
    </section>
  );
};
