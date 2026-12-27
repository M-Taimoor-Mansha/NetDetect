import { useState, useMemo, useRef, type FC } from 'react';
import {
  Download,
  FolderPlus,
  LayoutTemplate,
  Link2,
  Plus,
  Redo2,
  Search,
  Trash2,
  Undo2,
  Upload,
  AlertCircle,
} from 'lucide-react';
import { toast } from 'sonner';
import type { InventoryDevice, ManualDeviceStatus, TopologyLink } from '../../topology/types/inventory.ts';
import type { CycleDetectionResult } from '../../topology/types/graph.ts';
import {
  createInventoryDevice,
  generateStableUuid,
  sanitizeManagementUrl,
} from '../../topology/models/deviceFactory.ts';
import { createTopologyLink, validateLink } from '../../topology/models/linkModeler.ts';
import { TOPOLOGY_CONSTANTS } from '../../topology/types/inventory.ts';
import { useI18n } from '../../../hooks/useI18n.ts';
import {
  HOMELAB_CONNECTION_STYLES,
  getCategoryMeta,
} from '../services/homelabCatalog.ts';
import {
  clearAllHomeLabStorage,
  exportHomeLabMapJson,
  loadHomeLabGroups,
  saveFullHomeLabMap,
  validateAndParseHomeLabImport,
} from '../services/homelabStorage.ts';
import { buildHomeLabTemplate } from '../services/homelabTemplates.ts';
import type {
  HomeLabCategoryGroup,
  HomeLabImportPreview,
  HomeLabTemplateId,
  HomeLabUndoSnapshot,
  MapGroup,
  MapGroupCategory,
} from '../types.ts';
import { HomeLabCanvas } from './HomeLabCanvas.tsx';
import { HomeLabInspectorPanel } from './HomeLabInspectorPanel.tsx';
import { HomeLabMobileView } from './HomeLabMobileView.tsx';
import {
  HomeLabConfirmModal,
  HomeLabConnectionModal,
  HomeLabGroupModal,
  HomeLabImportPreviewModal,
  HomeLabNodeModal,
  HomeLabTemplateModal,
  type ConnectionFormValues,
  type NodeFormValues,
} from './HomeLabModals.tsx';

export interface HomeLabMapStudioProps {
  devices: InventoryDevice[];
  links: TopologyLink[];
  cycleResult: CycleDetectionResult;
  persistenceEnabled: boolean;
  onUpdateAll: (nextDevices: InventoryDevice[], nextLinks: TopologyLink[]) => void;
}

export const HomeLabMapStudio: FC<HomeLabMapStudioProps> = ({
  devices,
  links,
  cycleResult,
  persistenceEnabled,
  onUpdateAll,
}) => {
  const { t } = useI18n();
  const hl = t.homelab;

  const [groups, setGroups] = useState<MapGroup[]>(() => loadHomeLabGroups());
  const [undoStack, setUndoStack] = useState<HomeLabUndoSnapshot[]>([]);
  const [redoStack, setRedoStack] = useState<HomeLabUndoSnapshot[]>([]);

  const [selectedDeviceId, setSelectedDeviceId] = useState<string | null>(null);
  const [selectedLinkId, setSelectedLinkId] = useState<string | null>(null);
  const [selectedGroupId, setSelectedGroupId] = useState<string | null>(null);

  const [isConnectingMode, setIsConnectingMode] = useState(false);
  const [connectSourceId, setConnectSourceId] = useState<string | null>(null);
  const [connectDraftTargets, setConnectDraftTargets] = useState<{
    sourceId: string;
    targetId: string;
  } | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<HomeLabCategoryGroup | 'all'>('all');
  const [groupFilter, setGroupFilter] = useState<string>('all');
  const [mobileShowCanvas, setMobileShowCanvas] = useState(false);

  // Modal states
  const [nodeModal, setNodeModal] = useState<{ open: boolean; editing: InventoryDevice | null }>({
    open: false,
    editing: null,
  });
  const [connModal, setConnModal] = useState<{ open: boolean; editing: TopologyLink | null }>({
    open: false,
    editing: null,
  });
  const [groupModal, setGroupModal] = useState<{ open: boolean; editing: MapGroup | null }>({
    open: false,
    editing: null,
  });
  const [templateModalOpen, setTemplateModalOpen] = useState(false);
  const [importPreview, setImportPreview] = useState<HomeLabImportPreview | null>(null);
  const [confirmState, setConfirmState] = useState<{
    message: string;
    onConfirm: () => void;
  } | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const commitState = (
    nextDevices: InventoryDevice[],
    nextLinks: TopologyLink[],
    nextGroups: MapGroup[],
    recordUndo = true
  ) => {
    if (recordUndo) {
      setUndoStack((prev) => [...prev.slice(-24), { devices, links, groups }]);
      setRedoStack([]);
    }
    setGroups(nextGroups);
    onUpdateAll(nextDevices, nextLinks);
    if (persistenceEnabled) {
      saveFullHomeLabMap(nextDevices, nextLinks, nextGroups);
    }
  };

  const handleUndo = () => {
    if (undoStack.length === 0) return;
    const prev = undoStack[undoStack.length - 1];
    setRedoStack((r) => [...r, { devices, links, groups }]);
    setUndoStack((u) => u.slice(0, -1));
    setGroups(prev.groups);
    onUpdateAll(prev.devices, prev.links);
    if (persistenceEnabled) {
      saveFullHomeLabMap(prev.devices, prev.links, prev.groups);
    }
  };

  const handleRedo = () => {
    if (redoStack.length === 0) return;
    const next = redoStack[redoStack.length - 1];
    setUndoStack((u) => [...u, { devices, links, groups }]);
    setRedoStack((r) => r.slice(0, -1));
    setGroups(next.groups);
    onUpdateAll(next.devices, next.links);
    if (persistenceEnabled) {
      saveFullHomeLabMap(next.devices, next.links, next.groups);
    }
  };

  const filteredDevices = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return devices.filter((d) => {
      if (categoryFilter !== 'all' && getCategoryMeta(d.category).group !== categoryFilter) {
        return false;
      }
      if (groupFilter !== 'all' && d.groupId !== groupFilter) {
        return false;
      }
      if (!q) return true;
      return (
        d.name.toLowerCase().includes(q) ||
        (d.network.primaryIp ?? '').toLowerCase().includes(q) ||
        (d.network.hostname ?? '').toLowerCase().includes(q) ||
        (d.networkAssignment ?? '').toLowerCase().includes(q)
      );
    });
  }, [devices, searchQuery, categoryFilter, groupFilter]);

  const filteredDeviceIds = useMemo(
    () => new Set(filteredDevices.map((d) => d.id)),
    [filteredDevices]
  );

  const filteredLinks = useMemo(
    () =>
      links.filter(
        (l) => filteredDeviceIds.has(l.sourceDeviceId) && filteredDeviceIds.has(l.targetDeviceId)
      ),
    [links, filteredDeviceIds]
  );

  const selectedDevice = devices.find((d) => d.id === selectedDeviceId) ?? null;
  const selectedLink = links.find((l) => l.id === selectedLinkId) ?? null;
  const selectedGroup = groups.find((g) => g.id === selectedGroupId) ?? null;

  const handleSaveNode = (values: NodeFormValues) => {
    if (nodeModal.editing) {
      const target = nodeModal.editing;
      const updated = devices.map((d) =>
        d.id === target.id
          ? {
              ...d,
              name: values.name.trim(),
              category: values.category,
              manualStatus: values.manualStatus,
              description: values.description.trim() || undefined,
              managementUrl: sanitizeManagementUrl(values.managementUrl),
              networkAssignment: values.networkAssignment.trim() || null,
              groupId: values.groupId || null,
              customNotes: values.customNotes.trim() || undefined,
              network: {
                ...d.network,
                primaryIp: values.primaryIp.trim() || null,
                hostname: values.hostname.trim() || null,
              },
              hardware: {
                ...d.hardware,
                model: values.model.trim() || null,
              },
              updatedAt: new Date().toISOString(),
            }
          : d
      );
      commitState(updated, links, groups);
    } else {
      const offset = (devices.length % 6) * 32;
      const created = createInventoryDevice({
        name: values.name.trim(),
        category: values.category,
        manualStatus: values.manualStatus,
        primaryIp: values.primaryIp.trim() || null,
        hostname: values.hostname.trim() || null,
        model: values.model.trim() || null,
        managementUrl: values.managementUrl.trim() || null,
        networkAssignment: values.networkAssignment.trim() || null,
        groupId: values.groupId || null,
        description: values.description.trim() || undefined,
        customNotes: values.customNotes.trim() || undefined,
        uiPosition: { x: 240 + offset, y: 180 + offset },
        provenance: {
          source: 'manual',
          confidence: 'user-stated',
          importedAt: new Date().toISOString(),
        },
      });
      commitState([...devices, created], links, groups);
      setSelectedDeviceId(created.id);
    }
    setNodeModal({ open: false, editing: null });
  };

  const handleDuplicateDevice = (dev: InventoryDevice) => {
    const copy = createInventoryDevice({
      name: `${dev.name} (Copy)`,
      category: dev.category,
      manualStatus: dev.manualStatus,
      primaryIp: dev.network.primaryIp,
      hostname: dev.network.hostname,
      model: dev.hardware.model,
      managementUrl: dev.managementUrl,
      networkAssignment: dev.networkAssignment,
      groupId: dev.groupId,
      description: dev.description,
      customNotes: dev.customNotes,
      uiPosition: { x: dev.uiPosition.x + 36, y: dev.uiPosition.y + 36 },
      provenance: {
        source: 'manual',
        confidence: 'user-stated',
        importedAt: new Date().toISOString(),
      },
    });
    commitState([...devices, copy], links, groups);
    setSelectedDeviceId(copy.id);
  };

  const handleSaveConnection = (values: ConnectionFormValues) => {
    const styleMeta =
      HOMELAB_CONNECTION_STYLES.find((s) => s.id === values.styleId) ??
      HOMELAB_CONNECTION_STYLES[0];
    const speed = values.linkSpeedMbps ? Number(values.linkSpeedMbps) : null;

    if (connModal.editing) {
      const target = connModal.editing;
      const updated = links.map((l) =>
        l.id === target.id
          ? {
              ...l,
              relationshipType: styleMeta.relationshipType,
              medium: styleMeta.medium,
              label: values.label.trim() || undefined,
              linkSpeedMbps: speed && Number.isFinite(speed) ? speed : null,
              vlanId: values.vlanId.trim() || null,
              notes: values.notes.trim() || undefined,
            }
          : l
      );
      commitState(devices, updated, groups);
      setConnModal({ open: false, editing: null });
      return;
    }

    try {
      const newLink = createTopologyLink({
        sourceDeviceId: values.sourceDeviceId,
        targetDeviceId: values.targetDeviceId,
        relationshipType: styleMeta.relationshipType,
        medium: styleMeta.medium,
        label: values.label.trim() || undefined,
        linkSpeedMbps: speed && Number.isFinite(speed) ? speed : null,
        vlanId: values.vlanId.trim() || null,
        notes: values.notes.trim() || undefined,
        provenance: {
          source: 'manual',
          confidence: 'confirmed-by-user',
        },
      });
      const check = validateLink(newLink, links);
      if (!check.valid) {
        toast.error(check.error ?? 'Invalid connection');
        return;
      }
      commitState(devices, [...links, newLink], groups);
      setSelectedLinkId(newLink.id);
      setConnModal({ open: false, editing: null });
      setConnectDraftTargets(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Invalid connection');
    }
  };

  const handleSaveGroup = (name: string, category: MapGroupCategory) => {
    if (groupModal.editing) {
      const target = groupModal.editing;
      commitState(
        devices,
        links,
        groups.map((g) => (g.id === target.id ? { ...g, name, category } : g))
      );
    } else {
      const newGroup: MapGroup = {
        id: generateStableUuid(),
        name,
        category,
        x: 60 + (groups.length % 4) * 30,
        y: 60 + (groups.length % 4) * 30,
        width: 340,
        height: 220,
      };
      commitState(devices, links, [...groups, newGroup]);
      setSelectedGroupId(newGroup.id);
    }
    setGroupModal({ open: false, editing: null });
  };

  const handleSelectTemplate = (id: HomeLabTemplateId) => {
    const built = buildHomeLabTemplate(id);
    commitState(built.devices, built.links, built.groups);
    setSelectedDeviceId(null);
    setSelectedLinkId(null);
    setSelectedGroupId(null);
    setTemplateModalOpen(false);
  };

  const handleExportJson = () => {
    const json = exportHomeLabMapJson(devices, links, groups);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `netdetect-homelab-map-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success(hl.exportSuccess);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (file.size > TOPOLOGY_CONSTANTS.MAX_FILE_IMPORT_SIZE_BYTES) {
      setImportPreview({
        valid: false,
        errors: [
          `File exceeds maximum size of ${TOPOLOGY_CONSTANTS.MAX_FILE_IMPORT_SIZE_BYTES / 1024} KB.`,
        ],
        devices: [],
        links: [],
        groups: [],
      });
      return;
    }

    const text = await file.text();
    const preview = validateAndParseHomeLabImport(text);
    setImportPreview(preview);
  };

  return (
    <div className="space-y-5" data-testid="homelab-map-studio">
      {/* Studio Header & Disclaimers */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 p-4 rounded-xl bg-nd-bg-secondary/60 border border-nd-border">
        <div className="space-y-1">
          <span className="inline-block text-[11px] font-bold uppercase tracking-wider text-nd-forest">
            {hl.studioBadge}
          </span>
          <h3 className="font-heading text-lg font-bold text-nd-text-primary">
            {hl.studioTitle}
          </h3>
          <p className="text-xs text-nd-text-secondary">{hl.studioSubtitle}</p>
        </div>
        <div className="flex items-start gap-2 px-3 py-2 rounded-lg bg-nd-surface border border-nd-border text-[11px] text-nd-text-secondary max-w-md">
          <AlertCircle className="w-4 h-4 text-nd-brass shrink-0 mt-0.5" />
          <span>{hl.sampleDisclaimer}</span>
        </div>
      </div>

      {/* Primary Action Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setNodeModal({ open: true, editing: null })}
            data-testid="homelab-add-node-btn"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md text-xs font-semibold bg-nd-forest text-nd-text-inverse hover:bg-nd-forest-hover cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{hl.addNode}</span>
          </button>
          <button
            type="button"
            disabled={devices.length < 2}
            onClick={() => {
              setIsConnectingMode((v) => !v);
              setConnectSourceId(null);
            }}
            data-testid="homelab-connect-btn"
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-md text-xs font-semibold border cursor-pointer disabled:opacity-50 ${
              isConnectingMode
                ? 'bg-nd-brass text-nd-text-inverse border-nd-brass'
                : 'bg-nd-surface border-nd-border text-nd-text hover:border-nd-brass'
            }`}
          >
            <Link2 className="w-3.5 h-3.5" />
            <span>{hl.addConnection}</span>
          </button>
          <button
            type="button"
            onClick={() => setGroupModal({ open: true, editing: null })}
            data-testid="homelab-add-group-btn"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md text-xs font-semibold bg-nd-surface border border-nd-border text-nd-text-primary hover:border-nd-brass cursor-pointer"
          >
            <FolderPlus className="w-3.5 h-3.5" />
            <span>{hl.addGroup}</span>
          </button>
          <button
            type="button"
            onClick={() => setTemplateModalOpen(true)}
            data-testid="homelab-templates-btn"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md text-xs font-semibold bg-nd-surface border border-nd-border text-nd-text-primary hover:border-nd-brass cursor-pointer"
          >
            <LayoutTemplate className="w-3.5 h-3.5" />
            <span>{hl.templates}</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={undoStack.length === 0}
            onClick={handleUndo}
            title={hl.undo}
            aria-label={hl.undo}
            data-testid="homelab-undo-btn"
            className="p-2 rounded-md border border-nd-border bg-nd-surface text-nd-text-primary disabled:opacity-40 cursor-pointer"
          >
            <Undo2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            disabled={redoStack.length === 0}
            onClick={handleRedo}
            title={hl.redo}
            aria-label={hl.redo}
            data-testid="homelab-redo-btn"
            className="p-2 rounded-md border border-nd-border bg-nd-surface text-nd-text-primary disabled:opacity-40 cursor-pointer"
          >
            <Redo2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            data-testid="homelab-import-btn"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md text-xs font-semibold bg-nd-surface border border-nd-border text-nd-text-primary hover:border-nd-brass cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>{hl.importMap}</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            onChange={handleFileChange}
            className="hidden"
            data-testid="homelab-import-file-input"
          />
          <button
            type="button"
            onClick={handleExportJson}
            data-testid="homelab-export-btn"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md text-xs font-semibold bg-nd-surface border border-nd-border text-nd-text-primary hover:border-nd-brass cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{hl.exportMap}</span>
          </button>
          <button
            type="button"
            disabled={devices.length === 0 && groups.length === 0}
            onClick={() =>
              setConfirmState({
                message: hl.confirmClearMap,
                onConfirm: () => {
                  commitState([], [], []);
                  clearAllHomeLabStorage();
                  setSelectedDeviceId(null);
                  setSelectedLinkId(null);
                  setSelectedGroupId(null);
                  setConfirmState(null);
                  toast.success(hl.clearSuccess);
                },
              })
            }
            data-testid="homelab-clear-btn"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md text-xs font-semibold bg-nd-offline-bg border border-nd-offline/30 text-nd-offline hover:opacity-90 disabled:opacity-40 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>{hl.clearMap}</span>
          </button>
        </div>
      </div>

      {/* Search & Filters */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-nd-text-muted absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={hl.searchPlaceholder}
            data-testid="homelab-search-input"
            className="w-full pl-8 pr-3 py-2 rounded-md border border-nd-border bg-nd-surface text-xs text-nd-text-primary"
          />
        </div>
        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value as HomeLabCategoryGroup | 'all')}
          data-testid="homelab-category-filter"
          className="px-3 py-2 rounded-md border border-nd-border bg-nd-surface text-xs text-nd-text-primary"
        >
          <option value="all">{hl.allCategories}</option>
          <option value="network">{hl.groupNetwork}</option>
          <option value="compute">{hl.groupCompute}</option>
          <option value="containers">{hl.groupContainers}</option>
          <option value="storage">{hl.groupStorage}</option>
          <option value="endpoints">{hl.groupSmartHome}</option>
          <option value="custom">{hl.groupCustom}</option>
        </select>
        <select
          value={groupFilter}
          onChange={(e) => setGroupFilter(e.target.value)}
          data-testid="homelab-group-filter"
          className="px-3 py-2 rounded-md border border-nd-border bg-nd-surface text-xs text-nd-text-primary"
        >
          <option value="all">{hl.allGroups}</option>
          {groups.map((g) => (
            <option key={g.id} value={g.id}>
              {g.name}
            </option>
          ))}
        </select>
      </div>

      {/* Mobile View Mode Toggle */}
      <div className="flex md:hidden justify-end">
        <button
          type="button"
          onClick={() => setMobileShowCanvas((v) => !v)}
          className="px-3 py-1.5 rounded-md text-xs font-semibold border border-nd-border bg-nd-surface text-nd-text-primary cursor-pointer"
        >
          {mobileShowCanvas ? hl.mobileListToggle : hl.mobileCanvasToggle}
        </button>
      </div>

      {/* Main Studio Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-8">
          <div className={mobileShowCanvas ? 'block' : 'hidden md:block'}>
            <HomeLabCanvas
              devices={filteredDevices}
              links={filteredLinks}
              groups={groups}
              cycleResult={cycleResult}
              selectedDeviceId={selectedDeviceId}
              selectedLinkId={selectedLinkId}
              selectedGroupId={selectedGroupId}
              isConnectingMode={isConnectingMode}
              connectSourceId={connectSourceId}
              onSelectDevice={(id) => {
                setSelectedDeviceId(id);
                setSelectedLinkId(null);
                setSelectedGroupId(null);
              }}
              onSelectLink={(id) => {
                setSelectedLinkId(id);
                setSelectedDeviceId(null);
                setSelectedGroupId(null);
              }}
              onSelectGroup={(id) => {
                setSelectedGroupId(id);
                setSelectedDeviceId(null);
                setSelectedLinkId(null);
              }}
              onUpdateNodePosition={(id, x, y) => {
                commitState(
                  devices.map((d) => (d.id === id ? { ...d, uiPosition: { x, y } } : d)),
                  links,
                  groups,
                  false
                );
              }}
              onUpdateGroupPosition={(id, x, y) => {
                commitState(
                  devices,
                  links,
                  groups.map((g) => (g.id === id ? { ...g, x, y } : g)),
                  false
                );
              }}
              onNodeClickForConnect={(id) => {
                if (!connectSourceId) {
                  setConnectSourceId(id);
                } else if (connectSourceId !== id) {
                  setConnectDraftTargets({ sourceId: connectSourceId, targetId: id });
                  setConnModal({ open: true, editing: null });
                  setIsConnectingMode(false);
                  setConnectSourceId(null);
                }
              }}
              onCancelConnect={() => {
                setIsConnectingMode(false);
                setConnectSourceId(null);
              }}
            />
          </div>

          {!mobileShowCanvas && (
            <div className="md:hidden">
              <HomeLabMobileView
                devices={filteredDevices}
                links={filteredLinks}
                groups={groups}
                onEditDevice={(dev) => setNodeModal({ open: true, editing: dev })}
                onDuplicateDevice={handleDuplicateDevice}
                onDeleteDevice={(dev) =>
                  setConfirmState({
                    message: hl.confirmDeleteNode,
                    onConfirm: () => {
                      commitState(
                        devices.filter((d) => d.id !== dev.id),
                        links.filter(
                          (l) => l.sourceDeviceId !== dev.id && l.targetDeviceId !== dev.id
                        ),
                        groups
                      );
                      setConfirmState(null);
                    },
                  })
                }
                onEditLink={(lnk) => setConnModal({ open: true, editing: lnk })}
                onDeleteLink={(lnk) =>
                  setConfirmState({
                    message: hl.confirmDeleteConnection,
                    onConfirm: () => {
                      commitState(
                        devices,
                        links.filter((l) => l.id !== lnk.id),
                        groups
                      );
                      setConfirmState(null);
                    },
                  })
                }
              />
            </div>
          )}
        </div>

        {/* Side Inspector */}
        <div className="lg:col-span-4">
          <HomeLabInspectorPanel
            selectedDevice={selectedDevice}
            selectedLink={selectedLink}
            selectedGroup={selectedGroup}
            devices={devices}
            groups={groups}
            onEditDevice={(dev) => setNodeModal({ open: true, editing: dev })}
            onDuplicateDevice={handleDuplicateDevice}
            onRequestDeleteDevice={(dev) =>
              setConfirmState({
                message: hl.confirmDeleteNode,
                onConfirm: () => {
                  commitState(
                    devices.filter((d) => d.id !== dev.id),
                    links.filter(
                      (l) => l.sourceDeviceId !== dev.id && l.targetDeviceId !== dev.id
                    ),
                    groups
                  );
                  setSelectedDeviceId(null);
                  setConfirmState(null);
                },
              })
            }
            onChangeDeviceStatus={(id, status: ManualDeviceStatus) => {
              commitState(
                devices.map((d) => (d.id === id ? { ...d, manualStatus: status } : d)),
                links,
                groups
              );
            }}
            onEditLink={(lnk) => setConnModal({ open: true, editing: lnk })}
            onRequestDeleteLink={(lnk) =>
              setConfirmState({
                message: hl.confirmDeleteConnection,
                onConfirm: () => {
                  commitState(
                    devices,
                    links.filter((l) => l.id !== lnk.id),
                    groups
                  );
                  setSelectedLinkId(null);
                  setConfirmState(null);
                },
              })
            }
            onRenameGroup={(grp) => setGroupModal({ open: true, editing: grp })}
            onRequestDeleteGroup={(grp) =>
              setConfirmState({
                message: `${hl.deleteGroup}: ${grp.name}?`,
                onConfirm: () => {
                  commitState(
                    devices.map((d) => (d.groupId === grp.id ? { ...d, groupId: null } : d)),
                    links,
                    groups.filter((g) => g.id !== grp.id)
                  );
                  setSelectedGroupId(null);
                  setConfirmState(null);
                },
              })
            }
          />
        </div>
      </div>

      {/* Modals */}
      {nodeModal.open && (
        <HomeLabNodeModal
          initialDevice={nodeModal.editing}
          groups={groups}
          onClose={() => setNodeModal({ open: false, editing: null })}
          onSubmit={handleSaveNode}
        />
      )}

      {connModal.open && (
        <HomeLabConnectionModal
          devices={devices}
          initialLink={connModal.editing}
          initialSourceId={connectDraftTargets?.sourceId}
          initialTargetId={connectDraftTargets?.targetId}
          onClose={() => {
            setConnModal({ open: false, editing: null });
            setConnectDraftTargets(null);
          }}
          onSubmit={handleSaveConnection}
        />
      )}

      {groupModal.open && (
        <HomeLabGroupModal
          initialGroup={groupModal.editing}
          onClose={() => setGroupModal({ open: false, editing: null })}
          onSubmit={handleSaveGroup}
        />
      )}

      {templateModalOpen && (
        <HomeLabTemplateModal
          onClose={() => setTemplateModalOpen(false)}
          onSelectTemplate={handleSelectTemplate}
        />
      )}

      {importPreview && (
        <HomeLabImportPreviewModal
          preview={importPreview}
          onClose={() => setImportPreview(null)}
          onConfirm={() => {
            if (!importPreview.valid) return;
            commitState(importPreview.devices, importPreview.links, importPreview.groups);
            setImportPreview(null);
            toast.success(hl.importSuccess);
          }}
        />
      )}

      {confirmState && (
        <HomeLabConfirmModal
          message={confirmState.message}
          onClose={() => setConfirmState(null)}
          onConfirm={confirmState.onConfirm}
        />
      )}
    </div>
  );
};

export default HomeLabMapStudio;
