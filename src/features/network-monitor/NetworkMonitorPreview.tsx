import { useState, useMemo, type FC } from 'react';
import {
  Laptop,
  Smartphone,
  Tv,
  Gamepad2,
  Cpu,
  Search,
  AlertTriangle,
  Info,
  Radio,
  Wifi,
  Cable,
} from 'lucide-react';
import { useI18n } from '../../hooks/useI18n.ts';
import { Card } from '../../components/ui/Card.tsx';
import { Badge } from '../../components/ui/Badge.tsx';
import { StatusDot } from '../../components/ui/StatusDot.tsx';
import { MOCK_DEVICES } from './mockData.ts';
import { DeviceDetailDrawer } from './DeviceDetailDrawer.tsx';
import type { DeviceTelemetry } from '../../types/index.ts';
import { formatSignal } from '../../lib/utils.ts';

export const NetworkMonitorPreview: FC = () => {
  const { t } = useI18n();
  const [filterType, setFilterType] = useState<'all' | 'wifi6' | 'iot' | 'wired'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedDevice, setSelectedDevice] = useState<DeviceTelemetry | null>(null);

  const filteredDevices = useMemo(() => {
    return MOCK_DEVICES.filter((d) => {
      // Type filtering
      if (filterType === 'wifi6' && d.connection !== 'wifi6') return false;
      if (filterType === 'iot' && d.category !== 'iot') return false;
      if (filterType === 'wired' && d.connection !== 'ethernet') return false;

      // Text search
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          d.name.toLowerCase().includes(q) ||
          d.ip.toLowerCase().includes(q) ||
          d.macMasked.toLowerCase().includes(q) ||
          d.vendor.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [filterType, searchQuery]);

  const getCategoryIcon = (category: DeviceTelemetry['category']) => {
    switch (category) {
      case 'computer':
        return <Laptop className="w-4 h-4 text-nd-teal" />;
      case 'mobile':
        return <Smartphone className="w-4 h-4 text-nd-teal" />;
      case 'media':
        return <Tv className="w-4 h-4 text-nd-teal" />;
      case 'gaming':
        return <Gamepad2 className="w-4 h-4 text-nd-teal" />;
      default:
        return <Cpu className="w-4 h-4 text-nd-amber" />;
    }
  };

  return (
    <section
      id="network-monitor"
      className="py-12 md:py-16 border-b border-nd-border bg-nd-bg"
    >
      <div className="max-w-[1240px] mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        {/* Header Block with Prominent Disclaimer */}
        <div className="space-y-3 max-w-3xl">
          <div className="flex flex-wrap items-center gap-2.5">
            <Badge variant="amber" size="sm">
              <AlertTriangle className="w-3.5 h-3.5 me-1" />
              {t.monitorPreview.disclaimerBadge}
            </Badge>
            <span className="text-xs text-nd-text-tertiary">
              {t.monitorPreview.uiPrototypePreview}
            </span>
          </div>

          <h2 className="font-heading font-bold text-2xl sm:text-3xl text-nd-text tracking-tight">
            {t.monitorPreview.title}
          </h2>

          <p className="text-sm sm:text-base text-nd-text-secondary leading-relaxed">
            {t.monitorPreview.subtitle}
          </p>
        </div>

        {/* Technical Sandbox Notice Callout */}
        <div className="p-3.5 rounded-md bg-nd-surface border border-nd-border flex items-start gap-3">
          <Info className="w-4 h-4 text-nd-forest shrink-0 mt-0.5" />
          <div className="space-y-0.5 text-xs text-nd-text-secondary">
            <span className="font-semibold text-nd-text block">
              {t.monitorPreview.browserIsolationReality}
            </span>
            <p className="leading-relaxed">
              {t.monitorPreview.technicalNotice}
            </p>
          </div>
        </div>

        {/* Stageshow-like Product Container */}
        <Card variant="surface" className="p-5 md:p-6 border-nd-border space-y-5 rounded-lg">
          {/* Top Bar: Gateway summary & Controls */}
          <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 pb-4 border-b border-nd-border">
            {/* Filter Pills */}
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                onClick={() => setFilterType('all')}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                  filterType === 'all'
                    ? 'bg-nd-forest text-white'
                    : 'bg-nd-bg-secondary text-nd-text-secondary hover:text-nd-text border border-nd-border'
                }`}
              >
                {t.monitorPreview.filterAll} ({MOCK_DEVICES.length})
              </button>

              <button
                onClick={() => setFilterType('wifi6')}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                  filterType === 'wifi6'
                    ? 'bg-nd-forest text-white'
                    : 'bg-nd-bg-secondary text-nd-text-secondary hover:text-nd-text border border-nd-border'
                }`}
              >
                <span className="flex items-center gap-1">
                  <Wifi className="w-3.5 h-3.5" />
                  {t.monitorPreview.filterWifi6}
                </span>
              </button>

              <button
                onClick={() => setFilterType('iot')}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                  filterType === 'iot'
                    ? 'bg-nd-forest text-white'
                    : 'bg-nd-bg-secondary text-nd-text-secondary hover:text-nd-text border border-nd-border'
                }`}
              >
                <span className="flex items-center gap-1">
                  <Cpu className="w-3.5 h-3.5" />
                  {t.monitorPreview.filterIot}
                </span>
              </button>

              <button
                onClick={() => setFilterType('wired')}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                  filterType === 'wired'
                    ? 'bg-nd-forest text-white'
                    : 'bg-nd-bg-secondary text-nd-text-secondary hover:text-nd-text border border-nd-border'
                }`}
              >
                <span className="flex items-center gap-1">
                  <Cable className="w-3.5 h-3.5" />
                  {t.monitorPreview.filterWired}
                </span>
              </button>
            </div>

            {/* Search Box */}
            <div className="relative min-w-[240px]">
              <Search className="w-3.5 h-3.5 text-nd-text-tertiary absolute start-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t.monitorPreview.searchPlaceholder}
                className="w-full ps-8 pe-3 py-1.5 text-xs rounded-md border border-nd-border bg-nd-surface text-nd-text placeholder:text-nd-text-tertiary focus:border-nd-forest focus:ring-1 focus:ring-nd-forest/25 focus:outline-none transition-colors"
              />
            </div>
          </div>

          {/* Router Summary Strip */}
          <div className="flex flex-wrap items-center justify-between text-xs font-mono text-nd-text-secondary px-3 py-2 rounded bg-nd-bg-secondary/50 border border-nd-border-subtle">
            <span className="flex items-center gap-1.5">
              <Radio className="w-3.5 h-3.5 text-nd-teal" />
              {t.monitorPreview.gatewayInfo}
            </span>
            <span className="text-nd-online">{t.monitorPreview.devicesConnectedFlow}</span>
          </div>

          {/* Device List Table Layout */}
          <div className="overflow-x-auto">
            <table className="w-full text-start border-collapse">
              <thead>
                <tr className="border-b border-nd-border text-[11px] font-mono uppercase text-nd-text-tertiary tracking-wider">
                  <th className="py-3 px-3 text-start font-medium">{t.monitorPreview.colDevice}</th>
                  <th className="py-3 px-3 text-start font-medium">{t.monitorPreview.colConnection}</th>
                  <th className="py-3 px-3 text-start font-medium">{t.monitorPreview.colIp}</th>
                  <th className="py-3 px-3 text-start font-medium">{t.monitorPreview.colSignal}</th>
                  <th className="py-3 px-3 text-start font-medium">{t.monitorPreview.colStatus}</th>
                  <th className="py-3 px-3 text-end font-medium">{t.monitorPreview.colActions}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-nd-border-subtle text-xs">
                {filteredDevices.map((device) => {
                  const signal = formatSignal(device.signalDbm);
                  return (
                    <tr
                      key={device.id}
                      onClick={() => setSelectedDevice(device)}
                      className="group hover:bg-nd-surface-hover/80 transition-colors cursor-pointer"
                    >
                      {/* Name & Category */}
                      <td className="py-3.5 px-3">
                        <div className="flex items-center gap-3">
                          <div className="p-2 rounded bg-nd-bg-secondary group-hover:bg-nd-surface border border-nd-border transition-colors">
                            {getCategoryIcon(device.category)}
                          </div>
                          <div>
                            <div className="font-heading font-semibold text-nd-text group-hover:text-nd-teal transition-colors">
                              {device.name}
                            </div>
                            <div className="text-[11px] text-nd-text-secondary">
                              {device.vendor}
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* Connection / Band */}
                      <td className="py-3.5 px-3">
                        <div className="font-mono text-nd-text font-medium">{device.band}</div>
                        <div className="text-[10px] text-nd-text-tertiary">{device.channel}</div>
                      </td>

                      {/* IP & Masked MAC */}
                      <td className="py-3.5 px-3">
                        <div className="font-mono font-semibold text-nd-text">{device.ip}</div>
                        <div className="font-mono text-[10px] text-nd-text-secondary tracking-wider">
                          {device.macMasked}
                        </div>
                      </td>

                      {/* Signal & Link Rate */}
                      <td className="py-3.5 px-3">
                        <div className="flex items-baseline gap-1.5">
                          <span className={`font-mono font-bold ${signal.colorClass}`}>
                            {signal.label}
                          </span>
                          <span className="text-[10px] text-nd-text-secondary">
                            ({signal.quality})
                          </span>
                        </div>
                        <div className="font-mono text-[10px] text-nd-text-tertiary">
                          {t.monitorPreview.linkPhyPrefix.replace('{rate}', String(device.linkRateMbps))}
                        </div>
                      </td>

                      {/* Status */}
                      <td className="py-3.5 px-3">
                        <div className="flex items-center gap-1.5">
                          <StatusDot
                            status={device.status}
                            pulse={device.status === 'online'}
                          />
                          <span className="capitalize text-nd-text font-medium">
                            {device.status}
                          </span>
                        </div>
                      </td>

                      {/* Action */}
                      <td className="py-3.5 px-3 text-end">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedDevice(device);
                          }}
                          className="px-2.5 py-1 text-[11px] font-mono rounded border border-nd-border hover:border-nd-teal hover:text-nd-teal transition-colors cursor-pointer bg-nd-surface"
                        >
                          {t.monitorPreview.inspectBtn}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Table Footer Instructions */}
          <div className="pt-3 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-nd-text-secondary border-t border-nd-border-subtle">
            <span className="font-mono text-[11px]">
              {t.monitorPreview.clickToInspect}
            </span>
            <span className="font-mono text-[11px] text-nd-text-tertiary">
              {t.monitorPreview.simulatedNode}
            </span>
          </div>
        </Card>
      </div>

      {/* Selected Device Technical Drawer */}
      <DeviceDetailDrawer
        device={selectedDevice}
        onClose={() => setSelectedDevice(null)}
      />
    </section>
  );
};
