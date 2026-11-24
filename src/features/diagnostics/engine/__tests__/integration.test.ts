/**
 * NetDetect Live Go Server Integration Test
 * Phase 2 Stage 2.2
 *
 * Verifies real socket communication between the TypeScript client engine
 * and the compiled netdetect-node Go daemon running locally.
 *
 * NOTE: Localhost throughput figures are for transport verification only
 * and are never claimed as real-world internet performance.
 */

import assert from 'node:assert';
import { execSync, spawn, type ChildProcess } from 'node:child_process';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { after, before, describe, it } from 'node:test';
import { checkNodeHealth, createSession } from '../client.ts';
import { calculateMbps } from '../calculations.ts';

const TEST_PORT = '8099';
const TEST_NODE_URL = `http://127.0.0.1:${TEST_PORT}`;

describe('Live Go Server Transport Integration', () => {
  let serverProcess: ChildProcess | null = null;

  before(async () => {
    const goBin = 'C:\\Program Files\\Go\\bin\\go.exe';
    const serverDir = existsSync(resolve(process.cwd(), 'server/netdetect-node'))
      ? resolve(process.cwd(), 'server/netdetect-node')
      : 'D:\\Projects\\NetDetect\\NetDetect\\server\\netdetect-node';
    const exePath = resolve(serverDir, 'server.exe');
    const env = {
      ...process.env,
      PORT: TEST_PORT,
      ALLOWED_ORIGINS: 'http://localhost:5173,http://localhost:3000,http://127.0.0.1:8099',
      HMAC_SECRET: '01234567890123456789012345678901',
      MAX_DOWNLOAD_BYTES: String(10 * 1024 * 1024), // 10 MB
      MAX_UPLOAD_BYTES: String(5 * 1024 * 1024),    // 5 MB
      MAX_DURATION_MS: '5000',
    };

    if (existsSync(exePath)) {
      serverProcess = spawn(exePath, [], {
        cwd: serverDir,
        env,
        stdio: ['ignore', 'pipe', 'pipe'],
      });
    } else {
      // Start local netdetect-node daemon
      serverProcess = spawn(goBin, ['run', './cmd/server'], {
        cwd: serverDir,
        env,
        stdio: ['ignore', 'pipe', 'pipe'],
      });
    }

    // Wait for server to become healthy (up to 20 seconds on Windows cold build)
    const startTime = Date.now();
    let isHealthy = false;

    while (Date.now() - startTime < 20000) {
      try {
        const res = await fetch(`${TEST_NODE_URL}/health`);
        if (res.ok) {
          isHealthy = true;
          break;
        }
      } catch {
        // Wait 150ms before next retry
        await new Promise((r) => setTimeout(r, 150));
      }
    }

    if (!isHealthy) {
      if (serverProcess) serverProcess.kill();
      throw new Error('Failed to start local netdetect-node integration server');
    }
  });

  after(() => {
    if (serverProcess && serverProcess.pid) {
      try {
        if (process.platform === 'win32') {
          execSync(`taskkill /pid ${serverProcess.pid} /T /F`, { stdio: 'ignore' });
        } else {
          serverProcess.kill('SIGKILL');
        }
      } catch {
        // Process may already have exited
      }
      serverProcess = null;
    }
  });

  it('probes real health endpoint on live Go daemon', async () => {
    const health = await checkNodeHealth(TEST_NODE_URL);
    assert.strictEqual(health.status, 'ok');
    assert.ok(health.timestamp > 0);
    assert.ok(health.rttMs >= 0);
  });

  it('obtains signed session token and executes real binary download stream', async () => {
    const session = await createSession(TEST_NODE_URL, 'standard');
    assert.ok(session.token.length > 32);
    assert.strictEqual(session.maxDownloadBytes, 10 * 1024 * 1024);

    // Request 512 KB slice
    const targetBytes = 512 * 1024;
    const start = performance.now();
    const res = await fetch(`${TEST_NODE_URL}/api/v1/down?size=${targetBytes}`, {
      headers: {
        'X-NetDetect-Token': session.token,
      },
    });

    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.headers.get('content-type'), 'application/octet-stream');
    assert.strictEqual(
      res.headers.get('cache-control'),
      'no-store, no-cache, must-revalidate, max-age=0'
    );

    const reader = res.body!.getReader();
    let bytesReceived = 0;

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value) {
        bytesReceived += value.byteLength;
      }
    }

    const elapsed = performance.now() - start;
    assert.strictEqual(bytesReceived, targetBytes);

    const mbps = calculateMbps(bytesReceived, elapsed);
    assert.ok(mbps > 0);
    // Verified real byte transport occurred
    assert.ok(bytesReceived > 0);
  });

  it('uploads real synthetic binary payload and verifies server-side byte accounting', async () => {
    const session = await createSession(TEST_NODE_URL, 'standard');
    const uploadBytes = 256 * 1024; // 256 KB
    const dummyPayload = new Uint8Array(uploadBytes);

    const start = performance.now();
    const res = await fetch(`${TEST_NODE_URL}/api/v1/up`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/octet-stream',
        'X-NetDetect-Token': session.token,
      },
      body: dummyPayload as unknown as BodyInit,
    });

    const elapsed = performance.now() - start;
    assert.strictEqual(res.status, 200);

    const data = (await res.json()) as { status: string; bytes_received: number };
    assert.strictEqual(data.status, 'ok');
    assert.strictEqual(data.bytes_received, uploadBytes);

    const mbps = calculateMbps(data.bytes_received, elapsed);
    assert.ok(mbps > 0);
  });

  it('verifies live server rejects download request with invalid token', async () => {
    const res = await fetch(`${TEST_NODE_URL}/api/v1/down?size=1024`, {
      headers: {
        'X-NetDetect-Token': 'fraudulent.tampered.signature',
      },
    });

    assert.strictEqual(res.status, 401);
  });
});
