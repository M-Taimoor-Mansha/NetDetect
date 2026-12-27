import type {
  InventoryDevice,
  TopologyLink,
  NetworkDeviceCategory,
  LinkRelationshipType,
  LinkMedium,
  ManualDeviceStatus,
} from '../topology/types/inventory.ts';

export type MapGroupCategory =
  | 'network'
  | 'compute'
  | 'containers'
  | 'storage'
  | 'smart-home'
  | 'custom';

export interface MapGroup {
  id: string;
  name: string;
  category: MapGroupCategory;
  x: number;
  y: number;
  width: number;
  height: number;
  notes?: string;
}

export type HomeLabTemplateId =
  | 'blank'
  | 'basic-home'
  | 'advanced-homelab'
  | 'docker-homelab'
  | 'virtualization-homelab'
  | 'nas-storage-homelab'
  | 'smart-home';

export interface HomeLabTemplateDefinition {
  id: HomeLabTemplateId;
  isSample: boolean;
  build: () => {
    devices: InventoryDevice[];
    links: TopologyLink[];
    groups: MapGroup[];
  };
}

export interface HomeLabMapExport {
  schemaVersion: number;
  mapType: 'netdetect-homelab-map';
  exportedAt: string;
  devices: InventoryDevice[];
  links: TopologyLink[];
  groups: MapGroup[];
}

export interface HomeLabImportPreview {
  valid: boolean;
  errors: string[];
  devices: InventoryDevice[];
  links: TopologyLink[];
  groups: MapGroup[];
  exportedAt?: string;
}

export interface HomeLabUndoSnapshot {
  devices: InventoryDevice[];
  links: TopologyLink[];
  groups: MapGroup[];
}

export type HomeLabCategoryGroup =
  | 'network'
  | 'compute'
  | 'containers'
  | 'storage'
  | 'endpoints'
  | 'custom';

export interface HomeLabCategoryMeta {
  category: NetworkDeviceCategory;
  group: HomeLabCategoryGroup;
  defaultLabel: string;
  accentHex: string;
}

export interface HomeLabConnectionStyleMeta {
  id: string;
  relationshipType: LinkRelationshipType;
  medium: LinkMedium;
  isPhysical: boolean;
  strokeHex: string;
  dashArray?: string;
  defaultLabel: string;
}

export type {
  InventoryDevice,
  TopologyLink,
  NetworkDeviceCategory,
  LinkRelationshipType,
  LinkMedium,
  ManualDeviceStatus,
};
