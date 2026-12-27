import type { FC } from 'react';
import { Copy, Edit3, ExternalLink, Layers, Link2, Trash2 } from 'lucide-react';
import type { InventoryDevice, ManualDeviceStatus, TopologyLink } from '../../topology/types/inventory.ts';
import type { MapGroup } from '../types.ts';
import {
  getCategoryMeta,
  getConnectionStyle,
  MANUAL_STATUS_META,
} from '../services/homelabCatalog.ts';
import { HomeLabCategoryIcon } from './HomeLabIcons.tsx';
import { useI18n } from '../../../hooks/useI18n.ts';
import { Card } from '../../../components/ui/Card.tsx';

export interface HomeLabInspectorPanelProps {
  selectedDevice: InventoryDevice | null;
  selectedLink: TopologyLink | null;
  selectedGroup: MapGroup | null;
  devices: InventoryDevice[];
  groups: MapGroup[];
  onEditDevice: (device: InventoryDevice) => void;
  onDuplicateDevice: (device: InventoryDevice) => void;
  onRequestDeleteDevice: (device: InventoryDevice) => void;
  onChangeDeviceStatus: (deviceId: string, status: ManualDeviceStatus) => void;
  onEditLink: (link: TopologyLink) => void;
  onRequestDeleteLink: (link: TopologyLink) => void;
  onRenameGroup: (group: MapGroup) => void;
  onRequestDeleteGroup: (group: MapGroup) => void;
}

export const HomeLabInspectorPanel: FC<HomeLabInspectorPanelProps> = ({
  selectedDevice,
  selectedLink,
  selectedGroup,
  devices,
  groups,
  onEditDevice,
  onDuplicateDevice,
  onRequestDeleteDevice,
  onChangeDeviceStatus,
  onEditLink,
  onRequestDeleteLink,
  onRenameGroup,
  onRequestDeleteGroup,
}) => {
  const { t } = useI18n();
  const hl = t.homelab;

  const deviceMap = new Map(devices.map((d) => [d.id, d]));
  const groupMap = new Map(groups.map((g) => [g.id, g]));

  const statusLabels: Record<ManualDeviceStatus, string> = {
    operational: hl.statusOperational,
    maintenance: hl.statusMaintenance,
    offline: hl.statusOffline,
    planned: hl.statusPlanned,
    unknown: hl.statusUnknown,
  };

  if (selectedDevice) {
    const catMeta = getCategoryMeta(selectedDevice.category);
    const status = selectedDevice.manualStatus ?? 'unknown';
    const group = selectedDevice.groupId ? groupMap.get(selectedDevice.groupId) : null;

    return (
      <Card
        variant="surface"
        className="p-4 space-y-4"
        data-testid="homelab-node-inspector"
      >
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-nd-forest/10 border border-nd-forest/20 flex items-center justify-center text-nd-forest shrink-0">
              <HomeLabCategoryIcon category={selectedDevice.category} className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h4 className="font-heading font-bold text-sm text-nd-text-primary truncate">
                {selectedDevice.name}
              </h4>
              <p className="text-xs text-nd-text-muted">{catMeta.defaultLabel}</p>
            </div>
          </div>
          <span
            className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-semibold border ${MANUAL_STATUS_META[status].badgeClass}`}
          >
            <span
              className="w-1.5 h-1.5 rounded-full"
              style={{ backgroundColor: MANUAL_STATUS_META[status].dotHex }}
            />
            {statusLabels[status]}
          </span>
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="inspector-manual-status"
            className="block text-[11px] font-semibold uppercase tracking-wider text-nd-text-muted"
          >
            {hl.nodeStatusLabel}
          </label>
          <select
            id="inspector-manual-status"
            value={status}
            onChange={(e) =>
              onChangeDeviceStatus(selectedDevice.id, e.target.value as ManualDeviceStatus)
            }
            className="w-full px-2.5 py-1.5 rounded-md border border-nd-border bg-nd-bg text-xs text-nd-text-primary"
          >
            {(Object.keys(statusLabels) as ManualDeviceStatus[]).map((key) => (
              <option key={key} value={key}>
                {statusLabels[key]}
              </option>
            ))}
          </select>
          <p className="text-[11px] text-nd-text-muted">{hl.manualStatusNotice}</p>
        </div>

        <dl className="grid grid-cols-1 gap-2 text-xs border-t border-nd-border pt-3">
          {selectedDevice.network.primaryIp && (
            <div className="flex justify-between gap-2">
              <dt className="text-nd-text-muted">IP</dt>
              <dd className="font-mono text-nd-text-primary">
                <bdi dir="ltr">{selectedDevice.network.primaryIp}</bdi>
              </dd>
            </div>
          )}
          {selectedDevice.network.hostname && (
            <div className="flex justify-between gap-2">
              <dt className="text-nd-text-muted">Hostname</dt>
              <dd className="font-mono text-nd-text-primary">
                <bdi dir="ltr">{selectedDevice.network.hostname}</bdi>
              </dd>
            </div>
          )}
          {selectedDevice.networkAssignment && (
            <div className="flex justify-between gap-2">
              <dt className="text-nd-text-muted">Network</dt>
              <dd className="font-mono text-nd-text-primary">
                <bdi dir="ltr">{selectedDevice.networkAssignment}</bdi>
              </dd>
            </div>
          )}
          {(selectedDevice.hardware.manufacturer || selectedDevice.hardware.model) && (
            <div className="flex justify-between gap-2">
              <dt className="text-nd-text-muted">Hardware</dt>
              <dd className="text-nd-text-primary">
                {[selectedDevice.hardware.manufacturer, selectedDevice.hardware.model]
                  .filter(Boolean)
                  .join(' ')}
              </dd>
            </div>
          )}
          {group && (
            <div className="flex justify-between gap-2">
              <dt className="text-nd-text-muted">{hl.nodeGroupLabel}</dt>
              <dd className="text-nd-text-primary font-medium">{group.name}</dd>
            </div>
          )}
        </dl>

        {selectedDevice.description && (
          <p className="text-xs text-nd-text-secondary leading-relaxed border-t border-nd-border pt-2.5">
            {selectedDevice.description}
          </p>
        )}

        {selectedDevice.managementUrl && (
          <a
            href={selectedDevice.managementUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-nd-forest hover:underline"
          >
            <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{hl.openManagementUrl}</span>
          </a>
        )}

        <div className="flex flex-wrap gap-2 pt-2 border-t border-nd-border">
          <button
            type="button"
            onClick={() => onEditDevice(selectedDevice)}
            data-testid="homelab-edit-node-btn"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold bg-nd-forest text-nd-text-inverse hover:bg-nd-forest-hover cursor-pointer"
          >
            <Edit3 className="w-3.5 h-3.5" />
            <span>{hl.editNode}</span>
          </button>
          <button
            type="button"
            onClick={() => onDuplicateDevice(selectedDevice)}
            data-testid="homelab-duplicate-node-btn"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold bg-nd-bg-secondary border border-nd-border text-nd-text hover:bg-nd-surface cursor-pointer"
          >
            <Copy className="w-3.5 h-3.5" />
            <span>{hl.duplicateNode}</span>
          </button>
          <button
            type="button"
            onClick={() => onRequestDeleteDevice(selectedDevice)}
            data-testid="homelab-delete-node-btn"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold bg-nd-offline-bg text-nd-offline border border-nd-offline/30 hover:opacity-90 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>{hl.deleteNode}</span>
          </button>
        </div>
      </Card>
    );
  }

  if (selectedLink) {
    const src = deviceMap.get(selectedLink.sourceDeviceId);
    const dst = deviceMap.get(selectedLink.targetDeviceId);
    const style = getConnectionStyle(selectedLink.relationshipType, selectedLink.medium);

    return (
      <Card
        variant="surface"
        className="p-4 space-y-4"
        data-testid="homelab-link-inspector"
      >
        <div className="flex items-center gap-2">
          <Link2 className="w-4 h-4 text-nd-brass" />
          <h4 className="font-heading font-bold text-sm text-nd-text-primary">
            {hl.connectionDetails}
          </h4>
        </div>
        <div className="text-xs space-y-1.5">
          <p className="font-semibold text-nd-text-primary">
            {src?.name ?? '?'} → {dst?.name ?? '?'}
          </p>
          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-nd-bg-secondary border border-nd-border">
            {style.isPhysical ? hl.physicalLabel : hl.logicalLabel}: {style.defaultLabel}
          </span>
          {selectedLink.label && (
            <p className="text-nd-text-secondary">Label: {selectedLink.label}</p>
          )}
          {selectedLink.vlanId && (
            <p className="text-nd-text-secondary font-mono">
              VLAN: <bdi dir="ltr">{selectedLink.vlanId}</bdi>
            </p>
          )}
          {selectedLink.linkSpeedMbps && (
            <p className="text-nd-text-secondary font-mono">
              Speed: <bdi dir="ltr">{selectedLink.linkSpeedMbps} Mbps</bdi>
            </p>
          )}
          {selectedLink.notes && (
            <p className="text-nd-text-secondary">{selectedLink.notes}</p>
          )}
        </div>
        <div className="flex flex-wrap gap-2 pt-2 border-t border-nd-border">
          <button
            type="button"
            onClick={() => onEditLink(selectedLink)}
            data-testid="homelab-edit-link-btn"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold bg-nd-forest text-nd-text-inverse hover:bg-nd-forest-hover cursor-pointer"
          >
            <Edit3 className="w-3.5 h-3.5" />
            <span>{hl.editConnection}</span>
          </button>
          <button
            type="button"
            onClick={() => onRequestDeleteLink(selectedLink)}
            data-testid="homelab-delete-link-btn"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold bg-nd-offline-bg text-nd-offline border border-nd-offline/30 hover:opacity-90 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>{hl.deleteConnection}</span>
          </button>
        </div>
      </Card>
    );
  }

  if (selectedGroup) {
    return (
      <Card variant="surface" className="p-4 space-y-4" data-testid="homelab-group-inspector">
        <div className="flex items-center gap-2">
          <Layers className="w-4 h-4 text-nd-forest" />
          <h4 className="font-heading font-bold text-sm text-nd-text-primary">
            {selectedGroup.name}
          </h4>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => onRenameGroup(selectedGroup)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold bg-nd-forest text-nd-text-inverse cursor-pointer"
          >
            <Edit3 className="w-3.5 h-3.5" />
            <span>{hl.renameGroup}</span>
          </button>
          <button
            type="button"
            onClick={() => onRequestDeleteGroup(selectedGroup)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold bg-nd-offline-bg text-nd-offline border border-nd-offline/30 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>{hl.deleteGroup}</span>
          </button>
        </div>
      </Card>
    );
  }

  return (
    <Card variant="surface" className="p-4 text-xs text-nd-text-secondary leading-relaxed">
      {hl.selectPrompt}
    </Card>
  );
};
