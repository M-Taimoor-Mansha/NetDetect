/**
 * NetDetect Connection Info Bar
 * Displays honest browser-level environmental metadata and transport capability
 * Phase 2 Stage 2.4
 */

import type { FC } from 'react';
import { ShieldCheck, Wifi, Server, Radio, Info } from 'lucide-react';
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
  const env = report?.environment ?? environment ?? {};
  const webrtcInfo = report?.webrtc;

  return (
    <div className="p-3.5 sm:p-4 rounded-xl bg-nd-bg-secondary/50 border border-nd-border space-y-2 text-xs">
      <div className="flex items-center gap-1.5 text-nd-text-secondary font-medium font-sans">
        <Info className="w-3.5 h-3.5 text-nd-teal shrink-0" />
        <span>Connection & Environment Telemetry:</span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1 text-nd-text font-mono">
        {/* Node Endpoint */}
        <div className="flex items-center gap-2 min-w-0 bg-nd-surface px-3 py-2 rounded-lg border border-nd-border-subtle">
          <Server className="w-3.5 h-3.5 text-nd-teal shrink-0" />
          <span className="min-w-0 break-words leading-snug" title={`Node: ${nodeUrl}`}>
            Node: {nodeUrl.replace(/^https?:\/\//, '')}
          </span>
        </div>

        {/* ALPN Protocol */}
        <div className="flex items-center gap-2 min-w-0 bg-nd-surface px-3 py-2 rounded-lg border border-nd-border-subtle">
          <ShieldCheck className="w-3.5 h-3.5 text-nd-teal shrink-0" />
          <span
            className="min-w-0 break-words leading-snug"
            title={env.protocol ? env.protocol : 'Protocol: HTTP/1.1 or HTTP/2'}
          >
            {env.protocol ? env.protocol : 'Protocol: HTTP/1.1 or HTTP/2'}
          </span>
        </div>

        {/* WebRTC UDP Status */}
        <div className="flex items-center gap-2 min-w-0 bg-nd-surface px-3 py-2 rounded-lg border border-nd-border-subtle">
          <Radio className="w-3.5 h-3.5 text-nd-teal shrink-0" />
          <span
            className="min-w-0 break-words leading-snug"
            title={webrtcInfo ? webrtcInfo.statusText : 'WebRTC: Ready for UDP probing'}
          >
            {webrtcInfo
              ? webrtcInfo.statusText
              : 'WebRTC: Ready for UDP probing'}
          </span>
        </div>

        {/* Browser Connection Estimate (Disclosed) */}
        <div className="flex items-center gap-2 min-w-0 bg-nd-surface px-3 py-2 rounded-lg border border-nd-border-subtle">
          <Wifi className="w-3.5 h-3.5 text-nd-amber shrink-0" />
          <span
            className="min-w-0 break-words leading-snug text-nd-text-secondary"
            title={env.downlinkEstimate ?? 'Browser API estimate unavailable'}
          >
            {env.downlinkEstimate ?? (env.effectiveType ? `${env.effectiveType} estimate` : 'Browser API: Sandbox')}
          </span>
        </div>
      </div>
    </div>
  );
};

