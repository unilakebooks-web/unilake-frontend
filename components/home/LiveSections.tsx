"use client";

import { useQuery } from "@tanstack/react-query";
import HappyCustomers from "./HappyCustomers";
import OurTeam from "./OurTeam";
import HomeFaq from "./HomeFaq";
import LatestBlogs from "./LatestBlogs";
import {
  fetchPublicBlogsOrThrow,
  fetchPublicCustomerReviewsOrThrow,
  fetchPublicFaqsOrThrow,
  fetchPublicTeamMembersOrThrow,
} from "@/app/actions/public";
import type { CustomerReview } from "@/app/types/customerReview";
import type { TeamMember } from "@/app/types/teamMember";
import type { Faq } from "@/app/types/faq";
import type { BlogListItem } from "@/app/types/blog";

/**
 * The home page is cached, so what it was built with can be out of date. These show that list at once and then
 * ask for the current one in the browser. A failed request keeps what is on screen.
 */
function useFreshList<T>(key: string, fetchList: () => Promise<T[]>, builtWith: T[]): T[] {
  const { data } = useQuery({
    queryKey: [key],
    queryFn: fetchList,
    initialData: builtWith,
    // The age of the built list is unknown to the browser, so it counts as old and is asked for again.
    initialDataUpdatedAt: 0,
  });
  return data ?? builtWith;
}

export function LiveHappyCustomers({ reviews }: { reviews: CustomerReview[] }) {
  const current = useFreshList("home-reviews", fetchPublicCustomerReviewsOrThrow, reviews);
  return current.length > 0 ? <HappyCustomers reviews={current} /> : null;
}

export function LiveOurTeam({ members }: { members: TeamMember[] }) {
  const current = useFreshList("home-team", fetchPublicTeamMembersOrThrow, members);
  return current.length > 0 ? <OurTeam members={current} /> : null;
}

export function LiveHomeFaq({ faqs }: { faqs: Faq[] }) {
  return <HomeFaq faqs={useFreshList("home-faqs", () => fetchPublicFaqsOrThrow("HOME"), faqs)} />;
}

export function LiveLatestBlogs({ blogs }: { blogs: BlogListItem[] }) {
  return <LatestBlogs blogs={useFreshList("home-blogs", fetchPublicBlogsOrThrow, blogs)} />;
}
