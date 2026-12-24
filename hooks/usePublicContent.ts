import { useQuery } from "@tanstack/react-query";
import {
  fetchPublicFaqs,
  fetchPublicBlogs,
  fetchPublicBlogBySlug,
  fetchPublicGoogleReviews,
  fetchPublicCustomerReviews,
  fetchPublicComicGoogleReviews,
} from "@/app/actions/public";
import { FaqPlacement } from "@/app/types/faq";

export function usePublicFaqs(placement: FaqPlacement) {
  return useQuery({
    queryKey: ["public-faqs", placement],
    queryFn: () => fetchPublicFaqs(placement),
  });
}

export function usePublicGoogleReviews() {
  return useQuery({
    queryKey: ["public-google-reviews"],
    queryFn: fetchPublicGoogleReviews,
  });
}

/** The customer videos, the same cached list the home page shows. */
export function usePublicCustomerReviews() {
  return useQuery({
    queryKey: ["public-customer-reviews"],
    queryFn: fetchPublicCustomerReviews,
  });
}

/** The reviews the admin picked for one book. Pass an empty id to wait (nothing is requested). */
export function usePublicComicGoogleReviews(comicId: string, enabled = true) {
  return useQuery({
    queryKey: ["public-comic-google-reviews", comicId],
    queryFn: () => fetchPublicComicGoogleReviews(comicId),
    enabled: enabled && !!comicId,
  });
}

export function usePublicBlogs() {
  return useQuery({
    queryKey: ["public-blogs"],
    queryFn: fetchPublicBlogs,
  });
}

export function usePublicBlog(slug: string) {
  return useQuery({
    queryKey: ["public-blog", slug],
    queryFn: () => fetchPublicBlogBySlug(slug),
    enabled: !!slug,
  });
}
