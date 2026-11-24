import { type FC } from 'react';
import { Cpu, Wifi, HardDrive, ShieldCheck, Check, Layers, ArrowRight } from 'lucide-react';
import { Card } from '../../../components/ui/Card.tsx';
import { Badge } from '../../../components/ui/Badge.tsx';
import { Button } from '../../../components/ui/Button.tsx';
import type { EquipmentItem, EquipmentCategory, WiFiGeneration } from '../types/equipment.ts';
import { useI18n } from '../../../hooks/useI18n.ts';

export interface EquipmentCardProps {
  item: EquipmentItem;
  isSelectedForCompare: boolean;
  onToggleCompare: (item: EquipmentItem) => void;
  onViewSpecs: (item: EquipmentItem) => void;
  disableCompare?: boolean;
}

export const EquipmentCard: FC<EquipmentCardProps> = ({
  item,
  isSelectedForCompare,
  onToggleCompare,
  onViewSpecs,
  disableCompare = false,
}) => {
  const { t } = useI18n();
  const eq = t.equipment;

  // Format WAN & LAN summary
  const wanSummary = item.interfaces.wanPorts.length > 0
    ? `${item.interfaces.wanPorts.map(p => `${p.speedMbps >= 1000 ? `${p.speedMbps / 1000}G` : `${p.speedMbps}M`} WAN`).join(', ')}`
    : eq.noDedicatedWan;

  const lanTotalCount = item.interfaces.lanPorts.reduce((acc, p) => acc + p.count, 0);
  const primaryLanSpeed = item.interfaces.lanPorts[0]?.speedMbps;
  const lanSummary = primaryLanSpeed
    ? `${lanTotalCount}x ${primaryLanSpeed >= 1000 ? `${primaryLanSpeed / 1000}G` : `${primaryLanSpeed}M`} LAN`
    : eq.noLanPorts;

  // Localized Category
  const categoryLabels: Record<EquipmentCategory, string> = {
    'router': eq.categoryRouter,
    'mesh-system': eq.categoryMesh,
    'gateway': eq.categoryGateway,
    'access-point': eq.categoryAccessPoint,
    'switch': eq.categorySwitch,
    'modem': eq.categoryModem,
  };

  // Localized Wi-Fi Gen label
  const wifiGenLabels: Record<WiFiGeneration, string> = {
    'wifi-7': eq.wifi7,
    'wifi-6e': eq.wifi6e,
    'wifi-6': eq.wifi6,
    'wifi-5': eq.wifi5,
    'wifi-4': eq.wifi4,
    'none': eq.wifiNone,
  };

  const wifiBadgeVariant = item.wireless.generation === 'wifi-7'
    ? 'teal'
    : item.wireless.generation === 'wifi-6e' || item.wireless.generation === 'wifi-6'
      ? 'outline'
      : 'neutral';

  const sqmSupported = item.software.sqmSupport.capable === true;
  const sqmAlgorithms = item.software.sqmSupport.algorithmsSupported.join(', ');

  return (
    <Card
      variant="surface"
      className={`p-5 border flex flex-col justify-between transition-colors duration-150 rounded-lg ${
        isSelectedForCompare
          ? 'border-nd-forest bg-nd-forest-subtle/20 ring-1 ring-nd-forest/30'
          : 'border-nd-border hover:border-nd-border-dark'
      }`}
    >
      <div className="space-y-3.5">
        {/* Top Badges & Verification */}
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-[11px] font-semibold text-nd-text-secondary uppercase tracking-wider">
              <bdi>{item.manufacturer}</bdi>
            </span>
            <Badge variant="neutral" size="sm" className="capitalize">
              {categoryLabels[item.category] || item.category}
            </Badge>
            {item.wireless.generation !== 'none' && (
              <Badge variant={wifiBadgeVariant} size="sm">
                <bdi>{wifiGenLabels[item.wireless.generation] || item.wireless.generation}</bdi>
              </Badge>
            )}
          </div>
          <div className="flex items-center gap-1 text-[11px] text-nd-text-tertiary">
            <ShieldCheck className="w-3.5 h-3.5 text-nd-online shrink-0" />
            <span>{eq.verifiedBadge}</span>
          </div>
        </div>

        {/* Model Title & Category */}
        <div>
          <h3 className="font-heading font-bold text-base sm:text-lg text-nd-text leading-snug">
            <bdi>{item.model}</bdi>
          </h3>
          <p className="text-xs text-nd-text-secondary mt-1 line-clamp-2 leading-relaxed">
            {item.description}
          </p>
        </div>

        {/* Quick Specs Grid - Warm Stone Inset */}
        <div className="grid grid-cols-2 gap-2.5 p-2.5 rounded-md bg-nd-surface-stone border border-nd-border/70 text-xs">
          {/* Interfaces */}
          <div className="flex items-start gap-2">
            <HardDrive className="w-3.5 h-3.5 text-nd-text-tertiary mt-0.5 shrink-0" />
            <div className="min-w-0">
              <span className="text-[10px] font-semibold text-nd-text-tertiary uppercase block">{eq.portsLabel}</span>
              <span className="text-nd-text font-medium truncate block font-mono text-[11px]" title={`${wanSummary} · ${lanSummary}`}>
                <bdi>{wanSummary} · {lanSummary}</bdi>
              </span>
            </div>
          </div>

          {/* Wireless Bands */}
          <div className="flex items-start gap-2">
            <Wifi className="w-3.5 h-3.5 text-nd-text-tertiary mt-0.5 shrink-0" />
            <div className="min-w-0">
              <span className="text-[10px] font-semibold text-nd-text-tertiary uppercase block">{eq.wirelessLabel}</span>
              <span className="text-nd-text font-medium truncate block text-[11px]" title={`${item.wireless.bands.join('/')} · Up to ${item.wireless.maxTheoreticalPhyMbps.toLocaleString()} Mbps PHY`}>
                <bdi>
                  {item.wireless.generation === 'none'
                    ? eq.wifiNone
                    : `${item.wireless.bands.join('/')} (${item.wireless.maxTheoreticalPhyMbps.toLocaleString()}M)`}
                </bdi>
              </span>
            </div>
          </div>

          {/* Hardware SoC / RAM */}
          <div className="flex items-start gap-2">
            <Cpu className="w-3.5 h-3.5 text-nd-text-tertiary mt-0.5 shrink-0" />
            <div className="min-w-0">
              <span className="text-[10px] font-semibold text-nd-text-tertiary uppercase block">{eq.hardwareLabel}</span>
              <span className="text-nd-text font-medium truncate block text-[11px]" title={`${item.hardware.socModel} · ${item.hardware.ramMb ? `${item.hardware.ramMb}MB RAM` : eq.ramNa}`}>
                <bdi>
                  {item.hardware.ramMb ? `${item.hardware.ramMb}MB RAM` : eq.ramNa}
                  {item.hardware.cpuCores ? ` · ${item.hardware.cpuCores}c` : ''}
                </bdi>
              </span>
            </div>
          </div>

          {/* SQM / OpenWrt */}
          <div className="flex items-start gap-2">
            <Layers className="w-3.5 h-3.5 text-nd-text-tertiary mt-0.5 shrink-0" />
            <div className="min-w-0">
              <span className="text-[10px] font-semibold text-nd-text-tertiary uppercase block">{eq.sqmBloatLabel}</span>
              <span
                className={`text-[11px] font-medium truncate block ${
                  sqmSupported ? 'text-nd-online font-semibold' : 'text-nd-text-tertiary'
                }`}
                title={sqmSupported ? eq.sqmSupported.replace('{algorithms}', sqmAlgorithms) : eq.sqmUnsupported}
              >
                {sqmSupported ? eq.sqmSupported.replace('{algorithms}', sqmAlgorithms.toUpperCase()) : eq.sqmUnsupported}
              </span>
            </div>
          </div>
        </div>

        {/* Software / Limitations */}
        <div className="flex items-center justify-between text-[11px] text-nd-text-secondary">
          <span>{eq.osLabel} <bdi className="font-mono text-[10px]">{item.software.firmwareEcosystem}</bdi></span>
          {item.software.openSourceFirmwareSupport.openwrt !== 'unsupported' && (
            <span className="text-nd-forest text-[11px]">
              {eq.openwrtTier.replace('{tier}', item.software.openSourceFirmwareSupport.openwrt)}
            </span>
          )}
        </div>
      </div>

      {/* Card Actions: Compare Checkbox & View Specs Button */}
      <div className="mt-4 pt-3 border-t border-nd-border flex items-center justify-between gap-3">
        <label
          className={`flex items-center gap-2 text-xs font-medium select-none cursor-pointer ${
            disableCompare && !isSelectedForCompare
              ? 'opacity-40 cursor-not-allowed'
              : 'text-nd-text hover:text-nd-forest'
          }`}
        >
          <input
            type="checkbox"
            checked={isSelectedForCompare}
            disabled={disableCompare && !isSelectedForCompare}
            onChange={() => onToggleCompare(item)}
            className="w-3.5 h-3.5 rounded border-nd-border text-nd-forest focus:ring-nd-forest cursor-pointer disabled:cursor-not-allowed"
            aria-label={eq.compareAriaLabel.replace('{manufacturer}', item.manufacturer).replace('{model}', item.model)}
          />
          <span className="flex items-center gap-1">
            {isSelectedForCompare ? (
              <span className="text-nd-forest font-semibold flex items-center gap-1">
                <Check className="w-3.5 h-3.5" /> {eq.comparingAction}
              </span>
            ) : (
              eq.compareAction
            )}
          </span>
        </label>

        <Button
          variant="secondary"
          size="sm"
          onClick={() => onViewSpecs(item)}
          className="text-xs group"
          aria-label={eq.viewSpecsAriaLabel.replace('{manufacturer}', item.manufacturer).replace('{model}', item.model)}
        >
          <span>{eq.viewSpecsBtn}</span>
          <ArrowRight className="w-3.5 h-3.5 text-nd-text-secondary group-hover:text-nd-teal transition-colors ms-1 rtl:rotate-180" />
        </Button>
      </div>
    </Card>
  );
};
