import type { Metadata } from "next";
import NewsletterConfirmView from "@/components/newsletter/NewsletterConfirmView";

// The link in the confirmation email carries a private token: keep the page out of search results and keep
// the token out of any Referer header.
export const metadata: Metadata = {
  title: "Confirm your subscription",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export const dynamic = "force-dynamic";

export default async function NewsletterConfirmPage({
  searchParams,
}: {
  searchParams: Promise<{ t?: string | string[] }>;
}) {
  const { t } = await searchParams;
  const token = typeof t === "string" ? t : "";
  return <NewsletterConfirmView token={token} />;
}
