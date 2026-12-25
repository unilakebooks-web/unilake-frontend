import api from "@/app/lib/axios";
import type {
  AdminBookReview,
  AdminBookReviewFilters,
  AdminBookReviewsResponse,
  PublicBookReviews,
  ReviewLinkInfo,
  SubmitBookReviewPayload,
} from "@/app/types/bookReview";

/** The book and name behind a review link. A link that is unknown, expired or used rejects with a plain message. */
export async function fetchReviewLink(token: string): Promise<ReviewLinkInfo> {
  const { data } = await api.get<ReviewLinkInfo>(`/api/public/review-link/${encodeURIComponent(token)}`);
  return data;
}

export async function submitBookReview(token: string, payload: SubmitBookReviewPayload): Promise<{ status: "PENDING" }> {
  const { data } = await api.post<{ status: "PENDING" }>(
    `/api/public/review-link/${encodeURIComponent(token)}`,
    payload
  );
  return data;
}

/** The approved buyer reviews of one book; an empty answer on failure, like the other review lists. */
export async function fetchPublicComicBookReviews(comicId: string): Promise<PublicBookReviews> {
  try {
    const { data } = await api.get<PublicBookReviews>(`/api/public/comics/${comicId}/book-reviews`);
    return data || { reviews: [], count: 0, average: null };
  } catch {
    return { reviews: [], count: 0, average: null };
  }
}

export async function fetchAdminBookReviews(filters: AdminBookReviewFilters = {}): Promise<AdminBookReviewsResponse> {
  const { data } = await api.get<AdminBookReviewsResponse>("/api/admin/book-reviews", { params: filters });
  return data;
}

export async function setBookReviewStatus(id: string, status: "PUBLISHED" | "HIDDEN"): Promise<AdminBookReview> {
  const { data } = await api.patch<AdminBookReview>(`/api/admin/book-reviews/${id}/status`, { status });
  return data;
}

export async function deleteBookReview(id: string): Promise<void> {
  await api.delete(`/api/admin/book-reviews/${id}`);
}
