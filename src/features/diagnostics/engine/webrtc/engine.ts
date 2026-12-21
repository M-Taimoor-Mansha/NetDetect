/**
 * NetDetect WebRTC Diagnostics Engine Orchestrator
 * Phase 2 Stage 2.3
 */

import type {
  WebRTCDiagnosticOptions,
  WebRTCDiagnosticResult,
  WebRTCProgressEvent,
  WebRTCTransportType,
} from './types.ts';
import {
  decodeProbe,
  encodeProbe,
  MSG_TYPE_DOWNLINK_PROBE,
  MSG_TYPE_RTT_PING,
  MSG_TYPE_RTT_PONG,
  MSG_TYPE_UPLINK_PROBE,
  MSG_TYPE_UPLINK_STATS_REQ,
  MSG_TYPE_UPLINK_STATS_RESP,
  type RawProbePacket,
} from './protocol.ts';
import {
  calculateRTTStats,
  RFC3550JitterEstimator,
  SequenceLossTracker,
} from './statistics.ts';
import { exchangeOfferAnswer } from './signaling.ts';

export function isWebRTCSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.RTCPeerConnection !== 'undefined' &&
    typeof window.RTCSessionDescription !== 'undefined'
  );
}

export class WebRTCDiagnosticsEngine {
  private busy: boolean = false;
  private abortController: AbortController | null = null;
  private peerConnection: RTCPeerConnection | null = null;
  private dataChannel: RTCDataChannel | null = null;

  public isRunning(): boolean {
    return this.busy;
  }

  public abort(): void {
    if (this.abortController) {
      this.abortController.abort();
      this.abortController = null;
    }
    this.cleanup();
  }

  private cleanup(): void {
    if (this.dataChannel) {
      try {
        this.dataChannel.close();
      } catch {
        // Ignore
      }
      this.dataChannel = null;
    }
    if (this.peerConnection) {
      try {
        this.peerConnection.close();
      } catch {
        // Ignore
      }
      this.peerConnection = null;
    }
    this.busy = false;
  }

  public async run(options: WebRTCDiagnosticOptions): Promise<WebRTCDiagnosticResult> {
    if (this.busy) {
      throw new Error('A diagnostic measurement run is already active in this tab');
    }

    if (!isWebRTCSupported()) {
      return this.createUnsupportedResult();
    }

    this.busy = true;
    this.abortController = new AbortController();
    const abortSignal = options.signal
      ? this.linkAbortSignals(this.abortController.signal, options.signal)
      : this.abortController.signal;

    const rttProbesCount = options.rttProbesCount ?? 15;
    const uplinkProbesCount = options.uplinkProbesCount ?? 50;
    const downlinkProbesCount = options.downlinkProbesCount ?? 50;
    const probeIntervalMs = options.probeIntervalMs ?? 20;
    const timeoutMs = options.timeoutMs ?? 8000;

    const overallTimeoutTimer = setTimeout(() => {
      this.abort();
    }, timeoutMs);

    const startTime = performance.now();
    const emitProgress = (ev: WebRTCProgressEvent) => {
      options.onProgress?.(ev);
    };

    try {
      emitProgress({ phase: 'signaling', percent: 10 });

      // 1. Establish WebRTC PeerConnection with STUN
      const iceServers: RTCIceServer[] = (
        options.stunServers ?? [
          'stun:stun.l.google.com:19302',
          'stun:stun1.l.google.com:19302',
        ]
      ).map((url) => ({ urls: url }));

      this.peerConnection = new RTCPeerConnection({ iceServers });

      // 2. Create unordered, unreliable DataChannel for genuine UDP loss behavior
      this.dataChannel = this.peerConnection.createDataChannel('netdetect-diagnostics', {
        ordered: false,
        maxRetransmits: 0,
      });
      this.dataChannel.binaryType = 'arraybuffer';

      // Promise resolving when DataChannel opens
      const dcOpenPromise = new Promise<void>((resolve, reject) => {
        if (!this.dataChannel) return reject(new Error('DataChannel not initialized'));
        this.dataChannel.onopen = () => resolve();
        this.dataChannel.onerror = (e) => reject(new Error(`DataChannel error: ${String(e)}`));
      });

      // 3. Negotiate SDP
      const offer = await this.peerConnection.createOffer();
      await this.peerConnection.setLocalDescription(offer);

      // Wait for complete local ICE gathering
      await this.waitForIceGathering(this.peerConnection, 3000, abortSignal);

      const localSDP = this.peerConnection.localDescription?.sdp;
      if (!localSDP) {
        throw new Error('Failed to obtain local SDP offer');
      }

      emitProgress({ phase: 'connecting', percent: 25 });

      // Exchange Offer/Answer via NetDetect HTTP signaling
      const answerSDP = await exchangeOfferAnswer(
        options.nodeUrl,
        options.token,
        localSDP,
        abortSignal
      );

      await this.peerConnection.setRemoteDescription(
        new RTCSessionDescription({ type: 'answer', sdp: answerSDP })
      );

      // Wait for DataChannel to open (timeout after 5 seconds)
      let dcTimeoutHandle: ReturnType<typeof setTimeout> | null = null;
      await Promise.race([
        dcOpenPromise,
        new Promise<void>((_, reject) => {
          dcTimeoutHandle = setTimeout(
            () => reject(new Error('WebRTC DataChannel connection timeout')),
            5000
          );
        }),
      ]);
      if (dcTimeoutHandle !== null) clearTimeout(dcTimeoutHandle);

      if (abortSignal.aborted) {
        throw new Error('WebRTC diagnostic cancelled');
      }

      // 4. Set up Message Dispatcher
      const rttSamples: number[] = [];
      const pendingRttPings = new Map<number, number>();

      const downlinkLossTracker = new SequenceLossTracker();
      const downlinkJitterEstimator = new RFC3550JitterEstimator();

      let serverUplinkLossPercent = 0;
      let serverUplinkLostCount = 0;
      let serverUplinkReceivedCount = 0;
      let serverUplinkJitterMs = 0;

      let resolveStatsReq: (() => void) | null = null;

      this.dataChannel.onmessage = (event: MessageEvent<ArrayBuffer>) => {
        const probe = decodeProbe(event.data);
        if (!probe) return;

        const now = performance.now();

        switch (probe.type) {
          case MSG_TYPE_RTT_PONG: {
            const sendTime = pendingRttPings.get(probe.seq);
            if (sendTime !== undefined) {
              const rtt = now - sendTime;
              rttSamples.push(rtt);
              pendingRttPings.delete(probe.seq);
            }
            break;
          }

          case MSG_TYPE_DOWNLINK_PROBE: {
            downlinkLossTracker.record(probe.seq);
            downlinkJitterEstimator.update(probe.sendTimeMs, performance.now());
            break;
          }

          case MSG_TYPE_UPLINK_STATS_RESP: {
            serverUplinkLostCount = probe.seq;
            serverUplinkReceivedCount = Number(probe.sendTimeMs);
            serverUplinkLossPercent = Number(probe.recvTimeMs) / 100;
            serverUplinkJitterMs = probe.extraMetric / 100;
            if (resolveStatsReq) {
              resolveStatsReq();
              resolveStatsReq = null;
            }
            break;
          }
        }
      };

      // 5. Phase 1: Measure RTT via Ping/Pong probes
      emitProgress({ phase: 'rtt', percent: 40 });
      for (let i = 1; i <= rttProbesCount; i++) {
        if (abortSignal.aborted) break;

        const pingTime = performance.now();
        pendingRttPings.set(i, pingTime);

        const pingPacket: RawProbePacket = {
          type: MSG_TYPE_RTT_PING,
          flags: 0,
          seq: i,
          sendTimeMs: Date.now(),
          recvTimeMs: 0,
          extraMetric: 0,
          reserved: 0,
        };

        this.dataChannel.send(encodeProbe(pingPacket));
        await this.delay(40, abortSignal);
      }

      // Small grace period for late RTT responses
      await this.delay(100, abortSignal);
      const rttStats = calculateRTTStats(rttSamples);
      emitProgress({
        phase: 'rtt',
        percent: 55,
        currentRttMs: rttStats.median,
      });

      // 6. Phase 2: Measure Uplink Jitter & Loss
      emitProgress({ phase: 'uplink-jitter', percent: 60 });
      for (let seq = 1; seq <= uplinkProbesCount; seq++) {
        if (abortSignal.aborted) break;

        const probePacket: RawProbePacket = {
          type: MSG_TYPE_UPLINK_PROBE,
          flags: 0,
          seq,
          sendTimeMs: performance.now(),
          recvTimeMs: 0,
          extraMetric: 0,
          reserved: 0,
        };

        this.dataChannel.send(encodeProbe(probePacket));
        await this.delay(probeIntervalMs, abortSignal);
      }

      // 7. Phase 3: Trigger and Receive Downlink Jitter & Loss Probes
      emitProgress({ phase: 'downlink-jitter', percent: 75 });
      const downlinkReqPacket: RawProbePacket = {
        type: MSG_TYPE_DOWNLINK_PROBE,
        flags: 0,
        seq: downlinkProbesCount,
        sendTimeMs: Date.now(),
        recvTimeMs: 0,
        extraMetric: 0,
        reserved: 0,
      };
      this.dataChannel.send(encodeProbe(downlinkReqPacket));

      // Wait for burst transmission + observation grace window
      const expectedBurstDuration = downlinkProbesCount * 20 + 600; // 50 * 20ms = 1000ms + 600ms grace
      await this.delay(expectedBurstDuration, abortSignal);

      const downlinkLoss = downlinkLossTracker.getStatistics(downlinkProbesCount);
      const downlinkJitter = downlinkJitterEstimator.getStatistics();

      emitProgress({
        phase: 'downlink-jitter',
        percent: 88,
        currentJitterMs: downlinkJitter.rfc3550JitterMs,
        currentLossPercent: downlinkLoss.lossPercent,
      });

      // 8. Phase 4: Request Uplink Stats Summary from Server
      const statsReqPromise = new Promise<void>((resolve) => {
        resolveStatsReq = resolve;
      });

      const statsReqPacket: RawProbePacket = {
        type: MSG_TYPE_UPLINK_STATS_REQ,
        flags: 0,
        seq: uplinkProbesCount,
        sendTimeMs: Date.now(),
        recvTimeMs: 0,
        extraMetric: 0,
        reserved: 0,
      };
      this.dataChannel.send(encodeProbe(statsReqPacket));

      await Promise.race([statsReqPromise, this.delay(800, abortSignal)]);

      // 9. Inspect Candidate Pair Transport
      const transport = await this.inspectTransport(this.peerConnection);

      const totalDuration = performance.now() - startTime;

      emitProgress({
        phase: 'complete',
        percent: 100,
        currentRttMs: rttStats.median,
        currentJitterMs: downlinkJitter.rfc3550JitterMs,
        currentLossPercent: downlinkLoss.lossPercent,
      });

      return {
        supported: true,
        transportType: transport.type,
        isDirectUdp: transport.isDirectUdp,
        rtt: rttStats,
        downlinkJitter,
        downlinkLoss,
        uplinkJitter: {
          rfc3550JitterMs: serverUplinkJitterMs,
          maxSpikeMs: 0,
          samples: serverUplinkReceivedCount,
        },
        uplinkLoss: {
          expected: uplinkProbesCount,
          received: serverUplinkReceivedCount,
          lost: serverUplinkLostCount,
          lossPercent: serverUplinkLossPercent,
          duplicates: 0,
          outOfOrder: 0,
        },
        durationMs: Math.round(totalDuration),
        observationWindowMs: Math.round(expectedBurstDuration),
        timestamp: Date.now(),
      };
    } catch (err: unknown) {
      emitProgress({ phase: 'error', percent: 100 });
      throw err;
    } finally {
      clearTimeout(overallTimeoutTimer);
      this.cleanup();
    }
  }

  private async waitForIceGathering(
    pc: RTCPeerConnection,
    timeoutMs: number,
    signal?: AbortSignal
  ): Promise<void> {
    if (pc.iceGatheringState === 'complete') {
      return;
    }

    return new Promise<void>((resolve) => {
      const timer = setTimeout(() => {
        pc.removeEventListener('icegatheringstatechange', check);
        resolve(); // Continue even if gathering timed out; available candidates are already in SDP
      }, timeoutMs);

      const check = () => {
        if (pc.iceGatheringState === 'complete') {
          clearTimeout(timer);
          pc.removeEventListener('icegatheringstatechange', check);
          resolve();
        }
      };

      pc.addEventListener('icegatheringstatechange', check);

      if (signal) {
        signal.addEventListener('abort', () => {
          clearTimeout(timer);
          pc.removeEventListener('icegatheringstatechange', check);
          resolve();
        }, { once: true });
      }
    });
  }

  private async inspectTransport(
    pc: RTCPeerConnection
  ): Promise<{ type: WebRTCTransportType; isDirectUdp: boolean }> {
    try {
      const stats = await pc.getStats();
      let selectedPairId: string | null = null;

      stats.forEach((report) => {
        if (report.type === 'transport' && report.selectedCandidatePairId) {
          selectedPairId = report.selectedCandidatePairId;
        }
      });

      if (!selectedPairId) {
        // Fallback: look for candidate-pair with state = 'succeeded' or nominated = true
        stats.forEach((report) => {
          if (
            report.type === 'candidate-pair' &&
            (report.nominated === true || report.state === 'succeeded')
          ) {
            selectedPairId = report.id;
          }
        });
      }

      if (selectedPairId) {
        const pair = stats.get(selectedPairId);
        if (pair && pair.remoteCandidateId) {
          const remoteCandidate = stats.get(pair.remoteCandidateId);
          if (remoteCandidate) {
            const candidateType = remoteCandidate.candidateType;
            const protocol = remoteCandidate.protocol?.toLowerCase();

            if (candidateType === 'relay') {
              return { type: 'turn-relay', isDirectUdp: false };
            }
            if (candidateType === 'srflx') {
              return { type: 'udp-srflx', isDirectUdp: protocol === 'udp' };
            }
            if (candidateType === 'host') {
              return { type: 'udp-host', isDirectUdp: protocol === 'udp' };
            }
          }
        }
      }
    } catch {
      // Ignore
    }

    return { type: 'unknown', isDirectUdp: false };
  }

  private delay(ms: number, signal?: AbortSignal): Promise<void> {
    if (signal?.aborted) {
      return Promise.reject(new Error('Measurement aborted'));
    }
    return new Promise<void>((resolve, reject) => {
      const onAbort = () => {
        clearTimeout(timer);
        reject(new Error('Measurement aborted'));
      };
      const timer = setTimeout(() => {
        signal?.removeEventListener('abort', onAbort);
        resolve();
      }, ms);
      if (signal) {
        signal.addEventListener('abort', onAbort, { once: true });
      }
    });
  }

  private linkAbortSignals(sig1: AbortSignal, sig2: AbortSignal): AbortSignal {
    const controller = new AbortController();
    const onAbort = () => controller.abort();
    if (sig1.aborted || sig2.aborted) {
      controller.abort();
    } else {
      sig1.addEventListener('abort', onAbort, { once: true });
      sig2.addEventListener('abort', onAbort, { once: true });
    }
    return controller.signal;
  }

  private createUnsupportedResult(): WebRTCDiagnosticResult {
    return {
      supported: false,
      transportType: 'unknown',
      isDirectUdp: false,
      rtt: { min: 0, max: 0, mean: 0, median: 0, stddev: 0, samples: 0 },
      downlinkJitter: { rfc3550JitterMs: 0, maxSpikeMs: 0, samples: 0 },
      downlinkLoss: {
        expected: 0,
        received: 0,
        lost: 0,
        lossPercent: 0,
        duplicates: 0,
        outOfOrder: 0,
      },
      uplinkJitter: { rfc3550JitterMs: 0, maxSpikeMs: 0, samples: 0 },
      uplinkLoss: { expected: 0, received: 0, lost: 0, lossPercent: 0, duplicates: 0, outOfOrder: 0 },
      durationMs: 0,
      observationWindowMs: 0,
      timestamp: Date.now(),
    };
  }
}
