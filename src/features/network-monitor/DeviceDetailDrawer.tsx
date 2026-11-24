import { useState, type FC } from 'react';
import { X, Shield, Radio, Activity, Copy, Check } from 'lucide-react';
import type { DeviceTelemetry } from '../../types/index.ts';
import { formatSignal } from '../../lib/utils.ts';
import { Card } from '../../components/ui/Card.tsx';
import { Badge } from '../../components/ui/Badge.tsx';
import { StatusDot } from '../../components/ui/StatusDot.tsx';
import { toast } from 'sonner';

export interface DeviceDetailDrawerProps {
  device: DeviceTelemetry | null;
  onClose: () => void;
}

export const DeviceDetailDrawer: FC<DeviceDetailDrawerProps> = ({ device, onClose }) => {
  const [copiedField, setCopiedField] = useState<string | null>(null);

  if (!device) return null;

  const signal = formatSignal(device.signalDbm);

  const copyToClipboard = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    setCopiedField(label);
    toast.success(`Copied ${label}`, {
      description: text,
      duration: 2500,
    });
    setTimeout(() => setCopiedField(null), 2000);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-nd-text/40 backdrop-blur-xs transition-opacity duration-200"
      role="dialog"
      aria-modal="true"
      aria-label="Device Hardware Profile"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md h-full bg-nd-surface border-s border-nd-border shadow-2xl p-6 flex flex-col justify-between overflow-y-auto animate-in slide-in-from-right duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="space-y-6">
          {/* Header */}
          <div className="flex items-center justify-between pb-4 border-b border-nd-border-subtle">
            <div className="flex items-center gap-2">
              <StatusDot status={device.status} pulse={device.status === 'online'} />
              <span className="font-mono text-xs uppercase tracking-wider text-nd-text-secondary">
                Hardware Inspection
              </span>
            </div>
            <button
              onClick={onClose}
              className="p-1 rounded-md text-nd-text-secondary hover:text-nd-text hover:bg-nd-bg-secondary focus-visible:outline-2 focus-visible:outline-nd-teal cursor-pointer"
              aria-label="Close device drawer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Illustrative Warning Banner */}
          <div className="p-3 rounded-md bg-nd-amber/15 border border-nd-amber/30 text-xs text-nd-amber-hover space-y-1">
            <div className="font-semibold flex items-center gap-1.5">
              <Shield className="w-3.5 h-3.5" />
              <span>Simulated Example Profile</span>
            </div>
            <p className="text-[11px] leading-tight text-nd-text-secondary">
              This data demonstrates the UI for upcoming router-authorized integrations.
            </p>
          </div>

          {/* Device Main Info */}
          <div className="space-y-2">
            <h3 className="font-heading font-bold text-xl text-nd-text">
              {device.name}
            </h3>
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="teal" size="sm">
                {device.category}
              </Badge>
              <Badge variant="neutral" size="sm">
                {device.vendor}
              </Badge>
              <span className="text-xs font-mono text-nd-text-secondary">
                {device.status.toUpperCase()}
              </span>
            </div>
          </div>

          {/* Key Specifications Grid */}
          <div className="grid grid-cols-2 gap-3 font-mono text-xs">
            <div className="p-3 rounded bg-nd-bg-secondary/60 border border-nd-border">
              <span className="text-[10px] text-nd-text-tertiary uppercase">Local IP</span>
              <div className="flex items-center justify-between mt-1">
                <span className="font-bold text-nd-text">{device.ip}</span>
                <button
                  onClick={() => copyToClipboard(device.ip, 'IP Address')}
                  className="p-1 hover:text-nd-teal cursor-pointer"
                  title="Copy IP"
                  aria-label="Copy IP"
                >
                  {copiedField === 'IP Address' ? (
                    <Check className="w-3.5 h-3.5 text-nd-online" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                </button>
              </div>
            </div>

            <div className="p-3 rounded bg-nd-bg-secondary/60 border border-nd-border">
              <span className="text-[10px] text-nd-text-tertiary uppercase">Masked MAC</span>
              <div className="flex items-center justify-between mt-1">
                <span className="font-bold text-nd-text">{device.macMasked}</span>
                <button
                  onClick={() => copyToClipboard(device.macMasked, 'MAC Address')}
                  className="p-1 hover:text-nd-teal cursor-pointer"
                  title="Copy MAC"
                  aria-label="Copy MAC"
                >
                  {copiedField === 'MAC Address' ? (
                    <Check className="w-3.5 h-3.5 text-nd-online" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                </button>
              </div>
            </div>
          </div>

          {/* RF & Radio Telemetry */}
          <Card variant="surface" className="p-4 border-nd-border space-y-3">
            <div className="flex items-center justify-between font-heading font-semibold text-xs text-nd-text pb-2 border-b border-nd-border-subtle">
              <span className="flex items-center gap-1.5">
                <Radio className="w-4 h-4 text-nd-teal" />
                Radio Link & PHY Rate
              </span>
              <span className={signal.colorClass}>{signal.quality}</span>
            </div>

            <div className="space-y-2 text-xs">
              <div className="flex justify-between py-1 border-b border-nd-border-subtle">
                <span className="text-nd-text-secondary">Frequency Band</span>
                <span className="font-mono font-medium text-nd-text">{device.band}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-nd-border-subtle">
                <span className="text-nd-text-secondary">Channel / Width</span>
                <span className="font-mono font-medium text-nd-text">{device.channel}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-nd-border-subtle">
                <span className="text-nd-text-secondary">Signal Strength</span>
                <span className={`font-mono font-bold ${signal.colorClass}`}>{signal.label}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-nd-border-subtle">
                <span className="text-nd-text-secondary">Negotiated PHY Rate</span>
                <span className="font-mono font-medium text-nd-text">{device.linkRateMbps} Mbps</span>
              </div>
              <div className="flex justify-between py-1 border-b border-nd-border-subtle">
                <span className="text-nd-text-secondary">Access Point Node</span>
                <span className="font-mono text-nd-text">{device.node}</span>
              </div>
              <div className="flex justify-between py-1">
                <span className="text-nd-text-secondary">Encryption Suite</span>
                <span className="font-mono text-nd-text">{device.securityProtocol}</span>
              </div>
            </div>
          </Card>

          {/* Real-time Traffic throughput estimation */}
          <div className="p-3.5 rounded-lg bg-nd-surface-dark text-nd-text-inverse font-mono text-xs space-y-2">
            <div className="flex items-center justify-between text-[11px] text-nd-text-muted-dark">
              <span className="flex items-center gap-1">
                <Activity className="w-3.5 h-3.5 text-nd-teal" />
                Simulated Bandwidth Profile
              </span>
              <span className="text-nd-text-muted-dark font-mono text-[10px]">Sample Specimen</span>
            </div>
            <div className="grid grid-cols-2 gap-2 pt-1">
              <div>
                <span className="text-[10px] text-nd-text-muted-dark">Downlink (RX)</span>
                <div className="text-sm font-bold text-nd-teal">{device.rxTxRate.rx}</div>
              </div>
              <div>
                <span className="text-[10px] text-nd-text-muted-dark">Uplink (TX)</span>
                <div className="text-sm font-bold text-nd-text-inverse">{device.rxTxRate.tx}</div>
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="pt-6 border-t border-nd-border-subtle flex items-center justify-between">
          <span className="text-[11px] font-mono text-nd-text-tertiary">
            ID: {device.id}
          </span>
          <button
            onClick={onClose}
            className="text-xs font-mono font-medium text-nd-teal hover:underline cursor-pointer"
          >
            Close Inspector
          </button>
        </div>
      </div>
    </div>
  );
};
