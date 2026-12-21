/**
 * NetDetect Diagnostics Runner Hook
 * Orchestrates genuine HTTP and WebRTC network measurements, including
 * optional concurrent loaded latency & bufferbloat diagnostics.
 * Phase 2 Stage 2.4 / Phase 3 Stage 3.1
 */

import { useState, useRef, useEffect, useCallback } from 'react';
import { toast } from 'sonner';
import { NetDetectEngine } from '../engine/engine.ts';
import {
  WebRTCDiagnosticsEngine,
  WebRtcProbeSession,
  isWebRTCSupported,
} from '../engine/webrtc/index.ts';
import { checkNodeHealth, createSession } from '../engine/client.ts';
import { getNodeUrl } from '../engine/config.ts';
import { RateLimitError, ServerCapacityError } from '../engine/errors.ts';
import { buildBufferbloatReport } from '../engine/bufferbloatCalculator.ts';
import type { SessionConfig } from '../engine/types.ts';
import type { BufferbloatReport } from '../types/bufferbloat.ts';
import type {
  DiagnosticRunnerState,
  FullDiagnosticReport,
  LiveProgressState,
  DiagnosticsErrorState,
} from '../types/dashboard.ts';

interface BrowserEnvInfo {
  effectiveType?: string;
  downlinkEstimate?: string;
  protocol?: string;
}

function inspectBrowserEnvironment(): BrowserEnvInfo {
  const result: BrowserEnvInfo = {};
  if (typeof window === 'undefined') return result;

  const nav = navigator as unknown as {
    connection?: { effectiveType?: string; downlink?: number };
  };
  if (nav.connection) {
    if (nav.connection.effectiveType) {
      result.effectiveType = `Class: ${nav.connection.effectiveType.toUpperCase()}`;
    }
    if (typeof nav.connection.downlink === 'number') {
      result.downlinkEstimate = `~${nav.connection.downlink} Mbps (Browser Downlink Estimate - Informational)`;
    }
  }

  if (typeof performance !== 'undefined') {
    const navEntries = performance.getEntriesByType('navigation');
    if (navEntries.length > 0) {
      const navTiming = navEntries[0] as PerformanceNavigationTiming;
      if (navTiming.nextHopProtocol) {
        result.protocol = `ALPN: ${navTiming.nextHopProtocol.toUpperCase()}`;
      }
    }
  }

  return result;
}

const initialProgress: LiveProgressState = {
  phase: 'idle',
  percent: 0,
  phaseLabel: 'Ready to start diagnostics',
  currentDownloadMbps: 0,
  currentUploadMbps: 0,
  bytesDownloaded: 0,
  bytesUploaded: 0,
};

export function useDiagnosticsRunner() {
  const [state, setState] = useState<DiagnosticRunnerState>('idle');
  const [progress, setProgress] = useState<LiveProgressState>(initialProgress);
  const [report, setReport] = useState<FullDiagnosticReport | null>(null);
  const [error, setError] = useState<DiagnosticsErrorState | null>(null);

  // In-Depth Diagnostics toggle (Bufferbloat disabled by default to respect data use)
  const [inDepthBufferbloat, setInDepthBufferbloat] = useState<boolean>(false);

  // Engine instances are stable singletons for the lifetime of this hook.
  const [httpEngine] = useState<NetDetectEngine>(() => new NetDetectEngine());
  const [webrtcEngine] = useState<WebRTCDiagnosticsEngine>(() => new WebRTCDiagnosticsEngine());

  // Active persistent WebRTC probe session ref for concurrent bufferbloat probing
  const activeProbeSessionRef = useRef<WebRtcProbeSession | null>(null);

  // Abort controller ref
  const abortControllerRef = useRef<AbortController | null>(null);

  // Abort active runs on unmount
  useEffect(() => {
    return () => {
      httpEngine.abort();
      webrtcEngine.abort();
      activeProbeSessionRef.current?.close();
      activeProbeSessionRef.current = null;
      abortControllerRef.current?.abort();
    };
  }, [httpEngine, webrtcEngine]);

  const cancelTest = useCallback(() => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    httpEngine.abort();
    webrtcEngine.abort();
    if (activeProbeSessionRef.current) {
      activeProbeSessionRef.current.close();
      activeProbeSessionRef.current = null;
    }

    setState('cancelled');
    setProgress((prev) => ({
      ...prev,
      phase: 'cancelled',
      percent: 0,
      phaseLabel: 'Diagnostic run cancelled by user',
    }));

    toast.info('Diagnostic Test Cancelled', {
      description: 'Active socket streams, worker threads, and peer connections were halted immediately.',
      duration: 3500,
    });
  }, [httpEngine, webrtcEngine]);

  const resetTest = useCallback(() => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    httpEngine.abort();
    webrtcEngine.abort();
    if (activeProbeSessionRef.current) {
      activeProbeSessionRef.current.close();
      activeProbeSessionRef.current = null;
    }
    setState('idle');
    setProgress(initialProgress);
    setReport(null);
    setError(null);
  }, [httpEngine, webrtcEngine]);

  const startTest = useCallback(async () => {
    if (
      state !== 'idle' &&
      state !== 'completed' &&
      state !== 'cancelled' &&
      state !== 'failed' &&
      state !== 'partially-completed'
    ) {
      return;
    }

    const nodeUrl = getNodeUrl();
    if (!nodeUrl) {
      setError({
        title: 'No Measurement Node Configured',
        message:
          'A NetDetect measurement node URL (VITE_NETDETECT_NODE_URL) is not configured for this deployment. Measurement cannot proceed without a live backend node.',
      });
      setState('failed');
      toast.error('No Measurement Node Configured', {
        description: 'Set VITE_NETDETECT_NODE_URL to connect to a live Go measurement node.',
      });
      return;
    }

    setError(null);
    setReport(null);
    abortControllerRef.current = new AbortController();
    const abortSignal = abortControllerRef.current.signal;

    const inDepth = inDepthBufferbloat;

    toast.info(
      inDepth ? 'Starting In-Depth Diagnostics (Bufferbloat Enabled)' : 'Starting NetDetect Diagnostics',
      {
        description: inDepth
          ? `Connecting to ${nodeUrl} (Concurrent WebRTC probing enabled)`
          : `Connecting to measurement server at ${nodeUrl}`,
        duration: 2500,
      }
    );

    const envInfo = inspectBrowserEnvironment();
    const limitations: string[] = [];

    // Trackers for concurrent bufferbloat probing
    let baselineProbeResult = { samples: [] as number[], turnaroundUs: [] as number[], tabBackgrounded: false };
    let downloadProbeResult = { samples: [] as number[], turnaroundUs: [] as number[], tabBackgrounded: false };
    let uploadProbeResult = { samples: [] as number[], turnaroundUs: [] as number[], tabBackgrounded: false };
    let bufferbloatTransportBlocked = false;
    let bufferbloatReport: BufferbloatReport | null = null;

    try {
      // 1. Inspect Browser Capabilities
      setState('checking-environment');
      setProgress({
        phase: 'checking-environment',
        percent: 5,
        phaseLabel: 'Inspecting browser capabilities and network APIs...',
        currentDownloadMbps: 0,
        currentUploadMbps: 0,
        bytesDownloaded: 0,
        bytesUploaded: 0,
      });

      if (abortSignal.aborted) return;

      // 2. Probe Node Health â€” measures application-layer HTTP RTT
      setState('connecting');
      setProgress((prev) => ({
        ...prev,
        phase: 'connecting',
        percent: 10,
        phaseLabel: `Probing measurement node at ${nodeUrl}...`,
      }));

      const health = await checkNodeHealth(nodeUrl, abortSignal);
      if (health.status === 'unreachable') {
        throw new Error(
          `Unable to reach measurement server at ${nodeUrl}. Please check that the server daemon is running.`
        );
      }

      setProgress((prev) => ({
        ...prev,
        currentHttpRttMs: health.rttMs,
      }));

      if (abortSignal.aborted) return;

      // 3. Create Cryptographic Measurement Session (HMAC-signed token)
      setState('creating-session');
      setProgress((prev) => ({
        ...prev,
        phase: 'creating-session',
        percent: 15,
        phaseLabel: 'Establishing cryptographic measurement session...',
      }));

      const session: SessionConfig = await createSession(nodeUrl, 'standard', abortSignal);

      if (abortSignal.aborted) return;

      // 4. In-Depth Bufferbloat: Connect WebRTC Probe Session & Measure Baseline Unloaded RTT
      const webrtcSupported = isWebRTCSupported();

      if (inDepth) {
        if (!webrtcSupported) {
          bufferbloatTransportBlocked = true;
          limitations.push('WebRTC DataChannel is unsupported; bufferbloat loaded latency could not be probed.');
        } else {
          try {
            setState('establishing-webrtc');
            setProgress((prev) => ({
              ...prev,
              phase: 'establishing-webrtc',
              percent: 18,
              phaseLabel: 'Establishing WebRTC DataChannel for concurrent latency probing...',
            }));

            const probeSession = new WebRtcProbeSession();
            activeProbeSessionRef.current = probeSession;

            await probeSession.connect({
              nodeUrl,
              token: session.token,
              signal: abortSignal,
            });

            if (abortSignal.aborted) return;

            // Measure Unloaded Baseline RTT (30 probes @ 20 Hz, ~1.5s)
            setState('measuring-unloaded-rtt');
            setProgress((prev) => ({
              ...prev,
              phase: 'measuring-unloaded-rtt',
              percent: 22,
              phaseLabel: 'Measuring baseline unloaded WebRTC RTT (30 probes @ 20 Hz)...',
            }));

            baselineProbeResult = await probeSession.measureBaseline(
              30,
              50,
              abortSignal,
              (rtt) => {
                setProgress((prev) => ({
                  ...prev,
                  currentWebRtcRttMs: rtt,
                }));
              }
            );

            if (abortSignal.aborted) return;
          } catch (probeErr: unknown) {
            bufferbloatTransportBlocked = true;
            const errMsg = probeErr instanceof Error ? probeErr.message : String(probeErr);
            limitations.push(`WebRTC baseline probe setup failed: ${errMsg}`);
            if (activeProbeSessionRef.current) {
              activeProbeSessionRef.current.close();
              activeProbeSessionRef.current = null;
            }
          }
        }
      }

      // 5. Download Speed Measurement (with concurrent WebRTC probing if enabled)
      setState('measuring-download');
      setProgress((prev) => ({
        ...prev,
        phase: 'measuring-download',
        percent: 28,
        phaseLabel: inDepth && activeProbeSessionRef.current?.isConnected()
          ? 'Measuring downlink speed and loaded latency concurrently...'
          : 'Measuring downlink throughput (multi-stream binary counting)...',
      }));

      // Start continuous concurrent probing during download
      if (inDepth && activeProbeSessionRef.current?.isConnected()) {
        activeProbeSessionRef.current.startContinuousProbing(100, (rtt) => {
          setProgress((prev) => ({
            ...prev,
            currentLoadedRttMs: rtt,
          }));
        });
      }

      const downloadResult = await httpEngine.runDownloadWithSession(session, {
        signal: abortSignal,
        onProgress: (p) => {
          setProgress((prev) => ({
            ...prev,
            percent: 28 + Math.round((p.elapsedMs / 7000) * 24), // 28% -> 52%
            currentDownloadMbps: p.currentMbps,
            bytesDownloaded: p.bytesTransferred,
            phaseLabel:
              p.phase === 'download_warmup'
                ? 'Download ramp-up: discarding TCP slow-start variance...'
                : `Measuring sustained download speed: ${p.currentMbps.toFixed(1)} Mbps...`,
          }));
        },
      });

      // Stop continuous probing for download phase
      if (inDepth && activeProbeSessionRef.current) {
        downloadProbeResult = activeProbeSessionRef.current.stopContinuousProbing();
      }

      if (downloadResult.quotaReached) {
        limitations.push(
          'Downlink transfer was truncated early because the server session byte quota was reached.'
        );
      }

      if (abortSignal.aborted) return;

      // 6. Upload Speed Measurement (with concurrent WebRTC probing if enabled)
      setState('measuring-upload');
      setProgress((prev) => ({
        ...prev,
        phase: 'measuring-upload',
        percent: 54,
        phaseLabel: inDepth && activeProbeSessionRef.current?.isConnected()
          ? 'Measuring uplink speed and loaded latency concurrently...'
          : 'Measuring uplink throughput (server-acknowledged bytes)...',
      }));

      // Start continuous concurrent probing during upload
      if (inDepth && activeProbeSessionRef.current?.isConnected()) {
        activeProbeSessionRef.current.startContinuousProbing(100, (rtt) => {
          setProgress((prev) => ({
            ...prev,
            currentLoadedRttMs: rtt,
          }));
        });
      }

      const uploadResult = await httpEngine.runUploadWithSession(session, {
        signal: abortSignal,
        onProgress: (p) => {
          setProgress((prev) => ({
            ...prev,
            percent: 54 + Math.round((p.elapsedMs / 7000) * 24), // 54% -> 78%
            currentUploadMbps: p.currentMbps,
            bytesUploaded: p.bytesTransferred,
            phaseLabel:
              p.phase === 'upload_warmup'
                ? 'Upload ramp-up: stabilizing uplink pipe...'
                : `Measuring sustained upload speed: ${p.currentMbps.toFixed(1)} Mbps...`,
          }));
        },
      });

      // Stop continuous probing for upload phase
      if (inDepth && activeProbeSessionRef.current) {
        uploadProbeResult = activeProbeSessionRef.current.stopContinuousProbing();
        // Clean up persistent probe session before standalone WebRTC test
        activeProbeSessionRef.current.close();
        activeProbeSessionRef.current = null;
      }

      if (uploadResult.quotaReached) {
        limitations.push(
          'Uplink transfer was truncated early because the server session byte quota was reached.'
        );
      }

      if (abortSignal.aborted) return;

      // 7. Standard WebRTC Diagnostics (UDP Jitter, Packet Loss, and Unloaded RTT)
      let webrtcResult = null;

      if (!webrtcSupported) {
        limitations.push(
          'WebRTC DataChannel is not supported in this browser environment. UDP jitter and packet loss could not be measured.'
        );
      } else {
        try {
          setState('establishing-webrtc');
          setProgress((prev) => ({
            ...prev,
            phase: 'establishing-webrtc',
            percent: 80,
            phaseLabel: 'Negotiating WebRTC DataChannel via authenticated signaling...',
          }));

          webrtcResult = await webrtcEngine.run({
            nodeUrl,
            token: session.token,
            rttProbesCount: 15,
            uplinkProbesCount: 50,
            downlinkProbesCount: 50,
            probeIntervalMs: 20,
            signal: abortSignal,
            onProgress: (ev) => {
              if (ev.phase === 'rtt') {
                setState('measuring-webrtc-rtt');
                setProgress((prev) => ({
                  ...prev,
                  phase: 'measuring-webrtc-rtt',
                  percent: 85,
                  currentWebRtcRttMs: ev.currentRttMs,
                  phaseLabel: `Measuring WebRTC DataChannel RTT (${ev.currentRttMs?.toFixed(1) ?? '...'} ms)...`,
                }));
              } else if (ev.phase === 'uplink-jitter' || ev.phase === 'downlink-jitter') {
                setState('measuring-jitter-loss');
                setProgress((prev) => ({
                  ...prev,
                  phase: 'measuring-jitter-loss',
                  percent: 92,
                  currentDownlinkJitterMs: ev.currentJitterMs,
                  currentDownlinkLossPercent: ev.currentLossPercent,
                  phaseLabel: `Probing UDP packet loss & jitter (RFC 3550 variance: ${ev.currentJitterMs?.toFixed(2) ?? '...'} ms)...`,
                }));
              }
            },
          });
        } catch (webrtcErr: unknown) {
          const errMsg = webrtcErr instanceof Error ? webrtcErr.message : String(webrtcErr);
          limitations.push(`WebRTC diagnostic failed or was blocked by network firewall (${errMsg}).`);
        }
      }

      if (abortSignal.aborted) return;

      // 8. Compile Bufferbloat Report if In-Depth was enabled
      if (inDepth) {
        const isTabBg =
          baselineProbeResult.tabBackgrounded ||
          downloadProbeResult.tabBackgrounded ||
          uploadProbeResult.tabBackgrounded;

        bufferbloatReport = buildBufferbloatReport({
          unloadedSamples: baselineProbeResult.samples.length > 0 ? baselineProbeResult.samples : (webrtcResult?.rtt ? [webrtcResult.rtt.median] : []),
          downloadSamples: downloadProbeResult.samples,
          uploadSamples: uploadProbeResult.samples,
          downloadThroughputMbps: downloadResult.sustainedMbps,
          uploadThroughputMbps: uploadResult.sustainedMbps,
          downloadBytes: downloadResult.totalBytes,
          uploadBytes: uploadResult.totalBytes,
          downloadQuotaReached: downloadResult.quotaReached,
          uploadQuotaReached: uploadResult.quotaReached,
          downloadTurnaroundUs: downloadProbeResult.turnaroundUs,
          uploadTurnaroundUs: uploadProbeResult.turnaroundUs,
          baselineTurnaroundUs: baselineProbeResult.turnaroundUs,
          tabBackgrounded: isTabBg,
          userCancelled: abortSignal.aborted,
          transportBlocked: bufferbloatTransportBlocked,
        });
      }

      // 9. Finalize and compile verified diagnostic report
      setState('finalizing');
      setProgress((prev) => ({
        ...prev,
        phase: 'finalizing',
        percent: 98,
        phaseLabel: 'Compiling verified measurement report...',
      }));

      const finalReport: FullDiagnosticReport = {
        id: `nd-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        timestamp: new Date().toLocaleString(),
        nodeUrl,
        overallStatus: webrtcResult ? 'completed' : 'partially-completed',
        httpRtt: {
          rttMs: health.rttMs,
          endpoint: `${nodeUrl}/health`,
          sampleCount: 1,
          status: health.status,
        },
        download: {
          mbps: downloadResult.sustainedMbps,
          bytesReceived: downloadResult.totalBytes,
          durationMs: downloadResult.durationMs,
          peakMbps: downloadResult.peakMbps,
          quotaReached: downloadResult.quotaReached,
          status: downloadResult.quotaReached ? 'quota-limited' : 'completed',
        },
        upload: {
          mbps: uploadResult.sustainedMbps,
          bytesAcknowledged: uploadResult.totalBytes,
          durationMs: uploadResult.durationMs,
          peakMbps: uploadResult.peakMbps,
          quotaReached: uploadResult.quotaReached,
          method: 'pipelined-chunk',
          status: uploadResult.quotaReached ? 'quota-limited' : 'completed',
        },
        webrtc: {
          supported: webrtcSupported && webrtcResult !== null,
          transportType: webrtcResult?.transportType ?? 'unknown',
          isDirectUdp: webrtcResult?.isDirectUdp ?? false,
          statusText: webrtcResult
            ? webrtcResult.isDirectUdp
              ? 'Direct UDP (STUN srflx verified)'
              : 'Relayed Transport (TURN)'
            : 'Unavailable in current network/browser',
          rtt: webrtcResult?.rtt ?? null,
          jitter: webrtcResult
            ? {
                downlinkJitterMs: webrtcResult.downlinkJitter.rfc3550JitterMs,
                downlinkMaxSpikeMs: webrtcResult.downlinkJitter.maxSpikeMs,
                uplinkJitterMs: webrtcResult.uplinkJitter.rfc3550JitterMs,
                samples: webrtcResult.downlinkJitter.samples,
              }
            : null,
          packetLoss: webrtcResult
            ? {
                downlinkLossPercent: webrtcResult.downlinkLoss.lossPercent,
                downlinkExpected: webrtcResult.downlinkLoss.expected,
                downlinkReceived: webrtcResult.downlinkLoss.received,
                downlinkLost: webrtcResult.downlinkLoss.lost,
                uplinkLossPercent: webrtcResult.uplinkLoss.lossPercent,
                uplinkExpected: webrtcResult.uplinkLoss.expected,
                uplinkReceived: webrtcResult.uplinkLoss.received,
                uplinkLost: webrtcResult.uplinkLoss.lost,
              }
            : null,
        },
        bufferbloat: bufferbloatReport,
        environment: envInfo,
        limitations,
      };

      setReport(finalReport);
      const isPartial = !webrtcResult;
      setState(isPartial ? 'partially-completed' : 'completed');
      setProgress({
        phase: isPartial ? 'partially-completed' : 'completed',
        percent: 100,
        phaseLabel: isPartial
          ? 'Measurement completed with partial network coverage'
          : 'Diagnostic measurement completed successfully',
        currentDownloadMbps: downloadResult.sustainedMbps,
        currentUploadMbps: uploadResult.sustainedMbps,
        bytesDownloaded: downloadResult.totalBytes,
        bytesUploaded: uploadResult.totalBytes,
        currentHttpRttMs: health.rttMs,
        currentWebRtcRttMs: webrtcResult?.rtt?.median,
      });

      toast.success(
        isPartial ? 'Diagnostics Completed (Limited Connectivity)' : 'Diagnostics Completed Successfully',
        {
          description: `Download: ${downloadResult.sustainedMbps.toFixed(1)} Mbps, Upload: ${uploadResult.sustainedMbps.toFixed(1)} Mbps${bufferbloatReport?.overallGrade ? `, Bufferbloat: ${bufferbloatReport.overallGrade}` : ''}`,
          duration: 4000,
        }
      );
    } catch (err: unknown) {
      if (abortSignal.aborted) {
        setState('cancelled');
        setProgress((prev) => ({
          ...prev,
          phase: 'cancelled',
          percent: 0,
          phaseLabel: 'Diagnostic run cancelled by user',
        }));
        return;
      }

      setState('failed');
      setProgress((prev) => ({
        ...prev,
        phase: 'failed',
        percent: 0,
        phaseLabel: 'Measurement failed',
      }));

      let errorTitle = 'Measurement Failed';
      let errorMessage = 'An unexpected error occurred during diagnostics.';
      let retryAfter: number | undefined;

      if (err instanceof RateLimitError) {
        errorTitle = 'Subnet Rate Limit Reached';
        errorMessage = err.message;
        retryAfter = err.retryAfterSeconds;
      } else if (err instanceof ServerCapacityError) {
        errorTitle = 'Measurement Node Capacity Reached';
        errorMessage = err.message;
        retryAfter = err.retryAfterSeconds;
      } else if (err instanceof Error) {
        errorMessage = err.message;
      }

      setError({
        title: errorTitle,
        message: errorMessage,
        retryAfterSec: retryAfter,
      });

      toast.error(errorTitle, {
        description: errorMessage,
        duration: 5000,
      });
    } finally {
      if (activeProbeSessionRef.current) {
        activeProbeSessionRef.current.close();
        activeProbeSessionRef.current = null;
      }
    }
  }, [state, inDepthBufferbloat, httpEngine, webrtcEngine]);

  return {
    state,
    progress,
    report,
    error,
    startTest,
    cancelTest,
    resetTest,
    isBusy:
      state !== 'idle' &&
      state !== 'completed' &&
      state !== 'cancelled' &&
      state !== 'failed' &&
      state !== 'partially-completed',
    inDepthBufferbloat,
    setInDepthBufferbloat,
  };
}
