import type { FC } from 'react';
import { Copy, Edit3, Link2, Trash2 } from 'lucide-react';
import type { InventoryDevice, TopologyLink } from '../../topology/types/inventory.ts';
import type { MapGroup } from '../types.ts';
import { getCategoryMeta, getConnectionStyle, MANUAL_STATUS_META } from '../services/homelabCatalog.ts';
import { HomeLabCategoryIcon } from './HomeLabIcons.tsx';
import { useI18n } from '../../../hooks/useI18n.ts';
import { Card } from '../../../components/ui/Card.tsx';

export interface HomeLabMobileViewProps {
  devices: InventoryDevice[];
  links: TopologyLink[];
  groups: MapGroup[];
  onEditDevice: (device: InventoryDevice) => void;
  onDuplicateDevice: (device: InventoryDevice) => void;
  onDeleteDevice: (device: InventoryDevice) => void;
  onEditLink: (link: TopologyLink) => void;
  onDeleteLink: (link: TopologyLink) => void;
}

export const HomeLabMobileView: FC<HomeLabMobileViewProps> = ({
  devices,
  links,
  groups,
  onEditDevice,
  onDuplicateDevice,
  onDeleteDevice,
  onEditLink,
  onDeleteLink,
}) => {
  const { t } = useI18n();
  const hl = t.homelab;
  const deviceMap = new Map(devices.map((d) => [d.id, d]));

  if (devices.length === 0) {
    return (
      <Card variant="surface" className="p-6 text-center space-y-2" data-testid="homelab-mobile-empty">
        <p className="text-sm font-semibold text-nd-text-primary">{hl.emptyMapTitle}</p>
        <p className="text-xs text-nd-text-secondary">{hl.emptyMapDesc}</p>
      </Card>
    );
  }

  return (
    <div className="space-y-4" data-testid="homelab-mobile-list">
      {groups.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {groups.map((g) => (
            <span
              key={g.id}
              className="px-2.5 py-1 rounded-full text-xs font-medium bg-nd-bg-secondary border border-nd-border text-nd-text-primary"
            >
              {g.name}
            </span>
          ))}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {devices.map((dev) => {
          const cat = getCategoryMeta(dev.category);
          const status = dev.manualStatus ?? 'unknown';
          const devLinks = links.filter(
            (l) => l.sourceDeviceId === dev.id || l.targetDeviceId === dev.id
          );

          return (
            <Card key={dev.id} variant="surface" className="p-4 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <div className="w-8 h-8 rounded-md bg-nd-forest/10 flex items-center justify-center text-nd-forest shrink-0">
                    <HomeLabCategoryIcon category={dev.category} className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-nd-text-primary truncate">{dev.name}</p>
                    <p className="text-xs text-nd-text-muted">{cat.defaultLabel}</p>
                  </div>
                </div>
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0 mt-1"
                  style={{ backgroundColor: MANUAL_STATUS_META[status].dotHex }}
                  title={status}
                />
              </div>

              {(dev.network.primaryIp || dev.network.hostname || dev.networkAssignment) && (
                <div className="text-xs font-mono text-nd-text-secondary bg-nd-bg-secondary px-2.5 py-1.5 rounded">
                  <bdi dir="ltr">
                    {dev.network.primaryIp || dev.network.hostname || dev.networkAssignment}
                  </bdi>
                </div>
              )}

              {devLinks.length > 0 && (
                <div className="space-y-1 border-t border-nd-border pt-2">
                  {devLinks.map((lnk) => {
                    const peerId =
                      lnk.sourceDeviceId === dev.id ? lnk.targetDeviceId : lnk.sourceDeviceId;
                    const peer = deviceMap.get(peerId);
                    const style = getConnectionStyle(lnk.relationshipType, lnk.medium);
                    return (
                      <div
                        key={lnk.id}
                        className="flex items-center justify-between gap-2 text-[11px] text-nd-text-secondary"
                      >
                        <span className="truncate flex items-center gap-1">
                          <Link2 className="w-3 h-3 shrink-0" />
                          {peer?.name ?? '?'} ({style.defaultLabel.split(' (')[0]})
                        </span>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => onEditLink(lnk)}
                            aria-label={hl.editConnection}
                            className="p-1 hover:text-nd-forest cursor-pointer"
                          >
                            <Edit3 className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteLink(lnk)}
                            aria-label={hl.deleteConnection}
                            className="p-1 hover:text-rose-600 cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              <div className="flex items-center gap-2 pt-2 border-t border-nd-border">
                <button
                  type="button"
                  onClick={() => onEditDevice(dev)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded text-xs font-semibold bg-nd-forest text-nd-text-inverse cursor-pointer"
                >
                  <Edit3 className="w-3 h-3" />
                  <span>{hl.editNode}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onDuplicateDevice(dev)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded text-xs font-semibold bg-nd-bg-secondary border border-nd-border cursor-pointer"
                >
                  <Copy className="w-3 h-3" />
                  <span>{hl.duplicateNode}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onDeleteDevice(dev)}
                  aria-label={hl.deleteNode}
                  className="ml-auto p-1.5 rounded text-nd-offline hover:bg-nd-offline-bg cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );
};
