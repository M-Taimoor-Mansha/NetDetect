import { useState, type FC } from 'react';
import {
  ArrowLeft,
  RotateCcw,
  ArrowRightLeft,
  ChevronDown,
  ChevronUp,
  Check,
  XCircle,
} from 'lucide-react';
import { useI18n } from '../../../../hooks/useI18n.ts';
import type {
  AdvisorRecommendationResult,
} from '../types.ts';
import type { EquipmentItem } from '../../types/equipment.ts';
import { OutcomeBanner } from './OutcomeBanner.tsx';
import { CandidateCard } from './CandidateCard.tsx';
import { DiagnosticCorroborationPanel } from './DiagnosticCorroborationPanel.tsx';
import { CandidateComparisonModal } from './CandidateComparisonModal.tsx';
import { SpecDrawer } from '../../components/SpecDrawer.tsx';
import { getAdvisorText } from '../advisorI18n.ts';
import { cn } from '../../../../lib/utils.ts';

export interface AdvisorResultsViewProps {
  result: AdvisorRecommendationResult;
  onEditAnswers: () => void;
  onStartOver: () => void;
}

export const AdvisorResultsView: FC<AdvisorResultsViewProps> = ({
  result,
  onEditAnswers,
  onStartOver,
}) => {
  const { t, locale } = useI18n();
  const adv = t.advisor;

  const [selectedForCompare, setSelectedForCompare] = useState<string[]>([]);
  const [isCompareModalOpen, setIsCompareModalOpen] = useState(false);
  const [specDrawerItem, setSpecDrawerItem] = useState<EquipmentItem | null>(null);
  const [showDisqualified, setShowDisqualified] = useState(false);

  const {
    outcome,
    sufficiencyPercentage,
    currentEquipmentEvaluation,
    rankedCandidates,
    topRecommendation,
    unmetRequirements,
    diagnosticCorroborations,
  } = result;

  // Separate candidates into eligible vs disqualified
  const eligibleCandidates = rankedCandidates.filter((c) => c.isEligible);
  const disqualifiedCandidates = rankedCandidates.filter((c) => !c.isEligible);

  // Other eligible candidates (excluding the top recommendation)
  const otherEligible = eligibleCandidates.filter(
    (c) => c.equipment.id !== topRecommendation?.equipment.id
  );

  // Toggle compare selection
  const handleToggleCompare = (id: string) => {
    setSelectedForCompare((prev) => {
      if (prev.includes(id)) {
        return prev.filter((item) => item !== id);
      }
      if (prev.length >= 3) {
        return prev;
      }
      return [...prev, id];
    });
  };

  const selectedCandidateEvaluations = rankedCandidates.filter((c) =>
    selectedForCompare.includes(c.equipment.id)
  );

  return (
    <div className="space-y-8 animate-in fade-in duration-200">
      {/* Top Action Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-nd-border">
        <div className="space-y-1">
          <h3 className="font-heading font-extrabold text-2xl sm:text-3xl text-nd-text">
            {adv.resultsTitle}
          </h3>
          <p className="text-xs sm:text-sm text-nd-text-secondary">
            {adv.resultsSubtitle}
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0 flex-wrap">
          {/* Edit Answers */}
          <button
            type="button"
            onClick={onEditAnswers}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-heading font-bold bg-nd-surface border border-nd-border text-nd-text hover:border-nd-teal/50 hover:text-nd-teal transition-all focus-visible:outline-2 focus-visible:outline-nd-teal"
          >
            <ArrowLeft className="w-3.5 h-3.5 stroke-[2.5]" aria-hidden="true" />
            <span>{adv.btnEditAnswers}</span>
          </button>

          {/* Start Over */}
          <button
            type="button"
            onClick={onStartOver}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-heading font-bold text-nd-text-secondary hover:text-nd-text transition-colors focus-visible:outline-2 focus-visible:outline-nd-teal"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{adv.btnStartNewAssessment}</span>
          </button>
        </div>
      </div>

      {/* Outcome Banner */}
      <OutcomeBanner
        outcome={outcome}
        sufficiencyPercentage={sufficiencyPercentage}
        unmetCount={unmetRequirements.length}
      />

      {/* Diagnostic Evidence Corroboration Panel */}
      {diagnosticCorroborations.length > 0 && (
        <DiagnosticCorroborationPanel corroborations={diagnosticCorroborations} />
      )}

      {/* Current Equipment Evaluation Card (if provided) */}
      {currentEquipmentEvaluation && (
        <section
          aria-labelledby="current-hw-heading"
          className="p-5 sm:p-6 rounded-2xl bg-nd-surface border border-nd-border space-y-4 shadow-2xs"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-nd-border/60">
            <div>
              <span className="text-[11px] font-mono font-bold uppercase text-nd-teal tracking-wider">
                {adv.currentHardwareAnalysisTitle}
              </span>
              <h4 id="current-hw-heading" className="font-heading font-extrabold text-base sm:text-lg text-nd-text">
                {currentEquipmentEvaluation.equipment.manufacturer}{' '}
                {currentEquipmentEvaluation.equipment.model}
              </h4>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-xs font-mono px-2.5 py-1 rounded-full bg-nd-bg-secondary text-nd-text-secondary border border-nd-border font-semibold">
                {currentEquipmentEvaluation.isEligible ? adv.passedLabel : adv.failedLabel}
              </span>
            </div>
          </div>

          {/* Sufficiency Progress Bar */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs font-mono font-bold">
              <span className="text-nd-text-secondary">{adv.sufficiencyScoreLabel}</span>
              <span
                className={cn(
                  sufficiencyPercentage >= 85 ? 'text-nd-teal' : 'text-nd-amber'
                )}
              >
                {sufficiencyPercentage.toFixed(1)}% (Threshold: 85%)
              </span>
            </div>

            <div className="relative w-full h-2.5 bg-nd-border rounded-full overflow-hidden">
              <div
                className={cn(
                  'h-full rounded-full transition-all duration-300',
                  sufficiencyPercentage >= 85 ? 'bg-nd-teal' : 'bg-nd-amber'
                )}
                style={{ width: `${Math.min(100, Math.max(0, sufficiencyPercentage))}%` }}
              />
            </div>
          </div>

          {/* Unmet Requirements List (if any) */}
          {unmetRequirements.length > 0 ? (
            <div className="space-y-2 pt-2">
              <h5 className="font-heading font-bold text-xs text-nd-status-offline uppercase tracking-wider">
                {adv.unmetRequirementsTitle} ({unmetRequirements.length}):
              </h5>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {unmetRequirements.map((unmet) => (
                  <div
                    key={unmet.criterionId}
                    className="p-2.5 rounded-xl bg-nd-status-offline-bg/50 border border-nd-status-offline/30 text-xs space-y-1"
                  >
                    <div className="flex items-center gap-1.5 text-nd-status-offline font-bold">
                      <XCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>{getAdvisorText(unmet.titleKey, locale)}</span>
                    </div>
                    <p className="text-nd-text-secondary text-[11px] leading-snug">
                      {getAdvisorText(unmet.explanationKey, locale)}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <p className="text-xs text-nd-teal font-medium flex items-center gap-1.5">
              <Check className="w-4 h-4 stroke-[2.5]" aria-hidden="true" />
              <span>{adv.noUnmetRequirements}</span>
            </p>
          )}
        </section>
      )}

      {/* Top Recommendation (if exists) */}
      {topRecommendation && (
        <section aria-labelledby="top-rec-heading" className="space-y-3">
          <h4 id="top-rec-heading" className="font-heading font-bold text-sm text-nd-text uppercase tracking-wider">
            {adv.topRecommendationBadge}
          </h4>
          <CandidateCard
            evaluation={topRecommendation}
            isTopRecommendation
            isSelectedForCompare={selectedForCompare.includes(topRecommendation.equipment.id)}
            onToggleCompare={() => handleToggleCompare(topRecommendation.equipment.id)}
            onViewSpecs={() => setSpecDrawerItem(topRecommendation.equipment)}
            canCompareMore={selectedForCompare.length < 3}
          />
        </section>
      )}

      {/* Other Eligible Candidates */}
      {otherEligible.length > 0 && (
        <section aria-labelledby="other-eligible-heading" className="space-y-3">
          <h4 id="other-eligible-heading" className="font-heading font-bold text-sm text-nd-text uppercase tracking-wider">
            {adv.otherEligibleTitle} ({otherEligible.length})
          </h4>
          <div className="space-y-4">
            {otherEligible.map((candidate) => (
              <CandidateCard
                key={candidate.equipment.id}
                evaluation={candidate}
                isSelectedForCompare={selectedForCompare.includes(candidate.equipment.id)}
                onToggleCompare={() => handleToggleCompare(candidate.equipment.id)}
                onViewSpecs={() => setSpecDrawerItem(candidate.equipment)}
                canCompareMore={selectedForCompare.length < 3}
              />
            ))}
          </div>
        </section>
      )}

      {/* Disqualified / Ineligible Candidates Accordion */}
      {disqualifiedCandidates.length > 0 && (
        <section aria-labelledby="disqualified-heading" className="space-y-3 pt-4 border-t border-nd-border">
          <div className="flex items-center justify-between">
            <h4 id="disqualified-heading" className="font-heading font-bold text-sm text-nd-text-secondary uppercase tracking-wider">
              {adv.disqualifiedTitle.replace('{count}', String(disqualifiedCandidates.length))}
            </h4>
            <button
              type="button"
              onClick={() => setShowDisqualified((prev) => !prev)}
              aria-expanded={showDisqualified}
              className="flex items-center gap-1.5 text-xs font-heading font-bold text-nd-teal hover:text-nd-forest transition-colors focus-visible:outline-2 focus-visible:outline-nd-teal rounded px-2 py-1"
            >
              <span>{showDisqualified ? adv.disqualifiedToggleHide : adv.disqualifiedToggleShow}</span>
              {showDisqualified ? (
                <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
              )}
            </button>
          </div>

          {showDisqualified && (
            <div className="space-y-4 animate-in fade-in duration-200">
              {disqualifiedCandidates.map((candidate) => (
                <CandidateCard
                  key={candidate.equipment.id}
                  evaluation={candidate}
                  isSelectedForCompare={selectedForCompare.includes(candidate.equipment.id)}
                  onToggleCompare={() => handleToggleCompare(candidate.equipment.id)}
                  onViewSpecs={() => setSpecDrawerItem(candidate.equipment)}
                  canCompareMore={selectedForCompare.length < 3}
                />
              ))}
            </div>
          )}
        </section>
      )}

      {/* Sticky Bottom Compare Bar if >= 1 candidate selected */}
      {selectedForCompare.length > 0 && (
        <div
          role="region"
          aria-label={adv.compareTrayAria}
          className="fixed bottom-6 left-1/2 -translate-x-1/2 z-40 w-[95%] max-w-2xl p-3 sm:p-4 rounded-2xl bg-nd-forest text-nd-surface shadow-2xl border border-nd-forest/60 flex items-center justify-between gap-3 animate-in slide-in-from-bottom-4 duration-200"
        >
          <div className="flex items-center gap-2 overflow-hidden">
            <ArrowRightLeft className="w-4 h-4 text-nd-teal shrink-0" aria-hidden="true" />
            <span className="text-xs font-heading font-bold truncate">
              {adv.btnCompareSelected.replace('{count}', String(selectedForCompare.length))}
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setSelectedForCompare([])}
              className="text-xs text-nd-surface/70 hover:text-nd-surface transition-colors font-medium px-2 py-1"
            >
              {adv.btnCompareClear}
            </button>

            <button
              type="button"
              disabled={selectedForCompare.length < 2}
              onClick={() => setIsCompareModalOpen(true)}
              className={cn(
                'px-4 py-1.5 rounded-xl font-heading font-bold text-xs transition-all cursor-pointer',
                selectedForCompare.length >= 2
                  ? 'bg-nd-teal text-nd-surface hover:bg-nd-teal/90 active:scale-95'
                  : 'bg-nd-surface/20 text-nd-surface/50 cursor-not-allowed'
              )}
            >
              {adv.compareBtn}
            </button>
          </div>
        </div>
      )}

      {/* Comparison Modal */}
      <CandidateComparisonModal
        isOpen={isCompareModalOpen}
        selectedCandidates={selectedCandidateEvaluations}
        onClose={() => setIsCompareModalOpen(false)}
        onRemoveCandidate={(id) => handleToggleCompare(id)}
      />

      {/* Technical Spec Drawer */}
      <SpecDrawer
        isOpen={specDrawerItem !== null}
        item={specDrawerItem}
        onClose={() => setSpecDrawerItem(null)}
      />
    </div>
  );
};
