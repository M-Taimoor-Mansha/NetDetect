/**
 * NetDetect Import Staging Modal
 * Phase 3 Stage 3.5 Checkpoint 2
 *
 * Implements the Review-Before-Add workflow:
 * - File dropzone / selector (UCI, DHCP CSV, DHCP JSON).
 * - Client-side parsing via Stage 3.3 isolated Web Worker.
 * - Explicit candidate preview with provenance and uncertainty badges.
 * - Confidence-qualified duplicate suggestions with side-by-side diffs.
 * - Explicit Create / Update / Skip decision controls per candidate.
 * - Final confirmation required before any inventory modification.
 */

import { useState, useRef, type FC, type ChangeEvent, type DragEvent } from 'react';
import {
  Upload,
  ShieldCheck,
  AlertTriangle,
  CheckCircle2,
  X,
  FileText,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { Button } from '../../../components/ui/Button.tsx';
import { Badge } from '../../../components/ui/Badge.tsx';
import type { InventoryDevice } from '../types/inventory.ts';
import type { StagingCandidate, StagingDecision } from '../types/importStaging.ts';
import { processFileForStaging } from '../services/importStagingService.ts';
import { computeProposedDiff } from '../importers/duplicateResolver.ts';
import { cn } from '../../../lib/utils.ts';
import { useI18n } from '../../../hooks/useI18n.ts';

export interface ImportStagingModalProps {
  isOpen: boolean;
  onClose: () => void;
  existingDevices: InventoryDevice[];
  onConfirmImport: (candidates: StagingCandidate[]) => void;
}

export const ImportStagingModal: FC<ImportStagingModalProps> = ({
  isOpen,
  onClose,
  existingDevices,
  onConfirmImport,
}) => {
  const { t } = useI18n();
  const top = t.topology;
  const [candidates, setCandidates] = useState<StagingCandidate[]>([]);
  const [isParsing, setIsParsing] = useState(false);
  const [parseError, setParseError] = useState<string | null>(null);
  const [sourceFileName, setSourceFileName] = useState<string | null>(null);
  const [expandedDiffs, setExpandedDiffs] = useState<Record<string, boolean>>({});
  const [isDragOver, setIsDragOver] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!isOpen) return null;

  const handleFile = async (file: File) => {
    setIsParsing(true);
    setParseError(null);
    setSourceFileName(file.name);

    try {
      const text = await file.text();
      const res = await processFileForStaging(text, file.name, existingDevices);

      if (!res.success) {
        setParseError(res.error ?? 'Failed to parse configuration file.');
        setCandidates([]);
      } else {
        setCandidates(res.candidates);
      }
    } catch (err) {
      setParseError(err instanceof Error ? err.message : 'Error reading file.');
      setCandidates([]);
    } finally {
      setIsParsing(false);
    }
  };

  const handleFileInputChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) handleFile(file);
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragOver(false);
    const file = e.dataTransfer.files?.[0];
    if (file) handleFile(file);
  };

  const toggleSelectCandidate = (candidateId: string) => {
    setCandidates((prev) =>
      prev.map((c) => (c.candidateId === candidateId ? { ...c, selected: !c.selected } : c))
    );
  };

  const toggleSelectAll = (select: boolean) => {
    setCandidates((prev) => prev.map((c) => ({ ...c, selected: select })));
  };

  const updateDecision = (candidateId: string, decision: StagingDecision) => {
    setCandidates((prev) =>
      prev.map((c) => {
        if (c.candidateId !== candidateId) return c;

        let diff = c.proposedDiff;
        if (decision === 'update-existing' && c.duplicateMatch) {
          const existing = existingDevices.find((d) => d.id === c.duplicateMatch?.matchedDeviceId);
          if (existing) {
            diff = computeProposedDiff(existing, c);
          }
        }

        return {
          ...c,
          stagingDecision: decision,
          proposedDiff: diff,
        };
      })
    );
  };

  const toggleDiff = (candidateId: string) => {
    setExpandedDiffs((prev) => ({ ...prev, [candidateId]: !prev[candidateId] }));
  };

  const handleApply = () => {
    onConfirmImport(candidates);
    handleReset();
    onClose();
  };

  const handleReset = () => {
    setCandidates([]);
    setParseError(null);
    setSourceFileName(null);
    setExpandedDiffs({});
  };

  const selectedCount = candidates.filter((c) => c.selected).length;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="import-staging-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-nd-text/50 backdrop-blur-xs animate-in fade-in duration-200"
    >
      <div className="relative w-full max-w-4xl max-h-[90vh] flex flex-col rounded-2xl border shadow-2xl bg-nd-surface border-nd-border text-nd-text overflow-hidden">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 p-5 sm:p-6 border-b border-nd-border bg-nd-bg-secondary/40 shrink-0">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-nd-teal" aria-hidden="true" />
              <h3 id="import-staging-title" className="font-heading font-extrabold text-lg sm:text-xl text-nd-text">
                Review Network Inventory Import
              </h3>
            </div>
            <p className="text-xs text-nd-text-secondary">
              Inspect parsed configuration candidates and confirm changes before adding to inventory. Zero silent merges.
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close import review dialog"
            className="p-2 rounded-xl text-nd-text-secondary hover:text-nd-text hover:bg-nd-surface transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-nd-teal"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {/* Body */}
        <div className="overflow-y-auto p-5 sm:p-6 flex-1 space-y-6">
          {/* File Upload Dropzone (if no candidates loaded yet) */}
          {candidates.length === 0 && (
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragOver(true);
              }}
              onDragLeave={() => setIsDragOver(false)}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
              className={cn(
                'border-2 border-dashed rounded-2xl p-8 text-center cursor-pointer transition-all',
                isDragOver
                  ? 'border-nd-teal bg-nd-teal/5'
                  : 'border-nd-border hover:border-nd-teal/50 hover:bg-nd-surface-hover'
              )}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".uci,.txt,.csv,.json"
                onChange={handleFileInputChange}
                className="hidden"
                aria-label="Upload configuration or DHCP lease file"
              />
              <Upload className="w-10 h-10 mx-auto text-nd-teal mb-3" aria-hidden="true" />
              <h4 className="font-heading font-bold text-base text-nd-text">
                Select OpenWrt UCI Export or DHCP Leases
              </h4>
              <p className="text-xs text-nd-text-secondary mt-1">
                Drop your <code className="font-mono text-nd-teal">/etc/config/network</code>, <code className="font-mono text-nd-teal">dhcp.leases</code> (CSV), or JSON export here (Max 256 KB)
              </p>
              <p className="text-[11px] text-nd-text-tertiary mt-3">
                100% Client-Side Web Worker Isolation — Secrets & passwords permanently redacted before parsing.
              </p>
            </div>
          )}

          {isParsing && (
            <div className="text-center py-10 space-y-2">
              <div className="inline-block w-8 h-8 border-3 border-nd-teal border-t-transparent rounded-full animate-spin" />
              <p className="text-sm font-heading font-semibold text-nd-text">Parsing file safely in Web Worker...</p>
            </div>
          )}

          {parseError && (
            <div role="alert" className="p-4 rounded-xl border border-nd-status-offline/30 bg-nd-status-offline-bg text-nd-status-offline text-xs flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold">Failed to process import:</p>
                <p className="mt-0.5">{parseError}</p>
              </div>
            </div>
          )}

          {/* Staging Candidates Review List */}
          {candidates.length > 0 && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-xl bg-nd-bg-secondary border border-nd-border text-xs">
                <div className="flex items-center gap-2">
                  <FileText className="w-4 h-4 text-nd-teal" />
                  <span className="font-semibold text-nd-text">{sourceFileName}</span>
                  <Badge variant="teal" size="sm">
                    {candidates.length} Candidate(s) Found
                  </Badge>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => toggleSelectAll(true)}
                    className="text-xs font-semibold text-nd-teal hover:underline cursor-pointer"
                  >
                    Select All
                  </button>
                  <span className="text-nd-border">|</span>
                  <button
                    type="button"
                    onClick={() => toggleSelectAll(false)}
                    className="text-xs font-semibold text-nd-text-secondary hover:underline cursor-pointer"
                  >
                    Deselect All
                  </button>
                </div>
              </div>

              {/* Candidate Cards */}
              <div className="space-y-3">
                {candidates.map((cand) => {
                  const dev = cand.proposedDevice;
                  const isExpanded = expandedDiffs[cand.candidateId];

                  return (
                    <div
                      key={cand.candidateId}
                      className={cn(
                        'p-4 rounded-xl border transition-all space-y-3',
                        cand.selected
                          ? 'border-nd-teal/40 bg-nd-surface shadow-xs'
                          : 'border-nd-border/60 bg-nd-surface/40 opacity-70'
                      )}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-start gap-3">
                          <input
                            type="checkbox"
                            checked={cand.selected}
                            onChange={() => toggleSelectCandidate(cand.candidateId)}
                            aria-label={`Select ${dev.name} for import`}
                            className="w-4 h-4 mt-1 rounded border-nd-border accent-nd-forest cursor-pointer"
                          />
                          <div>
                            <div className="flex items-center gap-2 flex-wrap">
                              <h5 className="font-heading font-bold text-sm text-nd-text">
                                {dev.name}
                              </h5>
                              <Badge variant="neutral" size="sm">
                                {dev.category}
                              </Badge>
                              {cand.evidenceState === 'lease-recorded-active' && (
                                <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-nd-forest/10 text-nd-forest font-semibold">
                                  Recorded Lease (Active)
                                </span>
                              )}
                              {cand.evidenceState === 'lease-recorded-expired' && (
                                <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-nd-bg-secondary text-nd-text-tertiary font-semibold">
                                  Recorded Lease (Expired)
                                </span>
                              )}
                              {cand.evidenceState === 'inferred-gateway' && (
                                <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-nd-amber/15 text-nd-amber font-semibold">
                                  Inferred Gateway Router
                                </span>
                              )}
                            </div>

                            <div className="flex items-center gap-3 text-xs font-mono text-nd-text-secondary mt-1">
                              {dev.network.primaryIp && <span>IP: {dev.network.primaryIp}</span>}
                              {dev.network.maskedMac && <span>MAC: {dev.network.maskedMac}</span>}
                              {dev.network.macVendorOUI && <span>OUI: {dev.network.macVendorOUI}</span>}
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Duplicate Warning Callout if found */}
                      {cand.duplicateMatch && (
                        <div className="p-3 rounded-lg border border-nd-amber/40 bg-nd-amber/5 text-xs space-y-2">
                          <div className="flex items-start gap-2">
                            <AlertTriangle className="w-4 h-4 text-nd-amber shrink-0 mt-0.5" />
                            <div>
                              <p className="font-semibold text-nd-text">
                                {cand.duplicateMatch.confidence === 'likely-duplicate'
                                  ? 'Possible Duplicate Device Detected'
                                  : 'IP Address Reassignment Warning'}
                              </p>
                              <p className="text-nd-text-secondary mt-0.5">{cand.duplicateMatch.reason}</p>
                            </div>
                          </div>

                          {/* Decision Radios */}
                          <div className="flex flex-wrap items-center gap-4 pt-1 border-t border-nd-amber/20 font-sans">
                            <label className="flex items-center gap-1.5 cursor-pointer">
                              <input
                                type="radio"
                                name={`decision_${cand.candidateId}`}
                                checked={cand.stagingDecision === 'create-new'}
                                onChange={() => updateDecision(cand.candidateId, 'create-new')}
                                className="accent-nd-forest"
                              />
                              <span className="text-xs font-medium text-nd-text">Create Separate Device (Recommended)</span>
                            </label>

                            <label className="flex items-center gap-1.5 cursor-pointer">
                              <input
                                type="radio"
                                name={`decision_${cand.candidateId}`}
                                checked={cand.stagingDecision === 'update-existing'}
                                onChange={() => updateDecision(cand.candidateId, 'update-existing')}
                                className="accent-nd-forest"
                              />
                              <span className="text-xs font-medium text-nd-text">
                                Update Existing ({cand.duplicateMatch.matchedDeviceName})
                              </span>
                            </label>

                            <label className="flex items-center gap-1.5 cursor-pointer">
                              <input
                                type="radio"
                                name={`decision_${cand.candidateId}`}
                                checked={cand.stagingDecision === 'skip'}
                                onChange={() => updateDecision(cand.candidateId, 'skip')}
                                className="accent-nd-forest"
                              />
                              <span className="text-xs font-medium text-nd-text">{top.skipCandidate}</span>
                            </label>

                            {cand.proposedDiff && (
                              <button
                                type="button"
                                onClick={() => toggleDiff(cand.candidateId)}
                                className="text-xs font-semibold text-nd-teal hover:underline flex items-center gap-1 ml-auto cursor-pointer"
                              >
                                <span>{isExpanded ? 'Hide Changes' : 'View Proposed Changes'}</span>
                                {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                              </button>
                            )}
                          </div>

                          {/* Proposed Diff Table */}
                          {isExpanded && cand.proposedDiff && (
                            <div className="mt-2 p-2 rounded bg-nd-surface border border-nd-border text-xs">
                              <table className="w-full text-start border-collapse text-[11px]">
                                <thead>
                                  <tr className="border-b border-nd-border text-nd-text-secondary">
                                    <th className="p-1">{top.stagingField}</th>
                                    <th className="p-1">{top.stagingCurrent}</th>
                                    <th className="p-1">{top.stagingIncoming}</th>
                                  </tr>
                                </thead>
                                <tbody>
                                  {Object.entries(cand.proposedDiff.changes).map(([field, vals]) => (
                                    <tr key={field} className="border-b border-nd-border/40">
                                      <td className="p-1 font-mono font-semibold text-nd-text">{field}</td>
                                      <td className="p-1 text-nd-text-secondary">{String(vals.current ?? '—')}</td>
                                      <td className="p-1 text-nd-teal font-semibold">{String(vals.incoming ?? '—')}</td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between gap-3 p-4 sm:p-5 border-t border-nd-border bg-nd-bg-secondary/40 shrink-0">
          <Button variant="secondary" size="sm" onClick={onClose}>
            Cancel
          </Button>

          {candidates.length > 0 && (
            <div className="flex items-center gap-3">
              <Button variant="secondary" size="sm" onClick={handleReset}>
                Select Another File
              </Button>
              <Button
                variant="forest"
                size="sm"
                onClick={handleApply}
                disabled={selectedCount === 0}
              >
                <CheckCircle2 className="w-4 h-4 me-1.5" />
                Add {selectedCount} Device(s) to Inventory
              </Button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
