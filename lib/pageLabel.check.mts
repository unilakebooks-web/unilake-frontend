// Run: npx tsx lib/pageLabel.check.mts (exits non-zero on failure). The frontend has no test runner.
import assert from "node:assert/strict";
import { pageLabel, pageListLabel } from "./pageLabel";

// The first page is the cover, the last page of this book the back cover, the rest keep their number
assert.equal(pageLabel(1, 24), "Cover");
assert.equal(pageLabel(2, 24), "Page 2");
assert.equal(pageLabel(23, 24), "Page 23");
assert.equal(pageLabel(24, 24), "Back Cover");
// The last page comes from the book, not a fixed count
assert.equal(pageLabel(24, 30), "Page 24");
assert.equal(pageLabel(30, 30), "Back Cover");
// A book of one page is only a cover
assert.equal(pageLabel(1, 1), "Cover");

// Lists of inner pages read as before
assert.equal(pageListLabel([7], 24), "Page 7");
assert.equal(pageListLabel([7, 12], 24), "Pages 7 and 12");
assert.equal(pageListLabel([7, 12, 18], 24), "Pages 7, 12 and 18");
// With a cover in the list, every page is named
assert.equal(pageListLabel([1], 24), "Cover");
assert.equal(pageListLabel([24], 24), "Back Cover");
assert.equal(pageListLabel([1, 7], 24), "Cover and Page 7");
assert.equal(pageListLabel([1, 7, 24], 24), "Cover, Page 7 and Back Cover");

console.log("pageLabel checks passed");
