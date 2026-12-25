import type { Metadata } from "next";
import ReviewLinkView from "@/components/reviews/ReviewLinkView";

// The link in the review request email carries a private token: keep the page out of search results and the token
// out of any Referer header (next.config.ts adds the same headers for the whole path).
export const metadata: Metadata = {
  title: "Write a review",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export const dynamic = "force-dynamic";

export default async function ReviewLinkPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  return <ReviewLinkView token={token} />;
}
