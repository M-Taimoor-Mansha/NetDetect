/**
 * NetDetect Router Configuration Parser Service
 * Phase 3 Stage 3.3 Checkpoint 2
 *
 * Orchestrates file size pre-checks, unique request ID correlation,
 * Web Worker lifecycle management, cancellation, and safe fallbacks.
 */

import {
  CONFIG_PARSER_LIMITS,
  type SupportedConfigFormat,
  type SanitizedConfigResult,
  type ConfigParserInboundMessage,
  type ConfigParserOutboundMessage,
} from '../types/parser.ts';
import { parseRouterConfig } from './unifiedParser.ts';

export interface ParseOptions {
  format?: SupportedConfigFormat;
  fileName?: string;
  timeoutMs?: number;
}

export class ConfigParserService {
  private activeWorker: Worker | null = null;
  private currentRequestId: string | null = null;
  private timeoutTimer: ReturnType<typeof setTimeout> | null = null;
  private activeReject: ((err: Error) => void) | null = null;

  /**
   * Parses a router configuration text or File with strict client-side validation.
   */
  public async parse(
    content: string,
    options: ParseOptions = {}
  ): Promise<SanitizedConfigResult> {
    const {
      format = 'auto-detect',
      fileName,
      timeoutMs = CONFIG_PARSER_LIMITS.PARSER_TIMEOUT_MS,
    } = options;

    // 1. Main-thread size boundary check: Hard cap of 256 KB
    const byteLength = new TextEncoder().encode(content).length;
    if (byteLength > CONFIG_PARSER_LIMITS.MAX_FILE_SIZE_BYTES) {
      return {
        format: 'openwrt-uci',
        parserVersion: '1.0.0',
        success: false,
        summary: {
          detectedInterfacesCount: 0,
          detectedWirelessCount: 0,
          detectedDhcpLeasesCount: 0,
          redactedSecretsCount: 0,
          sqmDetected: false,
          wanType: null,
        },
        interfaces: [],
        wireless: [],
        sqm: null,
        dhcpLeases: [],
        warnings: [
          {
            code: 'FILE_SIZE_LIMIT_EXCEEDED',
            message: `Uploaded file size (${(byteLength / 1024).toFixed(1)} KB) exceeds the maximum supported 256 KB safety limit.`,
          },
        ],
        parsedAt: new Date().toISOString(),
      };
    }

    // 2. Environment check: If Web Worker is unavailable (e.g. Node.js unit tests), run direct safe parser
    if (typeof Worker === 'undefined') {
      return parseRouterConfig(content, format, fileName);
    }

    // 3. Web Worker execution with unique requestId
    this.cancel(); // Terminate any prior in-flight parsing operation

    const requestId = `req_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
    this.currentRequestId = requestId;

    return new Promise<SanitizedConfigResult>((resolve, reject) => {
      this.activeReject = reject;
      try {
        const worker = new Worker(
          new URL('./routerConfigParser.worker.ts', import.meta.url),
          { type: 'module' }
        );
        this.activeWorker = worker;

        this.timeoutTimer = setTimeout(() => {
          this.cleanup();
          reject(new Error('Configuration parsing timed out.'));
        }, timeoutMs);

        worker.onmessage = (event: MessageEvent<ConfigParserOutboundMessage>) => {
          const data = event.data;
          if (!data || data.requestId !== requestId) return;

          this.activeReject = null;
          this.cleanup();

          if (data.type === 'PARSE_SUCCESS' && data.result) {
            resolve(data.result);
          } else if (data.type === 'PARSE_FAILURE' && data.error) {
            reject(new Error(data.error.message));
          } else if (data.type === 'CANCELLED') {
            reject(new Error('Parsing was cancelled.'));
          } else {
            reject(new Error('Unknown worker response.'));
          }
        };

        worker.onerror = () => {
          this.cleanup();
          reject(new Error('Web Worker failed to process configuration file.'));
        };

        const msg: ConfigParserInboundMessage = {
          type: 'PARSE',
          requestId,
          content,
          format,
          fileName,
        };

        worker.postMessage(msg);
      } catch (err) {
        this.cleanup();
        reject(err instanceof Error ? err : new Error('Failed to initialize parser worker.'));
      }
    });
  }

  /**
   * Cancels in-flight parsing operation and terminates the Web Worker.
   */
  public cancel(): void {
    const pendingReject = this.activeReject;
    this.activeReject = null;
    if (this.activeWorker) {
      if (this.currentRequestId) {
        try {
          const cancelMsg: ConfigParserInboundMessage = {
            type: 'CANCEL',
            requestId: this.currentRequestId,
          };
          this.activeWorker.postMessage(cancelMsg);
        } catch {
          // Ignore send errors during termination
        }
      }
      this.activeWorker.terminate();
      this.activeWorker = null;
    }
    this.cleanup();
    if (pendingReject) {
      pendingReject(new Error('Parsing was cancelled.'));
    }
  }

  private cleanup(): void {
    this.activeReject = null;
    if (this.timeoutTimer) {
      clearTimeout(this.timeoutTimer);
      this.timeoutTimer = null;
    }
    if (this.activeWorker) {
      this.activeWorker.terminate();
      this.activeWorker = null;
    }
    this.currentRequestId = null;
  }
}

// Default export singleton instance
export const configParserService = new ConfigParserService();

