import { useState, type FC } from 'react';
import {
  X,
  ShieldCheck,
  Clock,
  HelpCircle,
  HardDrive,
  Network,
  Cpu,
  FileText,
  Trash2,
  Edit2,
  ExternalLink,
  Unlink,
} from 'lucide-react';
import type { InventoryDevice, DeviceEvidenceState, TopologyLink } from '../types/inventory.ts';
import { Badge } from '../../../components/ui/Badge.tsx';
import { Button } from '../../../components/ui/Button.tsx';
import { useI18n } from '../../../hooks/useI18n.ts';

export interface DeviceDetailDrawerProps {
  device: InventoryDevice | null;
  connectedLinks: TopologyLink[];
  allDevices: InventoryDevice[];
  onClose: () => void;
  onEditDevice: (device: InventoryDevice) => void;
  onDeleteDevice: (deviceId: string) => void;
  onDeleteLink: (linkId: string) => void;
  onUpdateNotes: (deviceId: string, notes: string) => void;
}

export const DeviceDetailDrawer: FC<DeviceDetailDrawerProps> = ({
  device,
  connectedLinks,
  allDevices,
  onClose,
  onEditDevice,
  onDeleteDevice,
  onDeleteLink,
  onUpdateNotes,
}) => {
  const { t } = useI18n();
  const top = t.topology;

  const [notesText, setNotesText] = useState(device?.customNotes ?? '');
  const [isEditingNotes, setIsEditingNotes] = useState(false);

  if (!device) return null;

  const deviceMap = new Map<string, InventoryDevice>(allDevices.map((d) => [d.id, d]));

  const handleSaveNotes = () => {
    onUpdateNotes(device.id, notesText);
    setIsEditingNotes(false);
  };

  const renderEvidenceBadge = (state: DeviceEvidenceState) => {
    switch (state) {
      case 'user-confirmed':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium bg-emerald-50 text-emerald-700 border border-emerald-200">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
            {top.evidenceConfirmed}
          </span>
        );
      case 'lease-recorded-active':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium bg-sky-50 text-sky-700 border border-sky-200">
            <Clock className="w-3.5 h-3.5 text-sky-600" />
            {top.evidenceLeaseActive}
          </span>
        );
      case 'lease-recorded-expired':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium bg-amber-50 text-amber-700 border border-amber-200">
            <Clock className="w-3.5 h-3.5 text-amber-600" />
            {top.evidenceLeaseExpired}
          </span>
        );
      case 'inferred-gateway':
      default:
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium bg-indigo-50 text-indigo-700 border border-indigo-200">
            <HelpCircle className="w-3.5 h-3.5 text-indigo-600" />
            {top.evidenceInferredGateway}
          </span>
        );
    }
  };

  return (
    <div className="fixed inset-y-0 end-0 z-50 w-full max-w-md bg-nd-surface border-s border-nd-border shadow-2xl flex flex-col animate-in slide-in-from-right duration-200">
      {/* Drawer Header */}
      <div className="p-4 sm:p-5 border-b border-nd-border bg-nd-bg-secondary flex items-start justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <h3 className="font-heading font-extrabold text-lg text-nd-text">
              {device.name}
            </h3>
            {device.isGateway && (
              <Badge variant="teal" size="sm">
                {top.gatewayBadge}
              </Badge>
            )}
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-mono text-xs px-2 py-0.5 rounded bg-nd-surface-stone text-nd-text-secondary capitalize">
              {device.category}
            </span>
            {renderEvidenceBadge(device.evidenceState)}
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="p-1.5 rounded-lg hover:bg-nd-surface-stone text-nd-text-tertiary hover:text-nd-text transition-colors"
          aria-label={t.common.close}
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Drawer Scrollable Content */}
      <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-6 text-sm">
        {/* Section 1: Network Identifiers */}
        <div className="space-y-3">
          <h4 className="text-xs font-mono uppercase tracking-wider text-nd-text-tertiary font-semibold flex items-center gap-1.5">
            <Network className="w-4 h-4 text-blue-600" />
            {top.networkIdentifiers}
          </h4>
          <div className="bg-nd-bg-secondary rounded-lg p-3 border border-nd-border space-y-2 text-xs">
            <div className="flex justify-between items-center py-1 border-b border-nd-border">
              <span className="text-nd-text-tertiary">{top.deviceIp}</span>
              <span className="font-mono font-bold text-nd-text">
                <bdi>{device.network.primaryIp ?? top.valNone}</bdi>
              </span>
            </div>
            <div className="flex justify-between items-center py-1 border-b border-nd-border">
              <span className="text-nd-text-tertiary">{top.subnet}</span>
              <span className="font-mono text-nd-text-secondary">
                <bdi>{device.network.subnet ?? top.valNotAssigned}</bdi>
              </span>
            </div>
            <div className="flex justify-between items-center py-1 border-b border-nd-border">
              <span className="text-nd-text-tertiary">{top.deviceMac}</span>
              <span className="font-mono text-nd-text-secondary">
                <bdi>{device.network.maskedMac ?? top.valNone}</bdi>
              </span>
            </div>
            <div className="flex justify-between items-center py-1">
              <span className="text-nd-text-tertiary">{top.sanitizedHostname}</span>
              <span className="font-mono text-nd-text-secondary">
                <bdi>{device.network.hostname ?? top.valNone}</bdi>
                {device.network.hostnameIsUncertain && (
                  <span className="ms-1 text-[10px] text-amber-600 italic">
                    ({top.unverified})
                  </span>
                )}
              </span>
            </div>
          </div>
        </div>

        {/* Section 2: Hardware Profile */}
        <div className="space-y-3">
          <h4 className="text-xs font-mono uppercase tracking-wider text-nd-text-tertiary font-semibold flex items-center gap-1.5">
            <Cpu className="w-4 h-4 text-teal-600" />
            {top.hwProfile}
          </h4>
          <div className="bg-nd-bg-secondary rounded-lg p-3 border border-nd-border space-y-2 text-xs">
            <div className="flex justify-between items-center py-1 border-b border-nd-border">
              <span className="text-nd-text-tertiary">{top.manufacturer}</span>
              <span className="font-medium text-nd-text">
                {device.hardware.manufacturer ?? top.valUnknown}
              </span>
            </div>
            <div className="flex justify-between items-center py-1 border-b border-nd-border">
              <span className="text-nd-text-tertiary">{top.modelName}</span>
              <span className="font-medium text-nd-text">
                {device.hardware.model ?? top.valUnknown}
              </span>
            </div>
            <div className="flex justify-between items-center py-1">
              <span className="text-nd-text-tertiary">{top.catalogVerification}</span>
              <span>
                {device.hardware.isCatalogVerified ? (
                  <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                    {top.catalogVerifiedModel}
                  </span>
                ) : (
                  <span className="text-slate-400 italic">{top.unverifiedUserEntry}</span>
                )}
              </span>
            </div>
          </div>
        </div>

        {/* Section 3: Network Interfaces */}
        <div className="space-y-3">
          <div className="flex justify-between items-center">
            <h4 className="text-xs font-mono uppercase tracking-wider text-nd-text-tertiary font-semibold flex items-center gap-1.5">
              <HardDrive className="w-4 h-4 text-nd-text-secondary" />
              {top.deviceInterfaces} ({device.interfaces.length})
            </h4>
          </div>
          {device.interfaces.length > 0 ? (
            <div className="space-y-2">
              {device.interfaces.map((iface) => (
                <div
                  key={iface.id}
                  className="bg-nd-bg-secondary p-2.5 rounded-lg border border-nd-border flex items-center justify-between text-xs"
                >
                  <div>
                    <span className="font-mono font-bold text-nd-text">{iface.name}</span>
                    <span className="ms-2 font-mono text-[10px] text-nd-text-tertiary">
                      {iface.type}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    {iface.speedMbps && (
                      <span className="font-mono text-[11px] bg-nd-surface-stone px-1.5 py-0.5 rounded text-nd-text-secondary">
                        {iface.speedMbps} Mbps
                      </span>
                    )}
                    {iface.macAddress && (
                      <span className="font-mono text-[10px] text-nd-text-tertiary">
                        <bdi>{iface.macAddress}</bdi>
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-slate-400 italic">{top.noInterfacesDeclared}</p>
          )}
        </div>

        {/* Section 4: Connected Links */}
        <div className="space-y-3">
          <h4 className="text-xs font-mono uppercase tracking-wider text-nd-text-tertiary font-semibold flex items-center gap-1.5">
            <ExternalLink className="w-4 h-4 text-blue-600" />
            {top.connectedDevices} ({connectedLinks.length})
          </h4>
          {connectedLinks.length > 0 ? (
            <div className="space-y-2">
              {connectedLinks.map((link) => {
                const otherDeviceId =
                  link.sourceDeviceId === device.id ? link.targetDeviceId : link.sourceDeviceId;
                const otherDevice = deviceMap.get(otherDeviceId);

                return (
                  <div
                    key={link.id}
                    className="bg-nd-bg-secondary p-2.5 rounded-lg border border-nd-border flex items-center justify-between text-xs"
                  >
                    <div>
                      <span className="font-heading font-bold text-nd-text">
                        {otherDevice?.name ?? top.unknownDevice}
                      </span>
                      <div className="flex items-center gap-2 mt-0.5">
                        <span className="font-mono text-[10px] text-nd-text-tertiary">
                          {link.medium} · {link.relationshipType}
                        </span>
                        {link.linkSpeedMbps && (
                          <span className="font-mono text-[10px] text-nd-text-secondary">
                            {link.linkSpeedMbps}M
                          </span>
                        )}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        if (window.confirm(top.deleteLinkConfirm)) {
                          onDeleteLink(link.id);
                        }
                      }}
                      className="p-1.5 rounded hover:bg-red-50 text-slate-400 hover:text-red-600 transition-colors"
                      title={top.removeLinkTitle}
                    >
                      <Unlink className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="text-xs text-slate-400 italic">{top.noActiveLinks}</p>
          )}
        </div>

        {/* Section 5: Data Provenance */}
        <div className="space-y-3">
          <h4 className="text-xs font-mono uppercase tracking-wider text-nd-text-tertiary font-semibold flex items-center gap-1.5">
            <FileText className="w-4 h-4 text-amber-600" />
            {top.provenance}
          </h4>
          <div className="bg-nd-bg-secondary rounded-lg p-3 border border-nd-border space-y-1.5 text-xs">
            <div className="flex justify-between py-0.5">
              <span className="text-nd-text-tertiary">{top.provenanceSource}:</span>
              <span className="font-mono font-medium text-nd-text">
                {device.provenance.source}
              </span>
            </div>
            <div className="flex justify-between py-0.5">
              <span className="text-nd-text-tertiary">{top.confidence}:</span>
              <span className="font-mono text-nd-text-secondary capitalize">
                {device.provenance.confidence}
              </span>
            </div>
            {device.provenance.importedAt && (
              <div className="flex justify-between py-0.5">
                <span className="text-nd-text-tertiary">{top.provenanceTimestamp}:</span>
                <span className="font-mono text-nd-text-secondary">
                  {new Date(device.provenance.importedAt).toLocaleString()}
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Section 6: Operational Notes */}
        <div className="space-y-2">
          <div className="flex justify-between items-center">
            <h4 className="text-xs font-mono uppercase tracking-wider text-nd-text-tertiary font-semibold">
              {top.notes}
            </h4>
            {!isEditingNotes && (
              <button
                type="button"
                onClick={() => setIsEditingNotes(true)}
                className="text-xs text-blue-600 hover:underline font-medium"
              >
                {top.editNotesBtn}
              </button>
            )}
          </div>
          {isEditingNotes ? (
            <div className="space-y-2">
              <textarea
                value={notesText}
                onChange={(e) => setNotesText(e.target.value)}
                rows={3}
                className="w-full text-xs p-2.5 bg-nd-bg-secondary border border-nd-border rounded-lg focus:outline-none focus:border-blue-600 focus:bg-nd-surface"
                placeholder={top.notesPlaceholder}
              />
              <div className="flex justify-end gap-2">
                <Button size="sm" variant="ghost" onClick={() => setIsEditingNotes(false)}>
                  {top.cancel}
                </Button>
                <Button size="sm" variant="primary" onClick={handleSaveNotes}>
                  {top.saveChanges}
                </Button>
              </div>
            </div>
          ) : (
            <p className="text-xs text-nd-text-secondary bg-nd-bg-secondary p-2.5 rounded-lg border border-nd-border min-h-[48px]">
              {device.customNotes ? (
                device.customNotes
              ) : (
                <span className="text-slate-400 italic">{top.noNotesAdded}</span>
              )}
            </p>
          )}
        </div>
      </div>

      {/* Drawer Action Footer */}
      <div className="p-4 border-t border-nd-border bg-nd-bg-secondary flex items-center justify-between gap-3">
        <Button
          variant="outline"
          size="sm"
          className="text-red-600 border-red-200 hover:bg-red-50"
          onClick={() => {
            if (window.confirm(top.deleteDeviceConfirm)) {
              onDeleteDevice(device.id);
            }
          }}
        >
          <Trash2 className="w-3.5 h-3.5 me-1.5" />
          {top.deleteDevice}
        </Button>

        <Button variant="primary" size="sm" onClick={() => onEditDevice(device)}>
          <Edit2 className="w-3.5 h-3.5 me-1.5" />
          {top.editDevice}
        </Button>
      </div>
    </div>
  );
};
