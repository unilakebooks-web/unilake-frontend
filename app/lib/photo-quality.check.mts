// Run: npx tsx app/lib/photo-quality.check.mts (exits non-zero on failure). The frontend has no test runner.
import assert from "node:assert/strict";
import { CLOSED_EYES_MIN, blinkScoresLookClosed, faceNearestMiddle } from "./photo-quality";

// The line stays well above the highest open eyes measured (0.29) and at or below closed eyes looking at the camera (about 0.5)
assert.ok(CLOSED_EYES_MIN >= 0.4 && CLOSED_EYES_MIN <= 0.48);

// Open eyes, and eyes half shut in a smile, are not warned about
assert.equal(blinkScoresLookClosed(0, 0), false);
assert.equal(blinkScoresLookClosed(0.1, 0.2), false);
assert.equal(blinkScoresLookClosed(0.29, 0.29), false);
assert.equal(blinkScoresLookClosed(0.25, 0.18), false);
assert.equal(blinkScoresLookClosed(0.44, 0.5), false);

// Both eyes closed are warned about, from the line up
assert.equal(blinkScoresLookClosed(CLOSED_EYES_MIN, CLOSED_EYES_MIN), true);
assert.equal(blinkScoresLookClosed(0.49, 0.52), true);
assert.equal(blinkScoresLookClosed(0.7, 0.85), true);
assert.equal(blinkScoresLookClosed(1, 1), true);

// A wink, or one eye hidden by hair or a hand, is not closed eyes
assert.equal(blinkScoresLookClosed(0.9, 0.1), false);
assert.equal(blinkScoresLookClosed(0.1, 0.9), false);
assert.equal(blinkScoresLookClosed(0.95, 0.4), false);

// A missing score (read as not a number) never brings a warning
assert.equal(blinkScoresLookClosed(Number.NaN, 0.9), false);
assert.equal(blinkScoresLookClosed(0.9, Number.NaN), false);

// The face nearest the middle of the square is the chosen one, even when the model lists someone else first
const square = (x0: number, y0: number, x1: number, y1: number) => [{ x: x0, y: y0 }, { x: x1, y: y1 }, { x: (x0 + x1) / 2, y: y1 }];
assert.equal(faceNearestMiddle([]), -1);
assert.equal(faceNearestMiddle([[]]), -1);
assert.equal(faceNearestMiddle([square(0.25, 0.25, 0.75, 0.75)]), 0);
assert.equal(faceNearestMiddle([square(0.8, 0.0, 1.0, 0.3), square(0.27, 0.24, 0.74, 0.77)]), 1);
assert.equal(faceNearestMiddle([square(0.0, 0.6, 0.2, 1.0), square(0.3, 0.3, 0.7, 0.7), square(0.75, 0.75, 1.0, 1.0)]), 1);

console.log("photo-quality checks passed");
