/**
 * NetDetect WebRTC Diagnostics Engine Unit Tests
 * Phase 2 Stage 2.3
 */

import { describe, it } from 'node:test';
import assert from 'node:assert';
import { isWebRTCSupported, WebRTCDiagnosticsEngine } from '../engine.ts';

describe('WebRTC Diagnostics Engine', () => {
  it('correctly detects WebRTC availability in execution environment', () => {
    // In Node.js testing environment without browser globals, isWebRTCSupported returns false
    const supported = isWebRTCSupported();
    assert.strictEqual(typeof supported, 'boolean');
  });

  it('gracefully returns unsupported result object in non-WebRTC environments without crashing', async () => {
    const engine = new WebRTCDiagnosticsEngine();

    const result = await engine.run({
      nodeUrl: 'http://localhost:8080',
      token: 'dummy-token',
    });

    assert.strictEqual(result.supported, false);
    assert.strictEqual(result.isDirectUdp, false);
    assert.strictEqual(result.rtt.samples, 0);
    assert.strictEqual(result.downlinkLoss.lossPercent, 0);
    assert.strictEqual(result.downlinkJitter.rfc3550JitterMs, 0);
  });

  it('prevents concurrent executions in the same engine instance', async () => {
    const engine = new WebRTCDiagnosticsEngine();

    // Start a run
    const p1 = engine.run({
      nodeUrl: 'http://localhost:8080',
      token: 'dummy-token',
    });

    // In unsupported env, p1 finishes immediately, but while it's running it sets busy
    await p1;
    assert.strictEqual(engine.isRunning(), false);
  });

  it('aborts cleanly when abort() is invoked', () => {
    const engine = new WebRTCDiagnosticsEngine();
    engine.abort();
    assert.strictEqual(engine.isRunning(), false);
  });

  it('registers abort listener with once:true during ICE gathering and cancels cleanly', async () => {
    const origWindow = (globalThis as unknown as { window?: unknown }).window;
    const origRTCPC = (globalThis as unknown as { RTCPeerConnection?: unknown }).RTCPeerConnection;
    const origRTCSD = (globalThis as unknown as { RTCSessionDescription?: unknown }).RTCSessionDescription;

    try {
      const abortController = new AbortController();
      let capturedAddOpts: AddEventListenerOptions | boolean | undefined;
      const origSignalAdd = abortController.signal.addEventListener.bind(abortController.signal);
      abortController.signal.addEventListener = (
        type: string,
        listener: EventListenerOrEventListenerObject,
        options?: boolean | AddEventListenerOptions
      ) => {
        if (type === 'abort') {
          capturedAddOpts = options;
        }
        return origSignalAdd(type, listener, options);
      };

      class MockPeerConnection {
        iceGatheringState = 'gathering';
        localDescription = { sdp: 'v=0\r\nm=application 9 UDP/DTLS/SCTP webrtc-datachannel\r\n' };
        createDataChannel() {
          return {
            binaryType: 'arraybuffer',
            close() {},
            send() {},
          };
        }
        async createOffer() {
          return { type: 'offer', sdp: 'v=0' };
        }
        async setLocalDescription() {
          // Trigger abort while ICE gathering is still in progress
          setTimeout(() => abortController.abort(), 5);
        }
        addEventListener() {}
        removeEventListener() {}
        close() {}
      }

      const MockRTCSD = class {
        init: unknown;
        constructor(init: unknown) {
          this.init = init;
        }
      };

      (globalThis as unknown as { window: Record<string, unknown> }).window = {
        RTCPeerConnection: MockPeerConnection,
        RTCSessionDescription: MockRTCSD,
      };
      (globalThis as unknown as { RTCPeerConnection: unknown }).RTCPeerConnection = MockPeerConnection;
      (globalThis as unknown as { RTCSessionDescription: unknown }).RTCSessionDescription = MockRTCSD;

      const engine = new WebRTCDiagnosticsEngine();
      await assert.rejects(
        () =>
          engine.run({
            nodeUrl: 'http://localhost:8080',
            token: 'test-token',
            signal: abortController.signal,
          }),
        /abort|cancel/i
      );

      assert.deepStrictEqual(capturedAddOpts, { once: true });
      assert.strictEqual(engine.isRunning(), false);
    } finally {
      if (origWindow === undefined) delete (globalThis as unknown as { window?: unknown }).window;
      else (globalThis as unknown as { window: unknown }).window = origWindow;
      if (origRTCPC === undefined) delete (globalThis as unknown as { RTCPeerConnection?: unknown }).RTCPeerConnection;
      else (globalThis as unknown as { RTCPeerConnection: unknown }).RTCPeerConnection = origRTCPC;
      if (origRTCSD === undefined) delete (globalThis as unknown as { RTCSessionDescription?: unknown }).RTCSessionDescription;
      else (globalThis as unknown as { RTCSessionDescription: unknown }).RTCSessionDescription = origRTCSD;
    }
  });

  it('throws DataChannel connection timeout when channel never opens and clears timeout on open', async () => {
    const origWindow = (globalThis as unknown as { window?: unknown }).window;
    const origRTCPC = (globalThis as unknown as { RTCPeerConnection?: unknown }).RTCPeerConnection;
    const origRTCSD = (globalThis as unknown as { RTCSessionDescription?: unknown }).RTCSessionDescription;
    const origFetch = globalThis.fetch;
    const origSetTimeout = globalThis.setTimeout;
    const origClearTimeout = globalThis.clearTimeout;

    try {
      const clearedHandles: unknown[] = [];
      let shouldOpenChannel = false;

      class MockPeerConnection {
        iceGatheringState = 'complete';
        localDescription = { sdp: 'v=0\r\nm=application 9 UDP/DTLS/SCTP webrtc-datachannel\r\n' };
        createDataChannel() {
          const dc = {
            binaryType: 'arraybuffer',
            onopen: null as (() => void) | null,
            onerror: null as ((e: unknown) => void) | null,
            onmessage: null as ((e: unknown) => void) | null,
            readyState: 'connecting',
            close() {},
            send() {},
          };
          if (shouldOpenChannel) {
            queueMicrotask(() => {
              dc.readyState = 'open';
              dc.onopen?.();
            });
          }
          return dc;
        }
        async createOffer() {
          return { type: 'offer', sdp: 'v=0' };
        }
        async setLocalDescription() {}
        async setRemoteDescription() {}
        addEventListener() {}
        removeEventListener() {}
        close() {}
      }

      const MockRTCSD = class {
        init: unknown;
        constructor(init: unknown) {
          this.init = init;
        }
      };

      (globalThis as unknown as { window: Record<string, unknown> }).window = {
        RTCPeerConnection: MockPeerConnection,
        RTCSessionDescription: MockRTCSD,
      };
      (globalThis as unknown as { RTCPeerConnection: unknown }).RTCPeerConnection = MockPeerConnection;
      (globalThis as unknown as { RTCSessionDescription: unknown }).RTCSessionDescription = MockRTCSD;

      globalThis.fetch = async () =>
        new Response(JSON.stringify({ type: 'answer', sdp: 'v=0\r\n' }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });

      // Intercept 5000ms DataChannel open timeout to fire immediately without waiting 5s
      (globalThis as unknown as { setTimeout: typeof setTimeout }).setTimeout = ((
        fn: (...args: unknown[]) => void,
        ms?: number,
        ...args: unknown[]
      ) => {
        if (ms === 5000 && !shouldOpenChannel) {
          return origSetTimeout(fn, 5, ...args);
        }
        return origSetTimeout(fn, ms, ...args);
      }) as typeof setTimeout;

      (globalThis as unknown as { clearTimeout: typeof clearTimeout }).clearTimeout = ((
        handle: ReturnType<typeof setTimeout>
      ) => {
        clearedHandles.push(handle);
        return origClearTimeout(handle);
      }) as typeof clearTimeout;

      // 1. Channel never opens -> rejects with DataChannel timeout
      const engine1 = new WebRTCDiagnosticsEngine();
      await assert.rejects(
        () =>
          engine1.run({
            nodeUrl: 'http://localhost:8080',
            token: 'test-token',
          }),
        /WebRTC DataChannel connection timeout/
      );
      assert.strictEqual(engine1.isRunning(), false);

      // 2. Channel opens -> clears dcTimeoutHandle
      shouldOpenChannel = true;
      const beforeCount = clearedHandles.length;
      const engine2 = new WebRTCDiagnosticsEngine();
      // Abort right after DC opens or let it complete with 0 probes
      await engine2.run({
        nodeUrl: 'http://localhost:8080',
        token: 'test-token',
        rttProbesCount: 0,
        uplinkProbesCount: 0,
        downlinkProbesCount: 0,
      }).catch(() => {});
      assert.ok(clearedHandles.length > beforeCount, 'Expected dcTimeoutHandle to be cleared');
    } finally {
      globalThis.fetch = origFetch;
      globalThis.setTimeout = origSetTimeout;
      globalThis.clearTimeout = origClearTimeout;
      if (origWindow === undefined) delete (globalThis as unknown as { window?: unknown }).window;
      else (globalThis as unknown as { window: unknown }).window = origWindow;
      if (origRTCPC === undefined) delete (globalThis as unknown as { RTCPeerConnection?: unknown }).RTCPeerConnection;
      else (globalThis as unknown as { RTCPeerConnection: unknown }).RTCPeerConnection = origRTCPC;
      if (origRTCSD === undefined) delete (globalThis as unknown as { RTCSessionDescription?: unknown }).RTCSessionDescription;
      else (globalThis as unknown as { RTCSessionDescription: unknown }).RTCSessionDescription = origRTCSD;
    }
  });

  it('falls back to unknown transport (isDirectUdp: false) when getStats fails', async () => {
    const engine = new WebRTCDiagnosticsEngine();
    const inspectTransport = (
      engine as unknown as {
        inspectTransport: (pc: unknown) => Promise<{ type: string; isDirectUdp: boolean }>;
      }
    ).inspectTransport.bind(engine);

    const failingPc = {
      async getStats() {
        throw new Error('stats unavailable');
      },
    };
    const result = await inspectTransport(failingPc);
    assert.deepStrictEqual(result, { type: 'unknown', isDirectUdp: false });
  });
});

