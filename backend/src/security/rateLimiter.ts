import { RATE_LIMITS } from '@breakball/shared';

interface TokenBucketState {
  tokens: number;
  lastRefillMs: number;
}

interface SlidingWindowState {
  timestamps: number[];
  lastEventMs: number;
}

/**
 * Per-client rate limiter protecting high-frequency inputs, chat spam, and room actions.
 */
export class ClientRateLimiter {
  private readonly inputBuckets = new Map<string, TokenBucketState>();
  private readonly chatWindows = new Map<string, SlidingWindowState>();
  private readonly actionWindows = new Map<string, SlidingWindowState>();
  private readonly emoteWindows = new Map<string, SlidingWindowState>();
  private readonly pingReportLastMs = new Map<string, number>();

  allowInput(clientId: string, nowMs = Date.now()): boolean {
    const ratePerMs = RATE_LIMITS.inputMaxPerSecond / 1000;
    const capacity = RATE_LIMITS.inputBurst;

    let bucket = this.inputBuckets.get(clientId);
    if (!bucket) {
      bucket = { tokens: capacity, lastRefillMs: nowMs };
      this.inputBuckets.set(clientId, bucket);
    }

    const elapsed = Math.max(0, nowMs - bucket.lastRefillMs);
    bucket.tokens = Math.min(capacity, bucket.tokens + elapsed * ratePerMs);
    bucket.lastRefillMs = nowMs;

    if (bucket.tokens < 1) {
      return false;
    }

    bucket.tokens -= 1;
    return true;
  }

  allowChat(clientId: string, nowMs = Date.now()): boolean {
    let state = this.chatWindows.get(clientId);
    if (!state) {
      state = { timestamps: [], lastEventMs: 0 };
      this.chatWindows.set(clientId, state);
    }

    if (state.lastEventMs > 0 && nowMs - state.lastEventMs < RATE_LIMITS.chatMinIntervalMs) {
      return false;
    }

    const cutoff = nowMs - RATE_LIMITS.chatWindowMs;
    state.timestamps = state.timestamps.filter((ts) => ts > cutoff);

    if (state.timestamps.length >= RATE_LIMITS.chatMaxPerWindow) {
      return false;
    }

    state.timestamps.push(nowMs);
    state.lastEventMs = nowMs;
    return true;
  }

  allowAction(clientId: string, nowMs = Date.now()): boolean {
    let state = this.actionWindows.get(clientId);
    if (!state) {
      state = { timestamps: [], lastEventMs: 0 };
      this.actionWindows.set(clientId, state);
    }

    const cutoff = nowMs - RATE_LIMITS.actionWindowMs;
    state.timestamps = state.timestamps.filter((ts) => ts > cutoff);

    if (state.timestamps.length >= RATE_LIMITS.actionMaxPerWindow) {
      return false;
    }

    state.timestamps.push(nowMs);
    state.lastEventMs = nowMs;
    return true;
  }

  allowEmote(clientId: string, nowMs = Date.now()): boolean {
    let state = this.emoteWindows.get(clientId);
    if (!state) {
      state = { timestamps: [], lastEventMs: 0 };
      this.emoteWindows.set(clientId, state);
    }

    if (
      state.lastEventMs > 0 &&
      nowMs >= state.lastEventMs &&
      nowMs - state.lastEventMs < RATE_LIMITS.emoteMinIntervalMs
    ) {
      return false;
    }

    const cutoff = nowMs - RATE_LIMITS.emoteWindowMs;
    state.timestamps = state.timestamps.filter((ts) => ts > cutoff);

    if (state.timestamps.length >= RATE_LIMITS.emoteMaxPerWindow) {
      return false;
    }

    state.timestamps.push(nowMs);
    state.lastEventMs = nowMs;
    return true;
  }

  allowPingReport(clientId: string, nowMs = Date.now()): boolean {
    const lastMs = this.pingReportLastMs.get(clientId);
    if (
      lastMs !== undefined &&
      nowMs >= lastMs &&
      nowMs - lastMs < RATE_LIMITS.pingReportMinIntervalMs
    ) {
      return false;
    }

    this.pingReportLastMs.set(clientId, nowMs);
    return true;
  }

  removeClient(clientId: string): void {
    this.inputBuckets.delete(clientId);
    this.chatWindows.delete(clientId);
    this.actionWindows.delete(clientId);
    this.emoteWindows.delete(clientId);
    this.pingReportLastMs.delete(clientId);
  }
}
