import { useState, useEffect, useMemo, useCallback, startTransition, lazy, Suspense, type FC } from 'react';
import {
  LayoutGrid,
  Table,
  Plus,
  Link2,
  UploadCloud,
  HardDrive,
  Radio,
  Map as MapIcon,
} from 'lucide-react';
import { Button } from '../../../components/ui/Button.tsx';
import { TopologyGraphCanvas } from './TopologyGraphCanvas.tsx';
import { DeviceInventoryList } from './DeviceInventoryList.tsx';
import { DeviceDetailDrawer } from './DeviceDetailDrawer.tsx';
import { DeviceEditorModal } from './DeviceEditorModal.tsx';
import { LinkEditorModal } from './LinkEditorModal.tsx';
import { IceDiagnosticsPanel } from './IceDiagnosticsPanel.tsx';
import { ImportStagingModal } from './ImportStagingModal.tsx';
import { InventoryPersistenceControl } from './InventoryPersistenceControl.tsx';
import {
  loadTopology,
  saveTopology,
  isPersistenceEnabled,
} from '../services/inventoryStorage.ts';
import {
  createTopologyLink,
  detectGraphCycles,
} from '../models/linkModeler.ts';
import { createInventoryDevice } from '../models/deviceFactory.ts';
import { applyStagingDecisions } from '../services/importStagingService.ts';
import type {
  InventoryDevice,
  TopologyLink,
  LinkMedium,
  LinkRelationshipType,
} from '../types/inventory.ts';
import type { GraphNode, GraphEdge } from '../types/graph.ts';
import type { StagingCandidate } from '../types/importStaging.ts';
import { useI18n } from '../../../hooks/useI18n.ts';

const HomeLabMapStudio = lazy(() =>
  import('../../homelab/components/HomeLabMapStudio.tsx').then((m) => ({
    default: m.HomeLabMapStudio,
  }))
);

// Sample network devices for initial first-time load
function getInitialSampleDevices(): InventoryDevice[] {
  const gw = createInventoryDevice({
    name: 'Home Gateway & Router',
    category: 'gateway',
    isGateway: true,
    evidenceState: 'user-confirmed',
    primaryIp: '192.168.1.1',
    maskedMac: '00:14:22:XX:XX:01',
    hostname: 'router.lan',
    customNotes: 'Main OpenWrt gateway connected to fiber ONT.',
    provenance: {
      source: 'manual',
      confidence: 'user-stated',
      importedAt: new Date().toISOString(),
    },
  });
  gw.uiPosition = { x: 380, y: 80 };

  const sw = createInventoryDevice({
    name: 'Living Room Core Switch',
    category: 'switch',
    isGateway: false,
    evidenceState: 'user-confirmed',
    primaryIp: '192.168.1.2',
    maskedMac: '00:14:22:XX:XX:02',
    hostname: 'switch-core.lan',
    customNotes: 'Managed 8-port gigabit switch.',
    provenance: {
      source: 'manual',
      confidence: 'user-stated',
      importedAt: new Date().toISOString(),
    },
  });
  sw.uiPosition = { x: 380, y: 220 };

  const ap = createInventoryDevice({
    name: 'Ceiling Access Point',
    category: 'access-point',
    isGateway: false,
    evidenceState: 'user-confirmed',
    primaryIp: '192.168.1.3',
    maskedMac: '00:14:22:XX:XX:03',
    hostname: 'ap-hallway.lan',
    customNotes: 'Dual-band Wi-Fi 6 access point.',
    provenance: {
      source: 'manual',
      confidence: 'user-stated',
      importedAt: new Date().toISOString(),
    },
  });
  ap.uiPosition = { x: 180, y: 360 };

  const nas = createInventoryDevice({
    name: 'Backup Storage NAS',
    category: 'server',
    isGateway: false,
    evidenceState: 'user-confirmed',
    primaryIp: '192.168.1.50',
    maskedMac: '00:14:22:XX:XX:50',
    hostname: 'storage-nas.lan',
    customNotes: 'RAID backup server connected to port 4.',
    provenance: {
      source: 'manual',
      confidence: 'user-stated',
      importedAt: new Date().toISOString(),
    },
  });
  nas.uiPosition = { x: 580, y: 360 };

  const laptop = createInventoryDevice({
    name: 'Work Laptop',
    category: 'computer',
    isGateway: false,
    evidenceState: 'lease-recorded-active',
    primaryIp: '192.168.1.105',
    maskedMac: 'F0:2F:74:XX:XX:15',
    hostname: 'laptop-work.local',
    customNotes: 'Connected via 5 GHz Wi-Fi.',
    provenance: {
      source: 'imported-dhcp',
      confidence: 'unverified',
      importedAt: new Date().toISOString(),
    },
  });
  laptop.uiPosition = { x: 100, y: 480 };

  const mobile = createInventoryDevice({
    name: 'Pixel Smartphone',
    category: 'mobile',
    isGateway: false,
    evidenceState: 'lease-recorded-active',
    primaryIp: '192.168.1.140',
    maskedMac: '3A:89:12:XX:XX:40',
    hostname: 'pixel-phone.local',
    customNotes: 'Connected via Wi-Fi.',
    provenance: {
      source: 'imported-dhcp',
      confidence: 'unverified',
      importedAt: new Date().toISOString(),
    },
  });
  mobile.uiPosition = { x: 260, y: 480 };

  return [gw, sw, ap, nas, laptop, mobile];
}

function getInitialSampleLinks(devices: InventoryDevice[]): TopologyLink[] {
  if (devices.length < 6) return [];
  const [gw, sw, ap, nas, laptop, mobile] = devices;

  return [
    createTopologyLink({
      sourceDeviceId: gw.id,
      targetDeviceId: sw.id,
      relationshipType: 'physical-cable',
      medium: 'ethernet',
      linkSpeedMbps: 1000,
      provenance: {
        source: 'manual',
        confidence: 'confirmed-by-user',
      },
    }),
    createTopologyLink({
      sourceDeviceId: sw.id,
      targetDeviceId: ap.id,
      relationshipType: 'physical-cable',
      medium: 'ethernet',
      linkSpeedMbps: 1000,
      provenance: {
        source: 'manual',
        confidence: 'confirmed-by-user',
      },
    }),
    createTopologyLink({
      sourceDeviceId: sw.id,
      targetDeviceId: nas.id,
      relationshipType: 'physical-cable',
      medium: 'ethernet',
      linkSpeedMbps: 2500,
      provenance: {
        source: 'manual',
        confidence: 'confirmed-by-user',
      },
    }),
    createTopologyLink({
      sourceDeviceId: ap.id,
      targetDeviceId: laptop.id,
      relationshipType: 'wireless-association',
      medium: 'wifi',
      linkSpeedMbps: 866,
      provenance: {
        source: 'manual',
        confidence: 'confirmed-by-user',
      },
    }),
    createTopologyLink({
      sourceDeviceId: ap.id,
      targetDeviceId: mobile.id,
      relationshipType: 'wireless-association',
      medium: 'wifi',
      linkSpeedMbps: 1200,
      provenance: {
        source: 'manual',
        confidence: 'confirmed-by-user',
      },
    }),
  ];
}

export const TopologySection: FC = () => {
  const { t } = useI18n();
  const top = t.topology;

  // View state: 'canvas' | 'homelab' | 'table'
  const [viewMode, setViewMode] = useState<'canvas' | 'homelab' | 'table'>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('view') === 'homelab' || window.location.hash === '#homelab-studio') {
        return 'homelab';
      }
    }
    return 'canvas';
  });

  // Persistence State
  const [persistenceActive, setPersistenceActive] = useState<boolean>(() => isPersistenceEnabled());
  const [isPersistenceControlOpen, setIsPersistenceControlOpen] = useState(false);

  // Core Data State
  const [devices, setDevices] = useState<InventoryDevice[]>([]);
  const [links, setLinks] = useState<TopologyLink[]>([]);

  // Selection & Modal States
  const [selectedDeviceId, setSelectedDeviceId] = useState<string | null>(null);
  const [selectedEdgeId, setSelectedEdgeId] = useState<string | null>(null);

  const [isDeviceModalOpen, setIsDeviceModalOpen] = useState(false);
  const [editingDevice, setEditingDevice] = useState<InventoryDevice | null>(null);

  const [isLinkModalOpen, setIsLinkModalOpen] = useState(false);
  const [linkSourceId, setLinkSourceId] = useState<string | null>(null);
  const [linkTargetId, setLinkTargetId] = useState<string | null>(null);
  const [isConnectingMode, setIsConnectingMode] = useState(false);

  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [showIcePanel, setShowIcePanel] = useState(false);

  // Load initial devices and links from storage or sample
  // persistenceActive is initialized via lazy useState(() => isPersistenceEnabled())
  useEffect(() => {
    const stored = loadTopology();

    startTransition(() => {
      if (stored && stored.devices.length > 0) {
        setDevices(stored.devices);
        setLinks(stored.links);
      } else {
        const initialDevs = getInitialSampleDevices();
        const initialLks = getInitialSampleLinks(initialDevs);
        setDevices(initialDevs);
        setLinks(initialLks);
        if (isPersistenceEnabled()) {
          saveTopology(initialDevs, initialLks);
        }
      }
    });
  }, []);

  // Save changes automatically if persistence is enabled
  const persistChanges = useCallback(
    (newDevices: InventoryDevice[], newLinks: TopologyLink[]) => {
      if (persistenceActive) {
        saveTopology(newDevices, newLinks);
      }
    },
    [persistenceActive],
  );

  // Transform InventoryDevices to GraphNodes for SVG Canvas
  const graphNodes = useMemo<GraphNode[]>(() => {
    return devices.map((d) => {
      const connectedCount = links.filter(
        (l) => l.sourceDeviceId === d.id || l.targetDeviceId === d.id,
      ).length;

      return {
        id: d.id,
        label: d.name,
        category: d.category,
        isGateway: d.isGateway,
        evidenceState: d.evidenceState,
        x: d.uiPosition.x,
        y: d.uiPosition.y,
        interfacesCount: d.interfaces.length,
        connectedLinksCount: connectedCount,
      };
    });
  }, [devices, links]);

  // Transform TopologyLinks to GraphEdges
  const graphEdges = useMemo<GraphEdge[]>(() => {
    return links.map((l) => ({
      id: l.id,
      source: l.sourceDeviceId,
      target: l.targetDeviceId,
      sourceInterfaceId: l.sourceInterfaceId,
      targetInterfaceId: l.targetInterfaceId,
      relationshipType: l.relationshipType,
      medium: l.medium,
      linkSpeedMbps: l.linkSpeedMbps,
    }));
  }, [links]);

  // Detect network cycles / loops
  const cycleResult = useMemo(() => {
    return detectGraphCycles(devices, links);
  }, [devices, links]);

  // Handlers for Device management
  const handleSaveDevice = (deviceToSave: InventoryDevice) => {
    setDevices((prev) => {
      const exists = prev.some((d) => d.id === deviceToSave.id);
      let updated: InventoryDevice[];
      if (exists) {
        updated = prev.map((d) => (d.id === deviceToSave.id ? deviceToSave : d));
      } else {
        // Stagger position for newly added devices
        const newDeviceWithPos = {
          ...deviceToSave,
          uiPosition: {
            x: 200 + ((prev.length * 60) % 400),
            y: 150 + ((prev.length * 50) % 300),
          },
        };
        updated = [...prev, newDeviceWithPos];
      }
      persistChanges(updated, links);
      return updated;
    });
    setEditingDevice(null);
  };

  const handleDeleteDevice = (deviceId: string) => {
    const updatedDevices = devices.filter((d) => d.id !== deviceId);
    const updatedLinks = links.filter(
      (l) => l.sourceDeviceId !== deviceId && l.targetDeviceId !== deviceId,
    );
    setDevices(updatedDevices);
    setLinks(updatedLinks);
    if (selectedDeviceId === deviceId) {
      setSelectedDeviceId(null);
    }
    persistChanges(updatedDevices, updatedLinks);
  };

  const handleUpdateNodePosition = (nodeId: string, x: number, y: number) => {
    setDevices((prev) => {
      const updated = prev.map((d) =>
        d.id === nodeId ? { ...d, uiPosition: { x, y } } : d,
      );
      persistChanges(updated, links);
      return updated;
    });
  };

  const handleUpdateDeviceNotes = (deviceId: string, notes: string) => {
    setDevices((prev) => {
      const updated = prev.map((d) => (d.id === deviceId ? { ...d, customNotes: notes } : d));
      persistChanges(updated, links);
      return updated;
    });
  };

  // Handlers for Link creation and deletion
  const handleRequestConnect = (sourceId: string, targetId: string) => {
    setLinkSourceId(sourceId);
    setLinkTargetId(targetId);
    setIsLinkModalOpen(true);
    setIsConnectingMode(false);
  };

  const handleSaveLink = (linkData: {
    sourceDeviceId: string;
    targetDeviceId: string;
    medium: LinkMedium;
    relationshipType: LinkRelationshipType;
    linkSpeedMbps?: number;
    notes?: string;
  }) => {
    const newLink = createTopologyLink({
      ...linkData,
      provenance: {
        source: 'manual',
        confidence: 'confirmed-by-user',
      },
    });
    const updatedLinks = [...links, newLink];
    setLinks(updatedLinks);
    persistChanges(devices, updatedLinks);
  };

  const handleDeleteLink = (linkId: string) => {
    const updatedLinks = links.filter((l) => l.id !== linkId);
    setLinks(updatedLinks);
    if (selectedEdgeId === linkId) {
      setSelectedEdgeId(null);
    }
    persistChanges(devices, updatedLinks);
  };

  // Staged imports applied from ImportStagingModal (respects selection & update-existing merges)
  const handleApplyStagedCandidates = (candidates: StagingCandidate[]) => {
    const existingIds = new Set(devices.map((d) => d.id));
    const { updatedDevices, updatedLinks } = applyStagingDecisions(candidates, devices, links);

    let newIdx = 0;
    const positionedDevices = updatedDevices.map((dev) => {
      if (!existingIds.has(dev.id) && !dev.uiPosition) {
        const positioned = {
          ...dev,
          uiPosition: {
            x: 220 + ((newIdx * 80) % 360),
            y: 200 + ((newIdx * 60) % 280),
          },
        };
        newIdx++;
        return positioned;
      }
      return dev;
    });

    setDevices(positionedDevices);
    setLinks(updatedLinks);
    persistChanges(positionedDevices, updatedLinks);
  };

  const selectedDevice = useMemo(
    () => devices.find((d) => d.id === selectedDeviceId) ?? null,
    [devices, selectedDeviceId],
  );

  const selectedDeviceLinks = useMemo(() => {
    if (!selectedDeviceId) return [];
    return links.filter(
      (l) => l.sourceDeviceId === selectedDeviceId || l.targetDeviceId === selectedDeviceId,
    );
  }, [links, selectedDeviceId]);

  return (
    <div className="space-y-6">
      {/* Top Action Toolbar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-nd-surface p-4 rounded-xl border border-nd-border shadow-xs">
        {/* Left: View Switcher (Canvas vs Table) and Counts */}
        <div className="flex items-center gap-3">
          <div className="flex items-center bg-nd-surface-stone p-1 rounded-lg border border-nd-border">
            <button
              type="button"
              onClick={() => setViewMode('canvas')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-all cursor-pointer ${
                viewMode === 'canvas'
                  ? 'bg-nd-surface text-blue-700 shadow-xs'
                  : 'text-nd-text-secondary hover:text-nd-text'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span>{top.viewCanvas}</span>
            </button>

            <button
              type="button"
              onClick={() => setViewMode('table')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-all cursor-pointer ${
                viewMode === 'table'
                  ? 'bg-nd-surface text-blue-700 shadow-xs'
                  : 'text-nd-text-secondary hover:text-nd-text'
              }`}
            >
              <Table className="w-3.5 h-3.5" />
              <span>{top.viewTable}</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('homelab')}
              data-testid="topology-mode-homelab"
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-all cursor-pointer ${
                viewMode === 'homelab'
                  ? 'bg-nd-surface text-nd-forest shadow-xs'
                  : 'text-nd-text-secondary hover:text-nd-text'
              }`}
            >
              <MapIcon className="w-3.5 h-3.5" />
              <span>{t.homelab.modeHomeLab}</span>
            </button>
          </div>

          <div className="hidden sm:flex items-center gap-2 text-xs font-mono text-nd-text-tertiary">
            <span className="px-2 py-0.5 rounded bg-nd-surface-stone border border-nd-border">
              {devices.length} {top.countDevices.replace('{count}', '')}
            </span>
            <span className="px-2 py-0.5 rounded bg-nd-surface-stone border border-nd-border">
              {links.length} {top.countLinks.replace('{count}', '')}
            </span>
          </div>
        </div>

        {/* Right: Primary Action Buttons */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Add Device Button */}
          <Button
            size="sm"
            variant="primary"
            onClick={() => {
              setEditingDevice(null);
              setIsDeviceModalOpen(true);
            }}
          >
            <Plus className="w-3.5 h-3.5 me-1.5" />
            {top.addDevice}
          </Button>

          {/* Connect Devices Button */}
          <Button
            size="sm"
            variant={isConnectingMode ? 'teal' : 'secondary'}
            onClick={() => {
              if (viewMode === 'table') {
                setLinkSourceId(null);
                setLinkTargetId(null);
                setIsLinkModalOpen(true);
              } else {
                setIsConnectingMode((prev) => !prev);
              }
            }}
          >
            <Link2 className="w-3.5 h-3.5 me-1.5" />
            {isConnectingMode ? 'Connecting Mode (Active)' : top.addLink}
          </Button>

          {/* Import Config Button */}
          <Button
            size="sm"
            variant="secondary"
            onClick={() => setIsImportModalOpen(true)}
          >
            <UploadCloud className="w-3.5 h-3.5 me-1.5" />
            {top.importConfig}
          </Button>

          {/* ICE Diagnostics Toggle */}
          <Button
            size="sm"
            variant="outline"
            onClick={() => setShowIcePanel((prev) => !prev)}
            className={showIcePanel ? 'bg-blue-50 border-blue-600 text-blue-700' : ''}
          >
            <Radio className="w-3.5 h-3.5 me-1.5" />
            ICE Probe
          </Button>

          {/* Storage / Persistence Control */}
          <button
            type="button"
            onClick={() => setIsPersistenceControlOpen(true)}
            className={`px-3 py-1.5 rounded-lg border text-xs font-mono font-medium transition-colors cursor-pointer flex items-center gap-1.5 ${
              persistenceActive
                ? 'bg-emerald-50 text-emerald-700 border-emerald-300 hover:bg-emerald-100'
                : 'bg-nd-bg-secondary text-nd-text-secondary border-nd-border-dark hover:bg-nd-surface-stone'
            }`}
          >
            <HardDrive className="w-3.5 h-3.5" />
            <span>{persistenceActive ? 'Storage: ON' : 'Storage: OFF'}</span>
          </button>
        </div>
      </div>

      {/* Optional Collapsible WebRTC ICE Diagnostics Panel */}
      {showIcePanel && <IceDiagnosticsPanel />}

      {/* Main View Area: Canvas vs HomeLab Studio vs Table */}
      {viewMode === 'homelab' ? (
        <Suspense fallback={<div className="py-16 text-center text-xs text-nd-text-tertiary">Loading HomeLab Map Studio...</div>}>
          <HomeLabMapStudio
            devices={devices}
            links={links}
            cycleResult={cycleResult}
            persistenceEnabled={persistenceActive}
            onUpdateAll={(nextDevices, nextLinks) => {
              setDevices(nextDevices);
              setLinks(nextLinks);
              persistChanges(nextDevices, nextLinks);
            }}
          />
        </Suspense>
      ) : viewMode === 'canvas' ? (
        <TopologyGraphCanvas
          nodes={graphNodes}
          edges={graphEdges}
          rawDevices={devices}
          cycleResult={cycleResult}
          selectedDeviceId={selectedDeviceId}
          selectedEdgeId={selectedEdgeId}
          isConnectingMode={isConnectingMode}
          onSelectDevice={(id) => {
            setSelectedDeviceId(id);
            setSelectedEdgeId(null);
          }}
          onSelectEdge={(id) => {
            setSelectedEdgeId(id);
            setSelectedDeviceId(null);
          }}
          onUpdateNodePosition={handleUpdateNodePosition}
          onRequestConnect={handleRequestConnect}
          onCancelConnect={() => setIsConnectingMode(false)}
        />
      ) : (
        <DeviceInventoryList
          devices={devices}
          onSelectDevice={(id) => {
            setSelectedDeviceId(id);
          }}
          onEditDevice={(dev) => {
            setEditingDevice(dev);
            setIsDeviceModalOpen(true);
          }}
          onDeleteDevice={handleDeleteDevice}
        />
      )}

      {/* Slide-over Device Details Drawer */}
      <DeviceDetailDrawer
        device={selectedDevice}
        connectedLinks={selectedDeviceLinks}
        allDevices={devices}
        onClose={() => setSelectedDeviceId(null)}
        onEditDevice={(dev) => {
          setEditingDevice(dev);
          setIsDeviceModalOpen(true);
        }}
        onDeleteDevice={handleDeleteDevice}
        onDeleteLink={handleDeleteLink}
        onUpdateNotes={handleUpdateDeviceNotes}
      />

      {/* Add / Edit Device Modal */}
      <DeviceEditorModal
        isOpen={isDeviceModalOpen}
        editingDevice={editingDevice}
        onClose={() => {
          setIsDeviceModalOpen(false);
          setEditingDevice(null);
        }}
        onSave={handleSaveDevice}
      />

      {/* Connect Devices Modal */}
      <LinkEditorModal
        isOpen={isLinkModalOpen}
        sourceDeviceId={linkSourceId}
        targetDeviceId={linkTargetId}
        allDevices={devices}
        onClose={() => {
          setIsLinkModalOpen(false);
          setLinkSourceId(null);
          setLinkTargetId(null);
        }}
        onSave={handleSaveLink}
      />

      {/* Stage 3.5 Checkpoint 2 Import Staging Modal */}
      <ImportStagingModal
        isOpen={isImportModalOpen}
        existingDevices={devices}
        onClose={() => setIsImportModalOpen(false)}
        onConfirmImport={handleApplyStagedCandidates}
      />

      {/* Persistence Settings Dialog */}
      {isPersistenceControlOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs animate-in fade-in">
          <div className="relative max-w-md w-full">
            <InventoryPersistenceControl
              deviceCount={devices.length}
              devices={devices}
              links={links}
              onDataPurged={() => {
                setDevices([]);
                setLinks([]);
              }}
              onImportTopology={(importedDevices, importedLinks) => {
                setDevices(importedDevices);
                setLinks(importedLinks);
                setSelectedDeviceId(null);
                persistChanges(importedDevices, importedLinks);
              }}
            />
            <div className="mt-2 text-center">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  setPersistenceActive(isPersistenceEnabled());
                  setIsPersistenceControlOpen(false);
                }}
              >
                {top.cancel}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
