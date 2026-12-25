import type { GoogleReview } from "@/app/types/googleReview";

/**
 * The site shows a typed-in Google review only from this many stars up. The rating stays stored as typed and the
 * admin list still shows every review; the floor is applied where the public lists are read.
 */
export const GOOGLE_REVIEW_MIN_STARS = 4;

/** The reviews the site may show. Keeps the order of the list it is given. */
export function aboveStarFloor(reviews: GoogleReview[]): GoogleReview[] {
  return reviews.filter((review) => review.rating >= GOOGLE_REVIEW_MIN_STARS);
}
