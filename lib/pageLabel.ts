// What the customer calls a page of their book. Pure, so it can be checked without a test runner:
// npx tsx lib/pageLabel.check.mts

/**
 * Page 1 is the front cover of every book (a page has no cover flag, the cover is its position) and the book's last
 * page is its back cover. `lastPageNumber` is the highest page number of this book's own pages, never a fixed count.
 */
export function pageLabel(pageNumber: number, lastPageNumber: number): string {
  if (pageNumber === 1) return "Cover";
  if (pageNumber === lastPageNumber) return "Back Cover";
  return `Page ${pageNumber}`;
}

/** "Page 7" | "Pages 7 and 12" | "Pages 7, 12 and 18" | "Cover and Page 7" | "Cover, Page 7 and Back Cover" */
export function pageListLabel(pageNumbers: number[], lastPageNumber: number): string {
  const named = pageNumbers.some((pageNumber) => pageNumber === 1 || pageNumber === lastPageNumber);
  const items = named
    ? pageNumbers.map((pageNumber) => pageLabel(pageNumber, lastPageNumber))
    : pageNumbers.map(String);
  const list = items.length === 1 ? items[0] : `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;
  return named ? list : `${items.length === 1 ? "Page" : "Pages"} ${list}`;
}
