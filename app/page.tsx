import type { Metadata } from "next";
import { HydrationBoundary } from "@tanstack/react-query";
import HomeHeaderSection from "@/components/home/HomeHeaderSection";
import Hero from "@/components/home/Hero";
import ChooseStory from "@/components/home/ChooseStory";
import GoogleReviews from "@/components/home/GoogleReviews";
import { LiveHappyCustomers, LiveHomeFaq, LiveLatestBlogs, LiveOurTeam } from "@/components/home/LiveSections";
import FeedbackForm from "@/components/home/FaqFeedback";
import Footer from "@/components/home/Footer";
import { NewsletterSection } from "@/components/newsletter/NewsletterSignup";
import JsonLd from "@/components/seo/JsonLd";

import {
  fetchPublicCustomerReviewsOrThrow,
  fetchPublicTeamMembersOrThrow,
  fetchPublicHowItWorksOrThrow,
  fetchPublicFaqsOrThrow,
  fetchPublicBlogsOrThrow,
  fetchPublicSiteSettingOrThrow,
  fetchPublicPageSeo,
} from "@/app/actions/public";
import { getPublicHeroImagesOrThrow } from "@/app/actions/heroimage";
import { fetchPublicAnnouncementsOrThrow } from "@/app/actions/announcement";
import { fetchPublicComics } from "@/app/actions/comic";
import { fetchPublicCountries } from "@/app/actions/country";
import { isPageRefresh, keepLastGoodPage } from "@/lib/pageRefresh";
import { comicListHandover } from "@/components/home/comicListHandover";
import { absoluteUrl, buildPageMetadata, getSiteSetting, BRAND_ALTERNATE_NAME, BRAND_NAME, SITE_URL } from "@/lib/seo";

/**
 * The admin's SEO text for the home page when saved; otherwise nothing but the canonical, share tags and
 * default share image, so the title and description still come from the site settings (root layout).
 */
export async function generateMetadata(): Promise<Metadata> {
  return buildPageMetadata({ slug: "HOME", path: "/" });
}

/**
 * Built once and refreshed in the background at most every 60 seconds (like the team page), so visitors get a
 * ready page without waiting for the backend, and a change in the admin panel shows within about a minute.
 * A refresh in which any content call fails is abandoned on purpose below, which keeps the last good page. The
 * build itself never fails for that reason. Announcements, reviews, team, FAQs and blogs are also asked for
 * again in the browser.
 */
export const revalidate = 60;

export default async function Home() {
  // The cached lookup answers null both for "nothing saved" and for a failure, so a refresh that got null asks
  // again with a call that throws.
  const setting = (await getSiteSetting()) ?? (isPageRefresh() ? await fetchPublicSiteSettingOrThrow() : null);
  // Only addresses the admin actually saved: the footer's built-in fallback links are not the brand's pages.
  const sameAs = [setting?.instagramUrl, setting?.facebookUrl, setting?.twitterUrl, setting?.youtubeUrl, setting?.linkedinUrl]
    .map((u) => u?.trim())
    .filter((u): u is string => !!u);
  // Only what the admin saved in the site settings, never the footer's built-in fallback contact details.
  const contactEmail = setting?.email?.trim();
  const contactPhone = setting?.phone?.trim();

  const results = await Promise.allSettled([
    fetchPublicCustomerReviewsOrThrow(),
    fetchPublicTeamMembersOrThrow(),
    fetchPublicHowItWorksOrThrow(),
    fetchPublicFaqsOrThrow("HOME"),
    fetchPublicBlogsOrThrow(),
    getPublicHeroImagesOrThrow(),
    fetchPublicAnnouncementsOrThrow(),
    fetchPublicComics(),
    fetchPublicCountries(),
  ]);
  const [reviewsResult, teamResult, howItWorksResult, faqsResult, blogsResult, heroResult, announcementsResult, comicsResult, countriesResult] = results;

  // The last call only checks: the page's title and description swallow a failure and would show the fixed text.
  await keepLastGoodPage(results, fetchPublicPageSeo);

  const reviews = reviewsResult.status === "fulfilled" ? reviewsResult.value : [];
  const members = teamResult.status === "fulfilled" ? teamResult.value : [];
  const howItWorksData = howItWorksResult.status === "fulfilled" ? howItWorksResult.value : null;
  const homeFaqs = faqsResult.status === "fulfilled" ? faqsResult.value : [];
  const blogs = blogsResult.status === "fulfilled" ? blogsResult.value : [];
  // Undefined only if the call failed, which happens during the build or in development: Hero then tries itself.
  const heroSlides = heroResult.status === "fulfilled" ? heroResult.value : undefined;
  // Loaded here so the banner is in the first HTML: fetched in the browser it arrived a moment after the page
  // and pushed the header down, so a click aimed at a nav link missed it. Only a non-empty list is handed over;
  // otherwise the banner loads itself as before.
  const loadedAnnouncements = announcementsResult.status === "fulfilled" ? announcementsResult.value : [];
  const announcements = loadedAnnouncements.length > 0 ? loadedAnnouncements : undefined;

  // The book list and the countries are handed to the story section and the header (see comicListHandover).
  const handover = comicListHandover(comicsResult, countriesResult);

  return (
    <main className="min-h-screen bg-[#F8E7D2] overflow-x-hidden">
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@graph": [
            {
              "@type": "WebSite",
              "@id": `${SITE_URL}/#website`,
              name: BRAND_NAME,
              alternateName: BRAND_ALTERNATE_NAME,
              url: SITE_URL,
            },
            {
              "@type": "Organization",
              "@id": `${SITE_URL}/#organization`,
              name: BRAND_NAME,
              alternateName: BRAND_ALTERNATE_NAME,
              url: SITE_URL,
              logo: absoluteUrl("/assets/home_page/logo.png"),
              ...(sameAs.length > 0 && { sameAs }),
              ...((contactEmail || contactPhone) && {
                contactPoint: {
                  "@type": "ContactPoint",
                  contactType: "customer support",
                  ...(contactEmail && { email: contactEmail }),
                  ...(contactPhone && { telephone: contactPhone }),
                },
              }),
            },
          ],
        }}
      />

      {/* ================= NAVBAR ================= */}

      {/* Wraps the header too: its country picker reads the countries handed over above. */}
      <HydrationBoundary state={handover}>
        <HomeHeaderSection announcements={announcements} />


        {/*Home Page */}
        <Hero heroImages={heroSlides} />
        < ChooseStory howItWorks={howItWorksData} />
      </HydrationBoundary>
      <LiveHappyCustomers reviews={reviews} />
      <GoogleReviews />
      <LiveOurTeam members={members} />
      
      <LiveHomeFaq faqs={homeFaqs} />
      <FeedbackForm />
      <LiveLatestBlogs blogs={blogs} />
      <NewsletterSection source="home" />
      <Footer />

    </main>
  );
}