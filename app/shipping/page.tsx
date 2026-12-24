import type { Metadata } from "next";
import LegalPageView from "@/components/legal/LegalPageView";
import { fetchPublicSitePage } from "@/app/actions/public";
import { buildPageMetadata } from "@/lib/seo";
import type { SitePage } from "@/app/types/sitePage";

export async function generateMetadata(): Promise<Metadata> {
  return buildPageMetadata({
    slug: "SHIPPING",
    path: "/shipping",
    title: "Shipping and Delivery",
    description: "Where UniLake books are delivered, how long it takes and how to follow your order.",
  });
}

/** Rendered per request - see the note in app/privacy/page.tsx. */
export const dynamic = "force-dynamic";

/** Shown until the admin saves and publishes their own text. It repeats what the FAQ, terms and refund pages say. */
const DEFAULT_PAGE: SitePage = {
  id: null,
  slug: "SHIPPING",
  title: "Shipping and Delivery",
  body: [
    "<h2>Where we deliver</h2>",
    "<p>We currently deliver within India only.</p>",
    "<h2>Delivery charges</h2>",
    "<p>Delivery charges are included in the price of the book.</p>",
    "<h2>How long it takes</h2>",
    "<p>Each book is made for your child. We print and ship it after you click Send to Print.</p>",
    "<p>Usually, your book reaches you in about 7 to 8 working days from the day you send it to print. This includes printing and delivery, and depends a little on your location.</p>",
    "<p>Delivery times are estimates and may vary because of courier delays, holidays, weather or other events outside our control.</p>",
    "<h2>Courier and tracking</h2>",
    "<p>Orders are shipped through Shiprocket and its courier partners. You will receive tracking details by SMS and email once your book is shipped, and you can also follow your order in your account dashboard.</p>",
    "<h2>Your address</h2>",
    "<p>Please make sure your address and phone number are correct. We are not responsible for delays or failed deliveries caused by an incorrect address or an unreachable recipient.</p>",
    "<h2>Damaged or wrong book</h2>",
    '<p>If your book arrives damaged, or you receive a different product from the one you ordered, please <a href="/contact">contact us</a> within 48 hours of delivery. See our <a href="/refund">Refund Policy</a>.</p>',
    "<h2>Cancellation</h2>",
    '<p>Orders cannot be cancelled from your account. If you need to cancel, please <a href="/contact">contact our support team</a>. Orders that have already been shipped cannot be cancelled.</p>',
  ].join(""),
  isActive: true,
  createdAt: null,
  updatedAt: null,
};

export default async function ShippingPage() {
  // As on the About page, any failure shows the built-in text: the footer links here from every page.
  const page = await fetchPublicSitePage("SHIPPING").catch(() => DEFAULT_PAGE);
  return <LegalPageView page={page} />;
}
