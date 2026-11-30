/**
 * NetDetect Connection Info Bar
 * Displays honest browser-level environmental metadata and transport capability
 * Phase 2 Stage 2.4
 */

import type { FC } from 'react';
import { ShieldCheck, Wifi, Server, Radio, Info } from 'lucide-react';
import { useI18n } from '../../../hooks/useI18n.ts';
import type { FullDiagnosticReport } from '../types/dashboard.ts';

export interface ConnectionInfoBarProps {
  nodeUrl: string;
  report?: FullDiagnosticReport | null;
  environment?: {
    effectiveType?: string;
    downlinkEstimate?: string;
    protocol?: string;
  };
}

export const ConnectionInfoBar: FC<ConnectionInfoBarProps> = ({
  nodeUrl,
  report,
  environment,
}) => {
  const { t } = useI18n();
  const env = report?.environment ?? environment ?? {};
  const webrtcInfo = report?.webrtc;

  const nodeDisplay = t.diagnostics.nodeLabel.replace('{value}', nodeUrl.replace(/^https?:\/\//, ''));
  const protocolDisplay = env.protocol ? env.protocol : t.diagnostics.protocolFallback;
  const webrtcDisplay = webrtcInfo ? webrtcInfo.statusText : t.diagnostics.webrtcReadyFallback;
  const browserApiDisplay =
    env.downlinkEstimate ??
    (env.effectiveType ? `${env.effectiveType}` : t.diagnostics.browserApiSandbox);

  return (
    <div className="p-3.5 sm:p-4 rounded-xl bg-nd-bg-secondary/50 border border-nd-border space-y-2 text-xs">
      <div className="flex items-center gap-1.5 text-nd-text-secondary font-medium font-sans">
        <Info className="w-3.5 h-3.5 text-nd-teal shrink-0" />
        <span>{t.diagnostics.connectionTelemetryTitle}</span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1 text-nd-text font-mono">
        {/* Node Endpoint */}
        <div className="flex items-center gap-2 min-w-0 bg-nd-surface px-3 py-2 rounded-lg border border-nd-border-subtle">
          <Server className="w-3.5 h-3.5 text-nd-teal shrink-0" />
          <span className="min-w-0 break-words leading-snug" title={nodeDisplay}>
            {nodeDisplay}
          </span>
        </div>

        {/* ALPN Protocol */}
        <div className="flex items-center gap-2 min-w-0 bg-nd-surface px-3 py-2 rounded-lg border border-nd-border-subtle">
          <ShieldCheck className="w-3.5 h-3.5 text-nd-teal shrink-0" />
          <span
            className="min-w-0 break-words leading-snug"
            title={protocolDisplay}
          >
            {protocolDisplay}
          </span>
        </div>

        {/* WebRTC UDP Status */}
        <div className="flex items-center gap-2 min-w-0 bg-nd-surface px-3 py-2 rounded-lg border border-nd-border-subtle">
          <Radio className="w-3.5 h-3.5 text-nd-teal shrink-0" />
          <span
            className="min-w-0 break-words leading-snug"
            title={webrtcDisplay}
          >
            {webrtcDisplay}
          </span>
        </div>

        {/* Browser Connection Estimate (Disclosed) */}
        <div className="flex items-center gap-2 min-w-0 bg-nd-surface px-3 py-2 rounded-lg border border-nd-border-subtle">
          <Wifi className="w-3.5 h-3.5 text-nd-amber shrink-0" />
          <span
            className="min-w-0 break-words leading-snug text-nd-text-secondary"
            title={env.downlinkEstimate ?? t.diagnostics.browserApiUnavailable}
          >
            {browserApiDisplay}
          </span>
        </div>
      </div>
    </div>
  );
};

