/**
 * NetDetect Engine Configuration & Tuning Constants
 * Phase 2 Stage 2.4
 */

export const ENGINE_CONFIG = {
  // Worker Pool Tuning
  DEFAULT_WORKER_COUNT: 4,
  MIN_WORKER_COUNT: 1,
  MAX_WORKER_COUNT: 8,

  // Duration Tuning (in milliseconds)
  DEFAULT_WARMUP_MS: 2000,     // 2.0s discarded TCP slow-start ramp
  DEFAULT_SUSTAINED_MS: 5000,  // 5.0s sustained measurement window
  TOTAL_TEST_DURATION_MS: 7000, // 7.0s total test duration

  // Telemetry & Sampling
  SAMPLING_INTERVAL_MS: 100,   // Sample collection frequency (10 Hz)
  PROGRESS_THROTTLE_MS: 100,   // Throttled UI event dispatch rate

  // Buffer & Payload Tuning
  DEFAULT_UPLOAD_CHUNK_SIZE: 64 * 1024, // 64 KB per upload slice
  MAX_UPLOAD_CHUNK_SIZE: 1024 * 1024,   // 1 MB max slice for pipelined fallback

  // Unit Conversions
  DECIMAL_MBPS_FACTOR: 1_000_000, // 1 Mbps = 1,000,000 bits/sec (Telecom standard)

  // Default Node URL for local development
  DEFAULT_LOCAL_NODE_URL: 'http://localhost:8080',
} as const;

export interface NodeConfigEnv {
  VITE_NETDETECT_NODE_URL?: string;
  DEV?: boolean;
}

/**
 * Returns the configured measurement node URL, or null when no explicit
 * VITE_NETDETECT_NODE_URL is set and we are running in a production build.
 *
 * - Development (import.meta.env.DEV): falls back to localhost:8080 so local
 *   dev workflow keeps working without configuration.
 * - Production / preview: returns null when the env var is absent, letting the
 *   UI show an honest "No measurement node configured" state instead of
 *   silently attempting to connect to localhost:8080.
 */
export function getNodeUrl(envOverride?: NodeConfigEnv): string | null {
  const env =
    envOverride !== undefined
      ? envOverride
      : typeof import.meta !== 'undefined'
      ? (import.meta.env as NodeConfigEnv | undefined)
      : undefined;
  if (env?.VITE_NETDETECT_NODE_URL) {
    const raw = String(env.VITE_NETDETECT_NODE_URL).trim().replace(/\/+$/, '');
    try {
      const parsed = new URL(raw);
      if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
        return parsed.origin + parsed.pathname.replace(/\/+$/, '');
      }
    } catch {
      // Invalid URL configured; treat as unconfigured rather than throwing at render time
    }
    return null;
  }
  // Allow localhost fallback in Vite dev mode or non-Vite Node.js test environments
  if (!env || env.DEV) {
    return ENGINE_CONFIG.DEFAULT_LOCAL_NODE_URL;
  }
  return null;
}

/**
 * Returns true when no measurement node is explicitly configured for this build.
 */
export function isNodeUnconfigured(envOverride?: NodeConfigEnv): boolean {
  return getNodeUrl(envOverride) === null;
}
