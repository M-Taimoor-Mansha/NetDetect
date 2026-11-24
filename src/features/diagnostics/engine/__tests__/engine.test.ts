/**
 * NetDetect High-Level Engine Test Suite
 */

import assert from 'node:assert';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { NetDetectEngine } from '../engine.ts';
import { EngineError } from '../errors.ts';
import type {
  EngineProgressEvent,
  WorkerInboundMessage,
  WorkerOutboundMessage,
} from '../types.ts';

class TestWorker implements Worker {
  public onmessage: ((this: Worker, ev: MessageEvent<WorkerOutboundMessage>) => unknown) | null = null;
  public onerror: ((this: AbstractWorker, ev: ErrorEvent) => unknown) | null = null;
  public onmessageerror: ((this: Worker, ev: MessageEvent) => unknown) | null = null;
  public isTerminated = false;
  private workerId = 0;
  private maxBytes = 0;

  postMessage(message: WorkerInboundMessage): void {
    if (message.type === 'init') {
      this.workerId = message.workerId;
      this.maxBytes = message.maxBytes;
    } else if (message.type === 'start') {
      setTimeout(() => {
        if (this.isTerminated) return;
        if (this.onmessage) {
          this.onmessage.call(this, {
            data: {
              type: 'complete',
              workerId: this.workerId,
              totalBytes: this.maxBytes,
              durationMs: 20,
              reason: 'normal',
            },
          } as MessageEvent<WorkerOutboundMessage>);
        }
      }, 10);
    } else if (message.type === 'stop') {
      this.isTerminated = true;
    }
  }

  terminate(): void {
    this.isTerminated = true;
  }

  addEventListener(): void {}
  removeEventListener(): void {}
  dispatchEvent(): boolean {
    return true;
  }
}

describe('NetDetectEngine High-Level Orchestrator', () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    globalThis.fetch = async (input: RequestInfo | URL) => {
      const urlStr = String(input);
      if (urlStr.endsWith('/health')) {
        return new Response(JSON.stringify({ status: 'ok', timestamp: 1731000000 }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      if (urlStr.endsWith('/api/v1/session')) {
        return new Response(
          JSON.stringify({
            token: 'valid.token',
            expires_in: 60,
            max_download_bytes: 10_000_000,
            max_upload_bytes: 5_000_000,
            max_duration_ms: 3000,
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      return new Response('Not Found', { status: 404 });
    };
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it('prevents concurrent measurements in the same browser tab', async () => {
    const engine = new NetDetectEngine('http://localhost:8080', () => new TestWorker() as unknown as Worker);

    // Start download run
    const run1Promise = engine.runDownload('http://localhost:8080', {
      warmupDurationMs: 10,
      sustainedDurationMs: 50,
      workerCount: 1,
    });

    // Immediate second invocation should be blocked
    await assert.rejects(
      async () => {
        await engine.runDownload('http://localhost:8080');
      },
      (err: unknown) => {
        assert.ok(err instanceof EngineError);
        assert.strictEqual(err.code, 'CONCURRENT_RUN_DISALLOWED');
        return true;
      }
    );

    // Wait for first to complete
    await run1Promise;
    assert.strictEqual(engine.isRunning(), false);
  });

  it('orchestrates complete diagnostic lifecycle with progress events', async () => {
    const engine = new NetDetectEngine('http://localhost:8080', () => new TestWorker() as unknown as Worker);
    const phasesObserved: string[] = [];

    const result = await engine.runFullDiagnostic('http://localhost:8080', {
      warmupDurationMs: 10,
      sustainedDurationMs: 40,
      workerCount: 2,
      onProgress: (p: EngineProgressEvent) => {
        if (!phasesObserved.includes(p.phase)) {
          phasesObserved.push(p.phase);
        }
      },
    });

    assert.ok(result.download);
    assert.ok(result.upload);
    assert.strictEqual(result.download.phase, 'download');
    assert.strictEqual(result.upload.phase, 'upload');
    assert.ok(result.latencyRttMs !== undefined && result.latencyRttMs >= 0);

    // Verified phase transitions occurred
    assert.ok(phasesObserved.includes('discovering'));
    assert.ok(phasesObserved.includes('session_init'));
    assert.ok(phasesObserved.includes('download_warmup'));
    assert.ok(phasesObserved.includes('complete'));
  });

  it('aborts active run cleanly when abort() is invoked', async () => {
    const engine = new NetDetectEngine('http://localhost:8080', () => new TestWorker() as unknown as Worker);

    const runPromise = engine.runDownload('http://localhost:8080', {
      warmupDurationMs: 500,
      sustainedDurationMs: 1000,
      workerCount: 1,
    });

    // Abort after 5ms
    setTimeout(() => {
      engine.abort();
    }, 5);

    await assert.rejects(runPromise, (err: unknown) => {
      assert.ok(err instanceof EngineError);
      assert.strictEqual(err.code, 'ABORTED');
      return true;
    });

    assert.strictEqual(engine.isRunning(), false);
    assert.strictEqual(engine.getPhase(), 'aborted');
  });
});

