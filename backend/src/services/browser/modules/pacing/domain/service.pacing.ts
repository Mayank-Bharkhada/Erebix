// PACING (Phase 5) — jittered delays and bounded exponential backoff.

const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

export class PacingService {
  /** Human-like jitter around a base delay. */
  async pause(baseMs = 150, jitterRatio = 0.3): Promise<void> {
    const jitter = baseMs * jitterRatio;
    const delay = Math.max(0, baseMs + (Math.random() * 2 - 1) * jitter);
    await sleep(delay);
  }

  /** Retry delay with full jitter, capped at maxMs. */
  backoffMs(attempt: number, baseMs = 200, maxMs = 10_000): number {
    const ceiling = Math.min(maxMs, baseMs * 2 ** Math.max(0, attempt));
    return Math.random() * ceiling;
  }

  async backoff(attempt: number): Promise<void> {
    await sleep(this.backoffMs(attempt));
  }
}

export default new PacingService();
