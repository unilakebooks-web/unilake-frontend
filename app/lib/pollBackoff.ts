/**
 * Rules for the session poll when the backend is struggling (checked by pollBackoff.check.mts).
 * A single failed refresh says nothing, so the "having trouble" notice waits for a second one in a row, and
 * the poll slows down while refreshes fail so that many customers do not hit a busy server in step.
 */

/** The notice shows once this many refreshes in a row have failed. */
export const TROUBLE_AFTER_FAILURES = 2;

const BACKOFF_STEP_MS = 10_000;
const BACKOFF_MAX_MS = 30_000;
const JITTER = 0.2;
// A Retry-After far beyond this is not worth following: the customer is watching the page.
const RETRY_AFTER_MAX_MS = 60_000;

/** The parts of a query's state that tell failed refreshes from successful ones. */
export type PollState = {
  dataUpdatedAt: number;
  errorUpdatedAt: number;
  errorUpdateCount: number;
};

/**
 * Failed refreshes since the last good one. `baseline` is the error count when the last good one was seen, so a
 * success that did not come from a refresh (a socket event) also starts the count again.
 */
export function failuresSinceSuccess(state: PollState, baseline: number): number {
  if (state.dataUpdatedAt >= state.errorUpdatedAt) return 0;
  return Math.max(0, state.errorUpdateCount - baseline);
}

/** Wait before the next poll: the normal interval after a success, 10 s, 20 s, then at most 30 s while failing. */
export function nextPollDelay(
  normalMs: number | false,
  failures: number,
  retryAfterMs?: number,
  random: () => number = Math.random
): number | false {
  if (normalMs === false || failures <= 0) return normalMs;
  const backoff = Math.min(BACKOFF_MAX_MS, BACKOFF_STEP_MS * failures);
  const jittered = backoff * (1 + JITTER * (random() * 2 - 1));
  const asked = retryAfterMs && retryAfterMs > 0 ? Math.min(retryAfterMs, RETRY_AFTER_MAX_MS) : 0;
  return Math.round(Math.max(normalMs, jittered, asked));
}

/** Reads a Retry-After header (seconds or a date) as milliseconds; undefined if absent or not usable. */
export function parseRetryAfterMs(value: unknown, now: number = Date.now()): number | undefined {
  if (typeof value !== "string" || value.trim() === "") return undefined;
  const seconds = Number(value);
  if (Number.isFinite(seconds)) return seconds >= 0 ? Math.round(seconds * 1000) : undefined;
  const at = Date.parse(value);
  return Number.isNaN(at) ? undefined : Math.max(0, at - now);
}

/**
 * True when the server said it is busy for a moment (queue unavailable, 503 or 429) rather than refusing the
 * request. The error is the plain object the API client rejects with.
 */
export function isBusyError(error: unknown): boolean {
  const { code, status } = (error ?? {}) as { code?: unknown; status?: unknown };
  return code === "QUEUE_UNAVAILABLE" || status === 503 || status === 429;
}

/** The longest a call that must go through (a paid order's check, starting a preview) is retried while the server is busy. */
const BUSY_RETRY_LIMIT_MS = 5 * 60_000;

/**
 * Runs `run`, and while the server answers "busy" runs it again after the wait of nextPollDelay. Any other
 * failure, a cancel or running out of time rejects with the last error, so the caller shows it as it did before.
 */
export async function retryWhileBusy<T>(
  run: () => Promise<T>,
  options: {
    isCancelled?: () => boolean;
    /** Called with each busy answer, e.g. to tell the customer. */
    onBusy?: (error: unknown) => void;
    sleep?: (ms: number) => Promise<void>;
    random?: () => number;
  } = {}
): Promise<T> {
  const sleep = options.sleep ?? ((ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms)));
  let failures = 0;
  let waited = 0;
  for (;;) {
    try {
      return await run();
    } catch (error) {
      if (!isBusyError(error) || options.isCancelled?.() || waited >= BUSY_RETRY_LIMIT_MS) throw error;
      failures += 1;
      options.onBusy?.(error);
      const delay = nextPollDelay(
        BACKOFF_STEP_MS,
        failures,
        (error as { retryAfterMs?: number }).retryAfterMs,
        options.random
      ) as number;
      await sleep(delay);
      waited += delay;
      if (options.isCancelled?.()) throw error;
    }
  }
}
