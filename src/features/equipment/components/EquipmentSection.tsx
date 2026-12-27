import { useState, useMemo, lazy, Suspense, type FC } from 'react';
import { ShieldCheck, Database, Sparkles, Network, Loader2 } from 'lucide-react';
import { EquipmentCatalogGrid } from './EquipmentCatalogGrid.tsx';
import { ConfigInspectionView } from './ConfigInspectionView.tsx';
import { SpecDrawer } from './SpecDrawer.tsx';
import { EquipmentCompareTray } from './EquipmentCompareTray.tsx';
import { EquipmentCompareModal } from './EquipmentCompareModal.tsx';
import type { EquipmentItem } from '../types/equipment.ts';
import type { DiagnosticAdvisorInput } from '../advisor/types.ts';
import type { FullDiagnosticReport } from '../../diagnostics/types/dashboard.ts';
import { normalizeSourceTelemetry } from '../../troubleshooting/engine/sourceNormalizer.ts';
import { extractDiagnosticEvidence } from '../../troubleshooting/engine/evidenceExtractor.ts';
import { DeterministicDecisionEngine } from '../../troubleshooting/engine/decisionEngine.ts';
import { ALL_TROUBLESHOOTING_PROFILES } from '../../troubleshooting/rules/profileDefinitions.ts';
import { useI18n } from '../../../hooks/useI18n.ts';

// Dynamic lazy imports for heavy sub-features
const AdvisorWizard = lazy(() =>
  import('../advisor/components/AdvisorWizard.tsx').then((m) => ({ default: m.AdvisorWizard })),
);
const TopologySection = lazy(() =>
  import('../../topology/components/TopologySection.tsx').then((m) => ({ default: m.TopologySection })),
);

const advisorDecisionEngine = new DeterministicDecisionEngine();

export interface EquipmentSectionProps {
  report?: FullDiagnosticReport | null;
}

export const EquipmentSection: FC<EquipmentSectionProps> = ({ report = null }) => {
  const { t } = useI18n();
  const eq = t.equipment;

  const diagnosticFindings = useMemo<DiagnosticAdvisorInput[]>(() => {
    if (!report) return [];
    const telemetry = normalizeSourceTelemetry(report);
    const evidenceSet = extractDiagnosticEvidence(telemetry);
    return ALL_TROUBLESHOOTING_PROFILES
      .map((rule) => advisorDecisionEngine.evaluateProfile(rule, evidenceSet))
      .filter((r) => r.isActionable)
      .map((r) => ({
        profileId: r.profileId,
        verdict: r.verdict,
        isActionable: r.isActionable,
      }));
  }, [report]);

  const [activeTab, setActiveTab] = useState<'catalog' | 'inspector' | 'advisor' | 'topology'>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('view') === 'homelab' || window.location.hash === '#homelab-studio') {
        return 'topology';
      }
    }
    return 'catalog';
  });
  const [selectedForCompare, setSelectedForCompare] = useState<EquipmentItem[]>([]);
  const [specDrawerItem, setSpecDrawerItem] = useState<EquipmentItem | null>(null);
  const [isCompareModalOpen, setIsCompareModalOpen] = useState(false);

  // Toggle item in comparison list (max 3 items)
  const handleToggleCompare = (item: EquipmentItem) => {
    setSelectedForCompare((prev) => {
      const exists = prev.some((i) => i.id === item.id);
      if (exists) {
        return prev.filter((i) => i.id !== item.id);
      }
      if (prev.length >= 3) {
        return prev; // Max 3 reached
      }
      return [...prev, item];
    });
  };

  const handleRemoveCompareItem = (id: string) => {
    setSelectedForCompare((prev) => prev.filter((i) => i.id !== id));
  };

  const handleClearCompare = () => {
    setSelectedForCompare([]);
  };

  return (
    <section id="equipment" className="py-12 md:py-16 border-b border-nd-border bg-nd-bg">
      <div className="max-w-[1240px] mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        {/* Section Header */}
        <div className="max-w-3xl space-y-2">
          <h2 className="font-heading font-bold text-2xl sm:text-3xl text-nd-text tracking-tight">
            {eq.sectionTitle}
          </h2>
          <p className="text-sm sm:text-base text-nd-text-secondary leading-relaxed">
            {eq.sectionSubtitle}
          </p>
        </div>

        {/* Primary View Switcher: Catalog vs Config Inspector vs Advisor vs Topology */}
        <div className="flex items-center gap-1 border-b border-nd-border overflow-x-auto">
          <button
            type="button"
            onClick={() => setActiveTab('catalog')}
            className={`px-4 py-2.5 text-xs sm:text-sm font-medium border-b-2 transition-colors cursor-pointer flex items-center gap-2 whitespace-nowrap ${
              activeTab === 'catalog'
                ? 'border-nd-forest text-nd-text'
                : 'border-transparent text-nd-text-secondary hover:text-nd-text hover:border-nd-border'
            }`}
          >
            <Database className="w-4 h-4 shrink-0 text-nd-text-tertiary" />
            <span>{eq.tabCatalog}</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('inspector')}
            className={`px-4 py-2.5 text-xs sm:text-sm font-medium border-b-2 transition-colors cursor-pointer flex items-center gap-2 whitespace-nowrap ${
              activeTab === 'inspector'
                ? 'border-nd-forest text-nd-text'
                : 'border-transparent text-nd-text-secondary hover:text-nd-text hover:border-nd-border'
            }`}
          >
            <ShieldCheck className="w-4 h-4 shrink-0 text-nd-text-tertiary" />
            <span>{eq.tabInspector}</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('advisor')}
            className={`px-4 py-2.5 text-xs sm:text-sm font-medium border-b-2 transition-colors cursor-pointer flex items-center gap-2 whitespace-nowrap ${
              activeTab === 'advisor'
                ? 'border-nd-forest text-nd-text'
                : 'border-transparent text-nd-text-secondary hover:text-nd-text hover:border-nd-border'
            }`}
          >
            <Sparkles className="w-4 h-4 shrink-0 text-nd-text-tertiary" />
            <span>{eq.tabAdvisor}</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('topology')}
            className={`px-4 py-2.5 text-xs sm:text-sm font-medium border-b-2 transition-colors cursor-pointer flex items-center gap-2 whitespace-nowrap ${
              activeTab === 'topology'
                ? 'border-nd-forest text-nd-text'
                : 'border-transparent text-nd-text-secondary hover:text-nd-text hover:border-nd-border'
            }`}
          >
            <Network className="w-4 h-4 shrink-0 text-nd-text-tertiary" />
            <span>{eq.tabTopology}</span>
          </button>
        </div>

        {/* Tab 1: Equipment Catalog & Comparison Grid */}
        {activeTab === 'catalog' && (
          <EquipmentCatalogGrid
            selectedForCompare={selectedForCompare}
            onToggleCompare={handleToggleCompare}
            onViewSpecs={(item) => setSpecDrawerItem(item)}
          />
        )}

        {/* Tab 2: Private Config Inspector */}
        {activeTab === 'inspector' && <ConfigInspectionView />}

        {/* Tab 3: Smart Equipment Advisor */}
        {activeTab === 'advisor' && (
          <Suspense
            fallback={
              <div className="py-16 text-center text-nd-text-secondary flex items-center justify-center gap-2">
                <Loader2 className="w-5 h-5 animate-spin text-nd-forest" />
                <span>{eq.loadingAdvisor}</span>
              </div>
            }
          >
            <AdvisorWizard
              diagnosticFindings={diagnosticFindings}
              onComplete={() => {
                // Results rendered inline by AdvisorWizard
              }}
            />
          </Suspense>
        )}

        {/* Tab 4: Assisted Network Topology & Device Modeler */}
        {activeTab === 'topology' && (
          <Suspense
            fallback={
              <div className="py-16 text-center text-nd-text-secondary flex items-center justify-center gap-2">
                <Loader2 className="w-5 h-5 animate-spin text-nd-forest" />
                <span>{eq.loadingTopology}</span>
              </div>
            }
          >
            <TopologySection />
          </Suspense>
        )}

        {/* Floating Compare Tray (Sticky Bottom) */}
        <EquipmentCompareTray
          selectedItems={selectedForCompare}
          onRemoveItem={handleRemoveCompareItem}
          onClearAll={handleClearCompare}
          onOpenCompareModal={() => setIsCompareModalOpen(true)}
        />

        {/* Slide-out Spec Drawer */}
        <SpecDrawer
          isOpen={specDrawerItem !== null}
          item={specDrawerItem}
          onClose={() => setSpecDrawerItem(null)}
          isSelectedForCompare={
            specDrawerItem ? selectedForCompare.some((i) => i.id === specDrawerItem.id) : false
          }
          onToggleCompare={handleToggleCompare}
        />

        {/* Multi-Device Comparison Modal */}
        <EquipmentCompareModal
          isOpen={isCompareModalOpen}
          selectedItems={selectedForCompare}
          onClose={() => setIsCompareModalOpen(false)}
          onRemoveItem={handleRemoveCompareItem}
        />
      </div>
    </section>
  );
};
