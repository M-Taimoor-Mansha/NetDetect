/**
 * NetDetect Node API Client
 * Interacts with Stage 2.1 netdetect-node endpoints
 */

import {
  RateLimitError,
  ServerCapacityError,
  SessionInitError,
  EngineError,
} from './errors.ts';
import type { NodeHealthInfo, SessionConfig, SpeedTier } from './types.ts';

const DEFAULT_REQUEST_TIMEOUT_MS = 10_000;

async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  signal?: AbortSignal,
  timeoutMs = DEFAULT_REQUEST_TIMEOUT_MS
): Promise<Response> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
  const onCallerAbort = () => controller.abort();
  if (signal) {
    if (signal.aborted) {
      clearTimeout(timeoutId);
      controller.abort();
    } else {
      signal.addEventListener('abort', onCallerAbort, { once: true });
    }
  }
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timeoutId);
    signal?.removeEventListener('abort', onCallerAbort);
  }
}

/**
 * Checks node availability and measures application-layer HTTP Round-Trip Time (RTT).
 * Note: Accurately reported as Origin HTTP RTT, never misrepresented as ICMP ping.
 */
export async function checkNodeHealth(
  nodeUrl: string,
  signal?: AbortSignal
): Promise<NodeHealthInfo> {
  const cleanUrl = nodeUrl.replace(/\/+$/, '');
  const start = performance.now();

  try {
    const res = await fetchWithTimeout(
      `${cleanUrl}/health`,
      {
        method: 'GET',
        headers: {
          Accept: 'application/json',
        },
      },
      signal
    );

    const elapsed = performance.now() - start;

    if (!res.ok) {
      return {
        status: 'degraded',
        timestamp: Date.now(),
        rttMs: Math.round(elapsed),
      };
    }

    const data = (await res.json()) as { status: string; timestamp: number };

    return {
      status: data.status === 'ok' ? 'ok' : 'degraded',
      timestamp: data.timestamp * 1000,
      rttMs: Math.round(elapsed),
    };
  } catch (err: unknown) {
    if (signal?.aborted) {
      throw err;
    }
    return {
      status: 'unreachable',
      timestamp: Date.now(),
      rttMs: -1,
    };
  }
}

/**
 * Requests an authenticated, short-lived diagnostic session from the measurement node.
 */
export async function createSession(
  nodeUrl: string,
  tier: SpeedTier = 'standard',
  signal?: AbortSignal
): Promise<SessionConfig> {
  const cleanUrl = nodeUrl.replace(/\/+$/, '');

  try {
    const res = await fetchWithTimeout(
      `${cleanUrl}/api/v1/session`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({ tier }),
      },
      signal
    );

    if (res.status === 429) {
      const retryHeader = res.headers.get('Retry-After');
      const retrySec = retryHeader ? parseInt(retryHeader, 10) : 60;
      throw new RateLimitError(isNaN(retrySec) ? 60 : retrySec);
    }

    if (res.status === 503) {
      const retryHeader = res.headers.get('Retry-After');
      const retrySec = retryHeader ? parseInt(retryHeader, 10) : 10;
      throw new ServerCapacityError(isNaN(retrySec) ? 10 : retrySec);
    }

    if (!res.ok) {
      throw new SessionInitError(
        `Failed to negotiate session token (HTTP ${res.status}): ${res.statusText}`,
        res.status
      );
    }

    const data = (await res.json()) as {
      token: string;
      expires_in: number;
      max_download_bytes: number;
      max_upload_bytes: number;
      max_duration_ms: number;
    };

    if (!data.token || typeof data.token !== 'string') {
      throw new SessionInitError('Malformed response: missing session token from node');
    }

    return {
      nodeUrl: cleanUrl,
      token: data.token,
      maxDownloadBytes: data.max_download_bytes,
      maxUploadBytes: data.max_upload_bytes,
      maxDurationMs: data.max_duration_ms,
      expiresInSeconds: data.expires_in,
    };
  } catch (err: unknown) {
    if (err instanceof EngineError) {
      throw err;
    }
    if (signal?.aborted) {
      throw err;
    }
    throw new SessionInitError(
      `Network error connecting to measurement node at ${cleanUrl}: ${err instanceof Error ? err.message : String(err)}`
    );
  }
}
