/**
 * NetDetect WebRTC HTTP Signaling Client
 * Phase 2 Stage 2.3
 */

export interface SignalingOfferPayload {
  type: 'offer';
  sdp: string;
}

export interface SignalingAnswerPayload {
  type: 'answer';
  sdp: string;
}

const SIGNALING_TIMEOUT_MS = 10_000;

/**
 * Exchanges SDP offer with the NetDetect server node and returns the complete answer SDP.
 */
export async function exchangeOfferAnswer(
  nodeUrl: string,
  token: string,
  offerSDP: string,
  signal?: AbortSignal
): Promise<string> {
  const url = `${nodeUrl.replace(/\/+$/, '')}/api/v1/webrtc/offer`;

  const payload: SignalingOfferPayload = {
    type: 'offer',
    sdp: offerSDP,
  };

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), SIGNALING_TIMEOUT_MS);
  const onCallerAbort = () => controller.abort();
  if (signal) {
    if (signal.aborted) {
      clearTimeout(timeoutId);
      controller.abort();
    } else {
      signal.addEventListener('abort', onCallerAbort, { once: true });
    }
  }

  let response: Response;
  try {
    response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-NetDetect-Token': token,
      },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timeoutId);
    signal?.removeEventListener('abort', onCallerAbort);
  }

  if (!response.ok) {
    let errorMsg = `Signaling server returned HTTP ${response.status}: ${response.statusText}`;
    try {
      const errJson = (await response.json()) as { message?: string; error?: string };
      if (errJson.message) errorMsg = errJson.message;
    } catch {
      // Use fallback errorMsg
    }
    throw new Error(errorMsg);
  }

  const answer = (await response.json()) as SignalingAnswerPayload;
  if (!answer || answer.type !== 'answer' || !answer.sdp) {
    throw new Error('Malformed signaling response from NetDetect node: missing SDP answer');
  }

  return answer.sdp;
}

