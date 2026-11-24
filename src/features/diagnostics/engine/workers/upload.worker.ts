/**
 * NetDetect Upload Measurement Web Worker
 * Phase 2 Stage 2.2
 */

import type { WorkerInboundMessage, WorkerOutboundMessage } from '../types.ts';

let workerId = 0;
let nodeUrl = '';
let token = '';
let maxBytes = 50 * 1024 * 1024;
let durationMs = 10000;
let chunkSize = 64 * 1024; // 64 KB default chunk slice
let abortController: AbortController | null = null;
let isRunning = false;

// Pre-allocate a single static synthetic buffer filled with high-entropy bytes
// to prevent compression distortion while avoiding any real user disk files.
let syntheticBuffer: Uint8Array | null = null;

function getSyntheticChunk(size: number): Uint8Array {
  if (!syntheticBuffer || syntheticBuffer.byteLength !== size) {
    syntheticBuffer = new Uint8Array(size);
    // Fill with pseudo-random high entropy bytes
    for (let i = 0; i < size; i++) {
      syntheticBuffer[i] = (Math.random() * 256) | 0;
    }
  }
  return syntheticBuffer;
}

function postMsg(msg: WorkerOutboundMessage): void {
  self.postMessage(msg);
}

self.onmessage = async (event: MessageEvent<WorkerInboundMessage>) => {
  const msg = event.data;

  switch (msg.type) {
    case 'init':
      workerId = msg.workerId;
      nodeUrl = msg.nodeUrl.replace(/\/+$/, '');
      token = msg.token;
      maxBytes = msg.maxBytes;
      durationMs = msg.durationMs;
      chunkSize = msg.chunkSize || 64 * 1024;
      break;

    case 'start':
      if (isRunning) return;
      isRunning = true;
      abortController = new AbortController();
      await executeUpload();
      break;

    case 'stop':
      if (abortController) {
        abortController.abort();
        abortController = null;
      }
      isRunning = false;
      break;
  }
};

/**
 * Executes uplink throughput measurement using pipelined chunk POST requests.
 * This guarantees universal compatibility across Chrome, Firefox, Safari, and Mobile browsers
 * without requiring the Chromium-specific 'duplex: half' ReadableStream request body feature.
 */
async function executeUpload(): Promise<void> {
  const startTime = performance.now();
  let totalBytesAccepted = 0;
  let lastReportTime = startTime;
  let accumulatedDelta = 0;

  // Scale chunk size dynamically up to 512 KB to avoid excessive HTTP overhead on high-speed pipes
  const effectiveChunkSize = Math.min(Math.max(chunkSize, 64 * 1024), 512 * 1024);
  const payloadChunk = getSyntheticChunk(effectiveChunkSize);

  try {
    const uploadUrl = `${nodeUrl}/api/v1/up`;

    while (isRunning) {
      const now = performance.now();
      const elapsed = now - startTime;

      if (elapsed >= durationMs) {
        postMsg({
          type: 'complete',
          workerId,
          totalBytes: totalBytesAccepted,
          durationMs: elapsed,
          reason: 'timeout',
        });
        isRunning = false;
        return;
      }

      const remainingBytes = maxBytes - totalBytesAccepted;
      if (remainingBytes <= 0) {
        postMsg({
          type: 'complete',
          workerId,
          totalBytes: totalBytesAccepted,
          durationMs: elapsed,
          reason: 'quota',
        });
        isRunning = false;
        return;
      }

      // Slice payload if near the quota boundary
      const bytesToSend = Math.min(effectiveChunkSize, remainingBytes);
      const dataToSend =
        bytesToSend === effectiveChunkSize
          ? payloadChunk
          : payloadChunk.subarray(0, bytesToSend);

      const chunkStartTime = performance.now();
      const res = await fetch(uploadUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/octet-stream',
          'X-NetDetect-Token': token,
        },
        body: dataToSend as unknown as BodyInit,
        signal: abortController?.signal,
      });

      if (!res.ok) {
        if (res.status === 413) {
          // Payload too large or quota reached on server
          postMsg({
            type: 'complete',
            workerId,
            totalBytes: totalBytesAccepted,
            durationMs: performance.now() - startTime,
            reason: 'quota',
          });
          isRunning = false;
          return;
        }

        postMsg({
          type: 'error',
          workerId,
          error: `Upload server returned HTTP ${res.status}: ${res.statusText}`,
        });
        isRunning = false;
        return;
      }

      const resJson = (await res.json()) as { bytes_received?: number };
      const confirmedBytes = resJson.bytes_received ?? bytesToSend;

      totalBytesAccepted += confirmedBytes;
      accumulatedDelta += confirmedBytes;

      const reportNow = performance.now();
      if (reportNow - lastReportTime >= 50 || accumulatedDelta >= 256 * 1024) {
        postMsg({
          type: 'progress',
          workerId,
          bytesDelta: accumulatedDelta,
          totalBytes: totalBytesAccepted,
          timestamp: reportNow,
        });
        accumulatedDelta = 0;
        lastReportTime = reportNow;
      }

      // If a single chunk took longer than 2 seconds, don't overwhelm slow uplinks
      const chunkDuration = performance.now() - chunkStartTime;
      if (chunkDuration > 2000 && remainingBytes > effectiveChunkSize) {
        // Let event loop breathe
        await new Promise((resolve) => setTimeout(resolve, 10));
      }
    }

    if (accumulatedDelta > 0) {
      postMsg({
        type: 'progress',
        workerId,
        bytesDelta: accumulatedDelta,
        totalBytes: totalBytesAccepted,
        timestamp: performance.now(),
      });
    }

    const totalElapsed = performance.now() - startTime;
    postMsg({
      type: 'complete',
      workerId,
      totalBytes: totalBytesAccepted,
      durationMs: totalElapsed,
      reason: 'normal',
    });
  } catch (err: unknown) {
    if (abortController?.signal.aborted) {
      postMsg({
        type: 'complete',
        workerId,
        totalBytes: totalBytesAccepted,
        durationMs: performance.now() - startTime,
        reason: 'stopped',
      });
    } else {
      postMsg({
        type: 'error',
        workerId,
        error: err instanceof Error ? err.message : String(err),
      });
    }
  } finally {
    isRunning = false;
    abortController = null;
  }
}
