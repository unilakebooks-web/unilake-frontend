import { useQuery, useMutation, useQueryClient, keepPreviousData } from "@tanstack/react-query";
import {
  deleteBookReview,
  fetchAdminBookReviews,
  fetchReviewLink,
  setBookReviewStatus,
  submitBookReview,
} from "@/app/actions/bookReview";
import type { AdminBookReviewFilters, SubmitBookReviewPayload } from "@/app/types/bookReview";

const ADMIN_KEY = "admin-book-reviews";

export function useAdminBookReviews(filters: AdminBookReviewFilters) {
  return useQuery({
    queryKey: [ADMIN_KEY, filters],
    queryFn: () => fetchAdminBookReviews(filters),
    // Keep the last page on screen while a filter or page change loads, instead of flashing skeletons.
    placeholderData: keepPreviousData,
  });
}

/** Every change also refreshes the public lists, so a book page open in another tab shows it on its next look. */
function useInvalidate() {
  const queryClient = useQueryClient();
  return () => {
    queryClient.invalidateQueries({ queryKey: [ADMIN_KEY] });
    queryClient.invalidateQueries({ queryKey: ["public-book-reviews"] });
  };
}

export function useSetBookReviewStatus() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: ({ id, status }: { id: string; status: "PUBLISHED" | "HIDDEN" }) => setBookReviewStatus(id, status),
    // Also after a failure: the review may have been changed in another tab.
    onSettled: invalidate,
  });
}

export function useDeleteBookReview() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: deleteBookReview,
    onSettled: invalidate,
  });
}

/** The book and name behind a review link. A bad link is a final answer, so it is not asked again. */
export function useReviewLink(token: string) {
  return useQuery({
    queryKey: ["review-link", token],
    queryFn: () => fetchReviewLink(token),
    retry: false,
    // The link is used once: asking again after the review is sent would answer "used" over the thank-you.
    staleTime: Infinity,
    refetchOnWindowFocus: false,
    // The link is private to the visitor: no cached copy is kept.
    gcTime: 0,
  });
}

export function useSubmitBookReview(token: string) {
  return useMutation({
    mutationFn: (payload: SubmitBookReviewPayload) => submitBookReview(token, payload),
  });
}
