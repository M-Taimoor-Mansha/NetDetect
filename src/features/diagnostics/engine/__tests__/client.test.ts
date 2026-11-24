/**
 * NetDetect Node API Client Test Suite
 */

import assert from 'node:assert';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { checkNodeHealth, createSession } from '../client.ts';
import { RateLimitError, ServerCapacityError, SessionInitError } from '../errors.ts';

describe('Node API Client', () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    // Reset fetch before each test
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it('probes node health and measures HTTP RTT accurately', async () => {
    globalThis.fetch = async (input: RequestInfo | URL) => {
      const urlStr = String(input);
      if (urlStr.endsWith('/health')) {
        return new Response(JSON.stringify({ status: 'ok', timestamp: 1731000000 }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      return new Response('Not Found', { status: 404 });
    };

    const health = await checkNodeHealth('http://localhost:8080');
    assert.strictEqual(health.status, 'ok');
    assert.strictEqual(health.timestamp, 1731000000 * 1000);
    assert.ok(health.rttMs >= 0);
  });

  it('handles unreachable node in health check gracefully without unhandled exceptions', async () => {
    globalThis.fetch = async () => {
      throw new Error('Connection refused');
    };

    const health = await checkNodeHealth('http://unreachable.example');
    assert.strictEqual(health.status, 'unreachable');
    assert.strictEqual(health.rttMs, -1);
  });

  it('creates authenticated measurement session successfully', async () => {
    globalThis.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
      const urlStr = String(input);
      if (urlStr.endsWith('/api/v1/session') && init?.method === 'POST') {
        return new Response(
          JSON.stringify({
            token: 'valid.token.signature',
            expires_in: 60,
            max_download_bytes: 104857600,
            max_upload_bytes: 52428800,
            max_duration_ms: 10000,
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      return new Response('Not Found', { status: 404 });
    };

    const session = await createSession('http://localhost:8080', 'standard');
    assert.strictEqual(session.token, 'valid.token.signature');
    assert.strictEqual(session.expiresInSeconds, 60);
    assert.strictEqual(session.maxDownloadBytes, 104857600);
    assert.strictEqual(session.maxUploadBytes, 52428800);
    assert.strictEqual(session.maxDurationMs, 10000);
  });

  it('translates HTTP 429 into RateLimitError with Retry-After header', async () => {
    globalThis.fetch = async () => {
      return new Response(JSON.stringify({ error: 'Rate limit exceeded' }), {
        status: 429,
        headers: { 'Retry-After': '45', 'Content-Type': 'application/json' },
      });
    };

    await assert.rejects(
      async () => {
        await createSession('http://localhost:8080');
      },
      (err: unknown) => {
        assert.ok(err instanceof RateLimitError);
        assert.strictEqual((err as RateLimitError).retryAfterSeconds, 45);
        assert.strictEqual(err.code, 'RATE_LIMITED');
        return true;
      }
    );
  });

  it('translates HTTP 503 into ServerCapacityError', async () => {
    globalThis.fetch = async () => {
      return new Response(JSON.stringify({ error: 'Capacity reached' }), {
        status: 503,
        headers: { 'Retry-After': '10', 'Content-Type': 'application/json' },
      });
    };

    await assert.rejects(
      async () => {
        await createSession('http://localhost:8080');
      },
      (err: unknown) => {
        assert.ok(err instanceof ServerCapacityError);
        assert.strictEqual(err.code, 'SERVER_CAPACITY_EXCEEDED');
        return true;
      }
    );
  });

  it('rejects malformed response missing token', async () => {
    globalThis.fetch = async () => {
      return new Response(JSON.stringify({ status: 'ok' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    };

    await assert.rejects(
      async () => {
        await createSession('http://localhost:8080');
      },
      (err: unknown) => {
        assert.ok(err instanceof SessionInitError);
        assert.strictEqual(err.code, 'SESSION_INIT_FAILED');
        return true;
      }
    );
  });
});

