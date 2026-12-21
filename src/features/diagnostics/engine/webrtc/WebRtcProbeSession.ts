/**
 * NetDetect Phase 3 Stage 3.1
 * Persistent WebRTC Probe Session Manager
 * Orchestrates continuous, concurrent DataChannel UDP probing during traffic saturation.
 */

import {
  decodeProbe,
  encodeProbe,
  MSG_TYPE_RTT_PING,
  MSG_TYPE_RTT_PONG,
  type RawProbePacket,
} from './protocol.ts';
import { exchangeOfferAnswer } from './signaling.ts';

export interface WebRtcProbeSessionOptions {
  nodeUrl: string;
  token: string;
  stunServers?: string[];
  signal?: AbortSignal;
}

export interface CandidatePairDiagnostics {
  localCandidateType: string;
  remoteCandidateType: string;
  isDirectUdp: boolean;
  selectedCandidatePair: string;
}

export interface ProbeBurstResult {
  samples: number[];
  turnaroundUs: number[];
  tabBackgrounded: boolean;
  timedOutCount: number;
}

export class WebRtcProbeSession {
  private peerConnection: RTCPeerConnection | null = null;
  private dataChannel: RTCDataChannel | null = null;
  private connected = false;
  private isClosed = false;

  private seqCounter = 1;
  private pendingPings = new Map<number, number>();
  private activeSamples: number[] = [];
  private activeTurnaroundUs: number[] = [];
  private onProbeCallback: ((rttMs: number) => void) | null = null;

  private probeIntervalTimer: number | null = null;
  private tabBackgrounded = false;
  private visibilityListener: (() => void) | null = null;

  public isConnected(): boolean {
    return this.connected && this.dataChannel?.readyState === 'open';
  }

  public wasTabBackgrounded(): boolean {
    return this.tabBackgrounded;
  }

  /**
   * Establishes WebRTC PeerConnection and opens the unordered DataChannel.
   */
  public async connect(options: WebRtcProbeSessionOptions): Promise<void> {
    if (this.connected) return;
    this.isClosed = false;

    // Track tab visibility to detect background scheduling delays
    if (typeof document !== 'undefined') {
      this.tabBackgrounded = document.visibilityState === 'hidden';
      this.visibilityListener = () => {
        if (document.visibilityState === 'hidden') {
          this.tabBackgrounded = true;
        }
      };
      document.addEventListener('visibilitychange', this.visibilityListener);
    }

    const iceServers: RTCIceServer[] = (
      options.stunServers ?? [
        'stun:stun.l.google.com:19302',
        'stun:stun1.l.google.com:19302',
      ]
    ).map((url) => ({ urls: url }));

    this.peerConnection = new RTCPeerConnection({ iceServers });

    // Enforce unordered, 0 retransmits for genuine UDP loss and jitter behavior
    this.dataChannel = this.peerConnection.createDataChannel('netdetect-diagnostics', {
      ordered: false,
      maxRetransmits: 0,
    });
    this.dataChannel.binaryType = 'arraybuffer';

    const dcOpenPromise = new Promise<void>((resolve, reject) => {
      if (!this.dataChannel) return reject(new Error('DataChannel not initialized'));
      this.dataChannel.onopen = () => {
        this.connected = true;
        resolve();
      };
      this.dataChannel.onerror = (e) => reject(new Error(`DataChannel error: ${String(e)}`));
      this.dataChannel.onclose = () => {
        this.connected = false;
      };
    });

    // Register message dispatcher
    this.dataChannel.onmessage = (event: MessageEvent<ArrayBuffer>) => {
      this.handleIncomingMessage(event.data);
    };

    // SDP offer generation
    const offer = await this.peerConnection.createOffer();
    await this.peerConnection.setLocalDescription(offer);

    // Wait for ICE gathering
    await this.waitForIceGathering(this.peerConnection, 3000, options.signal);

    const localSDP = this.peerConnection.localDescription?.sdp;
    if (!localSDP) {
      throw new Error('Failed to generate local SDP offer');
    }

    // Exchange offer/answer with Go measurement node
    const answerSDP = await exchangeOfferAnswer(
      options.nodeUrl,
      options.token,
      localSDP,
      options.signal
    );

    await this.peerConnection.setRemoteDescription(
      new RTCSessionDescription({ type: 'answer', sdp: answerSDP })
    );

    // Wait for DataChannel open (5s timeout or abort)
    let dcTimeoutHandle: ReturnType<typeof setTimeout> | null = null;
    let onAbort: (() => void) | null = null;
    try {
      await Promise.race([
        dcOpenPromise,
        new Promise<void>((_, reject) => {
          dcTimeoutHandle = setTimeout(
            () => reject(new Error('WebRTC DataChannel connection timeout')),
            5000
          );
          if (options.signal) {
            if (options.signal.aborted) {
              reject(new Error('WebRTC connection aborted'));
              return;
            }
            onAbort = () => reject(new Error('WebRTC connection aborted'));
            options.signal.addEventListener('abort', onAbort, { once: true });
          }
        }),
      ]);
    } finally {
      if (dcTimeoutHandle !== null) clearTimeout(dcTimeoutHandle);
      if (onAbort && options.signal) {
        options.signal.removeEventListener('abort', onAbort);
      }
    }
  }

  private handleIncomingMessage(buffer: ArrayBuffer): void {
    const probe = decodeProbe(buffer);
    if (!probe) return;

    const now = performance.now();

    if (probe.type === MSG_TYPE_RTT_PONG) {
      const sendTime = this.pendingPings.get(probe.seq);
      if (sendTime !== undefined) {
        const rtt = Math.max(0, now - sendTime);
        this.pendingPings.delete(probe.seq);
        this.activeSamples.push(rtt);

        // probe.extraMetric contains the Go server turnaround time in microseconds
        if (typeof probe.extraMetric === 'number') {
          this.activeTurnaroundUs.push(probe.extraMetric);
        }

        if (this.onProbeCallback) {
          try {
            this.onProbeCallback(rtt);
          } catch {
            // Protect message handler from consumer callback exceptions
          }
        }
      }
    }
  }

  /**
   * Sends a single RTT ping packet over the DataChannel.
   */
  public sendPing(): boolean {
    if (!this.isConnected() || !this.dataChannel) {
      return false;
    }

    const seq = this.seqCounter++;
    const now = performance.now();
    this.pendingPings.set(seq, now);

    const packet: RawProbePacket = {
      type: MSG_TYPE_RTT_PING,
      flags: 0,
      seq,
      sendTimeMs: now,
      recvTimeMs: 0,
      extraMetric: 0,
      reserved: 0,
    };

    try {
      this.dataChannel.send(encodeProbe(packet));
      return true;
    } catch {
      this.pendingPings.delete(seq);
      return false;
    }
  }

  /**
   * Executes a fixed-count baseline probe burst (e.g. 30 probes at 20 Hz / 50 ms intervals).
   */
  public async measureBaseline(
    count = 30,
    intervalMs = 50,
    signal?: AbortSignal,
    onProbe?: (rttMs: number) => void
  ): Promise<ProbeBurstResult> {
    this.activeSamples = [];
    this.activeTurnaroundUs = [];
    this.pendingPings.clear();
    this.onProbeCallback = onProbe ?? null;

    let sent = 0;

    await new Promise<void>((resolve) => {
      const interval = setInterval(() => {
        if (signal?.aborted || this.isClosed || sent >= count) {
          clearInterval(interval);
          // Wait an extra 250 ms for in-flight pongs
          setTimeout(() => resolve(), 250);
          return;
        }

        this.sendPing();
        sent++;
      }, intervalMs);
    });

    this.onProbeCallback = null;

    return {
      samples: [...this.activeSamples],
      turnaroundUs: [...this.activeTurnaroundUs],
      tabBackgrounded: this.tabBackgrounded,
      timedOutCount: this.pendingPings.size,
    };
  }

  /**
   * Starts continuous probing at specified interval (e.g. 10 Hz / 100 ms).
   * Runs concurrently while external saturation workers stream data.
   */
  public startContinuousProbing(
    intervalMs = 100,
    onProbe?: (rttMs: number) => void
  ): void {
    this.stopContinuousProbing(); // Ensure clean slate

    this.activeSamples = [];
    this.activeTurnaroundUs = [];
    this.pendingPings.clear();
    this.onProbeCallback = onProbe ?? null;

    this.probeIntervalTimer = window.setInterval(() => {
      if (!this.isConnected() || this.isClosed) {
        return;
      }
      this.sendPing();
    }, intervalMs);
  }

  /**
   * Stops continuous probing and returns gathered samples and turnaround stats.
   */
  public stopContinuousProbing(): ProbeBurstResult {
    if (this.probeIntervalTimer !== null) {
      clearInterval(this.probeIntervalTimer);
      this.probeIntervalTimer = null;
    }

    this.onProbeCallback = null;

    const result: ProbeBurstResult = {
      samples: [...this.activeSamples],
      turnaroundUs: [...this.activeTurnaroundUs],
      tabBackgrounded: this.tabBackgrounded,
      timedOutCount: this.pendingPings.size,
    };

    return result;
  }

  /**
   * Inspects RTCPeerConnection stats to identify selected candidate pair.
   */
  public async getCandidateDiagnostics(): Promise<CandidatePairDiagnostics> {
    if (!this.peerConnection) {
      return {
        localCandidateType: 'unknown',
        remoteCandidateType: 'unknown',
        isDirectUdp: false,
        selectedCandidatePair: 'None',
      };
    }

    try {
      const stats = await this.peerConnection.getStats();
      let localType = 'unknown';
      let remoteType = 'unknown';
      let isDirectUdp = false;
      let pairLabel = 'Unknown';

      for (const report of stats.values()) {
        if (report.type === 'candidate-pair' && report.state === 'succeeded') {
          const local = stats.get(report.localCandidateId);
          const remote = stats.get(report.remoteCandidateId);

          if (local) localType = local.candidateType || 'unknown';
          if (remote) remoteType = remote.candidateType || 'unknown';

          isDirectUdp = localType !== 'relay' && remoteType !== 'relay';
          pairLabel = `${localType} -> ${remoteType}`;
          break;
        }
      }

      return {
        localCandidateType: localType,
        remoteCandidateType: remoteType,
        isDirectUdp,
        selectedCandidatePair: pairLabel,
      };
    } catch {
      return {
        localCandidateType: 'unknown',
        remoteCandidateType: 'unknown',
        isDirectUdp: false,
        selectedCandidatePair: 'Error inspecting stats',
      };
    }
  }

  /**
   * Closes active DataChannel and PeerConnection, releases visibility listeners.
   */
  public close(): void {
    this.isClosed = true;
    this.connected = false;

    if (this.probeIntervalTimer !== null) {
      clearInterval(this.probeIntervalTimer);
      this.probeIntervalTimer = null;
    }

    if (this.visibilityListener && typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', this.visibilityListener);
      this.visibilityListener = null;
    }

    if (this.dataChannel) {
      try {
        this.dataChannel.close();
      } catch {
        // Safe ignore
      }
      this.dataChannel = null;
    }

    if (this.peerConnection) {
      try {
        this.peerConnection.close();
      } catch {
        // Safe ignore
      }
      this.peerConnection = null;
    }

    this.pendingPings.clear();
    this.activeSamples = [];
    this.activeTurnaroundUs = [];
  }

  private waitForIceGathering(
    pc: RTCPeerConnection,
    timeoutMs: number,
    signal?: AbortSignal
  ): Promise<void> {
    return new Promise<void>((resolve) => {
      if (pc.iceGatheringState === 'complete') {
        return resolve();
      }

      const checkState = () => {
        if (pc.iceGatheringState === 'complete') {
          clearTimeout(timer);
          pc.removeEventListener('icegatheringstatechange', checkState);
          resolve();
        }
      };

      const timer = setTimeout(() => {
        pc.removeEventListener('icegatheringstatechange', checkState);
        resolve();
      }, timeoutMs);

      pc.addEventListener('icegatheringstatechange', checkState);

      if (signal) {
        signal.addEventListener('abort', () => {
          clearTimeout(timer);
          pc.removeEventListener('icegatheringstatechange', checkState);
          resolve();
        }, { once: true });
      }
    });
  }
}

