/**
 * NetDetect Worker Coordinator Test Suite
 */

import assert from 'node:assert';
import { describe, it } from 'node:test';
import { WorkerCoordinator } from '../coordinator.ts';
import { WorkerError } from '../errors.ts';
import type {
  SessionConfig,
  WorkerInboundMessage,
  WorkerOutboundMessage,
} from '../types.ts';

// Mock Worker implementation for headless testing
class MockWorker implements Worker {
  public onmessage: ((this: Worker, ev: MessageEvent<WorkerOutboundMessage>) => unknown) | null = null;
  public onerror: ((this: AbstractWorker, ev: ErrorEvent) => unknown) | null = null;
  public onmessageerror: ((this: Worker, ev: MessageEvent) => unknown) | null = null;
  public messagesSent: WorkerInboundMessage[] = [];
  public isTerminated = false;
  private workerId = 0;
  private maxBytes = 0;

  postMessage(message: WorkerInboundMessage): void {
    this.messagesSent.push(message);

    if (message.type === 'init') {
      this.workerId = message.workerId;
      this.maxBytes = message.maxBytes;
    } else if (message.type === 'start') {
      // Simulate transfer ticks
      queueMicrotask(() => {
        if (this.isTerminated) return;

        // Progress tick 1
        this.dispatchMessage({
          type: 'progress',
          workerId: this.workerId,
          bytesDelta: Math.floor(this.maxBytes * 0.5),
          totalBytes: Math.floor(this.maxBytes * 0.5),
          timestamp: performance.now(),
        });

        // Progress tick 2 & complete
        setTimeout(() => {
          if (this.isTerminated) return;
          this.dispatchMessage({
            type: 'progress',
            workerId: this.workerId,
            bytesDelta: Math.floor(this.maxBytes * 0.5),
            totalBytes: this.maxBytes,
            timestamp: performance.now(),
          });
          this.dispatchMessage({
            type: 'complete',
            workerId: this.workerId,
            totalBytes: this.maxBytes,
            durationMs: 50,
            reason: 'normal',
          });
        }, 20);
      });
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

  public simulateError(errorText: string): void {
    this.dispatchMessage({
      type: 'error',
      workerId: this.workerId,
      error: errorText,
    });
  }

  private dispatchMessage(data: WorkerOutboundMessage): void {
    if (this.isTerminated) return;
    if (this.onmessage) {
      this.onmessage.call(this, { data } as MessageEvent<WorkerOutboundMessage>);
    }
  }
}

describe('Worker Coordinator', () => {
  const dummySession: SessionConfig = {
    nodeUrl: 'http://localhost:8080',
    token: 'test.token',
    maxDownloadBytes: 40_000_000, // 40 MB
    maxUploadBytes: 20_000_000,
    maxDurationMs: 5000,
    expiresInSeconds: 60,
  };

  it('coordinates multi-worker download and divides quota evenly', async () => {
    const createdWorkers: MockWorker[] = [];
    const coordinator = new WorkerCoordinator({
      phase: 'download',
      session: dummySession,
      workerCount: 4,
      warmupDurationMs: 10,
      sustainedDurationMs: 100,
      workerFactory: () => {
        const mw = new MockWorker();
        createdWorkers.push(mw);
        return mw as unknown as Worker;
      },
    });

    const result = await coordinator.run();

    // 4 workers should have been instantiated
    assert.strictEqual(createdWorkers.length, 4);

    // Each worker should receive 40 MB / 4 = 10 MB quota
    for (const mw of createdWorkers) {
      const initMsg = mw.messagesSent.find((m) => m.type === 'init') as {
        maxBytes: number;
      };
      assert.strictEqual(initMsg.maxBytes, 10_000_000);
      assert.strictEqual(mw.isTerminated, true); // Verified cleanup after completion
    }

    // Total bytes across all 4 workers should be 40,000,000
    assert.strictEqual(result.totalBytes, 40_000_000);
    assert.strictEqual(result.phase, 'download');
    assert.ok(result.sustainedMbps > 0);
  });

  it('aborts measurement immediately and terminates all workers on cancellation', async () => {
    const createdWorkers: MockWorker[] = [];
    const abortController = new AbortController();

    const coordinator = new WorkerCoordinator({
      phase: 'download',
      session: dummySession,
      workerCount: 2,
      signal: abortController.signal,
      workerFactory: () => {
        const mw = new MockWorker();
        createdWorkers.push(mw);
        return mw as unknown as Worker;
      },
    });

    // Abort after 10ms
    setTimeout(() => {
      abortController.abort();
    }, 10);

    coordinator.abort();

    // All spawned workers must be terminated immediately
    for (const mw of createdWorkers) {
      assert.strictEqual(mw.isTerminated, true);
    }
  });

  it('propagates worker failure as WorkerError', async () => {
    const coordinator = new WorkerCoordinator({
      phase: 'download',
      session: dummySession,
      workerCount: 1,
      workerFactory: () => {
        const mw = new MockWorker();
        // Trigger error immediately after start
        setTimeout(() => {
          mw.simulateError('Socket connection reset by peer');
        }, 10);
        return mw as unknown as Worker;
      },
    });

    await assert.rejects(
      async () => {
        await coordinator.run();
      },
      (err: unknown) => {
        assert.ok(err instanceof WorkerError);
        assert.strictEqual(err.code, 'WORKER_FAILURE');
        assert.ok(err.message.includes('Socket connection reset by peer'));
        return true;
      }
    );
  });
});

