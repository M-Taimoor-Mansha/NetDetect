/**
 * NetDetect Router Configuration Parser Dedicated Web Worker
 * Phase 3 Stage 3.3 Checkpoint 2
 *
 * Runs isolated in a background thread to prevent heavy string processing
 * from locking the React UI. Strictly enforces zero network requests,
 * bounded parsing, and immediate credential discard before message return.
 */

import type {
  ConfigParserInboundMessage,
  ConfigParserOutboundMessage,
} from '../types/parser.ts';
import { parseRouterConfig } from './unifiedParser.ts';

function postWorkerMessage(msg: ConfigParserOutboundMessage): void {
  self.postMessage(msg);
}

self.onmessage = (event: MessageEvent<ConfigParserInboundMessage>) => {
  const msg = event.data;

  if (!msg || typeof msg !== 'object') {
    postWorkerMessage({
      type: 'PARSE_FAILURE',
      requestId: 'unknown',
      error: {
        code: 'INVALID_WORKER_MESSAGE',
        message: 'Received invalid message format in parser worker.',
      },
    });
    return;
  }

  if (msg.type === 'CANCEL') {
    postWorkerMessage({
      type: 'CANCELLED',
      requestId: msg.requestId,
    });
    return;
  }

  if (msg.type === 'PARSE') {
    try {
      const result = parseRouterConfig(msg.content, msg.format, msg.fileName);
      postWorkerMessage({
        type: 'PARSE_SUCCESS',
        requestId: msg.requestId,
        result,
      });
    } catch {
      // Security: Never expose raw file fragments or internal stack traces in error messages!
      postWorkerMessage({
        type: 'PARSE_FAILURE',
        requestId: msg.requestId,
        error: {
          code: 'UNEXPECTED_PARSE_ERROR',
          message: 'An unexpected error occurred during client-side configuration parsing.',
        },
      });
    }
  }
};

