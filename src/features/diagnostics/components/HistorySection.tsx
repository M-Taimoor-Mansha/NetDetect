/**
 * NetDetect Private Local Diagnostic History Component
 * Phase 2 Stage 2.5
 */

import { useState, useEffect, type FC } from 'react';
import {
  History,
  Trash2,
  GitCompare,
  Shield,
  ArrowDownCircle,
  ArrowUpCircle,
  Clock,
  Activity,
  Gamepad2,
  Video,
} from 'lucide-react';
import { Button } from '../../../components/ui/Button.tsx';
import { Badge } from '../../../components/ui/Badge.tsx';
import { useI18n } from '../../../hooks/useI18n.ts';
import {
  clearAllHistory,
  deleteHistoryRecord,
  loadHistoryFromStorage,
} from '../history/storage.ts';
import { compareDiagnosticRecords } from '../history/comparator.ts';
import type {
  HistoricalComparisonResult,
  HistoricalDiagnosticRecord,
} from '../history/types.ts';
import { ComparisonModal } from './ComparisonModal.tsx';
import { toast } from 'sonner';

export const HistorySection: FC = () => {
  const { t } = useI18n();
  const [records, setRecords] = useState<HistoricalDiagnosticRecord[]>(() => loadHistoryFromStorage());
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [comparison, setComparison] = useState<HistoricalComparisonResult | null>(null);
  const [isConfirmingClear, setIsConfirmingClear] = useState(false);

  // Subscribe to local history updates so newly completed runs appear immediately
  useEffect(() => {
    const handleUpdate = () => {
      setRecords(loadHistoryFromStorage());
    };
    window.addEventListener('nd:history-updated', handleUpdate);
    return () => window.removeEventListener('nd:history-updated', handleUpdate);
  }, []);

  const refreshHistory = () => {
    const loaded = loadHistoryFromStorage();
    setRecords(loaded);
  };

  const handleToggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      if (prev.includes(id)) {
        return prev.filter((item) => item !== id);
      }
      if (prev.length >= 2) {
        // Keep most recently checked and replace the first
        return [prev[1], id];
      }
      return [...prev, id];
    });
  };

  const handleCompare = () => {
    if (selectedIds.length !== 2) return;
    const rec1 = records.find((r) => r.id === selectedIds[0]);
    const rec2 = records.find((r) => r.id === selectedIds[1]);

    if (!rec1 || !rec2) return;

    // Ensure baseline is the older record
    const t1 = new Date(rec1.timestamp).getTime();
    const t2 = new Date(rec2.timestamp).getTime();
    const baseline = t1 <= t2 ? rec1 : rec2;
    const current = t1 <= t2 ? rec2 : rec1;

    const result = compareDiagnosticRecords(baseline, current);
    setComparison(result);
  };

  const handleDelete = (id: string) => {
    deleteHistoryRecord(id);
    setSelectedIds((prev) => prev.filter((item) => item !== id));
    refreshHistory();
    toast.success(t.diagnostics.historyDeletedToastTitle, {
      description: t.diagnostics.historyDeletedToastDesc,
    });
  };

  const handleClearAll = () => {
    clearAllHistory();
    setSelectedIds([]);
    setIsConfirmingClear(false);
    refreshHistory();
    toast.info(t.diagnostics.historyPurgedToastTitle, {
      description: t.diagnostics.historyPurgedToastDesc,
    });
  };

  return (
    <div className="bg-nd-surface border border-nd-border rounded-2xl p-6 sm:p-8 space-y-6">
      {/* Header and Privacy Notice */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-nd-border-subtle">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <History className="w-5 h-5 text-nd-teal" />
            <h3 className="text-xl font-heading font-bold text-nd-text">
              {t.diagnostics.historyTitle}
            </h3>
            <Badge variant="neutral" size="sm">
              {records.length} {records.length === 1 ? t.diagnostics.historyRunSingle : t.diagnostics.historyRunPlural} {t.diagnostics.historySavedSuffix}
            </Badge>
          </div>
          <p className="text-xs text-nd-text-secondary leading-relaxed">
            {t.diagnostics.historyPrivacyDesc}
          </p>
        </div>

        {/* Action Controls */}
        <div className="flex items-center gap-2.5 shrink-0">
          {selectedIds.length === 2 && (
            <Button
              variant="primary"
              size="sm"
              onClick={handleCompare}
              className="text-xs"
            >
              <GitCompare className="w-3.5 h-3.5 me-1.5" />
              {t.diagnostics.historyCompareBtn}
            </Button>
          )}

          {records.length > 0 && !isConfirmingClear && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => setIsConfirmingClear(true)}
              className="text-xs text-nd-offline hover:bg-nd-offline/10 border-nd-border"
            >
              <Trash2 className="w-3.5 h-3.5 me-1.5" />
              {t.diagnostics.historyClearBtn}
            </Button>
          )}

          {isConfirmingClear && (
            <div className="flex items-center gap-2 bg-nd-offline/10 p-1.5 rounded-lg border border-nd-offline/30">
              <span className="text-xs font-semibold text-nd-offline px-1">
                {t.diagnostics.historyConfirmPurge}
              </span>
              <Button
                variant="primary"
                size="sm"
                onClick={handleClearAll}
                className="text-xs bg-nd-offline hover:bg-nd-offline/90 text-white"
              >
                {t.diagnostics.historyConfirmYes}
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setIsConfirmingClear(false)}
                className="text-xs"
              >
                {t.diagnostics.historyCancelBtn}
              </Button>
            </div>
          )}
        </div>
      </div>

      {/* History Records List */}
      {records.length === 0 ? (
        <div className="text-center py-10 space-y-2 border border-dashed border-nd-border rounded-xl p-6">
          <Shield className="w-8 h-8 text-nd-text-tertiary mx-auto" />
          <h4 className="text-sm font-semibold text-nd-text">{t.diagnostics.historyEmptyTitle}</h4>
          <p className="text-xs text-nd-text-secondary max-w-md mx-auto">
            {t.diagnostics.historyEmptyDesc}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="flex items-center justify-between text-xs text-nd-text-secondary font-mono px-1">
            <span>{t.diagnostics.historySelectHint}</span>
            <span>{t.diagnostics.historySelectedCount.replace('{count}', String(selectedIds.length))}</span>
          </div>

          <div className="divide-y divide-nd-border-subtle border border-nd-border rounded-xl overflow-hidden bg-nd-bg/50">
            {records.map((rec) => {
              const isSelected = selectedIds.includes(rec.id);
              const m = rec.metrics;
              const r = rec.readiness;

              return (
                <div
                  key={rec.id}
                  className={`p-4 transition-colors flex flex-col md:flex-row md:items-center justify-between gap-4 ${
                    isSelected ? 'bg-nd-teal/5' : 'hover:bg-nd-surface'
                  }`}
                >
                  {/* Left: Checkbox & Metadata */}
                  <div className="flex items-start gap-3">
                    <input
                      type="checkbox"
                      checked={isSelected}
                      onChange={() => handleToggleSelect(rec.id)}
                      className="mt-1 h-4 w-4 rounded border-nd-border text-nd-teal focus:ring-nd-teal cursor-pointer"
                      aria-label={`Select run from ${rec.displayDate} for comparison`}
                    />
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="font-heading font-semibold text-sm text-nd-text">
                          {rec.displayDate}
                        </span>
                        <Badge
                          variant={rec.overallStatus === 'completed' ? 'teal' : 'amber'}
                          size="sm"
                        >
                          {rec.overallStatus === 'completed' ? t.diagnostics.historyStatusComplete : t.diagnostics.historyStatusPartial}
                        </Badge>
                      </div>
                      <span className="text-xs font-mono text-nd-text-secondary block">
                        {t.diagnostics.nodeLabel.replace('{value}', rec.nodeEndpoint)} • ID: {rec.id}
                      </span>
                    </div>
                  </div>

                  {/* Middle: Measurements Summary */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs font-mono shrink-0">
                    {/* Downlink */}
                    <div className="flex items-center gap-1.5">
                      <ArrowDownCircle className="w-3.5 h-3.5 text-nd-teal" />
                      <span>{m.downloadMbps !== null ? `${m.downloadMbps.toFixed(1)} Mbps` : '—'}</span>
                    </div>

                    {/* Uplink */}
                    <div className="flex items-center gap-1.5">
                      <ArrowUpCircle className="w-3.5 h-3.5 text-nd-teal" />
                      <span>{m.uploadMbps !== null ? `${m.uploadMbps.toFixed(1)} Mbps` : '—'}</span>
                    </div>

                    {/* Latency */}
                    <div className="flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-nd-text-secondary" />
                      <span>{m.webrtcRttMs !== null ? `${m.webrtcRttMs.toFixed(0)} ms` : m.httpRttMs !== null ? `${m.httpRttMs} ms` : '—'}</span>
                    </div>

                    {/* Jitter */}
                    <div className="flex items-center gap-1.5">
                      <Activity className="w-3.5 h-3.5 text-nd-text-secondary" />
                      <span>{m.downlinkJitterMs !== null ? `${m.downlinkJitterMs.toFixed(1)} ms` : '—'}</span>
                    </div>
                  </div>

                  {/* Right: Readiness Scores & Delete Action */}
                  <div className="flex items-center justify-between md:justify-end gap-3 shrink-0">
                    <div className="flex items-center gap-2 text-xs font-mono">
                      {/* Gaming Score Pill */}
                      <span
                        className="inline-flex items-center gap-1 px-2 py-1 rounded bg-nd-surface border border-nd-border-subtle"
                        title={t.diagnostics.historyGamingTitle}
                      >
                        <Gamepad2 className="w-3 h-3 text-nd-teal" />
                        <span className="font-bold">
                          {r.gamingScore !== null ? r.gamingScore : t.diagnostics.comparisonNa}
                        </span>
                      </span>

                      {/* Video Score Pill */}
                      <span
                        className="inline-flex items-center gap-1 px-2 py-1 rounded bg-nd-surface border border-nd-border-subtle"
                        title={t.diagnostics.historyVideoTitle}
                      >
                        <Video className="w-3 h-3 text-nd-teal" />
                        <span className="font-bold">
                          {r.videoScore !== null ? r.videoScore : t.diagnostics.comparisonNa}
                        </span>
                      </span>
                    </div>

                    <button
                      onClick={() => handleDelete(rec.id)}
                      className="p-1.5 text-nd-text-tertiary hover:text-nd-offline hover:bg-nd-surface rounded-lg transition-colors"
                      title={t.diagnostics.historyDeleteTitle}
                      aria-label={`${t.diagnostics.historyDeleteTitle} (${rec.displayDate})`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Comparison Modal */}
      <ComparisonModal
        comparison={comparison}
        isOpen={comparison !== null}
        onClose={() => setComparison(null)}
      />
    </div>
  );
};
