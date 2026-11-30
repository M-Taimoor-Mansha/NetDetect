/**
 * NetDetect Phase 3 Stage 3.1
 * Bufferbloat & Loaded Latency Diagnostic Card
 * Displays genuine latency-under-load measurements, percentiles, directional deltas, and heuristic grade.
 */

import { type FC } from 'react';
import { Activity, AlertTriangle, ArrowDown, ArrowUp, Clock, Info, ShieldCheck } from 'lucide-react';
import { useI18n } from '../../../hooks/useI18n.ts';
import { Badge } from '../../../components/ui/Badge.tsx';
import type { BufferbloatReport } from '../types/bufferbloat.ts';

export interface BufferbloatCardProps {
  report: BufferbloatReport | null | undefined;
}

export const BufferbloatCard: FC<BufferbloatCardProps> = ({ report }) => {
  const { t } = useI18n();
  if (!report) {
    return null;
  }

  const {
    overallGrade,
    gradeLabel,
    unloadedLatency,
    downloadPhase,
    uploadPhase,
    worstCaseDeltaMs,
    reliability,
    summaryExplanation,
    limitations,
    dataTransferredBytes,
  } = report;

  const dataMb = (dataTransferredBytes / (1024 * 1024)).toFixed(1);

  const getGradeBadgeStyle = (grade: string | null) => {
    switch (grade) {
      case 'A+':
      case 'A':
        return 'bg-nd-status-online-bg text-nd-status-online border-nd-status-online/30';
      case 'B':
        return 'bg-nd-teal/10 text-nd-teal border-nd-teal/30';
      case 'C':
        return 'bg-nd-status-warn-bg text-nd-status-warn border-nd-status-warn/30';
      case 'D':
      case 'F':
        return 'bg-nd-status-offline-bg text-nd-status-offline border-nd-status-offline/30';
      default:
        return 'bg-nd-bg-secondary text-nd-text-secondary border-nd-border';
    }
  };

  const isReliable = reliability === 'reliable';

  return (
    <section
      role="region"
      aria-label={t.diagnostics.bufferbloatRegionAria}
      className="mt-6 rounded-lg border border-nd-border bg-nd-surface p-5 transition-colors"
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-nd-border pb-4">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-md bg-nd-forest/10 text-nd-forest">
            <Activity className="h-4 w-4" />
          </div>
          <div>
            <h3 className="font-heading text-lg font-semibold text-nd-text">
              {t.diagnostics.bufferbloatTitle}
            </h3>
            <p className="text-xs text-nd-text-secondary">
              {t.diagnostics.bufferbloatSubtitle}
            </p>
          </div>
        </div>

        {/* Grade Badge */}
        <div className="flex items-center gap-2">
          {overallGrade ? (
            <div
              className={`flex items-center gap-2 rounded-lg border px-3.5 py-1.5 font-mono text-base font-bold shadow-xs ${getGradeBadgeStyle(
                overallGrade
              )}`}
            >
              <span>{overallGrade}</span>
              <span className="text-xs font-sans font-medium text-nd-muted">
                {worstCaseDeltaMs !== null
                  ? t.diagnostics.bufferbloatMaxDelta.replace('{delta}', worstCaseDeltaMs.toFixed(1))
                  : ''}
              </span>
            </div>
          ) : (
            <Badge variant="outline" className={getGradeBadgeStyle(null)}>
              {gradeLabel}
            </Badge>
          )}
        </div>
      </div>

      {/* Explanation Banner */}
      <div className="mt-4 rounded-lg bg-nd-bg-secondary p-3 text-sm text-nd-text border border-nd-border">
        <div className="flex items-start gap-2">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-nd-teal" />
          <div className="space-y-1">
            <p className="font-medium text-xs text-nd-text-secondary uppercase tracking-wider">
              {t.diagnostics.bufferbloatHeuristicHeading}
            </p>
            <p className="text-xs leading-relaxed text-nd-text">{summaryExplanation}</p>
          </div>
        </div>
      </div>

      {/* Tri-Column Latency Comparison Grid */}
      <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-3">
        {/* 1. Unloaded Baseline */}
        <div className="rounded-lg border border-nd-border bg-nd-surface p-4">
          <div className="flex items-center justify-between text-xs text-nd-text-secondary">
            <span className="flex items-center gap-1.5 font-medium">
              <Clock className="h-3.5 w-3.5 text-nd-teal" />
              {t.diagnostics.bufferbloatUnloadedBaseline}
            </span>
            <span className="font-mono">
              {t.diagnostics.bufferbloatProbes.replace('{count}', String(unloadedLatency.validSampleCount))}
            </span>
          </div>

          <div className="mt-3">
            <div className="font-mono text-2xl font-bold text-nd-text">
              {unloadedLatency.medianMs > 0 ? `${unloadedLatency.medianMs.toFixed(1)} ms` : '—'}
            </div>
            <div className="text-xs text-nd-text-secondary">{t.diagnostics.bufferbloatMedianRtt}</div>
          </div>

          <div className="mt-3 flex items-center justify-between border-t border-nd-border/40 pt-2 text-xs text-nd-text-secondary">
            <span>p90:</span>
            <span className="font-mono font-medium text-nd-text">
              {unloadedLatency.p90Ms > 0 ? `${unloadedLatency.p90Ms.toFixed(1)} ms` : '—'}
            </span>
          </div>
        </div>

        {/* 2. Download Load */}
        <div className="rounded-lg border border-nd-border bg-nd-surface p-4">
          <div className="flex items-center justify-between text-xs text-nd-text-secondary">
            <span className="flex items-center gap-1.5 font-medium text-nd-text">
              <ArrowDown className="h-3.5 w-3.5 text-nd-teal" />
              {t.diagnostics.bufferbloatDownloadLoaded}
            </span>
            <span className="font-mono">
              {downloadPhase ? t.diagnostics.bufferbloatProbes.replace('{count}', String(downloadPhase.sampleCount)) : '—'}
            </span>
          </div>

          <div className="mt-3">
            <div className="flex items-baseline gap-2">
              <span className="font-mono text-2xl font-bold text-nd-text">
                {downloadPhase && downloadPhase.loadedLatency.medianMs > 0
                  ? `${downloadPhase.loadedLatency.medianMs.toFixed(1)} ms`
                  : '—'}
              </span>
              {downloadPhase && (
                <span
                  className={`font-mono text-xs font-semibold ${
                    downloadPhase.deltaLatencyMedianMs <= 15
                      ? 'text-nd-status-online'
                      : downloadPhase.deltaLatencyMedianMs <= 40
                      ? 'text-nd-teal'
                      : 'text-nd-status-warn'
                  }`}
                >
                  +{downloadPhase.deltaLatencyMedianMs.toFixed(1)} ms
                </span>
              )}
            </div>
            <div className="text-xs text-nd-text-secondary">
              {downloadPhase
                ? t.diagnostics.bufferbloatDuringSaturation.replace('{mbps}', downloadPhase.sustainedThroughputMbps.toFixed(1))
                : t.diagnostics.bufferbloatDownloadLoaded}
            </div>
          </div>

          <div className="mt-3 flex items-center justify-between border-t border-nd-border/40 pt-2 text-xs text-nd-text-secondary">
            <span>{t.diagnostics.bufferbloatP90Delta}</span>
            <span className="font-mono font-medium text-nd-text">
              {downloadPhase ? `+${downloadPhase.deltaLatencyP90Ms.toFixed(1)} ms` : '—'}
            </span>
          </div>
        </div>

        {/* 3. Upload Load */}
        <div className="rounded-lg border border-nd-border bg-nd-surface p-4">
          <div className="flex items-center justify-between text-xs text-nd-text-secondary">
            <span className="flex items-center gap-1.5 font-medium text-nd-text">
              <ArrowUp className="h-3.5 w-3.5 text-nd-amber" />
              {t.diagnostics.bufferbloatUploadLoaded}
            </span>
            <span className="font-mono">
              {uploadPhase ? t.diagnostics.bufferbloatProbes.replace('{count}', String(uploadPhase.sampleCount)) : '—'}
            </span>
          </div>

          <div className="mt-3">
            <div className="flex items-baseline gap-2">
              <span className="font-mono text-2xl font-bold text-nd-text">
                {uploadPhase && uploadPhase.loadedLatency.medianMs > 0
                  ? `${uploadPhase.loadedLatency.medianMs.toFixed(1)} ms`
                  : '—'}
              </span>
              {uploadPhase && (
                <span
                  className={`font-mono text-xs font-semibold ${
                    uploadPhase.deltaLatencyMedianMs <= 15
                      ? 'text-nd-status-online'
                      : uploadPhase.deltaLatencyMedianMs <= 40
                      ? 'text-nd-teal'
                      : 'text-nd-status-offline'
                  }`}
                >
                  +{uploadPhase.deltaLatencyMedianMs.toFixed(1)} ms
                </span>
              )}
            </div>
            <div className="text-xs text-nd-text-secondary">
              {uploadPhase
                ? t.diagnostics.bufferbloatDuringSaturation.replace('{mbps}', uploadPhase.sustainedThroughputMbps.toFixed(1))
                : t.diagnostics.bufferbloatUploadLoaded}
            </div>
          </div>

          <div className="mt-3 flex items-center justify-between border-t border-nd-border/40 pt-2 text-xs text-nd-text-secondary">
            <span>{t.diagnostics.bufferbloatP90Delta}</span>
            <span className="font-mono font-medium text-nd-text">
              {uploadPhase ? `+${uploadPhase.deltaLatencyP90Ms.toFixed(1)} ms` : '—'}
            </span>
          </div>
        </div>
      </div>

      {/* Disclaimers & Transfer Footprint Footer */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-nd-border/50 pt-3 text-xs text-nd-text-secondary">
        <div className="flex items-center gap-1.5">
          <ShieldCheck className="h-3.5 w-3.5 text-nd-teal" />
          <span>{t.diagnostics.bufferbloatFooterLabel}</span>
        </div>
        <div className="font-mono text-nd-text-secondary">
          {t.diagnostics.bufferbloatDataTransferred.replace('{mb}', dataMb)}
        </div>
      </div>

      {/* Warning/Limitation alerts if test had non-ideal reliability */}
      {!isReliable && (
        <div className="mt-3 flex items-center gap-2 rounded-md bg-amber-500/10 p-2.5 text-xs text-amber-800 dark:text-amber-200">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>
            {gradeLabel}: {summaryExplanation}
          </span>
        </div>
      )}

      {/* Limitations footnote list */}
      {limitations.length > 0 && (
        <div className="mt-3 border-t border-nd-border/40 pt-2 text-[11px] text-nd-muted">
          <ul className="list-disc space-y-0.5 pl-4">
            {limitations.map((lim, idx) => (
              <li key={idx}>{lim}</li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
};
