/**
 * NetDetect Measurement Worker Coordinator
 * Phase 2 Stage 2.2
 */

import { calculateMbps, calculateMovingAverage, calculateSustainedThroughput, detectQuotaLimitation } from './calculations.ts';
import { ENGINE_CONFIG } from './config.ts';
import { AbortedError, WorkerError } from './errors.ts';
import type {
  EngineProgressEvent,
  MeasurementResult,
  SessionConfig,
  ThroughputSample,
  WorkerOutboundMessage,
} from './types.ts';

export interface CoordinatorOptions {
  phase: 'download' | 'upload';
  session: SessionConfig;
  workerCount?: number;
  warmupDurationMs?: number;
  sustainedDurationMs?: number;
  onProgress?: (progress: EngineProgressEvent) => void;
  signal?: AbortSignal;
  // Factory allowing test injection of mock workers
  workerFactory?: (type: 'download' | 'upload') => Worker;
}

export class WorkerCoordinator {
  private workers: Worker[] = [];
  private workerBytes: Map<number, number> = new Map();
  private workerCompleted: Set<number> = new Set();
  private samples: ThroughputSample[] = [];
  private isRunning = false;
  private isAborted = false;
  private quotaReached = false;
  private startTime = 0;
  private sampleTimer: number | null = null;
  private lastSampleTime = 0;
  private lastTotalBytes = 0;
  private rejectPromise: ((reason: Error) => void) | null = null;

  private readonly options: CoordinatorOptions;

  constructor(options: CoordinatorOptions) {
    this.options = options;
  }

  public async run(): Promise<MeasurementResult> {
    if (this.isRunning) {
      throw new Error('Coordinator is already running a measurement session');
    }

    const {
      phase,
      session,
      workerCount = ENGINE_CONFIG.DEFAULT_WORKER_COUNT,
      warmupDurationMs = ENGINE_CONFIG.DEFAULT_WARMUP_MS,
      sustainedDurationMs = ENGINE_CONFIG.DEFAULT_SUSTAINED_MS,
      signal,
    } = this.options;

    const plannedDurationMs = warmupDurationMs + sustainedDurationMs;
    const effectiveWorkerCount = Math.min(
      Math.max(workerCount, ENGINE_CONFIG.MIN_WORKER_COUNT),
      ENGINE_CONFIG.MAX_WORKER_COUNT
    );

    const totalBudget =
      phase === 'download' ? session.maxDownloadBytes : session.maxUploadBytes;
    const workerBudget = Math.floor(totalBudget / effectiveWorkerCount);

    this.isRunning = true;
    this.isAborted = false;
    this.quotaReached = false;
    this.workerBytes.clear();
    this.workerCompleted.clear();
    this.samples = [];

    // Register abort listener
    const abortHandler = () => {
      this.abort();
    };

    if (signal) {
      if (signal.aborted) {
        this.isRunning = false;
        throw new AbortedError();
      }
      signal.addEventListener('abort', abortHandler, { once: true });
    }

    return new Promise<MeasurementResult>((resolve, reject) => {
      let resolved = false;
      this.rejectPromise = reject;

      const cleanup = () => {
        this.isRunning = false;
        this.rejectPromise = null;
        if (signal) {
          signal.removeEventListener('abort', abortHandler);
        }
        if (this.sampleTimer !== null) {
          clearInterval(this.sampleTimer);
          this.sampleTimer = null;
        }
        this.terminateAllWorkers();
      };

      const finishSuccess = () => {
        if (resolved) return;
        resolved = true;
        cleanup();

        const totalElapsed = performance.now() - this.startTime;
        const totalBytes = this.getTotalBytes();

        // Capture a final closing sample
        this.recordSample(performance.now(), true);

        const throughput = calculateSustainedThroughput(this.samples, warmupDurationMs);
        const quotaCapped =
          this.quotaReached ||
          detectQuotaLimitation(totalBytes, totalBudget, totalElapsed, plannedDurationMs);

        resolve({
          phase,
          sustainedMbps: throughput.sustainedMbps,
          averageMbps: throughput.averageMbps,
          peakMbps: throughput.peakMbps,
          totalBytes,
          durationMs: Math.round(totalElapsed),
          samples: [...this.samples],
          quotaReached: quotaCapped,
          completedNormally: !quotaCapped && totalElapsed >= plannedDurationMs * 0.85,
        });
      };

      const finishError = (err: Error) => {
        if (resolved) return;
        resolved = true;
        cleanup();
        reject(err);
      };

      try {
        // Instantiate Worker Pool
        for (let i = 0; i < effectiveWorkerCount; i++) {
          const workerId = i + 1;
          const worker = this.createWorker(phase);
          this.workers.push(worker);
          this.workerBytes.set(workerId, 0);

          worker.onmessage = (event: MessageEvent<WorkerOutboundMessage>) => {
            if (!this.isRunning || resolved) return;

            const msg = event.data;
            if (msg.type === 'progress') {
              this.workerBytes.set(msg.workerId, msg.totalBytes);
            } else if (msg.type === 'complete') {
              this.workerBytes.set(msg.workerId, msg.totalBytes);
              this.workerCompleted.add(msg.workerId);

              if (msg.reason === 'quota') {
                this.quotaReached = true;
              }

              // If all workers completed, wrap up immediately
              if (this.workerCompleted.size >= this.workers.length) {
                finishSuccess();
              }
            } else if (msg.type === 'error') {
              finishError(new WorkerError(msg.workerId, msg.error));
            }
          };

          worker.onerror = (err) => {
            if (!this.isRunning || resolved) return;
            finishError(new WorkerError(workerId, err.message || 'Worker thread failed'));
          };

          // Initialize Worker
          worker.postMessage({
            type: 'init',
            workerId,
            nodeUrl: session.nodeUrl,
            token: session.token,
            maxBytes: workerBudget,
            durationMs: plannedDurationMs,
            chunkSize: ENGINE_CONFIG.DEFAULT_UPLOAD_CHUNK_SIZE,
          });
        }

        // Start measurement clock
        this.startTime = performance.now();
        this.lastSampleTime = this.startTime;
        this.lastTotalBytes = 0;

        // Emit initial sample at t=0
        this.recordSample(this.startTime);

        // Start all workers simultaneously
        for (const worker of this.workers) {
          worker.postMessage({ type: 'start' });
        }

        // Periodic telemetry sample loop (100ms)
        this.sampleTimer = (setInterval as unknown as (fn: () => void, ms: number) => number)(() => {
          if (!this.isRunning || resolved) return;

          const now = performance.now();
          const elapsed = now - this.startTime;

          this.recordSample(now);

          // Hard timeout safety check
          if (elapsed >= plannedDurationMs + 500) {
            finishSuccess();
          }
        }, ENGINE_CONFIG.SAMPLING_INTERVAL_MS);
      } catch (err) {
        finishError(err instanceof Error ? err : new Error(String(err)));
      }
    });
  }

  public abort(): void {
    if (!this.isRunning && !this.isAborted) {
      this.isAborted = true;
      return;
    }
    this.isAborted = true;
    this.isRunning = false;

    if (this.sampleTimer !== null) {
      clearInterval(this.sampleTimer);
      this.sampleTimer = null;
    }

    this.terminateAllWorkers();

    if (this.rejectPromise) {
      const rej = this.rejectPromise;
      this.rejectPromise = null;
      rej(new AbortedError());
    }
  }

  private getTotalBytes(): number {
    let sum = 0;
    for (const b of this.workerBytes.values()) {
      sum += b;
    }
    return sum;
  }

  private recordSample(now: number, isFinal = false): void {
    const elapsedMs = now - this.startTime;
    const totalBytes = this.getTotalBytes();

    const sampleDeltaMs = now - this.lastSampleTime;
    const sampleDeltaBytes = totalBytes - this.lastTotalBytes;

    const instantMbps = calculateMbps(sampleDeltaBytes, sampleDeltaMs);
    const averageMbps = calculateMbps(totalBytes, elapsedMs);

    const isWarmup = elapsedMs < (this.options.warmupDurationMs ?? ENGINE_CONFIG.DEFAULT_WARMUP_MS);

    const sample: ThroughputSample = {
      timestamp: now,
      bytesTransferred: totalBytes,
      elapsedMs: Math.round(elapsedMs),
      instantMbps,
      averageMbps,
      isWarmup,
    };

    this.samples.push(sample);
    this.lastSampleTime = now;
    this.lastTotalBytes = totalBytes;

    if (this.options.onProgress) {
      const smoothedCurrentMbps = calculateMovingAverage(this.samples, 3);
      const activeWorkers = this.workers.length - this.workerCompleted.size;

      this.options.onProgress({
        phase: isWarmup
          ? this.options.phase === 'download'
            ? 'download_warmup'
            : 'upload_warmup'
          : this.options.phase === 'download'
            ? 'download_sustained'
            : 'upload_sustained',
        currentMbps: isFinal ? averageMbps : smoothedCurrentMbps,
        averageMbps,
        bytesTransferred: totalBytes,
        elapsedMs: Math.round(elapsedMs),
        totalDurationMs:
          (this.options.warmupDurationMs ?? ENGINE_CONFIG.DEFAULT_WARMUP_MS) +
          (this.options.sustainedDurationMs ?? ENGINE_CONFIG.DEFAULT_SUSTAINED_MS),
        quotaReached: this.quotaReached,
        activeWorkers: Math.max(0, activeWorkers),
      });
    }
  }

  private terminateAllWorkers(): void {
    for (const worker of this.workers) {
      try {
        worker.postMessage({ type: 'stop' });
        worker.terminate();
      } catch {
        // Silently handle termination
      }
    }
    this.workers = [];
  }

  private createWorker(phase: 'download' | 'upload'): Worker {
    if (this.options.workerFactory) {
      return this.options.workerFactory(phase);
    }

    if (typeof Worker === 'undefined') {
      throw new Error(
        'Web Workers are not supported in this runtime environment. A modern browser is required.'
      );
    }

    if (phase === 'download') {
      return new Worker(
        new URL('./workers/download.worker.ts', import.meta.url),
        { type: 'module' }
      );
    } else {
      return new Worker(
        new URL('./workers/upload.worker.ts', import.meta.url),
        { type: 'module' }
      );
    }
  }
}
