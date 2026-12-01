import { useState, type FC } from 'react';
import {
  ChevronDown,
  ChevronUp,
  ShieldCheck,
  HelpCircle,
  XCircle,
  Check,
  Cpu,
  Wifi,
  Server,
  Layers,
  ExternalLink,
} from 'lucide-react';
import { useI18n } from '../../../../hooks/useI18n.ts';
import type { CandidateEvaluation, RequirementEvaluation } from '../types.ts';
import { getAdvisorText } from '../advisorI18n.ts';
import { cn } from '../../../../lib/utils.ts';

export interface CandidateCardProps {
  evaluation: CandidateEvaluation;
  isTopRecommendation?: boolean;
  isSelectedForCompare?: boolean;
  onToggleCompare?: () => void;
  onViewSpecs?: () => void;
  canCompareMore?: boolean;
}

export const CandidateCard: FC<CandidateCardProps> = ({
  evaluation,
  isTopRecommendation = false,
  isSelectedForCompare = false,
  onToggleCompare,
  onViewSpecs,
  canCompareMore = true,
}) => {
  const { t, locale } = useI18n();
  const adv = t.advisor;

  const [isExpanded, setIsExpanded] = useState(isTopRecommendation);

  const {
    equipment,
    isEligible,
    overallScore,
    confidence,
    hardRequirementsPassed,
    hardRequirementsTotal,
    requirementsBreakdown,
    satisfiedRequirementsCount,
  } = evaluation;

  // Format WAN summary
  const wanSummary = equipment.interfaces.wanPorts
    .map((p) => (p.speedMbps >= 1000 ? `${p.speedMbps / 1000}G` : `${p.speedMbps}M`))
    .join(' / ');

  // Format LAN summary
  const totalLanPorts = equipment.interfaces.lanPorts.reduce((acc, p) => acc + p.count, 0);
  const maxLanSpeed = Math.max(0, ...equipment.interfaces.lanPorts.map((p) => p.speedMbps));
  const lanSummary = `${totalLanPorts} ports (${maxLanSpeed >= 1000 ? `${maxLanSpeed / 1000}G` : `${maxLanSpeed}M`})`;

  // Confidence text
  const confidenceLabels = {
    high: adv.confidenceHigh,
    medium: adv.confidenceMedium,
    low: adv.confidenceLow,
  };

  // Helper for status badge in breakdown table
  const renderStatusBadge = (status: RequirementEvaluation['status']) => {
    switch (status) {
      case 'verified-match':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-nd-teal/15 text-nd-teal">
            <Check className="w-3 h-3 stroke-[2.5]" aria-hidden="true" />
            {adv.statusVerifiedMatch}
          </span>
        );
      case 'verified-mismatch':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-nd-status-offline-bg text-nd-status-offline border border-nd-status-offline/30">
            <XCircle className="w-3 h-3" aria-hidden="true" />
            {adv.statusVerifiedMismatch}
          </span>
        );
      case 'unknown':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-nd-bg-secondary text-nd-text-secondary border border-nd-border">
            <HelpCircle className="w-3 h-3 text-nd-text-tertiary" aria-hidden="true" />
            {adv.statusUnknown}
          </span>
        );
      case 'not-applicable':
        return (
          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-nd-surface text-nd-text-tertiary border border-nd-border">
            {adv.statusNotApplicable}
          </span>
        );
    }
  };

  return (
    <article
      aria-label={`${equipment.manufacturer} ${equipment.model}`}
      className={cn(
        'rounded-2xl border transition-all duration-200 overflow-hidden bg-nd-surface',
        isTopRecommendation
          ? 'border-nd-teal shadow-xs ring-1 ring-nd-teal/40'
          : isEligible
          ? 'border-nd-border hover:border-nd-teal/50'
          : 'border-nd-border/60 opacity-90'
      )}
    >
      {/* Top recommendation banner strip if applicable */}
      {isTopRecommendation && (
        <div className="bg-nd-teal px-4 py-1.5 flex items-center justify-between text-nd-surface text-xs font-heading font-bold uppercase tracking-wider">
          <span className="flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4" aria-hidden="true" />
            {adv.topRecommendationBadge}
          </span>
          <span className="font-mono text-xs font-semibold lowercase">
            {adv.satisfiedRequirementsCount.replace('{count}', String(satisfiedRequirementsCount))}
          </span>
        </div>
      )}

      {/* Main Card Body */}
      <div className="p-4 sm:p-6 space-y-4">
        {/* Device Header */}
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-mono font-bold uppercase text-nd-teal tracking-wider">
                {equipment.manufacturer}
              </span>
              <span className="text-xs font-medium px-2 py-0.5 rounded bg-nd-bg-secondary text-nd-text-secondary capitalize">
                {equipment.category.replace('-', ' ')}
              </span>
              {isEligible ? (
                <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-nd-teal/15 text-nd-teal">
                  {adv.eligibleMatchBadge}
                </span>
              ) : (
                <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-nd-status-offline-bg text-nd-status-offline border border-nd-status-offline/30">
                  {adv.disqualifiedBadge}
                </span>
              )}
            </div>

            <h4 className="font-heading font-extrabold text-lg sm:text-xl text-nd-text">
              {equipment.model}
            </h4>

            {equipment.description && (
              <p className="text-xs text-nd-text-secondary line-clamp-2 max-w-2xl">
                {equipment.description}
              </p>
            )}
          </div>

          {/* Match Score & Confidence Badges */}
          <div className="flex sm:flex-col items-end gap-1.5 shrink-0">
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-nd-forest text-nd-surface">
              <span className="text-xs font-heading font-medium text-nd-surface/80">{adv.matchScoreLabel}:</span>
              <span className="font-mono font-extrabold text-base">{overallScore}</span>
              <span className="text-xs text-nd-surface/70">/100</span>
            </div>

            <div className="flex items-center gap-2 text-[11px] font-mono text-nd-text-secondary">
              <span>{adv.confidenceLabel}:</span>
              <span
                className={cn(
                  'font-semibold capitalize',
                  confidence === 'high' ? 'text-nd-teal' : confidence === 'medium' ? 'text-nd-amber' : 'text-nd-text-tertiary'
                )}
              >
                {confidenceLabels[confidence]}
              </span>
            </div>
          </div>
        </div>

        {/* Quick Spec Highlights Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t border-nd-border/60">
          <div className="p-2.5 rounded-xl bg-nd-bg-secondary/50 border border-nd-border/50">
            <div className="flex items-center gap-1.5 text-[11px] font-mono text-nd-text-tertiary">
              <Server className="w-3.5 h-3.5" aria-hidden="true" />
              <span>WAN</span>
            </div>
            <p className="font-mono text-xs font-bold text-nd-text mt-0.5 truncate">{wanSummary || 'None'}</p>
          </div>

          <div className="p-2.5 rounded-xl bg-nd-bg-secondary/50 border border-nd-border/50">
            <div className="flex items-center gap-1.5 text-[11px] font-mono text-nd-text-tertiary">
              <Layers className="w-3.5 h-3.5" aria-hidden="true" />
              <span>LAN</span>
            </div>
            <p className="font-mono text-xs font-bold text-nd-text mt-0.5 truncate">{lanSummary}</p>
          </div>

          <div className="p-2.5 rounded-xl bg-nd-bg-secondary/50 border border-nd-border/50">
            <div className="flex items-center gap-1.5 text-[11px] font-mono text-nd-text-tertiary">
              <Wifi className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{adv.wifiLabel}</span>
            </div>
            <p className="font-mono text-xs font-bold text-nd-text mt-0.5 truncate capitalize">
              {equipment.wireless.generation !== 'none' ? equipment.wireless.generation : adv.wiredOnlyLabel}
            </p>
          </div>

          <div className="p-2.5 rounded-xl bg-nd-bg-secondary/50 border border-nd-border/50">
            <div className="flex items-center gap-1.5 text-[11px] font-mono text-nd-text-tertiary">
              <Cpu className="w-3.5 h-3.5" aria-hidden="true" />
              <span>SQM</span>
            </div>
            <p className="font-mono text-xs font-bold text-nd-text mt-0.5 truncate">
              {equipment.software.sqmSupport.capable === true ? adv.supportedLabel : adv.unsupportedLabel}
            </p>
          </div>
        </div>

        {/* Card Actions & Breakdown Accordion Toggle */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-nd-border/60">
          <div className="flex items-center gap-3">
            {/* Compare Checkbox */}
            {onToggleCompare && (
              <label
                className={cn(
                  'flex items-center gap-2 text-xs font-heading font-semibold transition-colors cursor-pointer select-none',
                  isSelectedForCompare ? 'text-nd-teal' : 'text-nd-text-secondary hover:text-nd-text',
                  !isSelectedForCompare && !canCompareMore && 'opacity-50 cursor-not-allowed'
                )}
                title={!isSelectedForCompare && !canCompareMore ? adv.compareMaxLimit : undefined}
              >
                <input
                  type="checkbox"
                  checked={isSelectedForCompare}
                  disabled={!isSelectedForCompare && !canCompareMore}
                  onChange={onToggleCompare}
                  className="w-4 h-4 rounded border-nd-border accent-nd-forest cursor-pointer disabled:cursor-not-allowed"
                />
                <span>{adv.compareCheckboxLabel}</span>
              </label>
            )}

            {/* View Full Specs Modal Button */}
            {onViewSpecs && (
              <button
                type="button"
                onClick={onViewSpecs}
                className="flex items-center gap-1 text-xs font-heading font-semibold text-nd-text-secondary hover:text-nd-forest transition-colors focus-visible:outline-2 focus-visible:outline-nd-teal rounded px-1.5 py-0.5"
              >
                <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{adv.viewSpecsBtn}</span>
              </button>
            )}
          </div>

          {/* Expand Requirements Breakdown */}
          <button
            type="button"
            onClick={() => setIsExpanded((prev) => !prev)}
            aria-expanded={isExpanded}
            className="flex items-center gap-1.5 text-xs font-heading font-bold text-nd-teal hover:text-nd-forest transition-colors focus-visible:outline-2 focus-visible:outline-nd-teal rounded px-2 py-1"
          >
            <span>{isExpanded ? adv.hideBreakdownBtn : adv.viewBreakdownBtn}</span>
            {isExpanded ? (
              <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
            )}
          </button>
        </div>

        {/* Expandable Technical Requirements Breakdown */}
        {isExpanded && (
          <div className="pt-3 border-t border-nd-border space-y-3 animate-in fade-in duration-200">
            <div className="flex items-center justify-between text-xs">
              <span className="font-heading font-bold text-nd-text">{adv.requirementsPassedLabel}:</span>
              <span className="font-mono font-semibold text-nd-teal">
                {hardRequirementsPassed} / {hardRequirementsTotal}
              </span>
            </div>

            <div className="overflow-x-auto rounded-xl border border-nd-border">
              <table className="w-full text-start text-xs border-collapse">
                <thead className="bg-nd-bg-secondary text-nd-text-secondary font-mono text-[11px] uppercase tracking-wider border-b border-nd-border">
                  <tr>
                    <th scope="col" className="p-2.5 font-semibold">{adv.thCriterion}</th>
                    <th scope="col" className="p-2.5 font-semibold">{adv.thRequired}</th>
                    <th scope="col" className="p-2.5 font-semibold">{adv.thActual}</th>
                    <th scope="col" className="p-2.5 font-semibold">{adv.thStatus}</th>
                    <th scope="col" className="p-2.5 font-semibold hidden md:table-cell">{adv.thExplanation}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-nd-border/60 font-sans">
                  {requirementsBreakdown.map((item) => (
                    <tr
                      key={item.criterionId}
                      className={cn(
                        'transition-colors',
                        item.status === 'verified-mismatch' && item.isHardConstraint
                          ? 'bg-nd-status-offline-bg/30'
                          : 'hover:bg-nd-bg-secondary/30'
                      )}
                    >
                      <td className="p-2.5 font-medium text-nd-text">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span>{getAdvisorText(item.titleKey, locale)}</span>
                          {item.isHardConstraint ? (
                            <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-nd-amber/15 text-nd-amber font-bold">
                              {adv.hardConstraintTag}
                            </span>
                          ) : (
                            <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-nd-bg-secondary text-nd-text-tertiary">
                              {adv.softPreferenceTag}
                            </span>
                          )}
                        </div>
                      </td>

                      <td className="p-2.5 font-mono text-nd-text-secondary whitespace-nowrap">
                        {item.requiredValueFormatted}
                      </td>

                      <td className="p-2.5 font-mono text-nd-text whitespace-nowrap font-semibold">
                        {item.actualValueFormatted}
                      </td>

                      <td className="p-2.5 whitespace-nowrap">
                        {renderStatusBadge(item.status)}
                      </td>

                      <td className="p-2.5 text-xs text-nd-text-secondary hidden md:table-cell leading-snug">
                        {getAdvisorText(item.explanationKey, locale)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </article>
  );
};
