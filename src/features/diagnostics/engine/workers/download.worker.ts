/**
 * NetDetect Download Measurement Web Worker
 * Phase 2 Stage 2.2
 */

import type { WorkerInboundMessage, WorkerOutboundMessage } from '../types.ts';

let workerId = 0;
let nodeUrl = '';
let token = '';
let maxBytes = 100 * 1024 * 1024;
let durationMs = 10000;
let abortController: AbortController | null = null;
let isRunning = false;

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
      break;

    case 'start':
      if (isRunning) return;
      isRunning = true;
      abortController = new AbortController();
      await executeDownload();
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

async function executeDownload(): Promise<void> {
  const startTime = performance.now();
  let totalBytes = 0;
  let lastReportTime = startTime;
  let accumulatedDelta = 0;

  try {
    const downloadUrl = `${nodeUrl}/api/v1/down?size=${maxBytes}`;
    const response = await fetch(downloadUrl, {
      method: 'GET',
      headers: {
        'X-NetDetect-Token': token,
        Accept: 'application/octet-stream',
      },
      signal: abortController?.signal,
    });

    if (!response.ok) {
      postMsg({
        type: 'error',
        workerId,
        error: `Server responded with HTTP ${response.status}: ${response.statusText}`,
      });
      isRunning = false;
      return;
    }

    if (!response.body) {
      postMsg({
        type: 'error',
        workerId,
        error: 'Response body is null: browser streaming not supported',
      });
      isRunning = false;
      return;
    }

    const reader = response.body.getReader();

    while (isRunning) {
      const now = performance.now();
      const elapsed = now - startTime;

      if (elapsed >= durationMs) {
        await reader.cancel('Duration limit reached');
        postMsg({
          type: 'complete',
          workerId,
          totalBytes,
          durationMs: elapsed,
          reason: 'timeout',
        });
        isRunning = false;
        return;
      }

      if (totalBytes >= maxBytes) {
        await reader.cancel('Quota reached');
        postMsg({
          type: 'complete',
          workerId,
          totalBytes,
          durationMs: elapsed,
          reason: 'quota',
        });
        isRunning = false;
        return;
      }

      const { done, value } = await reader.read();

      if (done) {
        break;
      }

      if (value) {
        const chunkLen = value.byteLength;
        totalBytes += chunkLen;
        accumulatedDelta += chunkLen;

        // Throttle progress emissions to prevent postMessage event loop congestion
        if (now - lastReportTime >= 50 || accumulatedDelta >= 256 * 1024) {
          postMsg({
            type: 'progress',
            workerId,
            bytesDelta: accumulatedDelta,
            totalBytes,
            timestamp: now,
          });
          accumulatedDelta = 0;
          lastReportTime = now;
        }
      }
    }

    // Flush any remaining un-reported bytes
    if (accumulatedDelta > 0) {
      postMsg({
        type: 'progress',
        workerId,
        bytesDelta: accumulatedDelta,
        totalBytes,
        timestamp: performance.now(),
      });
    }

    const totalElapsed = performance.now() - startTime;
    postMsg({
      type: 'complete',
      workerId,
      totalBytes,
      durationMs: totalElapsed,
      reason: 'normal',
    });
  } catch (err: unknown) {
    if (abortController?.signal.aborted) {
      postMsg({
        type: 'complete',
        workerId,
        totalBytes,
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
