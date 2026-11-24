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

/**
 * Resolves the active measurement server URL without hardcoding localhost into production.
 * Evaluates environment variables first, falling back to local development node.
 */
export function getNodeUrl(): string {
  if (
    typeof import.meta !== 'undefined' &&
    import.meta.env &&
    import.meta.env.VITE_NETDETECT_NODE_URL
  ) {
    return String(import.meta.env.VITE_NETDETECT_NODE_URL).replace(/\/+$/, '');
  }
  return ENGINE_CONFIG.DEFAULT_LOCAL_NODE_URL;
}
