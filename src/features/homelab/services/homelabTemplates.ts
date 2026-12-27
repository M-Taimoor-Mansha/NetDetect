import { createInventoryDevice, generateStableUuid } from '../../topology/models/deviceFactory.ts';
import { createTopologyLink } from '../../topology/models/linkModeler.ts';
import type { InventoryDevice, TopologyLink, NetworkDeviceCategory, LinkRelationshipType, LinkMedium, ManualDeviceStatus } from '../../topology/types/inventory.ts';
import type { HomeLabTemplateDefinition, HomeLabTemplateId, MapGroup, MapGroupCategory } from '../types.ts';

function makeDevice(opts: {
  name: string;
  category: NetworkDeviceCategory;
  x: number;
  y: number;
  ip?: string;
  hostname?: string;
  networkAssignment?: string;
  groupId?: string | null;
  status?: ManualDeviceStatus;
  isGateway?: boolean;
  description?: string;
}): InventoryDevice {
  return createInventoryDevice({
    name: opts.name,
    category: opts.category,
    isGateway: opts.isGateway ?? false,
    evidenceState: 'user-confirmed',
    primaryIp: opts.ip ?? null,
    hostname: opts.hostname ?? null,
    networkAssignment: opts.networkAssignment ?? null,
    groupId: opts.groupId ?? null,
    manualStatus: opts.status ?? 'planned',
    description: opts.description ?? 'Sample template node — edit or replace with your own hardware.',
    uiPosition: { x: opts.x, y: opts.y },
    provenance: {
      source: 'manual',
      confidence: 'user-stated',
      importedAt: new Date().toISOString(),
    },
  });
}

function makeGroup(
  name: string,
  category: MapGroupCategory,
  x: number,
  y: number,
  width: number,
  height: number
): MapGroup {
  return {
    id: generateStableUuid(),
    name,
    category,
    x,
    y,
    width,
    height,
  };
}

function makeLink(
  source: InventoryDevice,
  target: InventoryDevice,
  relationshipType: LinkRelationshipType,
  medium: LinkMedium,
  opts?: { label?: string; speedMbps?: number; vlanId?: string }
): TopologyLink {
  return createTopologyLink({
    sourceDeviceId: source.id,
    targetDeviceId: target.id,
    relationshipType,
    medium,
    label: opts?.label,
    linkSpeedMbps: opts?.speedMbps ?? null,
    vlanId: opts?.vlanId ?? null,
    provenance: {
      source: 'manual',
      confidence: 'confirmed-by-user',
    },
  });
}

export const HOMELAB_TEMPLATES: readonly HomeLabTemplateDefinition[] = [
  {
    id: 'blank',
    isSample: false,
    build: () => ({ devices: [], links: [], groups: [] }),
  },
  {
    id: 'basic-home',
    isSample: true,
    build: () => {
      const gNet = makeGroup('Core Network (Sample)', 'network', 40, 40, 680, 220);
      const gEnd = makeGroup('Home Devices (Sample)', 'smart-home', 40, 300, 680, 170);

      const modem = makeDevice({ name: 'Fiber ONT / Modem', category: 'modem', x: 140, y: 120, groupId: gNet.id });
      const router = makeDevice({ name: 'Main Wi-Fi Router', category: 'router', x: 380, y: 120, ip: '192.168.1.1', isGateway: true, groupId: gNet.id });
      const sw = makeDevice({ name: 'Desktop 8-Port Switch', category: 'switch', x: 600, y: 120, ip: '192.168.1.2', groupId: gNet.id });

      const pc = makeDevice({ name: 'Workstation PC', category: 'workstation', x: 160, y: 370, ip: '192.168.1.20', groupId: gEnd.id });
      const laptop = makeDevice({ name: 'Laptop', category: 'laptop', x: 380, y: 370, ip: '192.168.1.35', groupId: gEnd.id });
      const phone = makeDevice({ name: 'Smartphone', category: 'mobile', x: 600, y: 370, ip: '192.168.1.48', groupId: gEnd.id });

      return {
        groups: [gNet, gEnd],
        devices: [modem, router, sw, pc, laptop, phone],
        links: [
          makeLink(modem, router, 'physical-cable', 'ethernet', { label: 'WAN', speedMbps: 1000 }),
          makeLink(router, sw, 'physical-cable', 'ethernet', { label: 'Trunk', speedMbps: 1000 }),
          makeLink(sw, pc, 'physical-cable', 'ethernet', { speedMbps: 1000 }),
          makeLink(router, laptop, 'wireless-association', 'wifi', { label: '5 GHz' }),
          makeLink(router, phone, 'wireless-association', 'wifi', { label: '5 GHz' }),
        ],
      };
    },
  },
  {
    id: 'advanced-homelab',
    isSample: true,
    build: () => {
      const gWan = makeGroup('Edge & Routing (VLAN 1 / 10)', 'network', 30, 30, 740, 210);
      const gCompute = makeGroup('Compute & Services (VLAN 20)', 'compute', 30, 270, 460, 240);
      const gStorage = makeGroup('Storage & Backups (VLAN 30)', 'storage', 520, 270, 250, 240);

      const modem = makeDevice({ name: 'ISP Fiber ONT', category: 'modem', x: 110, y: 110, groupId: gWan.id });
      const fw = makeDevice({ name: 'OPNsense Firewall', category: 'firewall', x: 290, y: 110, ip: '10.10.1.1', isGateway: true, groupId: gWan.id });
      const coreSw = makeDevice({ name: '10GbE Core Switch', category: 'switch', x: 490, y: 110, ip: '10.10.1.2', groupId: gWan.id });
      const ap = makeDevice({ name: 'Wi-Fi 6E Access Point', category: 'access-point', x: 680, y: 110, ip: '10.10.1.3', groupId: gWan.id });

      const hv = makeDevice({ name: 'Proxmox Host #1', category: 'hypervisor', x: 140, y: 350, ip: '10.10.20.10', groupId: gCompute.id });
      const dns = makeDevice({ name: 'Pi-hole / Unbound DNS', category: 'dns-service', x: 340, y: 350, ip: '10.10.20.53', groupId: gCompute.id });
      const proxy = makeDevice({ name: 'Traefik Reverse Proxy', category: 'reverse-proxy', x: 240, y: 450, ip: '10.10.20.80', groupId: gCompute.id });

      const nas = makeDevice({ name: 'TrueNAS Primary', category: 'nas', x: 645, y: 350, ip: '10.10.30.10', groupId: gStorage.id });
      const backup = makeDevice({ name: 'Offsite / PBS Backup', category: 'backup-system', x: 645, y: 450, ip: '10.10.30.20', groupId: gStorage.id });

      return {
        groups: [gWan, gCompute, gStorage],
        devices: [modem, fw, coreSw, ap, hv, dns, proxy, nas, backup],
        links: [
          makeLink(modem, fw, 'physical-cable', 'fiber', { label: 'WAN 2.5G', speedMbps: 2500 }),
          makeLink(fw, coreSw, 'physical-cable', 'fiber', { label: '10G SFP+', speedMbps: 10000 }),
          makeLink(coreSw, ap, 'physical-cable', 'ethernet', { label: 'PoE+ 2.5G', speedMbps: 2500 }),
          makeLink(coreSw, hv, 'physical-cable', 'fiber', { label: '10G Trunk', speedMbps: 10000, vlanId: 'VLAN 20' }),
          makeLink(coreSw, nas, 'physical-cable', 'fiber', { label: '10G Storage', speedMbps: 10000, vlanId: 'VLAN 30' }),
          makeLink(hv, dns, 'virtualization', 'virtual', { label: 'LXC / VM' }),
          makeLink(hv, proxy, 'virtualization', 'virtual', { label: 'VM' }),
          makeLink(hv, nas, 'storage-connection', 'logical', { label: 'NFS / iSCSI' }),
          makeLink(nas, backup, 'storage-connection', 'logical', { label: 'ZFS Replication' }),
        ],
      };
    },
  },
  {
    id: 'docker-homelab',
    isSample: true,
    build: () => {
      const gHost = makeGroup('Docker Host & Edge', 'compute', 40, 40, 680, 170);
      const gStack = makeGroup('Container Stack', 'containers', 40, 240, 680, 260);

      const router = makeDevice({ name: 'Gateway Router', category: 'router', x: 150, y: 120, ip: '192.168.10.1', isGateway: true, groupId: gHost.id });
      const dockerHost = makeDevice({ name: 'Ubuntu Docker Host', category: 'docker-host', x: 460, y: 120, ip: '192.168.10.50', groupId: gHost.id });

      const proxy = makeDevice({ name: 'Nginx Proxy Manager', category: 'reverse-proxy', x: 140, y: 330, networkAssignment: 'bridge: proxy-net', groupId: gStack.id });
      const app = makeDevice({ name: 'Self-Hosted Web App', category: 'app', x: 380, y: 330, networkAssignment: 'bridge: app-net', groupId: gStack.id });
      const db = makeDevice({ name: 'PostgreSQL Container', category: 'database', x: 610, y: 330, networkAssignment: 'bridge: db-internal', groupId: gStack.id });
      const mon = makeDevice({ name: 'Prometheus & Grafana', category: 'monitoring', x: 380, y: 440, networkAssignment: 'bridge: metrics', groupId: gStack.id });

      return {
        groups: [gHost, gStack],
        devices: [router, dockerHost, proxy, app, db, mon],
        links: [
          makeLink(router, dockerHost, 'physical-cable', 'ethernet', { speedMbps: 1000 }),
          makeLink(dockerHost, proxy, 'container-hosting', 'virtual', { label: 'Container' }),
          makeLink(dockerHost, app, 'container-hosting', 'virtual', { label: 'Container' }),
          makeLink(dockerHost, db, 'container-hosting', 'virtual', { label: 'Container' }),
          makeLink(dockerHost, mon, 'container-hosting', 'virtual', { label: 'Container' }),
          makeLink(proxy, app, 'application-dependency', 'logical', { label: 'HTTPS Proxy' }),
          makeLink(app, db, 'application-dependency', 'logical', { label: 'SQL' }),
        ],
      };
    },
  },
  {
    id: 'virtualization-homelab',
    isSample: true,
    build: () => {
      const gCluster = makeGroup('Hypervisor Cluster (Sample)', 'compute', 40, 40, 700, 220);
      const gVms = makeGroup('Virtual Machines & K8s', 'containers', 40, 290, 700, 210);

      const sw = makeDevice({ name: 'Cluster Switch', category: 'switch', x: 390, y: 110, ip: '10.20.0.2', groupId: gCluster.id });
      const pve1 = makeDevice({ name: 'Proxmox Node 01', category: 'hypervisor', x: 180, y: 190, ip: '10.20.0.11', groupId: gCluster.id });
      const pve2 = makeDevice({ name: 'Proxmox Node 02', category: 'hypervisor', x: 600, y: 190, ip: '10.20.0.12', groupId: gCluster.id });

      const k8s1 = makeDevice({ name: 'K3s Control Plane', category: 'k8s-node', x: 160, y: 380, ip: '10.20.10.10', groupId: gVms.id });
      const k8s2 = makeDevice({ name: 'K3s Worker Node', category: 'k8s-node', x: 390, y: 380, ip: '10.20.10.11', groupId: gVms.id });
      const auth = makeDevice({ name: 'Authentik SSO VM', category: 'auth-service', x: 610, y: 380, ip: '10.20.10.20', groupId: gVms.id });

      return {
        groups: [gCluster, gVms],
        devices: [sw, pve1, pve2, k8s1, k8s2, auth],
        links: [
          makeLink(sw, pve1, 'physical-cable', 'fiber', { label: '10G', speedMbps: 10000 }),
          makeLink(sw, pve2, 'physical-cable', 'fiber', { label: '10G', speedMbps: 10000 }),
          makeLink(pve1, k8s1, 'virtualization', 'virtual', { label: 'VM 101' }),
          makeLink(pve2, k8s2, 'virtualization', 'virtual', { label: 'VM 102' }),
          makeLink(pve2, auth, 'virtualization', 'virtual', { label: 'VM 103' }),
          makeLink(k8s1, k8s2, 'logical-subnet', 'logical', { label: 'Cluster Mesh' }),
        ],
      };
    },
  },
  {
    id: 'nas-storage-homelab',
    isSample: true,
    build: () => {
      const gNet = makeGroup('Storage Fabric (10GbE)', 'network', 40, 40, 680, 160);
      const gStore = makeGroup('Storage & Replication', 'storage', 40, 230, 680, 260);

      const sw = makeDevice({ name: '10GbE Aggregation Switch', category: 'switch', x: 380, y: 110, ip: '10.30.0.2', groupId: gNet.id });
      const nas = makeDevice({ name: 'Primary ZFS NAS', category: 'nas', x: 180, y: 310, ip: '10.30.0.10', groupId: gStore.id });
      const pool = makeDevice({ name: 'NVMe + HDD Pool', category: 'storage-pool', x: 180, y: 420, groupId: gStore.id });
      const share = makeDevice({ name: 'SMB / NFS Shares', category: 'network-share', x: 420, y: 310, groupId: gStore.id });
      const backup = makeDevice({ name: 'Cold Backup Target', category: 'backup-system', x: 610, y: 310, ip: '10.30.0.20', groupId: gStore.id });

      return {
        groups: [gNet, gStore],
        devices: [sw, nas, pool, share, backup],
        links: [
          makeLink(sw, nas, 'physical-cable', 'fiber', { label: '10G SFP+', speedMbps: 10000 }),
          makeLink(sw, backup, 'physical-cable', 'ethernet', { label: '2.5G', speedMbps: 2500 }),
          makeLink(nas, pool, 'storage-connection', 'logical', { label: 'RAID-Z2' }),
          makeLink(nas, share, 'storage-connection', 'logical', { label: 'Exports' }),
          makeLink(nas, backup, 'storage-connection', 'logical', { label: 'Nightly Sync' }),
        ],
      };
    },
  },
  {
    id: 'smart-home',
    isSample: true,
    build: () => {
      const gCore = makeGroup('Main & IoT VLANs', 'network', 40, 40, 680, 170);
      const gIot = makeGroup('Smart Home & End Devices', 'smart-home', 40, 240, 680, 240);

      const router = makeDevice({ name: 'Router (Main + IoT VLAN)', category: 'router', x: 200, y: 120, ip: '192.168.1.1', isGateway: true, groupId: gCore.id });
      const ap = makeDevice({ name: 'IoT Wi-Fi AP', category: 'access-point', x: 520, y: 120, ip: '192.168.50.2', networkAssignment: 'VLAN 50 · IoT', groupId: gCore.id });

      const hub = makeDevice({ name: 'Home Assistant / Zigbee Hub', category: 'smart-home-hub', x: 160, y: 350, ip: '192.168.50.10', groupId: gIot.id });
      const tv = makeDevice({ name: 'Living Room Smart TV', category: 'smart-tv', x: 380, y: 350, ip: '192.168.50.25', groupId: gIot.id });
      const iot = makeDevice({ name: 'Smart Sensors & Plugs', category: 'iot-smart-home', x: 600, y: 350, networkAssignment: 'Zigbee / 2.4GHz', groupId: gIot.id });

      return {
        groups: [gCore, gIot],
        devices: [router, ap, hub, tv, iot],
        links: [
          makeLink(router, ap, 'physical-cable', 'ethernet', { label: 'VLAN 50 Trunk', speedMbps: 1000, vlanId: 'VLAN 50' }),
          makeLink(router, hub, 'physical-cable', 'ethernet', { speedMbps: 1000 }),
          makeLink(ap, tv, 'wireless-association', 'wifi', { label: '5 GHz' }),
          makeLink(hub, iot, 'custom-relationship', 'logical', { label: 'Zigbee / Thread' }),
        ],
      };
    },
  },
];

export function buildHomeLabTemplate(templateId: HomeLabTemplateId) {
  const def = HOMELAB_TEMPLATES.find((t) => t.id === templateId) ?? HOMELAB_TEMPLATES[0];
  return def.build();
}
