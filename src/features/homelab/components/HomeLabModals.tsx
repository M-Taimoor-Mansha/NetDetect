import { useState, useEffect, type FC, type ReactNode } from 'react';
import { AlertTriangle, X } from 'lucide-react';
import type {
  InventoryDevice,
  ManualDeviceStatus,
  NetworkDeviceCategory,
  TopologyLink,
} from '../../topology/types/inventory.ts';
import type {
  HomeLabImportPreview,
  HomeLabTemplateId,
  MapGroup,
  MapGroupCategory,
} from '../types.ts';
import {
  HOMELAB_CATEGORY_CATALOG,
  HOMELAB_CONNECTION_STYLES,
} from '../services/homelabCatalog.ts';
import { HOMELAB_TEMPLATES } from '../services/homelabTemplates.ts';
import { useI18n } from '../../../hooks/useI18n.ts';

const ModalShell: FC<{
  title: string;
  onClose: () => void;
  children: ReactNode;
  testId?: string;
}> = ({ title, onClose, children, testId }) => {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      data-testid={testId}
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-xl bg-nd-surface border border-nd-border shadow-xl p-5 space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3 border-b border-nd-border pb-3">
          <h3 className="font-heading text-base font-bold text-nd-text-primary">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="p-1.5 rounded-md text-nd-text-muted hover:text-nd-text-primary hover:bg-nd-bg-secondary cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
};

export interface NodeFormValues {
  name: string;
  category: NetworkDeviceCategory;
  manualStatus: ManualDeviceStatus;
  primaryIp: string;
  hostname: string;
  model: string;
  managementUrl: string;
  networkAssignment: string;
  groupId: string;
  description: string;
  customNotes: string;
}

export const HomeLabNodeModal: FC<{
  initialDevice?: InventoryDevice | null;
  groups: MapGroup[];
  onClose: () => void;
  onSubmit: (values: NodeFormValues) => void;
}> = ({ initialDevice, groups, onClose, onSubmit }) => {
  const { t } = useI18n();
  const hl = t.homelab;

  const [values, setValues] = useState<NodeFormValues>({
    name: initialDevice?.name ?? '',
    category: initialDevice?.category ?? 'server',
    manualStatus: initialDevice?.manualStatus ?? 'unknown',
    primaryIp: initialDevice?.network.primaryIp ?? '',
    hostname: initialDevice?.network.hostname ?? '',
    model: initialDevice?.hardware.model ?? '',
    managementUrl: initialDevice?.managementUrl ?? '',
    networkAssignment: initialDevice?.networkAssignment ?? '',
    groupId: initialDevice?.groupId ?? '',
    description: initialDevice?.description ?? '',
    customNotes: initialDevice?.customNotes ?? '',
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!values.name.trim()) return;
    onSubmit(values);
  };

  return (
    <ModalShell
      title={initialDevice ? hl.editNode : hl.addNode}
      onClose={onClose}
      testId="homelab-node-modal"
    >
      <form onSubmit={handleSubmit} className="space-y-3 text-xs">
        <div>
          <label className="block font-semibold text-nd-text-primary mb-1">
            {hl.nodeNameLabel}
          </label>
          <input
            type="text"
            required
            value={values.name}
            onChange={(e) => setValues({ ...values, name: e.target.value })}
            data-testid="homelab-node-name-input"
            className="w-full px-3 py-2 rounded-md border border-nd-border bg-nd-bg text-nd-text-primary"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block font-semibold text-nd-text-primary mb-1">
              {hl.nodeCategoryLabel}
            </label>
            <select
              value={values.category}
              onChange={(e) =>
                setValues({ ...values, category: e.target.value as NetworkDeviceCategory })
              }
              data-testid="homelab-node-category-select"
              className="w-full px-3 py-2 rounded-md border border-nd-border bg-nd-bg text-nd-text-primary"
            >
              {HOMELAB_CATEGORY_CATALOG.map((c) => (
                <option key={c.category} value={c.category}>
                  {c.defaultLabel}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block font-semibold text-nd-text-primary mb-1">
              {hl.nodeStatusLabel}
            </label>
            <select
              value={values.manualStatus}
              onChange={(e) =>
                setValues({ ...values, manualStatus: e.target.value as ManualDeviceStatus })
              }
              className="w-full px-3 py-2 rounded-md border border-nd-border bg-nd-bg text-nd-text-primary"
            >
              <option value="operational">{hl.statusOperational}</option>
              <option value="maintenance">{hl.statusMaintenance}</option>
              <option value="offline">{hl.statusOffline}</option>
              <option value="planned">{hl.statusPlanned}</option>
              <option value="unknown">{hl.statusUnknown}</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block font-semibold text-nd-text-primary mb-1">
              {hl.nodeIpLabel}
            </label>
            <input
              type="text"
              dir="ltr"
              value={values.primaryIp}
              onChange={(e) => setValues({ ...values, primaryIp: e.target.value })}
              placeholder="192.168.1.10"
              className="w-full px-3 py-2 rounded-md border border-nd-border bg-nd-bg font-mono text-nd-text-primary"
            />
          </div>
          <div>
            <label className="block font-semibold text-nd-text-primary mb-1">
              {hl.nodeHostnameLabel}
            </label>
            <input
              type="text"
              dir="ltr"
              value={values.hostname}
              onChange={(e) => setValues({ ...values, hostname: e.target.value })}
              placeholder="proxmox.lan"
              className="w-full px-3 py-2 rounded-md border border-nd-border bg-nd-bg font-mono text-nd-text-primary"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block font-semibold text-nd-text-primary mb-1">
              {hl.nodeNetworkLabel}
            </label>
            <input
              type="text"
              dir="ltr"
              value={values.networkAssignment}
              onChange={(e) => setValues({ ...values, networkAssignment: e.target.value })}
              placeholder="VLAN 20 · Servers"
              className="w-full px-3 py-2 rounded-md border border-nd-border bg-nd-bg text-nd-text-primary"
            />
          </div>
          <div>
            <label className="block font-semibold text-nd-text-primary mb-1">
              {hl.nodeGroupLabel}
            </label>
            <select
              value={values.groupId}
              onChange={(e) => setValues({ ...values, groupId: e.target.value })}
              className="w-full px-3 py-2 rounded-md border border-nd-border bg-nd-bg text-nd-text-primary"
            >
              <option value="">{hl.noGroupOption}</option>
              {groups.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block font-semibold text-nd-text-primary mb-1">
              {hl.nodeModelLabel}
            </label>
            <input
              type="text"
              value={values.model}
              onChange={(e) => setValues({ ...values, model: e.target.value })}
              className="w-full px-3 py-2 rounded-md border border-nd-border bg-nd-bg text-nd-text-primary"
            />
          </div>
          <div>
            <label className="block font-semibold text-nd-text-primary mb-1">
              {hl.nodeUrlLabel}
            </label>
            <input
              type="url"
              dir="ltr"
              value={values.managementUrl}
              onChange={(e) => setValues({ ...values, managementUrl: e.target.value })}
              placeholder="https://192.168.1.10:8006"
              className="w-full px-3 py-2 rounded-md border border-nd-border bg-nd-bg font-mono text-nd-text-primary"
            />
          </div>
        </div>

        <div>
          <label className="block font-semibold text-nd-text-primary mb-1">
            {hl.nodeDescriptionLabel}
          </label>
          <textarea
            rows={2}
            value={values.description}
            onChange={(e) => setValues({ ...values, description: e.target.value })}
            className="w-full px-3 py-2 rounded-md border border-nd-border bg-nd-bg text-nd-text-primary"
          />
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-2 rounded-md border border-nd-border text-nd-text-secondary cursor-pointer"
          >
            {hl.cancel}
          </button>
          <button
            type="submit"
            data-testid="homelab-node-submit-btn"
            className="px-4 py-2 rounded-md bg-nd-forest text-nd-text-inverse font-semibold cursor-pointer"
          >
            {initialDevice ? hl.save : hl.create}
          </button>
        </div>
      </form>
    </ModalShell>
  );
};

export interface ConnectionFormValues {
  sourceDeviceId: string;
  targetDeviceId: string;
  styleId: string;
  label: string;
  linkSpeedMbps: string;
  vlanId: string;
  notes: string;
}

export const HomeLabConnectionModal: FC<{
  devices: InventoryDevice[];
  initialLink?: TopologyLink | null;
  initialSourceId?: string;
  initialTargetId?: string;
  onClose: () => void;
  onSubmit: (values: ConnectionFormValues) => void;
}> = ({ devices, initialLink, initialSourceId, initialTargetId, onClose, onSubmit }) => {
  const { t } = useI18n();
  const hl = t.homelab;

  const initialStyle = initialLink
    ? HOMELAB_CONNECTION_STYLES.find(
        (s) =>
          s.relationshipType === initialLink.relationshipType &&
          (initialLink.relationshipType !== 'physical-cable' || s.medium === initialLink.medium)
      )?.id ?? 'ethernet'
    : 'ethernet';

  const [values, setValues] = useState<ConnectionFormValues>({
    sourceDeviceId: initialLink?.sourceDeviceId ?? initialSourceId ?? devices[0]?.id ?? '',
    targetDeviceId: initialLink?.targetDeviceId ?? initialTargetId ?? devices[1]?.id ?? '',
    styleId: initialStyle,
    label: initialLink?.label ?? '',
    linkSpeedMbps: initialLink?.linkSpeedMbps ? String(initialLink.linkSpeedMbps) : '',
    vlanId: initialLink?.vlanId ?? '',
    notes: initialLink?.notes ?? '',
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmit(values);
  };

  return (
    <ModalShell
      title={initialLink ? hl.editConnection : hl.addConnection}
      onClose={onClose}
      testId="homelab-connection-modal"
    >
      <form onSubmit={handleSubmit} className="space-y-3 text-xs">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block font-semibold text-nd-text-primary mb-1">
              {hl.connSourceLabel}
            </label>
            <select
              value={values.sourceDeviceId}
              disabled={Boolean(initialLink)}
              onChange={(e) => setValues({ ...values, sourceDeviceId: e.target.value })}
              data-testid="homelab-conn-source"
              className="w-full px-3 py-2 rounded-md border border-nd-border bg-nd-bg text-nd-text-primary"
            >
              {devices.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block font-semibold text-nd-text-primary mb-1">
              {hl.connTargetLabel}
            </label>
            <select
              value={values.targetDeviceId}
              disabled={Boolean(initialLink)}
              onChange={(e) => setValues({ ...values, targetDeviceId: e.target.value })}
              data-testid="homelab-conn-target"
              className="w-full px-3 py-2 rounded-md border border-nd-border bg-nd-bg text-nd-text-primary"
            >
              {devices.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="block font-semibold text-nd-text-primary mb-1">
            {hl.connTypeLabel}
          </label>
          <select
            value={values.styleId}
            onChange={(e) => setValues({ ...values, styleId: e.target.value })}
            data-testid="homelab-conn-type"
            className="w-full px-3 py-2 rounded-md border border-nd-border bg-nd-bg text-nd-text-primary"
          >
            {HOMELAB_CONNECTION_STYLES.map((st) => (
              <option key={st.id} value={st.id}>
                {st.defaultLabel}
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block font-semibold text-nd-text-primary mb-1">
              {hl.connLabelField}
            </label>
            <input
              type="text"
              value={values.label}
              onChange={(e) => setValues({ ...values, label: e.target.value })}
              className="w-full px-3 py-2 rounded-md border border-nd-border bg-nd-bg text-nd-text-primary"
            />
          </div>
          <div>
            <label className="block font-semibold text-nd-text-primary mb-1">
              {hl.connSpeedLabel}
            </label>
            <input
              type="number"
              min="1"
              value={values.linkSpeedMbps}
              onChange={(e) => setValues({ ...values, linkSpeedMbps: e.target.value })}
              className="w-full px-3 py-2 rounded-md border border-nd-border bg-nd-bg text-nd-text-primary"
            />
          </div>
          <div>
            <label className="block font-semibold text-nd-text-primary mb-1">
              {hl.connVlanLabel}
            </label>
            <input
              type="text"
              dir="ltr"
              value={values.vlanId}
              onChange={(e) => setValues({ ...values, vlanId: e.target.value })}
              className="w-full px-3 py-2 rounded-md border border-nd-border bg-nd-bg text-nd-text-primary"
            />
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-2 rounded-md border border-nd-border text-nd-text-secondary cursor-pointer"
          >
            {hl.cancel}
          </button>
          <button
            type="submit"
            data-testid="homelab-conn-submit-btn"
            className="px-4 py-2 rounded-md bg-nd-forest text-nd-text-inverse font-semibold cursor-pointer"
          >
            {initialLink ? hl.save : hl.create}
          </button>
        </div>
      </form>
    </ModalShell>
  );
};

export const HomeLabGroupModal: FC<{
  initialGroup?: MapGroup | null;
  onClose: () => void;
  onSubmit: (name: string, category: MapGroupCategory) => void;
}> = ({ initialGroup, onClose, onSubmit }) => {
  const { t } = useI18n();
  const hl = t.homelab;
  const [name, setName] = useState(initialGroup?.name ?? '');
  const [category, setCategory] = useState<MapGroupCategory>(initialGroup?.category ?? 'network');

  return (
    <ModalShell
      title={initialGroup ? hl.renameGroup : hl.addGroup}
      onClose={onClose}
      testId="homelab-group-modal"
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!name.trim()) return;
          onSubmit(name.trim(), category);
        }}
        className="space-y-3 text-xs"
      >
        <div>
          <label className="block font-semibold text-nd-text-primary mb-1">
            {hl.groupNameLabel}
          </label>
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            data-testid="homelab-group-name-input"
            className="w-full px-3 py-2 rounded-md border border-nd-border bg-nd-bg text-nd-text-primary"
          />
        </div>
        <div>
          <label className="block font-semibold text-nd-text-primary mb-1">
            {hl.groupCategoryLabel}
          </label>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value as MapGroupCategory)}
            className="w-full px-3 py-2 rounded-md border border-nd-border bg-nd-bg text-nd-text-primary"
          >
            <option value="network">{hl.groupNetwork}</option>
            <option value="compute">{hl.groupCompute}</option>
            <option value="containers">{hl.groupContainers}</option>
            <option value="storage">{hl.groupStorage}</option>
            <option value="smart-home">{hl.groupSmartHome}</option>
            <option value="custom">{hl.groupCustom}</option>
          </select>
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-2 rounded-md border border-nd-border text-nd-text-secondary cursor-pointer"
          >
            {hl.cancel}
          </button>
          <button
            type="submit"
            data-testid="homelab-group-submit-btn"
            className="px-4 py-2 rounded-md bg-nd-forest text-nd-text-inverse font-semibold cursor-pointer"
          >
            {initialGroup ? hl.save : hl.create}
          </button>
        </div>
      </form>
    </ModalShell>
  );
};

export const HomeLabTemplateModal: FC<{
  onClose: () => void;
  onSelectTemplate: (id: HomeLabTemplateId) => void;
}> = ({ onClose, onSelectTemplate }) => {
  const { t } = useI18n();
  const hl = t.homelab;

  const templateTitles: Record<HomeLabTemplateId, string> = {
    blank: hl.tplBlank,
    'basic-home': hl.tplBasicHome,
    'advanced-homelab': hl.tplAdvancedHomelab,
    'docker-homelab': hl.tplDockerHomelab,
    'virtualization-homelab': hl.tplVirtualizationHomelab,
    'nas-storage-homelab': hl.tplNasStorageHomelab,
    'smart-home': hl.tplSmartHome,
  };

  return (
    <ModalShell title={hl.templateTitle} onClose={onClose} testId="homelab-template-modal">
      <p className="text-xs text-nd-text-secondary leading-relaxed">{hl.templateSubtitle}</p>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        {HOMELAB_TEMPLATES.map((tpl) => (
          <button
            key={tpl.id}
            type="button"
            onClick={() => onSelectTemplate(tpl.id)}
            data-testid={`homelab-tpl-${tpl.id}`}
            className="p-3 rounded-lg border border-nd-border bg-nd-bg hover:border-nd-brass text-left space-y-1 transition-colors cursor-pointer"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-nd-text-primary">
                {templateTitles[tpl.id]}
              </span>
              {tpl.isSample && (
                <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-nd-brass/15 text-nd-text-primary border border-nd-brass/30">
                  {hl.templateSampleBadge}
                </span>
              )}
            </div>
          </button>
        ))}
      </div>
    </ModalShell>
  );
};

export const HomeLabImportPreviewModal: FC<{
  preview: HomeLabImportPreview;
  onClose: () => void;
  onConfirm: () => void;
}> = ({ preview, onClose, onConfirm }) => {
  const { t } = useI18n();
  const hl = t.homelab;

  return (
    <ModalShell
      title={preview.valid ? hl.importPreviewTitle : hl.importErrorTitle}
      onClose={onClose}
      testId="homelab-import-modal"
    >
      {preview.valid ? (
        <div className="space-y-4 text-xs">
          <p className="text-nd-text-secondary leading-relaxed">
            {hl.importPreviewSummary
              .replace('{devices}', String(preview.devices.length))
              .replace('{links}', String(preview.links.length))
              .replace('{groups}', String(preview.groups.length))}
          </p>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 rounded-md border border-nd-border text-nd-text-secondary cursor-pointer"
            >
              {hl.cancel}
            </button>
            <button
              type="button"
              onClick={onConfirm}
              data-testid="homelab-import-confirm-btn"
              className="px-4 py-2 rounded-md bg-nd-forest text-nd-text-inverse font-semibold cursor-pointer"
            >
              {hl.importPreviewConfirm}
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-3 text-xs">
          <div className="p-3 rounded-md bg-nd-offline-bg border border-nd-offline/30 text-nd-offline space-y-1">
            {preview.errors.map((err, i) => (
              <p key={i}>{err}</p>
            ))}
          </div>
          <div className="flex justify-end">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-md bg-nd-bg-secondary border border-nd-border font-semibold cursor-pointer"
            >
              {hl.cancel}
            </button>
          </div>
        </div>
      )}
    </ModalShell>
  );
};

export const HomeLabConfirmModal: FC<{
  message: string;
  onClose: () => void;
  onConfirm: () => void;
}> = ({ message, onClose, onConfirm }) => {
  const { t } = useI18n();
  const hl = t.homelab;

  return (
    <ModalShell title={hl.confirmDeleteTitle} onClose={onClose} testId="homelab-confirm-modal">
      <div className="flex items-start gap-2.5 text-xs text-nd-text-secondary">
        <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
        <p className="leading-relaxed">{message}</p>
      </div>
      <div className="flex justify-end gap-2 pt-2">
        <button
          type="button"
          onClick={onClose}
          className="px-3.5 py-2 rounded-md border border-nd-border text-nd-text-secondary cursor-pointer"
        >
          {hl.cancel}
        </button>
        <button
          type="button"
          onClick={onConfirm}
          data-testid="homelab-confirm-action-btn"
          className="px-4 py-2 rounded-md bg-rose-600 text-white font-semibold cursor-pointer"
        >
          {hl.confirmAction}
        </button>
      </div>
    </ModalShell>
  );
};
