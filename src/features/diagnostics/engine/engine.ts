/**
 * NetDetect Global Diagnostics Engine
 * Phase 2 Stage 2.2 - Primary High-Level Orchestrator
 */

import { checkNodeHealth, createSession } from './client.ts';
import { getNodeUrl } from './config.ts';
import { WorkerCoordinator } from './coordinator.ts';
import type { CoordinatorOptions } from './coordinator.ts';
import { AbortedError, EngineError } from './errors.ts';
import type {
  DiagnosticsOptions,
  DiagnosticsRunResult,
  EnginePhase,
  EngineProgressEvent,
  MeasurementResult,
  NodeHealthInfo,
  SessionConfig,
} from './types.ts';

export class NetDetectEngine {
  private activeCoordinator: WorkerCoordinator | null = null;
  private currentAbortController: AbortController | null = null;
  private isBusy = false;
  private currentPhase: EnginePhase = 'idle';

  private readonly defaultNodeUrl: string;
  private readonly workerFactory?: (type: 'download' | 'upload') => Worker;

  constructor(
    defaultNodeUrl?: string,
    workerFactory?: (type: 'download' | 'upload') => Worker
  ) {
    this.defaultNodeUrl = defaultNodeUrl ?? getNodeUrl() ?? '';
    this.workerFactory = workerFactory;
  }

  public getPhase(): EnginePhase {
    return this.currentPhase;
  }

  public isRunning(): boolean {
    return this.isBusy;
  }

  /**
   * Probes node health and baseline HTTP Round-Trip Time.
   */
  public async probeNode(
    nodeUrl = this.defaultNodeUrl,
    signal?: AbortSignal
  ): Promise<NodeHealthInfo> {
    return checkNodeHealth(nodeUrl, signal);
  }

  /**
   * Executes a standalone download measurement run.
   */
  public async runDownload(
    nodeUrl = this.defaultNodeUrl,
    options: DiagnosticsOptions = {}
  ): Promise<MeasurementResult> {
    this.assertNotBusy();
    this.isBusy = true;
    this.currentPhase = 'session_init';
    this.setupAbortController(options.signal);

    try {
      this.notifyProgress(options, 'session_init', 0);
      const session = await createSession(
        nodeUrl,
        options.tier,
        this.currentAbortController?.signal
      );

      this.currentPhase = 'download_warmup';
      return await this.executePhase('download', session, options);
    } finally {
      this.cleanup();
    }
  }

  /**
   * Executes a standalone upload measurement run.
   */
  public async runUpload(
    nodeUrl = this.defaultNodeUrl,
    options: DiagnosticsOptions = {}
  ): Promise<MeasurementResult> {
    this.assertNotBusy();
    this.isBusy = true;
    this.currentPhase = 'session_init';
    this.setupAbortController(options.signal);

    try {
      this.notifyProgress(options, 'session_init', 0);
      const session = await createSession(
        nodeUrl,
        options.tier,
        this.currentAbortController?.signal
      );

      this.currentPhase = 'upload_warmup';
      return await this.executePhase('upload', session, options);
    } finally {
      this.cleanup();
    }
  }

  /**
   * Executes a full diagnostic sequence:
   * 1. Discovery & Node Health (HTTP RTT)
   * 2. Session Initialization
   * 3. Download Measurement (Warmup + Sustained)
   * 4. Upload Measurement (Warmup + Sustained)
   */
  public async runFullDiagnostic(
    nodeUrl = this.defaultNodeUrl,
    options: DiagnosticsOptions = {}
  ): Promise<DiagnosticsRunResult> {
    this.assertNotBusy();
    this.isBusy = true;
    this.setupAbortController(options.signal);

    const timestamp = Date.now();

    try {
      // 1. Health & RTT Probe
      this.currentPhase = 'discovering';
      this.notifyProgress(options, 'discovering', 0);
      const health = await this.probeNode(nodeUrl, this.currentAbortController?.signal);

      // 2. Session Token Acquisition
      this.currentPhase = 'session_init';
      this.notifyProgress(options, 'session_init', 0);
      const session = await createSession(
        nodeUrl,
        options.tier,
        this.currentAbortController?.signal
      );

      // 3. Download Measurement
      this.currentPhase = 'download_warmup';
      const downloadResult = await this.executePhase('download', session, options);

      // 4. Upload Measurement
      this.currentPhase = 'upload_warmup';
      const uploadResult = await this.executePhase('upload', session, options);

      this.currentPhase = 'complete';
      this.notifyProgress(options, 'complete', 0);

      return {
        nodeUrl,
        download: downloadResult,
        upload: uploadResult,
        latencyRttMs: health.rttMs,
        timestamp,
      };
    } catch (err) {
      if (this.currentAbortController?.signal.aborted) {
        this.currentPhase = 'aborted';
        throw new AbortedError();
      }
      this.currentPhase = 'error';
      throw err;
    } finally {
      this.cleanup();
    }
  }

  /**
   * Executes a download measurement using a pre-created SessionConfig.
   * Use this when the caller has already negotiated a session token and wants
   * to control the session lifecycle independently (e.g. for a multi-phase UI).
   */
  public async runDownloadWithSession(
    session: SessionConfig,
    options: Omit<DiagnosticsOptions, 'tier'> = {}
  ): Promise<MeasurementResult> {
    this.assertNotBusy();
    this.isBusy = true;
    this.currentPhase = 'download_warmup';
    this.setupAbortController(options.signal);

    try {
      this.notifyProgress(options, 'download_warmup', 0);
      return await this.executePhase('download', session, options);
    } finally {
      this.cleanup();
    }
  }

  /**
   * Executes an upload measurement using a pre-created SessionConfig.
   * Use this when the caller has already negotiated a session token and wants
   * to control the session lifecycle independently (e.g. for a multi-phase UI).
   */
  public async runUploadWithSession(
    session: SessionConfig,
    options: Omit<DiagnosticsOptions, 'tier'> = {}
  ): Promise<MeasurementResult> {
    this.assertNotBusy();
    this.isBusy = true;
    this.currentPhase = 'upload_warmup';
    this.setupAbortController(options.signal);

    try {
      this.notifyProgress(options, 'upload_warmup', 0);
      return await this.executePhase('upload', session, options);
    } finally {
      this.cleanup();
    }
  }

  /**
   * Immediately halts active measurements, terminates workers, and releases resources.
   */
  public abort(): void {
    if (!this.isBusy) return;

    if (this.currentAbortController) {
      this.currentAbortController.abort();
    }

    if (this.activeCoordinator) {
      this.activeCoordinator.abort();
      this.activeCoordinator = null;
    }

    this.currentPhase = 'aborted';
    this.isBusy = false;
  }

  private async executePhase(
    phase: 'download' | 'upload',
    session: SessionConfig,
    options: DiagnosticsOptions
  ): Promise<MeasurementResult> {
    const coordinatorOpts: CoordinatorOptions = {
      phase,
      session,
      workerCount: options.workerCount,
      warmupDurationMs: options.warmupDurationMs,
      sustainedDurationMs: options.sustainedDurationMs,
      signal: this.currentAbortController?.signal,
      workerFactory: this.workerFactory,
      onProgress: (prog: EngineProgressEvent) => {
        this.currentPhase = prog.phase;
        if (options.onProgress) {
          options.onProgress(prog);
        }
      },
    };

    this.activeCoordinator = new WorkerCoordinator(coordinatorOpts);
    const result = await this.activeCoordinator.run();
    this.activeCoordinator = null;
    return result;
  }

  private setupAbortController(externalSignal?: AbortSignal): void {
    this.currentAbortController = new AbortController();

    if (externalSignal) {
      if (externalSignal.aborted) {
        this.abort();
        throw new AbortedError();
      }
      externalSignal.addEventListener(
        'abort',
        () => {
          this.abort();
        },
        { once: true }
      );
    }
  }

  private assertNotBusy(): void {
    if (this.isBusy) {
      throw new EngineError(
        'Another diagnostic measurement is already actively running in this browser tab.',
        'CONCURRENT_RUN_DISALLOWED'
      );
    }
  }

  private notifyProgress(
    options: DiagnosticsOptions,
    phase: EnginePhase,
    currentMbps: number
  ): void {
    if (options.onProgress) {
      options.onProgress({
        phase,
        currentMbps,
        averageMbps: currentMbps,
        bytesTransferred: 0,
        elapsedMs: 0,
        totalDurationMs: 0,
        quotaReached: false,
        activeWorkers: 0,
      });
    }
  }

  private cleanup(): void {
    this.isBusy = false;
    this.activeCoordinator = null;
    this.currentAbortController = null;
  }
}
