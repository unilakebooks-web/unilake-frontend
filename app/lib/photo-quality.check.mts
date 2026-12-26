// Run: npx tsx app/lib/photo-quality.check.mts (exits non-zero on failure). The frontend has no test runner.
import assert from "node:assert/strict";
import { CLOSED_EYES_MIN, blinkScoresLookClosed } from "./photo-quality";

// The line stays well above the middle of the scale, so a smile or a look downwards is not called closed eyes
assert.ok(CLOSED_EYES_MIN >= 0.6 && CLOSED_EYES_MIN < 1);

// Open eyes, and eyes half shut in a smile, are not warned about
assert.equal(blinkScoresLookClosed(0, 0), false);
assert.equal(blinkScoresLookClosed(0.1, 0.2), false);
assert.equal(blinkScoresLookClosed(0.45, 0.5), false);
assert.equal(blinkScoresLookClosed(0.59, 0.59), false);

// Both eyes closed are warned about, from the line up
assert.equal(blinkScoresLookClosed(CLOSED_EYES_MIN, CLOSED_EYES_MIN), true);
assert.equal(blinkScoresLookClosed(0.7, 0.85), true);
assert.equal(blinkScoresLookClosed(1, 1), true);

// A wink, or one eye hidden by hair or a hand, is not closed eyes
assert.equal(blinkScoresLookClosed(0.9, 0.1), false);
assert.equal(blinkScoresLookClosed(0.1, 0.9), false);
assert.equal(blinkScoresLookClosed(0.95, 0.59), false);

// A missing score (read as not a number) never brings a warning
assert.equal(blinkScoresLookClosed(Number.NaN, 0.9), false);
assert.equal(blinkScoresLookClosed(0.9, Number.NaN), false);

console.log("photo-quality checks passed");
