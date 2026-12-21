// Waits for a paid preview payment to be noticed: no React. Two reads run side by side, our server's
// confirmation and the cheap session read, so a payment the provider's webhook already recorded is
// found without waiting for a confirmation to get through.
import { isBusyError, nextPollDelay } from "@/app/lib/pollBackoff";

/** Pause between tries: short at first, then longer. */
export const PAYMENT_WAIT_FAST_TRIES = 6;
export const PAYMENT_WAIT_FAST_MS = 1_500;
export const PAYMENT_WAIT_SLOW_MS = 3_000;
/** After this long the wait ends and the page tells the customer the pages will follow. */
export const PAYMENT_WAIT_LIMIT_MS = 90_000;
/** While the server answers "busy" the wait slows down and is not used up, but still ends after this long. */
export const PAYMENT_WAIT_BUSY_LIMIT_MS = 10 * 60_000;

export interface PaymentWaitOptions {
  /** Each resolves true once the payment is seen. A failure (busy server, no network) counts as "not yet". */
  checks: Array<() => Promise<boolean>>;
  isCancelled: () => boolean;
  /** Replaceable so a test does not wait in real time. */
  sleep?: (ms: number) => Promise<void>;
}

const realSleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/** True when a check saw the payment, false when the time ran out or the wait was cancelled. */
export async function waitForPreviewPayment({
  checks,
  isCancelled,
  sleep = realSleep,
}: PaymentWaitOptions): Promise<boolean> {
  let found = false;
  let wake: () => void = () => undefined;
  const foundSignal = new Promise<void>((resolve) => {
    wake = resolve;
  });

  let waited = 0;
  let elapsed = 0;
  // Busy answers since the server last answered at all: it is not the payment that is missing, so keep waiting.
  let busy = 0;
  for (
    let attempt = 0;
    waited < PAYMENT_WAIT_LIMIT_MS && elapsed < PAYMENT_WAIT_BUSY_LIMIT_MS && !found && !isCancelled();
    attempt++
  ) {
    for (const check of checks) {
      check().then(
        (seen) => {
          busy = 0;
          if (seen) {
            found = true;
            wake();
          }
        },
        (error) => {
          if (isBusyError(error)) busy += 1;
        }
      );
    }
    const normal = attempt < PAYMENT_WAIT_FAST_TRIES ? PAYMENT_WAIT_FAST_MS : PAYMENT_WAIT_SLOW_MS;
    const delay = nextPollDelay(normal, busy) as number;
    await Promise.race([sleep(delay), foundSignal]);
    elapsed += delay;
    if (busy === 0) waited += delay;
  }
  return found && !isCancelled();
}
