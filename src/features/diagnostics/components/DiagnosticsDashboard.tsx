/**
 * NetDetect Consumer Diagnostics Dashboard
 * Main interactive measurement interface connected to genuine Go measurement server
 * Phase 2 Stage 2.4
 */

import { useState, useMemo, useEffect, useRef, type FC } from 'react';
import {
  Play,
  Square,
  RotateCcw,
  Copy,
  Download,
  CheckCircle2,
  AlertTriangle,
  ArrowDownCircle,
  ArrowUpCircle,
  Clock,
  Radio,
  Zap,
  Activity,
  HelpCircle,
} from 'lucide-react';
import { Button } from '../../../components/ui/Button.tsx';
import { Badge } from '../../../components/ui/Badge.tsx';
import { MetricCard } from './MetricCard.tsx';
import { PhaseProgressBar } from './PhaseProgressBar.tsx';
import { ConnectionInfoBar } from './ConnectionInfoBar.tsx';
import { ReadinessScoreCard } from './ReadinessScoreCard.tsx';
import { BufferbloatCard } from './BufferbloatCard.tsx';
import { HistorySection } from './HistorySection.tsx';
import { useDiagnosticsRunner } from '../hooks/useDiagnosticsRunner.ts';
import type { FullDiagnosticReport } from '../types/dashboard.ts';
import { getNodeUrl, isNodeUnconfigured } from '../engine/config.ts';
import { evaluateApplicationReadiness } from '../readiness/calculator.ts';
import { createHistoricalRecordFromReport, saveHistoryRecord } from '../history/storage.ts';
import { toast } from 'sonner';

export interface DiagnosticsDashboardProps {
  onClose?: () => void;
  isModalView?: boolean;
  onReportComplete?: (report: FullDiagnosticReport) => void;
  /** Called with the current busy state so the modal wrapper can guard close events. */
  onBusyChange?: (busy: boolean) => void;
}

export const DiagnosticsDashboard: FC<DiagnosticsDashboardProps> = ({
  onClose,
  isModalView = false,
  onReportComplete,
  onBusyChange,
}) => {
  const {
    state,
    progress,
    report,
    error,
    startTest,
    cancelTest,
    isBusy,
    inDepthBufferbloat,
    setInDepthBufferbloat,
  } = useDiagnosticsRunner();

  const prevBusyRef = useRef(isBusy);
  useEffect(() => {
    if (prevBusyRef.current !== isBusy) {
      prevBusyRef.current = isBusy;
      onBusyChange?.(isBusy);
    }
  }, [isBusy, onBusyChange]);

  const [copied, setCopied] = useState(false);
  const nodeUrl = getNodeUrl();
  const nodeUnconfigured = isNodeUnconfigured();

  // Evaluate deterministic application readiness when report is available
  const readiness = useMemo(() => {
    if (!report) return null;
    return evaluateApplicationReadiness(report);
  }, [report]);

  // Persist completed/partial run to private local storage history automatically & notify listeners
  useEffect(() => {
    if (report) {
      if (onReportComplete) {
        onReportComplete(report);
      }
      if (readiness) {
        const record = createHistoricalRecordFromReport(report, readiness);
        if (record) {
          saveHistoryRecord(record);
        }
      }
    }
  }, [report, readiness, onReportComplete]);

  const handleCopyReport = () => {
    if (!report) return;

    const reportText = [
      '==================================================',
      'NetDetect Network Diagnostic Report',
      '==================================================',
      `ID: ${report.id}`,
      `Date: ${report.timestamp}`,
      `Node Endpoint: ${report.nodeUrl}`,
      `Status: ${report.overallStatus.toUpperCase()}`,
      '',
      '--- Throughput Measurements ---',
      `• Download Speed: ${report.download ? `${report.download.mbps.toFixed(2)} Mbps` : 'Unavailable'}`,
      report.download ? `  (Bytes: ${(report.download.bytesReceived / 1_000_000).toFixed(2)} MB, Peak: ${report.download.peakMbps.toFixed(2)} Mbps)` : '',
      `• Upload Speed: ${report.upload ? `${report.upload.mbps.toFixed(2)} Mbps` : 'Unavailable'}`,
      report.upload ? `  (Method: ${report.upload.method}, Bytes: ${(report.upload.bytesAcknowledged / 1_000_000).toFixed(2)} MB)` : '',
      '',
      '--- Latency & Network Reliability ---',
      `• Origin HTTP RTT: ${report.httpRtt.rttMs} ms (${report.httpRtt.endpoint})`,
      `• WebRTC DataChannel Median RTT: ${report.webrtc.rtt ? `${report.webrtc.rtt.median} ms (Min: ${report.webrtc.rtt.min} ms, Max: ${report.webrtc.rtt.max} ms)` : 'Unavailable'}`,
      `• Downlink Jitter (RFC 3550): ${report.webrtc.jitter ? `${report.webrtc.jitter.downlinkJitterMs} ms` : 'Unavailable'}`,
      `• Uplink Jitter (RFC 3550): ${report.webrtc.jitter ? `${report.webrtc.jitter.uplinkJitterMs} ms` : 'Unavailable'}`,
      `• Downlink Packet Loss: ${report.webrtc.packetLoss ? `${report.webrtc.packetLoss.downlinkLossPercent.toFixed(1)}% (${report.webrtc.packetLoss.downlinkReceived}/${report.webrtc.packetLoss.downlinkExpected} received)` : 'Unavailable'}`,
      `• Uplink Packet Loss: ${report.webrtc.packetLoss ? `${report.webrtc.packetLoss.uplinkLossPercent.toFixed(1)}% (${report.webrtc.packetLoss.uplinkReceived}/${report.webrtc.packetLoss.uplinkExpected} received)` : 'Unavailable'}`,
      `• UDP Transport: ${report.webrtc.statusText}`,
      ...(report.bufferbloat
        ? [
            '',
            '--- Bufferbloat & Loaded Latency (NetDetect Heuristic / RFC 8290) ---',
            `• Overall Grade: ${report.bufferbloat.overallGrade ?? 'Ungraded'} (${report.bufferbloat.gradeLabel})`,
            `• Worst-Case Latency Delta: ${report.bufferbloat.worstCaseDeltaMs !== null ? `+${report.bufferbloat.worstCaseDeltaMs.toFixed(1)} ms` : 'N/A'}`,
            report.bufferbloat.downloadPhase
              ? `• Download Loaded RTT: ${report.bufferbloat.downloadPhase.loadedLatency.medianMs.toFixed(1)} ms (+${report.bufferbloat.downloadPhase.deltaLatencyMedianMs.toFixed(1)} ms delta)`
              : '',
            report.bufferbloat.uploadPhase
              ? `• Upload Loaded RTT: ${report.bufferbloat.uploadPhase.loadedLatency.medianMs.toFixed(1)} ms (+${report.bufferbloat.uploadPhase.deltaLatencyMedianMs.toFixed(1)} ms delta)`
              : '',
            `• Reliability: ${report.bufferbloat.reliability}`,
          ].filter(Boolean)
        : []),
      '',
      '--- Application Readiness Indices ---',
      `• Gaming Readiness: ${readiness ? (readiness.gaming.score !== null ? `${readiness.gaming.score}/100 (${readiness.gaming.tierLabel})` : 'Insufficient Data') : 'N/A'}`,
      `• Video Conferencing: ${readiness ? (readiness.videoConferencing.score !== null ? `${readiness.videoConferencing.score}/100 (${readiness.videoConferencing.tierLabel})` : 'Insufficient Data') : 'N/A'}`,
      '',
      '--- Limitations & Integrity Notice ---',
      ...(report.limitations.length > 0 ? report.limitations.map((l) => `• ${l}`) : ['• All measurements genuine. Zero mock telemetry or fabricated estimates.']),
      '==================================================',
    ]
      .filter(Boolean)
      .join('\n');

    navigator.clipboard
      .writeText(reportText)
      .then(() => {
        setCopied(true);
        setTimeout(() => setCopied(false), 2500);
        toast.success('Report Copied to Clipboard', {
          description: 'Technical diagnostic metrics copied in plain-text markdown format.',
        });
      })
      .catch(() => {
        toast.error('Failed to copy report to clipboard');
      });
  };

  const handleDownloadJson = () => {
    if (!report) return;
    const exportPayload = {
      ...report,
      readiness: readiness ?? undefined,
    };
    const blob = new Blob([JSON.stringify(exportPayload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `netdetect-report-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success('JSON Report Downloaded');
  };

  // Derive current values based on whether test is live or completed
  const isMeasuringDownload = state === 'measuring-download';
  const isMeasuringUpload = state === 'measuring-upload';
  const isMeasuringWebRtc = state === 'measuring-webrtc-rtt' || state === 'measuring-jitter-loss';

  const downloadValue = report?.download
    ? report.download.mbps
    : isMeasuringDownload
    ? progress.currentDownloadMbps
    : null;

  const downloadBytes = report?.download
    ? `${(report.download.bytesReceived / 1_000_000).toFixed(1)} MB received (${(report.download.durationMs / 1000).toFixed(1)}s)`
    : isMeasuringDownload
    ? `${(progress.bytesDownloaded / 1_000_000).toFixed(1)} MB stream`
    : undefined;

  const uploadValue = report?.upload
    ? report.upload.mbps
    : isMeasuringUpload
    ? progress.currentUploadMbps
    : null;

  const uploadBytes = report?.upload
    ? `${(report.upload.bytesAcknowledged / 1_000_000).toFixed(1)} MB confirmed (${(report.upload.durationMs / 1000).toFixed(1)}s)`
    : isMeasuringUpload
    ? `${(progress.bytesUploaded / 1_000_000).toFixed(1)} MB acknowledged`
    : undefined;

  const httpRttValue = report?.httpRtt
    ? report.httpRtt.rttMs
    : progress.currentHttpRttMs ?? null;

  const webrtcRttValue = report?.webrtc.rtt
    ? report.webrtc.rtt.median
    : progress.currentWebRtcRttMs ?? null;

  const downlinkJitterValue = report?.webrtc.jitter
    ? report.webrtc.jitter.downlinkJitterMs
    : progress.currentDownlinkJitterMs ?? null;

  const uplinkJitterValue = report?.webrtc.jitter
    ? report.webrtc.jitter.uplinkJitterMs
    : progress.currentUplinkJitterMs ?? null;

  const downlinkLossValue = report?.webrtc.packetLoss
    ? `${report.webrtc.packetLoss.downlinkLossPercent.toFixed(1)}`
    : progress.currentDownlinkLossPercent !== undefined
    ? `${progress.currentDownlinkLossPercent.toFixed(1)}`
    : null;

  const uplinkLossValue = report?.webrtc.packetLoss
    ? `${report.webrtc.packetLoss.uplinkLossPercent.toFixed(1)}`
    : progress.currentUplinkLossPercent !== undefined
    ? `${progress.currentUplinkLossPercent.toFixed(1)}`
    : null;

  const isWebrtcUnavailable =
    (state === 'completed' || state === 'partially-completed') &&
    (!report?.webrtc.supported || !report?.webrtc.rtt);

  return (
    <div className={`space-y-6 ${isModalView ? 'p-1' : 'max-w-[1240px] mx-auto px-4 sm:px-6 lg:px-8 py-8'}`}>
      {/* Unconfigured Node Banner: shown in production when VITE_NETDETECT_NODE_URL is unset */}
      {nodeUnconfigured && (
        <div
          id="node-unconfigured-notice"
          role="status"
          aria-live="polite"
          className="flex items-start gap-3 p-4 rounded-lg bg-nd-amber-subtle/40 border border-nd-amber/40 text-sm"
        >
          <AlertTriangle className="w-4 h-4 text-nd-amber mt-0.5 shrink-0" />
          <div className="space-y-0.5">
            <p className="font-semibold text-nd-text">No Measurement Node Configured</p>
            <p className="text-nd-text-secondary text-xs leading-relaxed">
              A NetDetect measurement node URL is required to run diagnostics. Set the{' '}
              <code className="font-mono bg-nd-bg-secondary px-1 rounded">VITE_NETDETECT_NODE_URL</code>{' '}
              environment variable to the URL of your deployed Go measurement server and rebuild.
            </p>
          </div>
        </div>
      )}
      {/* 1. Header & Test Controller Section */}
      <div className="bg-nd-surface p-6 sm:p-8 rounded-lg border border-nd-border space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2">
              <Badge variant="teal" size="sm">
                Phase 2 Engine Live
              </Badge>
              <span className="text-xs font-mono text-nd-text-tertiary">
                RFC 3550 / WebRTC SCTP / Stream HTTP
              </span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-heading font-bold text-nd-text tracking-tight">
              Network Diagnostics Engine
            </h2>
            <p className="text-sm text-nd-text-secondary max-w-2xl leading-relaxed">
              Genuine multi-phase network measurement. Measures HTTP application latency, streaming
              downlink bandwidth, server-confirmed uplink throughput, and genuine UDP DataChannel
              jitter and packet loss.
            </p>
          </div>

          {/* Start / Cancel Action Buttons */}
          <div className="flex items-center gap-3 shrink-0">
            {isBusy ? (
              <Button
                variant="outline"
                size="lg"
                onClick={cancelTest}
                className="border-nd-offline text-nd-offline hover:bg-nd-offline/10"
              >
                <Square className="w-4 h-4 mr-2 fill-current" />
                Cancel Test
              </Button>
            ) : (
              <Button
                variant="primary"
                size="lg"
                onClick={startTest}
                disabled={nodeUnconfigured}
                aria-describedby={nodeUnconfigured ? 'node-unconfigured-notice' : undefined}
              >
                <Play className="w-4 h-4 mr-2 fill-current" />
                {nodeUnconfigured
                  ? 'Measurement Node Required'
                  : state === 'completed' || state === 'partially-completed'
                  ? 'Run Test Again'
                  : 'Start Diagnostic Test'}
              </Button>
            )}

            {onClose && isModalView && !isBusy && (
              <Button variant="ghost" size="lg" onClick={onClose}>
                Close
              </Button>
            )}
          </div>
        </div>

        {/* In-Depth Diagnostics Toggle (Bufferbloat & Loaded Latency) */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-md border border-nd-border bg-nd-bg-secondary">
          <div className="space-y-0.5">
            <span
              id="in-depth-label"
              className="flex items-center gap-2 text-sm font-semibold text-nd-text"
            >
              <Zap className="w-4 h-4 text-nd-forest" />
              In-Depth Diagnostics (Bufferbloat &amp; Loaded Latency)
            </span>
            <p className="text-xs text-nd-text-secondary">
              Concurrently measures WebRTC UDP latency under active download and upload saturation.
            </p>
            <p className="text-[11px] text-nd-text-tertiary">
              Estimated data transfer: ~50–150 MB (subject to configured 100 MiB download / 50 MiB upload server cap).
              <span className="text-amber-800 dark:text-amber-400 font-medium ml-1">
                ⚠️ Notice: Enable on metered/mobile links only if you have adequate data quota.
              </span>
            </p>
          </div>

          <div className="flex items-center gap-2 self-start sm:self-center shrink-0">
            <button
              id="in-depth-toggle"
              type="button"
              role="switch"
              aria-checked={inDepthBufferbloat}
              aria-labelledby="in-depth-label"
              onClick={() => setInDepthBufferbloat(!inDepthBufferbloat)}
              disabled={isBusy}
              className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-hidden focus:ring-2 focus:ring-nd-forest focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 ${
                inDepthBufferbloat ? 'bg-nd-forest' : 'bg-nd-surface-dark border border-nd-border'
              }`}
            >
              <span
                aria-hidden="true"
                className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-sm ring-0 transition duration-200 ease-in-out ${
                  inDepthBufferbloat ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
            <span className="text-xs font-mono font-medium text-nd-text">
              {inDepthBufferbloat ? 'Enabled' : 'Disabled (Default)'}
            </span>
          </div>
        </div>

        {/* Phase Progress Bar */}
        {(isBusy || state === 'completed' || state === 'partially-completed' || state === 'cancelled') && (
          <div className="pt-2 border-t border-nd-border-subtle">
            <PhaseProgressBar
              state={state}
              percent={progress.percent}
              label={progress.phaseLabel}
            />
          </div>
        )}

        {/* Error Banner if Node Unreachable or Rate Limited */}
        {error && (
          <div
            className="p-4 rounded-xl bg-nd-offline-bg border border-nd-offline/30 text-nd-offline flex items-start gap-3"
            role="alert"
          >
            <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
            <div className="space-y-1 text-sm">
              <span className="font-semibold font-heading block">{error.title}</span>
              <p className="text-xs leading-relaxed text-nd-text">{error.message}</p>
              {error.retryAfterSec && (
                <span className="text-[11px] font-mono text-nd-text-secondary block mt-1">
                  Retry after: {error.retryAfterSec} seconds.
                </span>
              )}
            </div>
          </div>
        )}

        {/* Connection & Environmental Metadata */}
        <ConnectionInfoBar
          nodeUrl={nodeUrl ?? 'Not configured'}
          report={report}
          environment={report?.environment}
        />
      </div>

      {/* 2. Primary Throughput Metric Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Download Speed */}
        <MetricCard
          label="Download Speed"
          value={downloadValue}
          unit="Mbps"
          subValue={downloadBytes}
          icon={<ArrowDownCircle className="w-5 h-5" />}
          isActive={isMeasuringDownload}
          quotaWarning={report?.download?.quotaReached}
          badge={
            isMeasuringDownload
              ? { text: 'Streaming...', variant: 'teal' }
              : report?.download
              ? { text: 'Sustained', variant: 'teal' }
              : undefined
          }
          footnote="Calculated from ReadableStream byte counts over multi-worker pool. TCP slow-start warmup excluded."
        />

        {/* Upload Speed */}
        <MetricCard
          label="Upload Speed"
          value={uploadValue}
          unit="Mbps"
          subValue={uploadBytes}
          icon={<ArrowUpCircle className="w-5 h-5" />}
          isActive={isMeasuringUpload}
          quotaWarning={report?.upload?.quotaReached}
          badge={
            isMeasuringUpload
              ? { text: 'Uploading...', variant: 'teal' }
              : report?.upload
              ? { text: report.upload.method === 'streaming' ? 'Streaming' : 'Pipelined Chunk', variant: 'teal' }
              : undefined
          }
          footnote="Strictly calculated from server-confirmed received bytes, not unverified local client write buffers."
        />
      </div>

      {/* 3. Latency, Jitter & UDP Packet Loss Matrix */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-nd-text-secondary tracking-wide uppercase font-sans">
            Latency & UDP Reliability Matrix
          </span>
          <span className="text-[11px] font-mono text-nd-text-tertiary">
            Monotonic performance.now() • No ICMP simulation
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Origin HTTP Latency */}
          <MetricCard
            label="HTTP Origin RTT"
            value={httpRttValue}
            unit="ms"
            subValue="Application layer round-trip"
            icon={<Clock className="w-4 h-4" />}
            isActive={state === 'connecting'}
            footnote="Measured via HTTP GET request. Distinct from kernel ICMP ping."
          />

          {/* WebRTC DataChannel RTT */}
          <MetricCard
            label="WebRTC DataChannel RTT"
            value={webrtcRttValue}
            unit="ms"
            subValue={
              report?.webrtc.rtt
                ? `Min: ${report.webrtc.rtt.min}ms / Max: ${report.webrtc.rtt.max}ms`
                : undefined
            }
            icon={<Zap className="w-4 h-4" />}
            isActive={state === 'measuring-webrtc-rtt'}
            isUnavailable={isWebrtcUnavailable}
            footnote="Direct SCTP-over-DTLS ping/pong latency. Median of 15 monotonic probes."
          />

          {/* Jitter (Downlink & Uplink) */}
          <MetricCard
            label="Jitter (Down / Up)"
            value={
              downlinkJitterValue !== null && uplinkJitterValue !== null
                ? `${downlinkJitterValue} / ${uplinkJitterValue}`
                : downlinkJitterValue !== null
                ? `${downlinkJitterValue} ms`
                : null
            }
            unit="ms"
            subValue={
              report?.webrtc.jitter
                ? `Peak Spike: ${report.webrtc.jitter.downlinkMaxSpikeMs} ms`
                : undefined
            }
            icon={<Activity className="w-4 h-4" />}
            isActive={isMeasuringWebRtc}
            isUnavailable={isWebrtcUnavailable}
            footnote="RFC 3550 inter-arrival variance. Immune to sender/receiver clock skew."
          />

          {/* Packet Loss (Downlink & Uplink) */}
          <MetricCard
            label="Packet Loss (Down / Up)"
            value={
              downlinkLossValue !== null && uplinkLossValue !== null
                ? `${downlinkLossValue}% / ${uplinkLossValue}%`
                : downlinkLossValue !== null
                ? `${downlinkLossValue}%`
                : null
            }
            subValue={
              report?.webrtc.packetLoss
                ? `Down: ${report.webrtc.packetLoss.downlinkLost}/${report.webrtc.packetLoss.downlinkExpected} lost`
                : undefined
            }
            icon={<Radio className="w-4 h-4" />}
            isActive={isMeasuringWebRtc}
            isUnavailable={isWebrtcUnavailable}
            footnote="Unordered, unreliable DataChannel probes with late packet observation grace."
          />
        </div>
      </div>

      {/* 4. Application Readiness Assessments (When test completed or partial) */}
      {readiness && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-nd-text-secondary tracking-wide uppercase font-sans">
              Application Readiness Indices
            </span>
            <span className="text-[11px] font-mono text-nd-text-tertiary">
              Deterministic Heuristic Models • Zero Fabrication
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <ReadinessScoreCard readiness={readiness.gaming} />
            <ReadinessScoreCard readiness={readiness.videoConferencing} />
          </div>
        </div>
      )}

      {/* 4.5. Bufferbloat & Loaded Latency Card (When In-Depth test was run) */}
      {report?.bufferbloat && (
        <BufferbloatCard report={report.bufferbloat} />
      )}

      {/* 5. Completed Report Summary & Export Actions */}
      {report && (
        <div className="p-6 rounded-lg bg-nd-surface border border-nd-border space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-nd-border">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-nd-online" />
                <span className="font-heading font-semibold text-nd-text">
                  Verified Diagnostic Summary
                </span>
                <Badge
                  variant={report.overallStatus === 'completed' ? 'teal' : 'amber'}
                  size="sm"
                >
                  {report.overallStatus === 'completed' ? 'Complete' : 'Partial Coverage'}
                </Badge>
              </div>
              <p className="text-xs font-mono text-nd-text-secondary">
                Report ID: {report.id} • Completed at {report.timestamp}
              </p>
            </div>

            {/* Export & Retest Buttons */}
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={handleCopyReport}
                className="text-xs"
              >
                <Copy className="w-3.5 h-3.5 mr-1.5" />
                {copied ? 'Copied!' : 'Copy Summary'}
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={handleDownloadJson}
                className="text-xs"
              >
                <Download className="w-3.5 h-3.5 mr-1.5" />
                JSON
              </Button>
              <Button
                variant="primary"
                size="sm"
                onClick={startTest}
                className="text-xs"
              >
                <RotateCcw className="w-3.5 h-3.5 mr-1.5" />
                Retest
              </Button>
            </div>
          </div>

          {/* Technical Limitations & Transparency Notes */}
          {report.limitations.length > 0 && (
            <div className="p-3.5 rounded-lg bg-nd-amber-subtle/40 border border-nd-amber/30 space-y-1.5 text-xs">
              <div className="flex items-center gap-1.5 font-semibold text-nd-amber">
                <HelpCircle className="w-3.5 h-3.5 shrink-0" />
                <span>Measurement Limitations & Environmental Context:</span>
              </div>
              <ul className="list-disc list-inside space-y-1 text-nd-text-secondary text-[11px] leading-relaxed">
                {report.limitations.map((note, idx) => (
                  <li key={idx}>{note}</li>
                ))}
              </ul>
            </div>
          )}

          <div className="text-[11px] font-mono text-nd-text-tertiary flex items-center justify-between pt-1">
            <span>NetDetect Diagnostic Engine • Privacy-First Architecture</span>
            <span>Zero Tracking • No PII Persisted</span>
          </div>
        </div>
      )}

      {/* 6. Private Local Diagnostic History */}
      <HistorySection />
    </div>
  );
};

