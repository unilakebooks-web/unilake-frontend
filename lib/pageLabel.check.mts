// Run: npx tsx lib/pageLabel.check.mts (exits non-zero on failure). The frontend has no test runner.
import assert from "node:assert/strict";
import { bookPagesOf, pageLabel, pageListLabel } from "./pageLabel";

const book = bookPagesOf([1, 2, 3, 22, 23, 24]);
assert.deepEqual(book, { first: 1, last: 24 });

// The first page is the cover, the last page of this book the back cover, the rest keep their number
assert.equal(pageLabel(1, book), "Cover");
assert.equal(pageLabel(2, book), "Page 2");
assert.equal(pageLabel(23, book), "Page 23");
assert.equal(pageLabel(24, book), "Back Cover");
// The last page comes from the book, not a fixed count
assert.equal(pageLabel(24, bookPagesOf([1, 24, 30])), "Page 24");
assert.equal(pageLabel(30, bookPagesOf([1, 24, 30])), "Back Cover");
// Page 1 was deleted (pages are not renumbered): the lowest page left is the cover
const noPageOne = bookPagesOf([2, 3, 4, 5]);
assert.equal(pageLabel(2, noPageOne), "Cover");
assert.equal(pageLabel(3, noPageOne), "Page 3");
assert.equal(pageLabel(5, noPageOne), "Back Cover");
// A book of one page is only a cover
assert.equal(pageLabel(1, bookPagesOf([1])), "Cover");

// Lists of inner pages read as before
assert.equal(pageListLabel([7], book), "Page 7");
assert.equal(pageListLabel([7, 12], book), "Pages 7 and 12");
assert.equal(pageListLabel([7, 12, 18], book), "Pages 7, 12 and 18");
// With a cover in the list, every page is named
assert.equal(pageListLabel([1], book), "Cover");
assert.equal(pageListLabel([24], book), "Back Cover");
assert.equal(pageListLabel([1, 7], book), "Cover and Page 7");
assert.equal(pageListLabel([1, 7, 24], book), "Cover, Page 7 and Back Cover");
assert.equal(pageListLabel([2, 4], noPageOne), "Cover and Page 4");

console.log("pageLabel checks passed");
