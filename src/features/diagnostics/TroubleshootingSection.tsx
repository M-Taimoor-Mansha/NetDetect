/**
 * NetDetect Phase 3, Stage 3.2, Checkpoint 4
 * TroubleshootingSection
 *
 * Landing-page section that wraps TroubleshootingView with its own
 * useDiagnosticsRunner instance. When no report exists, shows a CTA.
 * When a completed report exists, shows the full analysis.
 *
 * This keeps the report state fully local to the troubleshooting area —
 * consistent with how DiagnosticsDashboard manages its own runner.
 */

import { lazy, Suspense, type FC } from 'react';
import { Wrench, Loader2 } from 'lucide-react';
import { useI18n } from '../../hooks/useI18n.ts';
import { useDiagnosticsRunner } from './hooks/useDiagnosticsRunner.ts';
import { Badge } from '../../components/ui/Badge.tsx';
import type { FullDiagnosticReport } from './types/dashboard.ts';

const TroubleshootingView = lazy(() =>
  import('../troubleshooting/components/TroubleshootingView.tsx').then((m) => ({
    default: m.TroubleshootingView,
  })),
);

export interface TroubleshootingSectionProps {
  onOpenDiagnosticsModal: () => void;
  report?: FullDiagnosticReport | null;
}

export const TroubleshootingSection: FC<TroubleshootingSectionProps> = ({
  onOpenDiagnosticsModal,
  report: propReport,
}) => {
  const { t } = useI18n();
  const { report: runnerReport } = useDiagnosticsRunner();
  const report = propReport !== undefined ? propReport : runnerReport;

  return (
    <section
      id="troubleshooting"
      className="border-b border-nd-border bg-nd-bg"
      aria-labelledby="troubleshooting-section-heading"
    >
      {/* Section eyebrow header visible even without a report */}
      <div className="max-w-[1240px] mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-2">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-md bg-nd-forest/10 text-nd-forest border border-nd-forest/20">
              <Wrench className="w-4 h-4" aria-hidden="true" />
            </div>
            <div>
              <h2
                id="troubleshooting-section-heading"
                className="font-heading font-bold text-lg sm:text-xl text-nd-text tracking-tight"
              >
                {t.diagnostics.troubleshootingSectionHeading}
              </h2>
              <p className="text-xs text-nd-text-secondary">
                {t.diagnostics.troubleshootingSectionSubtitle}
              </p>
            </div>
          </div>
          <Badge variant="neutral" size="sm">
            {t.diagnostics.troubleshootingSectionBadge}
          </Badge>
        </div>
      </div>

      {/* Main view — shows CTA if no report, full analysis if report present */}
      <Suspense
        fallback={
          <div className="py-16 text-center text-nd-text-secondary flex items-center justify-center gap-2">
            <Loader2 className="w-5 h-5 animate-spin text-nd-forest" />
            <span>{t.diagnostics.troubleshootingLoading}</span>
          </div>
        }
      >
        <TroubleshootingView
          report={report}
          onRunDiagnostics={onOpenDiagnosticsModal}
        />
      </Suspense>
    </section>
  );
};

