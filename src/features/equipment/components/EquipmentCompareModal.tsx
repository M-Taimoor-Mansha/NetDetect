import { useEffect, type FC } from 'react';
import { X, ArrowRightLeft, ShieldCheck, Check, HelpCircle } from 'lucide-react';
import { Badge } from '../../../components/ui/Badge.tsx';
import type { EquipmentItem, EquipmentCategory, WiFiGeneration } from '../types/equipment.ts';
import { useI18n } from '../../../hooks/useI18n.ts';

export interface EquipmentCompareModalProps {
  isOpen: boolean;
  selectedItems: EquipmentItem[];
  onClose: () => void;
  onRemoveItem: (id: string) => void;
}

export const EquipmentCompareModal: FC<EquipmentCompareModalProps> = ({
  isOpen,
  selectedItems,
  onClose,
  onRemoveItem,
}) => {
  const { t } = useI18n();
  const eq = t.equipment;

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

  if (!isOpen || selectedItems.length < 2) return null;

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

  // Helper to render tri-state boolean / unknown values honestly
  const renderTriState = (val: boolean | 'unknown' | string | null | undefined) => {
    if (val === true || val === 'supported' || val === 'official') {
      return (
        <span className="inline-flex items-center gap-1 font-semibold text-nd-teal">
          <Check className="w-3.5 h-3.5 text-nd-teal" />
          <span>{typeof val === 'string' ? val : eq.supported}</span>
        </span>
      );
    }
    if (val === false || val === 'unsupported') {
      return (
        <span className="inline-flex items-center gap-1 text-nd-text-secondary">
          <X className="w-3.5 h-3.5 text-nd-text-secondary/70" />
          <span>{eq.unsupported}</span>
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 text-nd-amber">
        <HelpCircle className="w-3.5 h-3.5 text-nd-amber" />
        <span className="text-[11px]">{typeof val === 'string' ? val : eq.undocumented}</span>
      </span>
    );
  };

  // Helper to check if a row differs across selected items
  const isDifferent = (getter: (item: EquipmentItem) => string | number | boolean | null | undefined) => {
    const first = getter(selectedItems[0]);
    return selectedItems.some((item) => getter(item) !== first);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-nd-text/50 backdrop-blur-xs transition-opacity duration-200"
      role="dialog"
      aria-modal="true"
      aria-labelledby="compare-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-5xl max-h-[92vh] bg-nd-surface text-nd-text rounded-xl shadow-2xl border border-nd-border flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-nd-border bg-nd-bg-secondary/40 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-md bg-nd-teal/10 text-nd-teal border border-nd-teal/20">
              <ArrowRightLeft className="w-5 h-5 rtl:rotate-180" />
            </div>
            <div>
              <h2 id="compare-modal-title" className="font-heading font-bold text-lg sm:text-xl text-nd-text">
                {eq.compareModalTitle}
              </h2>
              <p className="text-xs text-nd-text-secondary font-mono">
                {eq.compareModalSubtitle}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-md text-nd-text-secondary hover:text-nd-text hover:bg-nd-bg-secondary focus-visible:outline-2 focus-visible:outline-nd-teal cursor-pointer"
            aria-label={eq.closeCompareAriaLabel}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Legend */}
        <div className="px-6 py-2.5 bg-nd-bg text-xs font-mono border-b border-nd-border-subtle flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-4 flex-wrap">
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-nd-teal"></span> {eq.legendVerified}
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-nd-amber"></span> {eq.legendUnknown}
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-nd-border"></span> {eq.legendUnsupported}
            </span>
          </div>
          <div className="text-[11px] text-nd-teal font-semibold">
            {eq.differencesNote}
          </div>
        </div>

        {/* Comparison Table Container */}
        <div className="flex-1 overflow-y-auto overflow-x-auto p-6">
          <table className="w-full text-left rtl:text-right text-xs border-collapse">
            {/* Table Header: Devices */}
            <thead>
              <tr className="border-b border-nd-border">
                <th className="py-3 px-3 font-mono text-nd-text-secondary uppercase text-[11px] w-1/4">
                  {eq.specColHeading}
                </th>
                {selectedItems.map((item) => (
                  <th key={item.id} className="py-3 px-3 w-1/4 align-top">
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-1">
                        <span className="font-mono text-[10px] font-bold text-nd-teal uppercase">
                          <bdi>{item.manufacturer}</bdi>
                        </span>
                        <button
                          type="button"
                          onClick={() => onRemoveItem(item.id)}
                          className="text-nd-text-secondary hover:text-nd-text p-0.5 rounded cursor-pointer"
                          aria-label={eq.removeDeviceAriaLabel.replace('{model}', item.model)}
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <div className="font-heading font-bold text-sm text-nd-text leading-snug">
                        <bdi>{item.model}</bdi>
                      </div>
                      <div className="flex items-center gap-1 flex-wrap">
                        <Badge variant="neutral" size="sm" className="capitalize text-[10px]">
                          {categoryLabels[item.category] || item.category}
                        </Badge>
                        {item.wireless.generation !== 'none' && (
                          <Badge variant="teal" size="sm" className="text-[10px]">
                            <bdi>{wifiGenLabels[item.wireless.generation] || item.wireless.generation}</bdi>
                          </Badge>
                        )}
                      </div>
                    </div>
                  </th>
                ))}
              </tr>
            </thead>

            {/* Table Body */}
            <tbody className="divide-y divide-nd-border-subtle font-mono">
              {/* Category 1: Overview */}
              <tr className="bg-nd-bg-secondary/40 font-heading font-bold text-xs text-nd-text">
                <td colSpan={selectedItems.length + 1} className="py-2 px-3 uppercase tracking-wider text-[11px] text-nd-teal">
                  {eq.generalOverviewSection}
                </td>
              </tr>
              <tr className={isDifferent((i) => i.releaseYear) ? 'bg-nd-teal/5' : ''}>
                <td className="py-2.5 px-3 text-nd-text-secondary">{eq.releaseYearLabel}</td>
                {selectedItems.map((i) => (
                  <td key={i.id} className="py-2.5 px-3 font-semibold text-nd-text">
                    <bdi>{i.releaseYear || 'N/A'}</bdi>
                  </td>
                ))}
              </tr>
              <tr className={isDifferent((i) => i.msrpUsd) ? 'bg-nd-teal/5' : ''}>
                <td className="py-2.5 px-3 text-nd-text-secondary">{eq.msrpUsdLabel}</td>
                {selectedItems.map((i) => (
                  <td key={i.id} className="py-2.5 px-3 font-semibold text-nd-text">
                    <bdi>{i.msrpUsd ? `$${i.msrpUsd}` : 'N/A'}</bdi>
                  </td>
                ))}
              </tr>

              {/* Category 2: Processing & Hardware */}
              <tr className="bg-nd-bg-secondary/40 font-heading font-bold text-xs text-nd-text">
                <td colSpan={selectedItems.length + 1} className="py-2 px-3 uppercase tracking-wider text-[11px] text-nd-teal">
                  {eq.hardwareArchSection}
                </td>
              </tr>
              <tr className={isDifferent((i) => i.hardware.socModel) ? 'bg-nd-teal/5' : ''}>
                <td className="py-2.5 px-3 text-nd-text-secondary">{eq.socModelLabel}</td>
                {selectedItems.map((i) => (
                  <td key={i.id} className="py-2.5 px-3 text-nd-text font-medium">
                    <bdi>{i.hardware.socManufacturer} {i.hardware.socModel}</bdi>
                  </td>
                ))}
              </tr>
              <tr className={isDifferent((i) => i.hardware.cpuCores) ? 'bg-nd-teal/5' : ''}>
                <td className="py-2.5 px-3 text-nd-text-secondary">{eq.cpuCoresLabel}</td>
                {selectedItems.map((i) => (
                  <td key={i.id} className="py-2.5 px-3 text-nd-text">
                    <bdi>{i.hardware.cpuCores ? `${i.hardware.cpuCores}c @ ${i.hardware.cpuClockMhz || '?'} MHz` : eq.undocumented}</bdi>
                  </td>
                ))}
              </tr>
              <tr className={isDifferent((i) => i.hardware.ramMb) ? 'bg-nd-teal/5' : ''}>
                <td className="py-2.5 px-3 text-nd-text-secondary">{eq.systemRamLabel}</td>
                {selectedItems.map((i) => (
                  <td key={i.id} className="py-2.5 px-3 text-nd-text font-semibold">
                    <bdi>{i.hardware.ramMb ? `${i.hardware.ramMb} MB` : eq.ramNa}</bdi>
                  </td>
                ))}
              </tr>
              <tr className={isDifferent((i) => i.hardware.flashMb) ? 'bg-nd-teal/5' : ''}>
                <td className="py-2.5 px-3 text-nd-text-secondary">{eq.flashStorageLabel}</td>
                {selectedItems.map((i) => (
                  <td key={i.id} className="py-2.5 px-3 text-nd-text">
                    <bdi>{i.hardware.flashMb ? `${i.hardware.flashMb} MB` : eq.undocumented}</bdi>
                  </td>
                ))}
              </tr>

              {/* Category 3: Interfaces */}
              <tr className="bg-nd-bg-secondary/40 font-heading font-bold text-xs text-nd-text">
                <td colSpan={selectedItems.length + 1} className="py-2 px-3 uppercase tracking-wider text-[11px] text-nd-teal">
                  {eq.networkPortsSection}
                </td>
              </tr>
              <tr className={isDifferent((i) => i.interfaces.wanPorts[0]?.speedMbps) ? 'bg-nd-teal/5' : ''}>
                <td className="py-2.5 px-3 text-nd-text-secondary">{eq.wanUplinkSpeedLabel}</td>
                {selectedItems.map((i) => (
                  <td key={i.id} className="py-2.5 px-3 text-nd-text font-semibold">
                    <bdi>
                      {i.interfaces.wanPorts.length > 0
                        ? i.interfaces.wanPorts.map(p => `${p.speedMbps >= 1000 ? `${p.speedMbps / 1000}G` : `${p.speedMbps}M`}`).join(', ')
                        : eq.unsupported}
                    </bdi>
                  </td>
                ))}
              </tr>
              <tr className={isDifferent((i) => i.interfaces.lanPorts[0]?.speedMbps) ? 'bg-nd-teal/5' : ''}>
                <td className="py-2.5 px-3 text-nd-text-secondary">{eq.lanPortsLabel}</td>
                {selectedItems.map((i) => (
                  <td key={i.id} className="py-2.5 px-3 text-nd-text">
                    <bdi>
                      {i.interfaces.lanPorts.map(p => `${p.count}x ${p.speedMbps >= 1000 ? `${p.speedMbps / 1000}G` : `${p.speedMbps}M`}`).join(', ')}
                    </bdi>
                  </td>
                ))}
              </tr>

              {/* Category 4: Wireless */}
              <tr className="bg-nd-bg-secondary/40 font-heading font-bold text-xs text-nd-text">
                <td colSpan={selectedItems.length + 1} className="py-2 px-3 uppercase tracking-wider text-[11px] text-nd-teal">
                  {eq.wirelessCapabilitiesSection}
                </td>
              </tr>
              <tr className={isDifferent((i) => i.wireless.generation) ? 'bg-nd-teal/5' : ''}>
                <td className="py-2.5 px-3 text-nd-text-secondary">{eq.wifiGenLabel}</td>
                {selectedItems.map((i) => (
                  <td key={i.id} className="py-2.5 px-3 text-nd-text font-bold uppercase">
                    <bdi>{wifiGenLabels[i.wireless.generation] || i.wireless.generation}</bdi>
                  </td>
                ))}
              </tr>
              <tr className={isDifferent((i) => i.wireless.maxTheoreticalPhyMbps) ? 'bg-nd-teal/5' : ''}>
                <td className="py-2.5 px-3 text-nd-text-secondary">{eq.maxTheoreticalPhyTitle}</td>
                {selectedItems.map((i) => (
                  <td key={i.id} className="py-2.5 px-3 text-nd-teal font-bold">
                    <bdi>{i.wireless.maxTheoreticalPhyMbps.toLocaleString()} Mbps</bdi>
                  </td>
                ))}
              </tr>
              <tr className={isDifferent((i) => i.wireless.testedRealWorldThroughputMbps?.closeRange1m) ? 'bg-nd-teal/5' : ''}>
                <td className="py-2.5 px-3 text-nd-text-secondary">{eq.realWorld1mLabel}</td>
                {selectedItems.map((i) => (
                  <td key={i.id} className="py-2.5 px-3 text-nd-text">
                    <bdi>
                      {i.wireless.testedRealWorldThroughputMbps?.closeRange1m
                        ? `${i.wireless.testedRealWorldThroughputMbps.closeRange1m} Mbps`
                        : eq.undocumented}
                    </bdi>
                  </td>
                ))}
              </tr>
              <tr className={isDifferent((i) => i.wireless.security.wpa3) ? 'bg-nd-teal/5' : ''}>
                <td className="py-2.5 px-3 text-nd-text-secondary">{eq.wpa3SecurityLabel}</td>
                {selectedItems.map((i) => (
                  <td key={i.id} className="py-2.5 px-3">
                    {renderTriState(i.wireless.security.wpa3)}
                  </td>
                ))}
              </tr>
              <tr className={isDifferent((i) => i.wireless.meshSupport.supported) ? 'bg-nd-teal/5' : ''}>
                <td className="py-2.5 px-3 text-nd-text-secondary">{eq.meshProtocolLabel}</td>
                {selectedItems.map((i) => (
                  <td key={i.id} className="py-2.5 px-3 text-nd-text">
                    <bdi>{i.wireless.meshSupport.supported ? (i.wireless.meshSupport.ecosystem || eq.supported) : eq.unsupported}</bdi>
                  </td>
                ))}
              </tr>

              {/* Category 5: Software & SQM */}
              <tr className="bg-nd-bg-secondary/40 font-heading font-bold text-xs text-nd-text">
                <td colSpan={selectedItems.length + 1} className="py-2 px-3 uppercase tracking-wider text-[11px] text-nd-teal">
                  {eq.softwareSqmSection}
                </td>
              </tr>
              <tr className={isDifferent((i) => i.software.firmwareEcosystem) ? 'bg-nd-teal/5' : ''}>
                <td className="py-2.5 px-3 text-nd-text-secondary">{eq.firmwareOsLabel}</td>
                {selectedItems.map((i) => (
                  <td key={i.id} className="py-2.5 px-3 text-nd-text font-semibold">
                    <bdi>{i.software.firmwareEcosystem}</bdi>
                  </td>
                ))}
              </tr>
              <tr className={isDifferent((i) => i.software.sqmSupport.capable) ? 'bg-nd-teal/5' : ''}>
                <td className="py-2.5 px-3 text-nd-text-secondary">{eq.sqmBufferbloatLabel}</td>
                {selectedItems.map((i) => (
                  <td key={i.id} className="py-2.5 px-3">
                    {renderTriState(i.software.sqmSupport.capable)}
                  </td>
                ))}
              </tr>
              <tr className={isDifferent((i) => i.software.sqmSupport.algorithmsSupported.join(',')) ? 'bg-nd-teal/5' : ''}>
                <td className="py-2.5 px-3 text-nd-text-secondary">{eq.sqmAlgorithmsLabel}</td>
                {selectedItems.map((i) => (
                  <td key={i.id} className="py-2.5 px-3 text-nd-text">
                    <bdi>
                      {i.software.sqmSupport.algorithmsSupported.length > 0
                        ? i.software.sqmSupport.algorithmsSupported.join(', ').toUpperCase()
                        : eq.unsupported}
                    </bdi>
                  </td>
                ))}
              </tr>
              <tr className={isDifferent((i) => i.software.openSourceFirmwareSupport.openwrt) ? 'bg-nd-teal/5' : ''}>
                <td className="py-2.5 px-3 text-nd-text-secondary">{eq.openwrtSupportLabel}</td>
                {selectedItems.map((i) => (
                  <td key={i.id} className="py-2.5 px-3 capitalize">
                    {renderTriState(i.software.openSourceFirmwareSupport.openwrt)}
                  </td>
                ))}
              </tr>
              <tr className={isDifferent((i) => i.software.vpnSupport.wireguardServer) ? 'bg-nd-teal/5' : ''}>
                <td className="py-2.5 px-3 text-nd-text-secondary">{eq.wireguardServerLabel}</td>
                {selectedItems.map((i) => (
                  <td key={i.id} className="py-2.5 px-3">
                    {renderTriState(i.software.vpnSupport.wireguardServer)}
                  </td>
                ))}
              </tr>
              <tr className={isDifferent((i) => i.software.ipv6Supported) ? 'bg-nd-teal/5' : ''}>
                <td className="py-2.5 px-3 text-nd-text-secondary">{eq.ipv6SupportLabel}</td>
                {selectedItems.map((i) => (
                  <td key={i.id} className="py-2.5 px-3">
                    {renderTriState(i.software.ipv6Supported)}
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>

        {/* Footer */}
        <div className="px-6 py-3 border-t border-nd-border bg-nd-bg-secondary/40 flex items-center justify-between text-xs font-mono text-nd-text-secondary">
          <div className="flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-nd-teal" />
            <span>{eq.compareFooterNote}</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1.5 rounded bg-nd-surface border border-nd-border text-nd-text hover:bg-nd-bg-secondary cursor-pointer"
          >
            {eq.closeModalBtn}
          </button>
        </div>
      </div>
    </div>
  );
};
