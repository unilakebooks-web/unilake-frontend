// Run: npx tsx lib/googleReviewFloor.check.mts (exits non-zero on failure). The frontend has no test runner.
import assert from "node:assert/strict";
import { GOOGLE_REVIEW_MIN_STARS, aboveStarFloor } from "./googleReviewFloor";
import type { GoogleReview } from "../app/types/googleReview";

const review = (id: string, rating: number) => ({ id, rating }) as GoogleReview;
const list = [review("a", 5), review("b", 3), review("c", 4), review("d", 1), review("e", 5)];

assert.equal(GOOGLE_REVIEW_MIN_STARS, 4);
// 4 and 5 stars stay, in the given order; everything lower goes
assert.deepEqual(aboveStarFloor(list).map((r) => r.id), ["a", "c", "e"]);
assert.deepEqual(aboveStarFloor([]), []);
assert.deepEqual(aboveStarFloor([review("x", 3)]), []);
console.log("googleReviewFloor ok");
