/**
 * When the Next.js server may repeat a failed call to the API (checked by retryGet.check.mts). One repeat, only
 * for a read, and only for a failure that a second try can fix: the API briefly out of capacity or not reachable.
 */

// A 500 that comes back at once is a real error and would repeat. One that comes back after a long wait is the
// platform giving up on an overloaded instance.
const SLOW_500_MS = 5_000;
const RETRY_DELAY_MIN_MS = 300;
const RETRY_DELAY_MAX_MS = 800;

const RETRY_STATUSES = [429, 502, 503, 504];
// Connection failures. A timeout (ECONNABORTED, ETIMEDOUT) is left out on purpose: the server-side limit is
// sized so that a page's calls fit inside the build's page limit, and a second wait would break that.
const RETRY_CODES = ["ERR_NETWORK", "ECONNRESET", "ECONNREFUSED", "ENOTFOUND", "EAI_AGAIN", "EPIPE"];

export type FailedCall = {
  method?: string;
  status?: number;
  code?: string;
  elapsedMs: number;
  alreadyRetried: boolean;
};

export function shouldRetryGet(call: FailedCall): boolean {
  if (call.alreadyRetried) return false;
  if ((call.method ?? "get").toLowerCase() !== "get") return false;
  if (call.status === undefined) return !!call.code && RETRY_CODES.includes(call.code);
  if (RETRY_STATUSES.includes(call.status)) return true;
  return call.status === 500 && call.elapsedMs >= SLOW_500_MS;
}

/** A short wait, different for each call, so repeats do not arrive together. */
export function retryDelayMs(random: () => number = Math.random): number {
  return Math.round(RETRY_DELAY_MIN_MS + random() * (RETRY_DELAY_MAX_MS - RETRY_DELAY_MIN_MS));
}
