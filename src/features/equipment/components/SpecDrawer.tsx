import { useEffect, type FC } from 'react';
import {
  X,
  ExternalLink,
  ShieldCheck,
  Cpu,
  Wifi,
  HardDrive,
  Layers,
  AlertTriangle,
  FileText,
  Lock,
} from 'lucide-react';
import { Button } from '../../../components/ui/Button.tsx';
import { Badge } from '../../../components/ui/Badge.tsx';
import type { EquipmentItem, EquipmentCategory, WiFiGeneration } from '../types/equipment.ts';
import { useI18n } from '../../../hooks/useI18n.ts';

export interface SpecDrawerProps {
  isOpen: boolean;
  item: EquipmentItem | null;
  onClose: () => void;
  isSelectedForCompare?: boolean;
  onToggleCompare?: (item: EquipmentItem) => void;
}

export const SpecDrawer: FC<SpecDrawerProps> = ({
  isOpen,
  item,
  onClose,
  isSelectedForCompare = false,
  onToggleCompare,
}) => {
  const { t } = useI18n();
  const eq = t.equipment;

  // WAI-ARIA Escape key listener & body scroll lock
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };

    if (isOpen) {
      document.body.style.overflow = 'hidden';
      window.addEventListener('keydown', handleKeyDown);
    }

    return () => {
      document.body.style.overflow = 'unset';
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen || !item) return null;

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

  return (
    <div
      className="fixed inset-0 z-50 overflow-hidden bg-nd-text/50 backdrop-blur-xs transition-opacity duration-300"
      role="dialog"
      aria-modal="true"
      aria-labelledby="spec-drawer-title"
      onClick={onClose}
    >
      <div className="fixed inset-y-0 right-0 max-w-full flex pl-6 sm:pl-16 rtl:pl-0 rtl:pr-6 rtl:sm:pr-16">
        <div
          className="w-screen max-w-2xl bg-nd-surface text-nd-text shadow-2xl border-l rtl:border-l-0 rtl:border-r border-nd-border flex flex-col h-full transform transition ease-in-out duration-300"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Drawer Header */}
          <div className="px-6 py-5 border-b border-nd-border bg-nd-bg-secondary/40 flex items-start justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-mono text-xs font-bold text-nd-teal uppercase tracking-wider">
                  <bdi>{item.manufacturer}</bdi>
                </span>
                <Badge variant="neutral" size="sm" className="capitalize">
                  {categoryLabels[item.category] || item.category}
                </Badge>
                {item.wireless.generation !== 'none' && (
                  <Badge variant="teal" size="sm">
                    <bdi>{wifiGenLabels[item.wireless.generation] || item.wireless.generation}</bdi>
                  </Badge>
                )}
                <div className="flex items-center gap-1 text-xs font-mono text-nd-teal">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>{eq.verifiedRecord}</span>
                </div>
              </div>
              <h2 id="spec-drawer-title" className="font-heading font-extrabold text-xl sm:text-2xl text-nd-text">
                <bdi>{item.model}</bdi>
              </h2>
              <div className="flex items-center gap-3 text-xs text-nd-text-secondary font-mono flex-wrap">
                {item.releaseYear && <span>{eq.releasedLabel} <bdi>{item.releaseYear}</bdi></span>}
                {item.msrpUsd && <span>{eq.msrpLabel} <bdi>${item.msrpUsd} USD</bdi></span>}
                {item.hardwareRevision && <span>{eq.hwRevLabel} <bdi>{item.hardwareRevision}</bdi></span>}
                {item.regionVariant && <span>{eq.regionLabel} <bdi>{item.regionVariant}</bdi></span>}
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {onToggleCompare && (
                <Button
                  variant={isSelectedForCompare ? 'primary' : 'secondary'}
                  size="sm"
                  onClick={() => onToggleCompare(item)}
                  className="text-xs"
                >
                  {isSelectedForCompare ? eq.inCompare : eq.addToCompare}
                </Button>
              )}
              <button
                type="button"
                onClick={onClose}
                className="p-1.5 rounded-md text-nd-text-secondary hover:text-nd-text hover:bg-nd-bg-secondary transition-colors focus-visible:outline-2 focus-visible:outline-nd-teal cursor-pointer"
                aria-label={eq.closeSpecsAriaLabel}
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Drawer Body - Scrollable */}
          <div className="flex-1 overflow-y-auto p-6 space-y-8 divide-y divide-nd-border-subtle">
            {/* 1. Device Description & Verification Metadata */}
            <div className="space-y-3">
              <p className="text-sm text-nd-text leading-relaxed">
                {item.description}
              </p>
              <div className="p-3.5 rounded-lg bg-nd-bg-secondary/60 border border-nd-border text-xs flex items-center justify-between gap-4 font-mono flex-wrap">
                <div>
                  <span className="text-nd-text-secondary block">{eq.confidenceLabel}</span>
                  <span className="text-nd-teal font-semibold capitalize"><bdi>{item.verification.confidence} ({item.verification.status})</bdi></span>
                </div>
                <div>
                  <span className="text-nd-text-secondary block">{eq.verifiedDateLabel}</span>
                  <span className="text-nd-text"><bdi>{item.verification.verificationDate}</bdi></span>
                </div>
                <div>
                  <span className="text-nd-text-secondary block">{eq.auditedByLabel}</span>
                  <span className="text-nd-text"><bdi>{item.verification.verifiedBy}</bdi></span>
                </div>
              </div>
            </div>

            {/* 2. Dual Throughput Metrics (Theoretical vs Real-World) */}
            <div className="pt-6 space-y-4">
              <div className="flex items-center gap-2 text-nd-text font-heading font-bold text-base">
                <Wifi className="w-4 h-4 text-nd-teal" />
                <h3>{eq.perfStandardsTitle}</h3>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Theoretical PHY */}
                <div className="p-4 rounded-lg bg-nd-bg-secondary/40 border border-nd-border space-y-1">
                  <span className="text-xs font-mono text-nd-text-secondary block uppercase">
                    {eq.maxTheoreticalPhyTitle}
                  </span>
                  <span className="font-heading font-extrabold text-2xl text-nd-text block">
                    <bdi>{item.wireless.maxTheoreticalPhyMbps.toLocaleString()} Mbps</bdi>
                  </span>
                  <span className="text-[11px] text-nd-text-secondary">
                    {eq.maxTheoreticalPhyDesc}
                  </span>
                </div>

                {/* Real-World Lab / Field Throughput */}
                <div className="p-4 rounded-lg bg-nd-bg-secondary/40 border border-nd-border space-y-1">
                  <span className="text-xs font-mono text-nd-text-secondary block uppercase">
                    {eq.testedRealWorldTitle}
                  </span>
                  {item.wireless.testedRealWorldThroughputMbps ? (
                    <div className="space-y-1.5 pt-1">
                      {item.wireless.testedRealWorldThroughputMbps.closeRange1m !== undefined && (
                        <div className="flex justify-between text-xs font-mono">
                          <span className="text-nd-text-secondary">{eq.closeRangeLabel}</span>
                          <span className="font-semibold text-nd-teal"><bdi>{item.wireless.testedRealWorldThroughputMbps.closeRange1m} Mbps</bdi></span>
                        </div>
                      )}
                      {item.wireless.testedRealWorldThroughputMbps.midRange5m !== undefined && (
                        <div className="flex justify-between text-xs font-mono">
                          <span className="text-nd-text-secondary">{eq.midRangeLabel}</span>
                          <span className="font-semibold text-nd-text"><bdi>{item.wireless.testedRealWorldThroughputMbps.midRange5m} Mbps</bdi></span>
                        </div>
                      )}
                      {item.wireless.testedRealWorldThroughputMbps.wallObstruction10m !== undefined && (
                        <div className="flex justify-between text-xs font-mono">
                          <span className="text-nd-text-secondary">{eq.wallObstructionLabel}</span>
                          <span className="font-semibold text-nd-amber"><bdi>{item.wireless.testedRealWorldThroughputMbps.wallObstruction10m} Mbps</bdi></span>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="pt-2 text-xs text-nd-text-secondary italic">
                      {eq.testedRealWorldPending}
                    </div>
                  )}
                </div>
              </div>

              <p className="text-[11px] text-nd-text-secondary italic leading-relaxed">
                {eq.phyPhysicsNote}
              </p>
            </div>

            {/* 3. Hardware Architecture & SoC */}
            <div className="pt-6 space-y-3">
              <div className="flex items-center gap-2 text-nd-text font-heading font-bold text-base">
                <Cpu className="w-4 h-4 text-nd-teal" />
                <h3>{eq.hwArchTitle}</h3>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs font-mono">
                <div className="p-3 rounded-md bg-nd-bg-secondary/40 border border-nd-border">
                  <span className="text-nd-text-secondary block text-[10px] uppercase">{eq.socModelLabel}</span>
                  <span className="font-medium text-nd-text"><bdi>{item.hardware.socManufacturer} {item.hardware.socModel}</bdi></span>
                </div>
                <div className="p-3 rounded-md bg-nd-bg-secondary/40 border border-nd-border">
                  <span className="text-nd-text-secondary block text-[10px] uppercase">{eq.cpuCoresLabel}</span>
                  <span className="font-medium text-nd-text"><bdi>{item.hardware.cpuCores ? `${item.hardware.cpuCores} Cores` : eq.undocumented}</bdi></span>
                </div>
                <div className="p-3 rounded-md bg-nd-bg-secondary/40 border border-nd-border">
                  <span className="text-nd-text-secondary block text-[10px] uppercase">{eq.clockSpeedLabel}</span>
                  <span className="font-medium text-nd-text"><bdi>{item.hardware.cpuClockMhz ? `${item.hardware.cpuClockMhz} MHz` : eq.undocumented}</bdi></span>
                </div>
                <div className="p-3 rounded-md bg-nd-bg-secondary/40 border border-nd-border">
                  <span className="text-nd-text-secondary block text-[10px] uppercase">{eq.systemRamLabel}</span>
                  <span className="font-medium text-nd-text"><bdi>{item.hardware.ramMb ? `${item.hardware.ramMb} MB` : eq.ramNa}</bdi></span>
                </div>
                <div className="p-3 rounded-md bg-nd-bg-secondary/40 border border-nd-border">
                  <span className="text-nd-text-secondary block text-[10px] uppercase">{eq.flashStorageLabel}</span>
                  <span className="font-medium text-nd-text"><bdi>{item.hardware.flashMb ? `${item.hardware.flashMb} MB` : eq.undocumented}</bdi></span>
                </div>
                <div className="p-3 rounded-md bg-nd-bg-secondary/40 border border-nd-border">
                  <span className="text-nd-text-secondary block text-[10px] uppercase">{eq.usbPortsLabel}</span>
                  <span className="font-medium text-nd-text">
                    <bdi>
                      {item.hardware.usbPorts && item.hardware.usbPorts.length > 0
                        ? item.hardware.usbPorts.map(u => `${u.count}x ${u.standard}`).join(', ')
                        : eq.unsupported}
                    </bdi>
                  </span>
                </div>
              </div>
            </div>

            {/* 4. Physical Network Interfaces */}
            <div className="pt-6 space-y-3">
              <div className="flex items-center gap-2 text-nd-text font-heading font-bold text-base">
                <HardDrive className="w-4 h-4 text-nd-teal" />
                <h3>{eq.wiredInterfacesTitle}</h3>
              </div>

              <div className="space-y-2 text-xs">
                <div className="p-3.5 rounded-md bg-nd-bg-secondary/40 border border-nd-border flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <span className="font-semibold text-nd-text">{eq.wanUplinkLabel}</span>
                  <span className="font-mono text-nd-text-secondary">
                    <bdi>
                      {item.interfaces.wanPorts.length > 0
                        ? item.interfaces.wanPorts.map(p => `${p.speedMbps >= 1000 ? `${p.speedMbps / 1000} Gbps` : `${p.speedMbps} Mbps`} (${p.type.toUpperCase()})`).join(', ')
                        : eq.noDedicatedWan}
                    </bdi>
                  </span>
                </div>

                <div className="p-3.5 rounded-md bg-nd-bg-secondary/40 border border-nd-border flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <span className="font-semibold text-nd-text">{eq.lanLocalLabel}</span>
                  <span className="font-mono text-nd-text-secondary">
                    <bdi>
                      {item.interfaces.lanPorts.length > 0
                        ? item.interfaces.lanPorts.map(p => `${p.count}x ${p.speedMbps >= 1000 ? `${p.speedMbps / 1000} Gbps` : `${p.speedMbps} Mbps`} (${p.type.toUpperCase()})`).join(', ')
                        : eq.noLanPorts}
                    </bdi>
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs font-mono">
                  <div className="p-2.5 rounded bg-nd-bg-secondary/30 border border-nd-border-subtle flex justify-between">
                    <span className="text-nd-text-secondary">{eq.wanLanAutoSensingLabel}</span>
                    <span className="font-semibold">{item.interfaces.wanLanAutoSensing ? eq.supported : eq.unsupported}</span>
                  </div>
                  <div className="p-2.5 rounded bg-nd-bg-secondary/30 border border-nd-border-subtle flex justify-between">
                    <span className="text-nd-text-secondary">{eq.linkAggregationLabel}</span>
                    <span className="font-semibold">{item.interfaces.linkAggregationSupported ? eq.supported : eq.unsupported}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* 5. Detailed Wireless Radio Configurations */}
            <div className="pt-6 space-y-3">
              <div className="flex items-center gap-2 text-nd-text font-heading font-bold text-base">
                <Wifi className="w-4 h-4 text-nd-teal" />
                <h3>{eq.radioBandsTitle}</h3>
              </div>

              <div className="space-y-2">
                {item.wireless.bandConfigs.map((bc, idx) => (
                  <div key={idx} className="p-3.5 rounded-md bg-nd-bg-secondary/40 border border-nd-border grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs font-mono">
                    <div>
                      <span className="text-nd-text-secondary block text-[10px] uppercase">{eq.radioBandCol}</span>
                      <span className="font-bold text-nd-teal"><bdi>{bc.band}</bdi></span>
                    </div>
                    <div>
                      <span className="text-nd-text-secondary block text-[10px] uppercase">{eq.maxBandPhyCol}</span>
                      <span className="text-nd-text font-semibold"><bdi>{bc.maxPhyRateMbps.toLocaleString()} Mbps</bdi></span>
                    </div>
                    <div>
                      <span className="text-nd-text-secondary block text-[10px] uppercase">{eq.spatialStreamsCol}</span>
                      <span className="text-nd-text font-semibold"><bdi>{bc.spatialStreams}</bdi></span>
                    </div>
                    <div>
                      <span className="text-nd-text-secondary block text-[10px] uppercase">{eq.channelWidthsCol}</span>
                      <span className="text-nd-text font-semibold"><bdi>{bc.channelWidthMhz.map(w => `${w}MHz`).join(', ')}</bdi></span>
                    </div>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs font-mono pt-1">
                <div className="p-2 rounded bg-nd-bg-secondary/30 border border-nd-border-subtle flex justify-between">
                  <span className="text-nd-text-secondary">{eq.muMimoLabel}</span>
                  <span className="font-semibold"><bdi>{String(item.wireless.mimo.muMimo)}</bdi></span>
                </div>
                <div className="p-2 rounded bg-nd-bg-secondary/30 border border-nd-border-subtle flex justify-between">
                  <span className="text-nd-text-secondary">{eq.ofdmaLabel}</span>
                  <span className="font-semibold"><bdi>{String(item.wireless.mimo.ofdma)}</bdi></span>
                </div>
                <div className="p-2 rounded bg-nd-bg-secondary/30 border border-nd-border-subtle flex justify-between">
                  <span className="text-nd-text-secondary">{eq.dfsChannelsLabel}</span>
                  <span className="font-semibold"><bdi>{String(item.wireless.dfsSupported)}</bdi></span>
                </div>
                <div className="p-2 rounded bg-nd-bg-secondary/30 border border-nd-border-subtle flex justify-between">
                  <span className="text-nd-text-secondary">{eq.wpa3SecurityLabel}</span>
                  <span className="font-semibold">{item.wireless.security.wpa3 ? eq.supported : eq.unsupported}</span>
                </div>
                <div className="p-2 rounded bg-nd-bg-secondary/30 border border-nd-border-subtle flex justify-between">
                  <span className="text-nd-text-secondary">{eq.meshSupportLabel}</span>
                  <span className="font-semibold">
                    <bdi>{item.wireless.meshSupport.supported ? (item.wireless.meshSupport.ecosystem || eq.supported) : eq.unsupported}</bdi>
                  </span>
                </div>
              </div>
            </div>

            {/* 6. Software & Smart Queue Management (SQM) */}
            <div className="pt-6 space-y-3">
              <div className="flex items-center gap-2 text-nd-text font-heading font-bold text-base">
                <Layers className="w-4 h-4 text-nd-teal" />
                <h3>{eq.firmwareEcosystemTitle}</h3>
              </div>

              <div className="space-y-3 text-xs">
                <div className="p-4 rounded-lg bg-nd-bg-secondary/40 border border-nd-border space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-nd-text">{eq.sqmBufferbloatLabel}</span>
                    <Badge variant={item.software.sqmSupport.capable === true ? 'teal' : 'neutral'} size="sm">
                      {item.software.sqmSupport.capable === true ? eq.sqmCapable : item.software.sqmSupport.capable === false ? eq.unsupported : eq.sqmUndocumented}
                    </Badge>
                  </div>
                  {item.software.sqmSupport.capable === true && (
                    <div className="space-y-1 font-mono text-[11px] text-nd-text-secondary pt-1">
                      <div>{eq.supportedQdiscs} <bdi>{item.software.sqmSupport.algorithmsSupported.join(', ').toUpperCase()}</bdi></div>
                      {item.software.sqmSupport.maxSqmThroughputMbps && (
                        <div>{eq.testedMaxSqmThroughput} <bdi>~{item.software.sqmSupport.maxSqmThroughputMbps} Mbps</bdi></div>
                      )}
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 font-mono">
                  <div className="p-2.5 rounded bg-nd-bg-secondary/30 border border-nd-border-subtle flex flex-col justify-between">
                    <span className="text-nd-text-secondary text-[10px]">{eq.openwrtTierLabel}</span>
                    <span className="font-semibold capitalize text-nd-teal"><bdi>{item.software.openSourceFirmwareSupport.openwrt}</bdi></span>
                  </div>
                  <div className="p-2.5 rounded bg-nd-bg-secondary/30 border border-nd-border-subtle flex flex-col justify-between">
                    <span className="text-nd-text-secondary text-[10px]">{eq.wireguardLabel}</span>
                    <span className="font-semibold">
                      {item.software.vpnSupport.wireguardServer ? eq.wireguardServerClient : item.software.vpnSupport.wireguardClient ? eq.wireguardClientOnly : eq.unsupported}
                    </span>
                  </div>
                  <div className="p-2.5 rounded bg-nd-bg-secondary/30 border border-nd-border-subtle flex flex-col justify-between">
                    <span className="text-nd-text-secondary text-[10px]">{eq.ipv6VlanLabel}</span>
                    <span className="font-semibold">
                      {item.software.ipv6Supported ? eq.ipv6Yes : eq.ipv4Only} · {String(item.software.vlanSupported) === 'true' ? eq.vlanYes : eq.noVlan}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* 7. Known Limitations & Caveats */}
            {item.knownLimitations.length > 0 && (
              <div className="pt-6 space-y-3">
                <div className="flex items-center gap-2 text-nd-amber font-heading font-bold text-base">
                  <AlertTriangle className="w-4 h-4 text-nd-amber" />
                  <h3>{eq.caveatsTitle}</h3>
                </div>

                <ul className="space-y-2">
                  {item.knownLimitations.map((lim, idx) => (
                    <li key={idx} className="flex items-start gap-2.5 text-xs text-nd-text leading-relaxed p-2.5 rounded bg-nd-amber/10 border border-nd-amber/20">
                      <span className="text-nd-amber font-bold">•</span>
                      <span>{lim}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* 8. Traceable Sources & Verification References */}
            <div className="pt-6 space-y-3">
              <div className="flex items-center gap-2 text-nd-text font-heading font-bold text-base">
                <FileText className="w-4 h-4 text-nd-teal" />
                <h3>{eq.sourcesTitle}</h3>
              </div>

              <div className="space-y-2">
                {item.sources.map((src, idx) => (
                  <div key={idx} className="p-3 rounded-md bg-nd-bg-secondary/40 border border-nd-border flex items-start justify-between gap-3 text-xs">
                    <div className="space-y-1">
                      <a
                        href={src.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-nd-teal hover:underline font-semibold flex items-center gap-1"
                      >
                        <span>{src.title}</span>
                        <ExternalLink className="w-3 h-3 shrink-0" />
                      </a>
                      <div className="flex items-center gap-2 font-mono text-[10px] text-nd-text-secondary flex-wrap">
                        <span className="uppercase"><bdi>{src.publisher}</bdi></span>
                        <span>•</span>
                        <span className="capitalize"><bdi>{src.type.replace('-', ' ')}</bdi></span>
                        <span>•</span>
                        <span>{eq.auditedDatePrefix} <bdi>{src.verifiedDate}</bdi></span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Bottom Security / Privacy Note */}
            <div className="pt-6 pb-2 text-[11px] text-nd-text-secondary flex items-center gap-2 font-mono">
              <Lock className="w-3.5 h-3.5 text-nd-teal shrink-0" />
              <span>{eq.independentSpecsNote}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
