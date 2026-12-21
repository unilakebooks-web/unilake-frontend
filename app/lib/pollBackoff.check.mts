// Run: npx tsx app/lib/pollBackoff.check.mts (exits non-zero on failure). The frontend has no test runner.
import assert from "node:assert/strict";
import { TROUBLE_AFTER_FAILURES, failuresSinceSuccess, nextPollDelay, parseRetryAfterMs } from "./pollBackoff";

// The notice waits for two failed refreshes in a row
assert.equal(TROUBLE_AFTER_FAILURES, 2);
const ok = { dataUpdatedAt: 100, errorUpdatedAt: 0, errorUpdateCount: 0 };
assert.equal(failuresSinceSuccess(ok, 0), 0);
// first failure
const one = { dataUpdatedAt: 100, errorUpdatedAt: 200, errorUpdateCount: 1 };
assert.equal(failuresSinceSuccess(one, 0), 1);
assert.ok(failuresSinceSuccess(one, 0) < TROUBLE_AFTER_FAILURES);
// second in a row
const two = { dataUpdatedAt: 100, errorUpdatedAt: 300, errorUpdateCount: 2 };
assert.equal(failuresSinceSuccess(two, 0), 2);
// a success (even one from a socket event) resets the count
const recovered = { dataUpdatedAt: 400, errorUpdatedAt: 300, errorUpdateCount: 2 };
assert.equal(failuresSinceSuccess(recovered, 0), 0);
// the next failure after that is the first again, counted from the baseline taken at the success
assert.equal(failuresSinceSuccess({ dataUpdatedAt: 400, errorUpdatedAt: 500, errorUpdateCount: 3 }, 2), 1);
// never negative
assert.equal(failuresSinceSuccess({ dataUpdatedAt: 1, errorUpdatedAt: 2, errorUpdateCount: 1 }, 5), 0);

// success path timing is untouched
const mid = () => 0.5; // no jitter
assert.equal(nextPollDelay(10_000, 0, undefined, mid), 10_000);
assert.equal(nextPollDelay(2_000, 0, undefined, mid), 2_000);
assert.equal(nextPollDelay(false, 0, undefined, mid), false);
// a poll that is off stays off while failing
assert.equal(nextPollDelay(false, 3, undefined, mid), false);
// 10 s, 20 s, then 30 s at most
assert.equal(nextPollDelay(10_000, 1, undefined, mid), 10_000);
assert.equal(nextPollDelay(10_000, 2, undefined, mid), 20_000);
assert.equal(nextPollDelay(10_000, 3, undefined, mid), 30_000);
assert.equal(nextPollDelay(10_000, 9, undefined, mid), 30_000);
// a fast poll slows down too
assert.equal(nextPollDelay(2_000, 1, undefined, mid), 10_000);
// jitter stays within 20 percent and differs between calls
assert.equal(nextPollDelay(10_000, 2, undefined, () => 0), 16_000);
assert.equal(nextPollDelay(10_000, 2, undefined, () => 1), 24_000);
// never faster than the normal interval
assert.equal(nextPollDelay(10_000, 1, undefined, () => 0), 10_000);
// Retry-After is honoured, up to a minute
assert.equal(nextPollDelay(10_000, 1, 45_000, mid), 45_000);
assert.equal(nextPollDelay(10_000, 1, 5_000, mid), 10_000);
assert.equal(nextPollDelay(10_000, 1, 3_600_000, mid), 60_000);

// Retry-After header: seconds, a date, junk
assert.equal(parseRetryAfterMs("30"), 30_000);
assert.equal(parseRetryAfterMs("0"), 0);
assert.equal(parseRetryAfterMs("Wed, 21 Oct 2026 07:28:30 GMT", Date.parse("Wed, 21 Oct 2026 07:28:00 GMT")), 30_000);
assert.equal(parseRetryAfterMs("Wed, 21 Oct 2026 07:28:30 GMT", Date.parse("Thu, 22 Oct 2026 07:28:00 GMT")), 0);
assert.equal(parseRetryAfterMs("soon"), undefined);
assert.equal(parseRetryAfterMs("-5"), undefined);
assert.equal(parseRetryAfterMs(""), undefined);
assert.equal(parseRetryAfterMs(undefined), undefined);

console.log("pollBackoff checks passed");
