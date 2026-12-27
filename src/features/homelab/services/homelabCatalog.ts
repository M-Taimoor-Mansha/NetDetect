import type {
  HomeLabCategoryMeta,
  HomeLabConnectionStyleMeta,
  ManualDeviceStatus,
  NetworkDeviceCategory,
  LinkRelationshipType,
  LinkMedium,
} from '../types.ts';

export const HOMELAB_CATEGORY_CATALOG: readonly HomeLabCategoryMeta[] = [
  // Network Infrastructure
  { category: 'gateway', group: 'network', defaultLabel: 'Gateway / WAN', accentHex: '#38BDF8' },
  { category: 'modem', group: 'network', defaultLabel: 'Modem / ONT', accentHex: '#38BDF8' },
  { category: 'router', group: 'network', defaultLabel: 'Router', accentHex: '#10B981' },
  { category: 'firewall', group: 'network', defaultLabel: 'Firewall', accentHex: '#F59E0B' },
  { category: 'switch', group: 'network', defaultLabel: 'Switch', accentHex: '#34D399' },
  { category: 'access-point', group: 'network', defaultLabel: 'Access Point', accentHex: '#2DD4BF' },
  { category: 'vlan', group: 'network', defaultLabel: 'VLAN', accentHex: '#60A5FA' },
  { category: 'subnet', group: 'network', defaultLabel: 'Subnet', accentHex: '#818CF8' },

  // Computing Infrastructure
  { category: 'server', group: 'compute', defaultLabel: 'Physical Server', accentHex: '#C28B38' },
  { category: 'hypervisor', group: 'compute', defaultLabel: 'Hypervisor', accentHex: '#E0A952' },
  { category: 'vm', group: 'compute', defaultLabel: 'Virtual Machine', accentHex: '#FBBF24' },
  { category: 'k8s-node', group: 'compute', defaultLabel: 'Kubernetes Node', accentHex: '#60A5FA' },
  { category: 'mini-pc', group: 'compute', defaultLabel: 'Mini PC', accentHex: '#D97706' },
  { category: 'raspberry-pi', group: 'compute', defaultLabel: 'Raspberry Pi', accentHex: '#F472B6' },
  { category: 'computer', group: 'compute', defaultLabel: 'Desktop PC', accentHex: '#94A3B8' },
  { category: 'laptop', group: 'compute', defaultLabel: 'Laptop', accentHex: '#94A3B8' },

  // Containers & Applications
  { category: 'docker-host', group: 'containers', defaultLabel: 'Docker Host', accentHex: '#38BDF8' },
  { category: 'docker-container', group: 'containers', defaultLabel: 'Docker Container', accentHex: '#0EA5E9' },
  { category: 'container-stack', group: 'containers', defaultLabel: 'Container Stack', accentHex: '#0284C7' },
  { category: 'reverse-proxy', group: 'containers', defaultLabel: 'Reverse Proxy', accentHex: '#A78BFA' },
  { category: 'web-server', group: 'containers', defaultLabel: 'Web Server', accentHex: '#8B5CF6' },
  { category: 'database', group: 'containers', defaultLabel: 'Database', accentHex: '#EC4899' },
  { category: 'monitoring', group: 'containers', defaultLabel: 'Monitoring', accentHex: '#34D399' },
  { category: 'dns-service', group: 'containers', defaultLabel: 'DNS Service', accentHex: '#22D3EE' },
  { category: 'auth-service', group: 'containers', defaultLabel: 'Auth / SSO', accentHex: '#F97316' },
  { category: 'app', group: 'containers', defaultLabel: 'Self-Hosted App', accentHex: '#A855F7' },

  // Storage
  { category: 'nas', group: 'storage', defaultLabel: 'NAS', accentHex: '#2DD4BF' },
  { category: 'san', group: 'storage', defaultLabel: 'SAN Storage', accentHex: '#14B8A6' },
  { category: 'storage-pool', group: 'storage', defaultLabel: 'Storage Pool', accentHex: '#0D9488' },
  { category: 'backup-system', group: 'storage', defaultLabel: 'Backup System', accentHex: '#10B981' },
  { category: 'network-share', group: 'storage', defaultLabel: 'Network Share', accentHex: '#5EEAD4' },

  // End Devices & Smart Home
  { category: 'workstation', group: 'endpoints', defaultLabel: 'Workstation', accentHex: '#CBD5E1' },
  { category: 'mobile', group: 'endpoints', defaultLabel: 'Phone', accentHex: '#CBD5E1' },
  { category: 'tablet', group: 'endpoints', defaultLabel: 'Tablet', accentHex: '#CBD5E1' },
  { category: 'printer', group: 'endpoints', defaultLabel: 'Printer', accentHex: '#94A3B8' },
  { category: 'smart-tv', group: 'endpoints', defaultLabel: 'Smart TV', accentHex: '#94A3B8' },
  { category: 'smart-home-hub', group: 'endpoints', defaultLabel: 'Smart Home Hub', accentHex: '#FBBF24' },
  { category: 'iot-smart-home', group: 'endpoints', defaultLabel: 'IoT Device', accentHex: '#F59E0B' },

  // Custom
  { category: 'custom', group: 'custom', defaultLabel: 'Custom Node', accentHex: '#C28B38' },
  { category: 'other', group: 'custom', defaultLabel: 'Other Device', accentHex: '#94A3B8' },
] as const;

export const HOMELAB_CONNECTION_STYLES: readonly HomeLabConnectionStyleMeta[] = [
  {
    id: 'ethernet',
    relationshipType: 'physical-cable',
    medium: 'ethernet',
    isPhysical: true,
    strokeHex: '#C28B38',
    defaultLabel: 'Ethernet (Physical)',
  },
  {
    id: 'fiber',
    relationshipType: 'physical-cable',
    medium: 'fiber',
    isPhysical: true,
    strokeHex: '#38BDF8',
    defaultLabel: 'Fiber Optic (Physical)',
  },
  {
    id: 'wifi',
    relationshipType: 'wireless-association',
    medium: 'wifi',
    isPhysical: true,
    strokeHex: '#2DD4BF',
    dashArray: '6 4',
    defaultLabel: 'Wi-Fi Link (Physical)',
  },
  {
    id: 'vlan-membership',
    relationshipType: 'vlan-membership',
    medium: 'logical',
    isPhysical: false,
    strokeHex: '#60A5FA',
    dashArray: '4 4',
    defaultLabel: 'VLAN Membership (Logical)',
  },
  {
    id: 'logical-subnet',
    relationshipType: 'logical-subnet',
    medium: 'logical',
    isPhysical: false,
    strokeHex: '#818CF8',
    dashArray: '3 5',
    defaultLabel: 'Logical Network (Logical)',
  },
  {
    id: 'virtualization',
    relationshipType: 'virtualization',
    medium: 'virtual',
    isPhysical: false,
    strokeHex: '#FBBF24',
    dashArray: '8 3 2 3',
    defaultLabel: 'Virtualization (Logical)',
  },
  {
    id: 'container-hosting',
    relationshipType: 'container-hosting',
    medium: 'virtual',
    isPhysical: false,
    strokeHex: '#0EA5E9',
    dashArray: '5 3',
    defaultLabel: 'Container Hosting (Logical)',
  },
  {
    id: 'application-dependency',
    relationshipType: 'application-dependency',
    medium: 'logical',
    isPhysical: false,
    strokeHex: '#A78BFA',
    dashArray: '2 4',
    defaultLabel: 'App Dependency (Logical)',
  },
  {
    id: 'storage-connection',
    relationshipType: 'storage-connection',
    medium: 'logical',
    isPhysical: false,
    strokeHex: '#10B981',
    dashArray: '7 3',
    defaultLabel: 'Storage Connection (Logical)',
  },
  {
    id: 'custom-relationship',
    relationshipType: 'custom-relationship',
    medium: 'logical',
    isPhysical: false,
    strokeHex: '#94A3B8',
    dashArray: '4 6',
    defaultLabel: 'Custom Relationship (Logical)',
  },
] as const;

export function getCategoryMeta(category: NetworkDeviceCategory): HomeLabCategoryMeta {
  return (
    HOMELAB_CATEGORY_CATALOG.find((c) => c.category === category) ??
    HOMELAB_CATEGORY_CATALOG[HOMELAB_CATEGORY_CATALOG.length - 1]
  );
}

export function getConnectionStyle(
  relationshipType: LinkRelationshipType,
  medium: LinkMedium
): HomeLabConnectionStyleMeta {
  if (relationshipType === 'physical-cable') {
    if (medium === 'fiber') return HOMELAB_CONNECTION_STYLES[1];
    return HOMELAB_CONNECTION_STYLES[0];
  }
  if (relationshipType === 'wireless-association' || medium === 'wifi') {
    return HOMELAB_CONNECTION_STYLES[2];
  }
  return (
    HOMELAB_CONNECTION_STYLES.find((s) => s.relationshipType === relationshipType) ??
    HOMELAB_CONNECTION_STYLES[4]
  );
}

export const MANUAL_STATUS_META: Record<
  ManualDeviceStatus,
  { dotHex: string; badgeClass: string }
> = {
  operational: { dotHex: '#10B981', badgeClass: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30' },
  maintenance: { dotHex: '#F59E0B', badgeClass: 'bg-amber-500/15 text-amber-300 border-amber-500/30' },
  offline: { dotHex: '#EF4444', badgeClass: 'bg-rose-500/15 text-rose-300 border-rose-500/30' },
  planned: { dotHex: '#60A5FA', badgeClass: 'bg-sky-500/15 text-sky-300 border-sky-500/30' },
  unknown: { dotHex: '#94A3B8', badgeClass: 'bg-slate-500/15 text-slate-300 border-slate-500/30' },
};
