import React, { useState, useEffect, startTransition, type FC } from 'react';
import { Modal } from '../../../components/ui/Modal.tsx';
import { Button } from '../../../components/ui/Button.tsx';
import type { InventoryDevice, LinkMedium, LinkRelationshipType } from '../types/inventory.ts';
import { useI18n } from '../../../hooks/useI18n.ts';

export interface LinkEditorModalProps {
  isOpen: boolean;
  sourceDeviceId: string | null;
  targetDeviceId: string | null;
  allDevices: InventoryDevice[];
  onClose: () => void;
  onSave: (data: {
    sourceDeviceId: string;
    targetDeviceId: string;
    medium: LinkMedium;
    relationshipType: LinkRelationshipType;
    linkSpeedMbps?: number;
    notes?: string;
  }) => void;
}

export const LinkEditorModal: FC<LinkEditorModalProps> = ({
  isOpen,
  sourceDeviceId,
  targetDeviceId,
  allDevices,
  onClose,
  onSave,
}) => {
  const { t } = useI18n();
  const top = t.topology;

  const [sourceId, setSourceId] = useState(sourceDeviceId ?? '');
  const [targetId, setTargetId] = useState(targetDeviceId ?? '');
  const [medium, setMedium] = useState<LinkMedium>('ethernet');
  const [relationshipType, setRelationshipType] = useState<LinkRelationshipType>('physical-cable');
  const [speedMbps, setSpeedMbps] = useState(1000);
  const [notes, setNotes] = useState('');
  const [validationError, setValidationError] = useState<string | null>(null);

  useEffect(() => {
    startTransition(() => {
      setSourceId(sourceDeviceId ?? '');
      setTargetId(targetDeviceId ?? '');
      setMedium('ethernet');
      setRelationshipType('physical-cable');
      setSpeedMbps(1000);
      setNotes('');
      setValidationError(null);
    });
  }, [sourceDeviceId, targetDeviceId, isOpen]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!sourceId || !targetId) {
      setValidationError(top.linkSelectSourceError);
      return;
    }
    if (sourceId === targetId) {
      setValidationError(top.linkSelfError);
      return;
    }

    onSave({
      sourceDeviceId: sourceId,
      targetDeviceId: targetId,
      medium,
      relationshipType,
      linkSpeedMbps: speedMbps,
      notes: notes.trim() || undefined,
    });
    onClose();
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={top.addLink}>
      <form onSubmit={handleSubmit} className="space-y-4">
        {validationError && (
          <div className="p-2.5 rounded-lg bg-red-50 text-red-700 text-xs border border-red-200">
            {validationError}
          </div>
        )}

        {/* Source Device */}
        <div>
          <label className="block text-xs font-semibold text-nd-text-secondary mb-1">
            {top.sourceDevice} *
          </label>
          <select
            value={sourceId}
            required
            onChange={(e) => {
              setSourceId(e.target.value);
              setValidationError(null);
            }}
            className="w-full text-sm px-3 py-2 bg-nd-bg-secondary border border-nd-border rounded-lg focus:outline-none focus:border-blue-600 cursor-pointer"
          >
            <option value="">{top.linkSelectSourcePlaceholder}</option>
            {allDevices.map((d) => (
              <option key={d.id} value={d.id} disabled={d.id === targetId}>
                {d.name} ({d.category})
              </option>
            ))}
          </select>
        </div>

        {/* Target Device */}
        <div>
          <label className="block text-xs font-semibold text-nd-text-secondary mb-1">
            {top.targetDevice} *
          </label>
          <select
            value={targetId}
            required
            onChange={(e) => {
              setTargetId(e.target.value);
              setValidationError(null);
            }}
            className="w-full text-sm px-3 py-2 bg-nd-bg-secondary border border-nd-border rounded-lg focus:outline-none focus:border-blue-600 cursor-pointer"
          >
            <option value="">{top.linkSelectTargetPlaceholder}</option>
            {allDevices.map((d) => (
              <option key={d.id} value={d.id} disabled={d.id === sourceId}>
                {d.name} ({d.category})
              </option>
            ))}
          </select>
        </div>

        {/* Medium & Relationship */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-nd-text-secondary mb-1">
              {top.linkMedium}
            </label>
            <select
              value={medium}
              onChange={(e) => {
                const val = e.target.value as LinkMedium;
                setMedium(val);
                if (val === 'wifi') {
                  setRelationshipType('wireless-association');
                } else if (val === 'ethernet' || val === 'fiber') {
                  setRelationshipType('physical-cable');
                }
              }}
              className="w-full text-sm px-3 py-2 bg-nd-bg-secondary border border-nd-border rounded-lg focus:outline-none focus:border-blue-600 cursor-pointer"
            >
              <option value="ethernet">{top.mediumEthernet}</option>
              <option value="wifi">{top.mediumWifi}</option>
              <option value="fiber">{top.mediumFiber}</option>
              <option value="virtual">{top.mediumVirtual}</option>
              <option value="unknown">{top.valUnknown}</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-nd-text-secondary mb-1">
              {top.linkType}
            </label>
            <select
              value={relationshipType}
              onChange={(e) => setRelationshipType(e.target.value as LinkRelationshipType)}
              className="w-full text-sm px-3 py-2 bg-nd-bg-secondary border border-nd-border rounded-lg focus:outline-none focus:border-blue-600 cursor-pointer"
            >
              <option value="physical-cable">{top.linkPhysical}</option>
              <option value="wireless-association">{top.linkWireless}</option>
              <option value="logical-subnet">{top.linkLogical}</option>
              <option value="inferred-gateway">{top.linkInferred}</option>
            </select>
          </div>
        </div>

        {/* Speed */}
        <div>
          <label className="block text-xs font-semibold text-nd-text-secondary mb-1">
            {top.linkSpeed} (Mbps)
          </label>
          <div className="flex items-center gap-2">
            {[100, 1000, 2500, 10000].map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setSpeedMbps(preset)}
                className={`px-2.5 py-1 text-xs rounded-md font-mono border transition-colors ${
                  speedMbps === preset
                    ? 'bg-blue-50 border-blue-600 text-blue-700 font-bold'
                    : 'bg-nd-bg-secondary border-nd-border text-nd-text-secondary hover:bg-nd-surface-stone'
                }`}
              >
                {preset >= 1000 ? `${preset / 1000}G` : `${preset}M`}
              </button>
            ))}
            <input
              type="number"
              value={speedMbps}
              onChange={(e) => setSpeedMbps(parseInt(e.target.value, 10) || 1000)}
              className="w-24 text-sm px-2 py-1 font-mono text-center bg-nd-bg-secondary border border-nd-border rounded-lg"
            />
          </div>
        </div>

        {/* Notes */}
        <div>
          <label className="block text-xs font-semibold text-nd-text-secondary mb-1">
            {top.notes}
          </label>
          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="e.g. Patch cable to port 4, Port channel 1"
            className="w-full text-xs px-3 py-2 bg-nd-bg-secondary border border-nd-border rounded-lg focus:outline-none focus:border-blue-600"
          />
        </div>

        {/* Footer */}
        <div className="flex justify-end gap-2 pt-2 border-t border-nd-border">
          <Button type="button" variant="ghost" onClick={onClose}>
            {top.cancel}
          </Button>
          <Button type="submit" variant="primary">
            {top.addLink}
          </Button>
        </div>
      </form>
    </Modal>
  );
};
