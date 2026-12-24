import api from "@/app/lib/axios";
import { CustomerReview } from "@/app/types/customerReview";
import { TeamMember } from "@/app/types/teamMember";
import { SubmitFeedbackPayload } from "@/app/types/publicFeedback";
import { SubmitContactEnquiryPayload } from "@/app/types/contactEnquiry";
import { HowItWorks } from "@/app/types/howItWorks";
import { Faq, FaqPlacement } from "@/app/types/faq";
import { Blog, BlogListItem } from "@/app/types/blog";
import { SitePage, SitePageSlug } from "@/app/types/sitePage";
import { SiteSetting } from "@/app/types/siteSetting";
import { GoogleReview } from "@/app/types/googleReview";
import type { PageSeoPublic } from "@/lib/seo";

export async function fetchPublicCustomerReviews(): Promise<CustomerReview[]> {
  try {
    const { data } = await api.get<CustomerReview[]>("/api/public/customer-reviews");
    return data || [];
  } catch {
    return [];
  }
}

/** Same list, but a failed call throws, so a cached page or the screen can keep what it already has. */
export async function fetchPublicCustomerReviewsOrThrow(): Promise<CustomerReview[]> {
  const { data } = await api.get<CustomerReview[]>("/api/public/customer-reviews");
  return data || [];
}

/**
 * Active Google reviews, newest first.
 *
 * Returns [] on failure, like the other homepage content fetches - a
 * testimonials section that cannot load should disappear, not take the
 * homepage down with it.
 */
export async function fetchPublicGoogleReviews(): Promise<GoogleReview[]> {
  try {
    const { data } = await api.get<GoogleReview[]>("/api/public/google-reviews");
    return data || [];
  } catch {
    return [];
  }
}

/** The active reviews the admin picked for one book; [] on failure, like the other review lists. */
export async function fetchPublicComicGoogleReviews(comicId: string): Promise<GoogleReview[]> {
  try {
    const { data } = await api.get<GoogleReview[]>(`/api/public/comics/${comicId}/google-reviews`);
    return data || [];
  } catch {
    return [];
  }
}

export async function fetchPublicTeamMembers(): Promise<TeamMember[]> {
  try {
    const { data } = await api.get<TeamMember[]>("/api/public/team-members");
    return data || [];
  } catch {
    return [];
  }
}

export async function submitPublicFeedback(payload: SubmitFeedbackPayload): Promise<void> {
  await api.post("/api/public/feedbacks", payload);
}

/**
 * A /contact form submission. Deliberately a different endpoint from
 * submitPublicFeedback - enquiries carry a reply channel and land in their own
 * admin inbox, so the two must never share a destination.
 *
 * Unlike the fetches above, this one lets errors through: a visitor whose
 * message failed to send needs to know it failed.
 */
export async function submitContactEnquiry(
  payload: SubmitContactEnquiryPayload
): Promise<void> {
  await api.post("/api/public/contact-enquiries", payload);
}

export async function fetchPublicHowItWorks(): Promise<HowItWorks | null> {
  try {
    const { data } = await api.get<HowItWorks | null>("/api/public/how-it-works");
    return data;
  } catch {
    return null;
  }
}

/** Same call, but a failure throws (see fetchPublicCustomerReviewsOrThrow). */
export async function fetchPublicHowItWorksOrThrow(): Promise<HowItWorks | null> {
  const { data } = await api.get<HowItWorks | null>("/api/public/how-it-works");
  return data;
}

export async function fetchPublicFaqs(placement: FaqPlacement): Promise<Faq[]> {
  try {
    const { data } = await api.get<Faq[]>(`/api/public/faqs?placement=${placement}`);
    return data || [];
  } catch {
    return [];
  }
}

/** Same list, but a failed call throws (see fetchPublicCustomerReviewsOrThrow). */
export async function fetchPublicFaqsOrThrow(placement: FaqPlacement): Promise<Faq[]> {
  const { data } = await api.get<Faq[]>(`/api/public/faqs?placement=${placement}`);
  return data || [];
}

export async function fetchPublicBlogs(): Promise<BlogListItem[]> {
  try {
    const { data } = await api.get<BlogListItem[]>("/api/public/blogs");
    return data || [];
  } catch {
    return [];
  }
}

/** Same list, but a failed call throws instead of answering an empty list (the sitemap must not cache a list without blogs). */
export async function fetchPublicBlogsOrThrow(): Promise<BlogListItem[]> {
  const { data } = await api.get<BlogListItem[]>("/api/public/blogs");
  return data || [];
}

export async function fetchPublicBlogBySlug(slug: string): Promise<Blog> {
  const { data } = await api.get<Blog>(`/api/public/blogs/${slug}`);
  return data;
}

/**
 * Brand + contact details for the /contact page and the site-wide Footer.
 *
 * Swallows errors and returns null, like fetchPublicHowItWorks. The Footer
 * renders on every page and falls back to its built-in defaults, so a failure
 * here must never take a page down with it.
 */
export async function fetchPublicSiteSetting(): Promise<SiteSetting | null> {
  try {
    const { data } = await api.get<SiteSetting | null>("/api/public/site-settings");
    return data;
  } catch {
    return null;
  }
}

/** Same row, but a failed call throws; null then only means that nothing is saved. */
export async function fetchPublicSiteSettingOrThrow(): Promise<SiteSetting | null> {
  const { data } = await api.get<SiteSetting | null>("/api/public/site-settings");
  return data;
}

/**
 * A published legal page.
 *
 * Deliberately does NOT swallow errors - unlike the settings fetch above. The
 * caller needs the 404 in order to call notFound(); returning null here would
 * force every page to invent its own "missing" state.
 *
 * Errors arrive as { code, message } from the axios interceptor, so callers
 * test `error?.code === "NOT_FOUND"` - there is no `.response` to inspect.
 */
export async function fetchPublicSitePage(
  slug: SitePageSlug
): Promise<SitePage> {
  const { data } = await api.get<SitePage>(`/api/public/site-pages/${slug}`);
  return data;
}

/**
 * Same call as fetchPublicTeamMembers, but a failure THROWS instead of returning
 * []. For the Team page, which is cached and refreshed in the background: a
 * refresh that fails must keep the last good page, not replace it with an empty
 * "No team members found." page. A genuinely empty team still returns [].
 */
export async function fetchPublicTeamMembersOrThrow(): Promise<TeamMember[]> {
  const { data } = await api.get<TeamMember[]>("/api/public/team-members");
  return data || [];
}

/**
 * The SEO text the admin saved for the fixed public pages (only the pages that have a row).
 *
 * Unlike the fetches above this one THROWS on failure: getPageSeo in lib/seo.ts caches the result for five
 * minutes, and a swallowed error would be cached as "no SEO text" for that long. getPageSeo catches it.
 */
export async function fetchPublicPageSeo(): Promise<PageSeoPublic[]> {
  const { data } = await api.get<{ items: PageSeoPublic[] }>("/api/public/page-seo");
  return data?.items ?? [];
}
