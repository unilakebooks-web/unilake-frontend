import type { Metadata } from "next";
import NewsletterConfirmView from "@/components/newsletter/NewsletterConfirmView";

// The link in the confirmation email carries a private token in its address: keep the page out of search
// results and keep the token out of any Referer header.
export const metadata: Metadata = {
  title: "Confirm your subscription",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export const dynamic = "force-dynamic";

export default async function NewsletterConfirmPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  return <NewsletterConfirmView token={token} />;
}
