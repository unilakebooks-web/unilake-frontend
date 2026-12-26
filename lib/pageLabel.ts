// What the customer calls a page of their book. Pure, so it can be checked without a test runner:
// npx tsx lib/pageLabel.check.mts

/**
 * The lowest and highest page numbers of this book's own pages. Page numbers are not renumbered when the admin
 * deletes a page, so the first page of a book is not always number 1.
 */
export type BookPages = { first: number; last: number };

/** The book's page numbers, from its own pages (never a fixed count). */
export function bookPagesOf(pageNumbers: number[]): BookPages {
  return { first: Math.min(...pageNumbers), last: Math.max(...pageNumbers) };
}

/** The first page of every book is its front cover (a page has no cover flag, the cover is its position) and the last page its back cover. */
export function pageLabel(pageNumber: number, book: BookPages): string {
  if (pageNumber === book.first) return "Cover";
  if (pageNumber === book.last) return "Back Cover";
  return `Page ${pageNumber}`;
}

/** "Page 7" | "Pages 7 and 12" | "Pages 7, 12 and 18" | "Cover and Page 7" | "Cover, Page 7 and Back Cover" */
export function pageListLabel(pageNumbers: number[], book: BookPages): string {
  const named = pageNumbers.some((pageNumber) => pageNumber === book.first || pageNumber === book.last);
  const items = named
    ? pageNumbers.map((pageNumber) => pageLabel(pageNumber, book))
    : pageNumbers.map(String);
  const list = items.length === 1 ? items[0] : `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;
  return named ? list : `${items.length === 1 ? "Page" : "Pages"} ${list}`;
}
