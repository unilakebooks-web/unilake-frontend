// Run: npx tsx lib/waitForPreviewPayment.check.mts (exits non-zero on failure). The frontend has no test runner.
import assert from "node:assert/strict";
import { PAYMENT_WAIT_LIMIT_MS, waitForPreviewPayment } from "./waitForPreviewPayment";

const busy = { code: "QUEUE_UNAVAILABLE", status: 503 };
const noSleep = (log: number[]) => async (ms: number) => void log.push(ms);

// Normal path: nothing seen, the wait ends after the usual 90 s of waiting, as before
{
  const waits: number[] = [];
  const seen = await waitForPreviewPayment({ checks: [async () => false], isCancelled: () => false, sleep: noSleep(waits) });
  assert.equal(seen, false);
  assert.equal(waits[0], 1_500);
  assert.ok(waits.reduce((a, b) => a + b, 0) >= PAYMENT_WAIT_LIMIT_MS);
  assert.ok(waits.every((ms) => ms <= 3_000));
}
// Seen at once
assert.equal(await waitForPreviewPayment({ checks: [async () => true], isCancelled: () => false, sleep: noSleep([]) }), true);
// Busy answers: the checks are asked again slower, the 90 s is not used up, and the payment is still found
{
  const waits: number[] = [];
  let calls = 0;
  const seen = await waitForPreviewPayment({
    checks: [
      async () => {
        calls++;
        if (calls <= 8) throw busy;
        return true;
      },
    ],
    isCancelled: () => false,
    // let the rejected check settle before the next round, as the network would
    sleep: async (ms) => {
      waits.push(ms);
      await new Promise((resolve) => setImmediate(resolve));
    },
  });
  assert.equal(seen, true);
  assert.equal(calls, 9);
  assert.ok(waits.some((ms) => ms >= 8_000), "slowed down while busy");
}
// Busy for good: ends after the long limit, not at 90 s
{
  const waits: number[] = [];
  const seen = await waitForPreviewPayment({
    checks: [async () => { throw busy; }],
    isCancelled: () => false,
    sleep: async (ms) => {
      waits.push(ms);
      await new Promise((resolve) => setImmediate(resolve));
    },
  });
  assert.equal(seen, false);
  assert.ok(waits.reduce((a, b) => a + b, 0) > PAYMENT_WAIT_LIMIT_MS * 2);
}
// Other failures still count as "not yet" and use up the 90 s
{
  const waits: number[] = [];
  await waitForPreviewPayment({
    checks: [async () => { throw { code: "NETWORK_ERROR" }; }],
    isCancelled: () => false,
    sleep: async (ms) => {
      waits.push(ms);
      await new Promise((resolve) => setImmediate(resolve));
    },
  });
  assert.ok(waits.reduce((a, b) => a + b, 0) < 100_000);
}

console.log("waitForPreviewPayment checks passed");
