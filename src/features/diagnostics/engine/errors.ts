/**
 * NetDetect Engine Error Hierarchy
 * erasableSyntaxOnly compliant (explicit field declarations)
 */

export class EngineError extends Error {
  public readonly code: string;

  constructor(message: string, code: string) {
    super(message);
    this.name = 'EngineError';
    this.code = code;
  }
}

export class SessionInitError extends EngineError {
  public readonly status?: number;

  constructor(message: string, status?: number) {
    super(message, 'SESSION_INIT_FAILED');
    this.name = 'SessionInitError';
    this.status = status;
  }
}

export class RateLimitError extends EngineError {
  public readonly retryAfterSeconds: number;

  constructor(retryAfterSeconds = 60) {
    super(
      `Rate limit exceeded for network subnet. Please wait ${retryAfterSeconds}s before retrying.`,
      'RATE_LIMITED'
    );
    this.name = 'RateLimitError';
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

export class ServerCapacityError extends EngineError {
  public readonly retryAfterSeconds: number;

  constructor(retryAfterSeconds = 10) {
    super(
      `Measurement node is currently at maximum capacity. Please retry in ${retryAfterSeconds}s.`,
      'SERVER_CAPACITY_EXCEEDED'
    );
    this.name = 'ServerCapacityError';
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

export class QuotaExceededError extends EngineError {
  public readonly bytesTransferred: number;
  public readonly maxAllowed: number;

  constructor(bytesTransferred: number, maxAllowed: number) {
    super(
      `Session quota exceeded: ${bytesTransferred} bytes transferred (max: ${maxAllowed} bytes).`,
      'QUOTA_EXCEEDED'
    );
    this.name = 'QuotaExceededError';
    this.bytesTransferred = bytesTransferred;
    this.maxAllowed = maxAllowed;
  }
}

export class AbortedError extends EngineError {
  constructor(message = 'Measurement operation was aborted by user request.') {
    super(message, 'ABORTED');
    this.name = 'AbortedError';
  }
}

export class WorkerError extends EngineError {
  public readonly workerId: number;

  constructor(workerId: number, details: string) {
    super(`Worker #${workerId} encountered an error: ${details}`, 'WORKER_FAILURE');
    this.name = 'WorkerError';
    this.workerId = workerId;
  }
}

export class NetworkTimeoutError extends EngineError {
  public readonly timeoutMs: number;

  constructor(timeoutMs: number) {
    super(`Measurement timed out after ${timeoutMs}ms with no socket progress.`, 'TIMEOUT');
    this.name = 'NetworkTimeoutError';
    this.timeoutMs = timeoutMs;
  }
}
