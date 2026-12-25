/** What the review page shows before the form: the book bought and the name the review will carry. */
export type ReviewLinkInfo = {
  bookTitle: string;
  coverUrl: string | null;
  /** The parent's first name. */
  displayName: string;
};

export type SubmitBookReviewPayload = {
  rating: number;
  text: string;
};

/** One approved buyer review on a book page. */
export type PublicBookReview = {
  id: string;
  rating: number;
  text: string;
  displayName: string;
  /** ISO date; the time the review was approved. */
  publishedAt: string | null;
};

/** `count` and `average` cover every shown review of the book, not only the cards in `reviews`. */
export type PublicBookReviews = {
  reviews: PublicBookReview[];
  count: number;
  average: number | null;
};

export type BookReviewStatus = "PENDING" | "PUBLISHED" | "HIDDEN";

export type AdminBookReview = {
  id: string;
  comicId: string;
  comicTitle: string;
  rating: number;
  text: string;
  displayName: string;
  status: BookReviewStatus;
  /** False for a published review below the minimum stars: kept, but not on the website. */
  visibleOnSite: boolean;
  createdAt: string;
  publishedAt: string | null;
};

export type AdminBookReviewFilters = {
  status?: BookReviewStatus;
  rating?: number;
  comicId?: string;
  page?: number;
  pageSize?: number;
};

export type AdminBookReviewsResponse = {
  reviews: AdminBookReview[];
  pagination: { page: number; pageSize: number; total: number; totalPages: number };
};

// ⚠️ Copies of backend values (Unilake-backend src/config/reviews.ts): the review text limits. Change both together.
export const BOOK_REVIEW_TEXT_MIN = 10;
export const BOOK_REVIEW_TEXT_MAX = 1200;
export const BOOK_REVIEW_MAX_STARS = 5;
