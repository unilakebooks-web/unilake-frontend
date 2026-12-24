// Run: npx tsx lib/statsRange.check.mts (exits non-zero on failure). The frontend has no test runner.
import assert from "node:assert/strict";
import {
  customRangeProblem,
  defaultCustomRange,
  formatCustomRange,
  istDay,
  shiftDay,
} from "./statsRange";

const today = "2027-03-10";

// India day, not the browser's: 20:00 UTC on the 10th is already the 11th there.
assert.equal(istDay(new Date("2027-03-10T20:00:00Z")), "2027-03-11");
assert.equal(istDay(new Date("2027-03-10T18:29:00Z")), "2027-03-10");

assert.equal(shiftDay("2027-03-01", -1), "2027-02-28");
assert.equal(shiftDay("2028-03-01", -1), "2028-02-29");
assert.deepEqual(defaultCustomRange(today), { from: "2027-02-09", to: "2027-03-10" });

// valid
assert.equal(customRangeProblem("2027-03-10", "2027-03-10", today), null);
assert.equal(customRangeProblem("2027-01-01", "2027-01-31", today), null);
// 366 days counting both ends is the longest
assert.equal(customRangeProblem("2026-03-10", "2027-03-10", today), null);
assert.match(customRangeProblem("2026-03-09", "2027-03-10", today)!, /at most 366/);
// not chosen yet, or half typed
assert.match(customRangeProblem("", "2027-03-10", today)!, /both/);
assert.match(customRangeProblem("0002-03-01", "2027-03-10", today)!, /real days/);
assert.match(customRangeProblem("2027-02-30", "2027-03-10", today)!, /real days/);
// order and future
assert.match(customRangeProblem("2027-03-05", "2027-03-01", today)!, /after the last/);
assert.match(customRangeProblem("2027-03-01", "2027-03-11", today)!, /future/);

assert.equal(formatCustomRange({ from: "2027-02-01", to: "2027-02-03" }), "1 Feb 2027 to 3 Feb 2027");
assert.equal(formatCustomRange({ from: "2027-02-01", to: "2027-02-01" }), "1 Feb 2027");

console.log("statsRange checks passed");
