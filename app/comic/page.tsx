import { HydrationBoundary } from "@tanstack/react-query";
import ComicIndex from "@/components/comic/ComicIndex";
import { comicListHandover, isPageRefresh } from "@/components/home/comicListHandover";
import { fetchPublicComics } from "@/app/actions/comic";
import { fetchPublicCountries } from "@/app/actions/country";

/**
 * Built once and refreshed in the background at most every 60 seconds, so visitors get a ready page without
 * waiting for the backend; new books and the admin's SEO text show within about a minute. A refresh that cannot
 * load the books fails on purpose, which keeps the last good page.
 *
 * The catalogue itself is a client component; its unfiltered book list is handed to it below, so the cards are in
 * the first HTML and only filtered results load in the browser.
 *
 * No loading placeholder (Suspense or loading.tsx) on purpose: with one, the catalogue arrives in a hidden block
 * that only a script reveals, so crawlers that do not run scripts would see the placeholder instead of the books;
 * and a loading.tsx here would also wrap /comic/[slug], whose layout must be able to answer 404 or redirect.
 */
export const revalidate = 60;

export default async function ComicIndexPage() {
  const [comicsResult, countriesResult] = await Promise.allSettled([
    fetchPublicComics(),
    fetchPublicCountries(),
  ]);
  if (comicsResult.status === "rejected" && isPageRefresh()) throw new Error("Could not refresh the book list page");

  return (
    <HydrationBoundary state={comicListHandover(comicsResult, countriesResult)}>
      <ComicIndex />
    </HydrationBoundary>
  );
}
