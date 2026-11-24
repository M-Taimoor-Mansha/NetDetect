/**
 * NetDetect Inventory Persistence Settings Control
 * Phase 3 Stage 3.5 Checkpoint 2
 *
 * Implements accessible, opt-in storage controls:
 * - Persistence enabled toggle (localStorage).
 * - Single-click "Clear All Inventory & Topology Data" with confirmation.
 * - Explicit explanations that data remains local and unencrypted.
 */

import { useState, type FC } from 'react';
import { Database, Trash2, ShieldAlert } from 'lucide-react';
import { Button } from '../../../components/ui/Button.tsx';
import { Badge } from '../../../components/ui/Badge.tsx';
import { useI18n } from '../../../hooks/useI18n.ts';
import {
  isPersistenceEnabled,
  setPersistenceEnabled,
  clearAllTopologyData,
} from '../services/inventoryStorage.ts';

export interface InventoryPersistenceControlProps {
  deviceCount: number;
  onDataPurged: () => void;
}

export const InventoryPersistenceControl: FC<InventoryPersistenceControlProps> = ({
  deviceCount,
  onDataPurged,
}) => {
  const { t } = useI18n();
  const top = t.topology;
  const [persisting, setPersisting] = useState<boolean>(isPersistenceEnabled);
  const [showConfirmPurge, setShowConfirmPurge] = useState(false);

  const handleToggle = (checked: boolean) => {
    setPersistenceEnabled(checked);
    setPersisting(checked);
  };

  const handlePurge = () => {
    clearAllTopologyData();
    setShowConfirmPurge(false);
    onDataPurged();
  };

  return (
    <div className="p-4 sm:p-5 rounded-2xl border border-nd-border bg-nd-surface text-nd-text space-y-4">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div className="space-y-0.5">
          <div className="flex items-center gap-2">
            <Database className="w-4 h-4 text-nd-teal" aria-hidden="true" />
            <h4 className="font-heading font-bold text-sm text-nd-text">
              Local Storage & Privacy Preferences
            </h4>
            <Badge variant={persisting ? 'teal' : 'neutral'} size="sm">
              {persisting ? 'Persistent Storage Active' : 'Session Memory Only'}
            </Badge>
          </div>
          <p className="text-xs text-nd-text-secondary">
            {persisting
              ? 'Topology data is saved unencrypted in this local browser profile. It will persist across refreshes.'
              : 'Topology data is kept strictly in volatile session memory. Closing or refreshing the tab clears all data.'}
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

      {/* Clear All Action Bar */}
      <div className="pt-3 border-t border-nd-border/60 flex items-center justify-between gap-3 text-xs">
        <span className="text-nd-text-secondary font-mono">
          Current Inventory: <strong className="text-nd-text">{deviceCount}</strong> device(s)
        </span>

        {!showConfirmPurge ? (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setShowConfirmPurge(true)}
            className="text-nd-status-offline hover:bg-nd-status-offline-bg text-xs"
          >
            <Trash2 className="w-3.5 h-3.5 me-1" />
            Clear All Inventory Data
          </Button>
        ) : (
          <div className="flex items-center gap-2 p-2 rounded-lg bg-nd-status-offline-bg border border-nd-status-offline/30 animate-in fade-in duration-200">
            <ShieldAlert className="w-4 h-4 text-nd-status-offline shrink-0" />
            <span className="text-nd-status-offline text-xs font-semibold">
              Delete all {deviceCount} devices permanently?
            </span>
            <Button
              variant="primary"
              size="sm"
              onClick={handlePurge}
              className="bg-nd-status-offline hover:bg-nd-status-offline/90 text-nd-surface text-xs h-7 px-2"
            >
              Confirm Purge
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setShowConfirmPurge(false)}
              className="text-xs h-7 px-2"
            >
              Cancel
            </Button>
          </div>
        )}
      </div>
    </div>
  );
};
