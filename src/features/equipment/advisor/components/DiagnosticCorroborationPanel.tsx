import { type FC } from 'react';
import { Activity, ShieldAlert } from 'lucide-react';
import { useI18n } from '../../../../hooks/useI18n.ts';
import type { DiagnosticRecommendationCorroboration } from '../types.ts';
import { getAdvisorText } from '../advisorI18n.ts';

export interface DiagnosticCorroborationPanelProps {
  corroborations: DiagnosticRecommendationCorroboration[];
}

export const DiagnosticCorroborationPanel: FC<DiagnosticCorroborationPanelProps> = ({
  corroborations,
}) => {
  const { t, locale } = useI18n();
  const adv = t.advisor;

  if (corroborations.length === 0) return null;

  return (
    <section
      aria-labelledby="corroboration-heading"
      className="p-5 rounded-2xl bg-nd-surface border border-nd-border space-y-4 shadow-2xs"
    >
      <div className="flex items-center gap-2.5">
        <Activity className="w-5 h-5 text-nd-teal shrink-0" aria-hidden="true" />
        <h4 id="corroboration-heading" className="font-heading font-bold text-base text-nd-text">
          {adv.corroborationTitle}
        </h4>
      </div>

      <p className="text-xs text-nd-text-secondary leading-relaxed">
        {adv.corroborationDesc}
      </p>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {corroborations.map((c, idx) => (
          <div
            key={`${c.profileId}-${idx}`}
            className="p-3.5 rounded-xl bg-nd-bg-secondary/70 border border-nd-border/80 space-y-1.5"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[11px] font-bold text-nd-teal uppercase tracking-wider">
                {c.profileId}
              </span>
              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-nd-teal/10 text-nd-teal">
                {c.verdict}
              </span>
            </div>

            <p className="text-xs font-semibold text-nd-text">
              {getAdvisorText(c.technicalFindingKey, locale)}
            </p>

            <p className="text-xs text-nd-text-secondary">
              {getAdvisorText(c.inferredRequirementKey, locale)}
            </p>
          </div>
        ))}
      </div>

      {/* Honest technical caveat */}
      <div className="flex items-start gap-2.5 p-3 rounded-xl bg-nd-amber/10 border border-nd-amber/20 text-xs text-nd-text">
        <ShieldAlert className="w-4 h-4 text-nd-amber shrink-0 mt-0.5" aria-hidden="true" />
        <div className="space-y-0.5">
          <p className="font-bold text-nd-amber">{adv.corroborationCaveatTitle}</p>
          <p className="text-nd-text-secondary leading-relaxed">{adv.corroborationCaveatDesc}</p>
        </div>
      </div>
    </section>
  );
};
