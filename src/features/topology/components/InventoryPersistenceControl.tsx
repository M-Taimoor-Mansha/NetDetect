/**
 * NetDetect Inventory Persistence & JSON Backup Control
 * Phase 3 Stage 3.5 Checkpoint 2 / Phase 4.10.1
 *
 * Implements accessible, opt-in storage controls:
 * - Persistence enabled toggle (localStorage).
 * - Client-side Topology JSON Export & Import (with schema validation & confirmation).
 * - Single-click "Clear All Inventory & Topology Data" with confirmation.
 */

import { useState, useRef, type FC, type ChangeEvent } from 'react';
import { Database, Trash2, ShieldAlert, Download, Upload, CheckCircle2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '../../../components/ui/Button.tsx';
import { Badge } from '../../../components/ui/Badge.tsx';
import { useI18n } from '../../../hooks/useI18n.ts';
import type { InventoryDevice, TopologyLink } from '../types/inventory.ts';
import { TOPOLOGY_CONSTANTS } from '../types/inventory.ts';
import {
  isPersistenceEnabled,
  setPersistenceEnabled,
  clearAllTopologyData,
  exportTopologyJson,
  importTopologyJson,
} from '../services/inventoryStorage.ts';

export interface InventoryPersistenceControlProps {
  deviceCount: number;
  devices?: InventoryDevice[];
  links?: TopologyLink[];
  onDataPurged: () => void;
  onImportTopology?: (devices: InventoryDevice[], links: TopologyLink[]) => void;
}

interface PendingTopologyImport {
  fileName: string;
  devices: InventoryDevice[];
  links: TopologyLink[];
  overlappingIdsCount: number;
}

export const InventoryPersistenceControl: FC<InventoryPersistenceControlProps> = ({
  deviceCount,
  devices = [],
  links = [],
  onDataPurged,
  onImportTopology,
}) => {
  const { t } = useI18n();
  const top = t.topology;
  const [persisting, setPersisting] = useState<boolean>(isPersistenceEnabled);
  const [showConfirmPurge, setShowConfirmPurge] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);
  const [pendingImport, setPendingImport] = useState<PendingTopologyImport | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleToggle = (checked: boolean) => {
    setPersistenceEnabled(checked);
    setPersisting(checked);
  };

  const handlePurge = () => {
    clearAllTopologyData();
    setShowConfirmPurge(false);
    onDataPurged();
  };

  const handleExportJson = () => {
    if (devices.length === 0) {
      toast.error('Cannot export an empty topology.');
      return;
    }
    try {
      const json = exportTopologyJson(devices, links);
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const dateStamp = new Date().toISOString().slice(0, 10);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `netdetect-topology-${dateStamp}.json`;
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
      URL.revokeObjectURL(url);
      toast.success(`Exported ${devices.length} devices and ${links.length} links.`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to export topology JSON.');
    }
  };

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setImportError(null);
    setPendingImport(null);

    if (!file.name.toLowerCase().endsWith('.json') && file.type !== 'application/json') {
      setImportError('Unsupported file type. Please select a .json topology export.');
      return;
    }

    if (file.size > TOPOLOGY_CONSTANTS.MAX_FILE_IMPORT_SIZE_BYTES) {
      setImportError('Topology JSON file exceeds the 256 KB maximum import limit.');
      return;
    }

    try {
      const rawText = await file.text();
      const validated = importTopologyJson(rawText);
      const existingIds = new Set(devices.map((d) => d.id));
      const overlappingIdsCount = validated.devices.filter((d) => existingIds.has(d.id)).length;

      setPendingImport({
        fileName: file.name,
        devices: validated.devices,
        links: validated.links,
        overlappingIdsCount,
      });
    } catch (err) {
      setImportError(err instanceof Error ? err.message : 'Invalid topology JSON file.');
    }
  };

  const handleConfirmImport = () => {
    if (!pendingImport || !onImportTopology) return;
    onImportTopology(pendingImport.devices, pendingImport.links);
    toast.success(
      `Imported ${pendingImport.devices.length} devices and ${pendingImport.links.length} links.`
    );
    setPendingImport(null);
    setImportError(null);
  };

  return (
    <div className="p-4 sm:p-5 rounded-2xl border border-nd-border bg-nd-surface text-nd-text space-y-4">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div className="space-y-0.5">
          <div className="flex items-center gap-2">
            <Database className="w-4 h-4 text-nd-teal" aria-hidden="true" />
            <h4 className="font-heading font-bold text-sm text-nd-text">
              {top.persistenceTitle}
            </h4>
            <Badge variant={persisting ? 'teal' : 'neutral'} size="sm">
              {persisting ? top.persistenceActiveBadge : top.persistenceMemoryBadge}
            </Badge>
          </div>
          <p className="text-xs text-nd-text-secondary">
            {persisting ? top.persistenceActiveDesc : top.persistenceMemoryDesc}
          </p>
        </div>

        {/* Toggle Switch */}
        <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer select-none shrink-0">
          <input
            type="checkbox"
            checked={persisting}
            onChange={(e) => handleToggle(e.target.checked)}
            className="w-4 h-4 rounded border-nd-border accent-nd-forest cursor-pointer"
          />
          <span>{top.persistInBrowser}</span>
        </label>
      </div>

      {/* Local JSON Export & Import Bar */}
      <div className="pt-3 border-t border-nd-border/60 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-semibold text-nd-text-secondary">Local JSON Backup (Client-Side Only)</span>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={handleExportJson}
              disabled={devices.length === 0}
              aria-label="Export topology JSON"
              className="text-xs h-7 px-2.5"
            >
              <Download className="w-3.5 h-3.5 me-1" aria-hidden="true" />
              Export JSON
            </Button>
            {onImportTopology && (
              <>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".json,application/json"
                  onChange={handleFileChange}
                  aria-label="Select topology JSON file"
                  className="sr-only"
                />
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => fileInputRef.current?.click()}
                  aria-label="Import topology JSON"
                  className="text-xs h-7 px-2.5"
                >
                  <Upload className="w-3.5 h-3.5 me-1" aria-hidden="true" />
                  Import JSON
                </Button>
              </>
            )}
          </div>
        </div>

        {importError && (
          <div
            role="alert"
            className="p-2.5 rounded-lg bg-nd-status-offline-bg border border-nd-status-offline/30 text-nd-status-offline text-xs"
          >
            {importError}
          </div>
        )}

        {pendingImport && (
          <div className="p-3 rounded-lg bg-nd-bg-secondary border border-nd-border space-y-2 text-xs">
            <div className="flex items-center gap-1.5 font-semibold text-nd-text">
              <CheckCircle2 className="w-4 h-4 text-nd-teal shrink-0" aria-hidden="true" />
              <span>Ready to import {pendingImport.fileName}</span>
            </div>
            <p className="text-nd-text-secondary">
              Validated {pendingImport.devices.length} devices and {pendingImport.links.length} links.
              {pendingImport.overlappingIdsCount > 0
                ? ` ${pendingImport.overlappingIdsCount} device IDs overlap with current inventory.`
                : ''}{' '}
              Confirming will replace the current topology in memory
              {persisting ? ' and update local browser storage.' : '.'}
            </p>
            <div className="flex items-center justify-end gap-2">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => setPendingImport(null)}
                className="text-xs h-7 px-2.5"
              >
                {top.cancel}
              </Button>
              <Button
                type="button"
                variant="primary"
                size="sm"
                onClick={handleConfirmImport}
                className="text-xs h-7 px-2.5"
              >
                Confirm Import
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* Clear All Action Bar */}
      <div className="pt-3 border-t border-nd-border/60 flex items-center justify-between gap-3 text-xs">
        <span className="text-nd-text-secondary font-mono">
          {top.currentInventoryCount.replace('{count}', String(deviceCount))}
        </span>

        {!showConfirmPurge ? (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setShowConfirmPurge(true)}
            className="text-nd-status-offline hover:bg-nd-status-offline-bg text-xs"
          >
            <Trash2 className="w-3.5 h-3.5 me-1" />
            {top.clearAllInventoryBtn}
          </Button>
        ) : (
          <div className="flex items-center gap-2 p-2 rounded-lg bg-nd-status-offline-bg border border-nd-status-offline/30 animate-in fade-in duration-200">
            <ShieldAlert className="w-4 h-4 text-nd-status-offline shrink-0" />
            <span className="text-nd-status-offline text-xs font-semibold">
              {top.confirmPurgePrompt.replace('{count}', String(deviceCount))}
            </span>
            <Button
              variant="primary"
              size="sm"
              onClick={handlePurge}
              className="bg-nd-status-offline hover:bg-nd-status-offline/90 text-nd-surface text-xs h-7 px-2"
            >
              {top.confirmPurgeBtn}
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setShowConfirmPurge(false)}
              className="text-xs h-7 px-2"
            >
              {top.cancel}
            </Button>
          </div>
        )}
      </div>
    </div>
  );
};
