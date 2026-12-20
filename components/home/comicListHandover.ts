import { dehydrate, QueryClient, type DehydratedState } from "@tanstack/react-query";
import { normalizeComicFilters } from "@/lib/comicTags";
import type { PublicComicListItem } from "@/app/types/comic";
import type { PublicCountry } from "@/app/types/country";

/**
 * What a server page hands to the book grid and the header, so the comic names, descriptions and links are in the
 * first HTML (search engines find the comic pages from there) and the cards do not wait for the countries.
 *
 * The keys are the ones usePublicComics uses with no filter chosen and usePublicCountries uses; change them
 * together. A failed load hands nothing over and the browser loads that list itself, as before.
 */
export function comicListHandover(
  comics: PromiseSettledResult<PublicComicListItem[]>,
  countries: PromiseSettledResult<PublicCountry[]>
): DehydratedState {
  const queryClient = new QueryClient();
  if (comics.status === "fulfilled") {
    queryClient.setQueryData(["public-comics", normalizeComicFilters({})], comics.value);
  }
  if (countries.status === "fulfilled") {
    queryClient.setQueryData(["public-countries"], countries.value);
  }
  return dehydrate(queryClient);
}

/**
 * True when a cached page is being refreshed by the production server (not during the build or in development).
 * The pages that hand over this list throw then if it failed to load, so the last good copy stays.
 */
export function isPageRefresh(): boolean {
  return process.env.NODE_ENV === "production" && process.env.NEXT_PHASE !== "phase-production-build";
}
