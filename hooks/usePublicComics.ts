import { useQuery } from "@tanstack/react-query";
import { fetchPublicComics, fetchPublicComic } from "@/app/actions/comic";
import { fetchThemes } from "@/app/actions/theme";
import { ALL_BOOKS_QUERY_KEY } from "@/components/home/allBooksQuery";
import { normalizeComicFilters, type ComicTagFilters } from "@/lib/comicTags";

// The server pages hand this list and the countries over with these same keys (components/home/comicListHandover.ts).
export function usePublicComics(filters?: ComicTagFilters) {
  return useQuery({
    queryKey: ["public-comics", normalizeComicFilters(filters)],
    queryFn: () => fetchPublicComics(filters),
  });
}

/** Every published book, unfiltered (the books list at the end of a blog post). */
export function useAllBooks() {
  return useQuery({
    queryKey: ALL_BOOKS_QUERY_KEY,
    queryFn: () => fetchPublicComics(),
  });
}

export function usePublicComic(comicId: string) {
  return useQuery({
    queryKey: ["public-comic", comicId],
    queryFn: () => fetchPublicComic(comicId),
    enabled: !!comicId,
  });
}

export function useLatestPublicComics(excludeComicId?: string, count = 4) {
  const query = useQuery({
    queryKey: ["public-comics-latest"],
    queryFn: () => fetchPublicComics(),  // no filters → all published comics
  });

  // Derive: exclude current comic, take the first `count`. The API already
  // follows the admin's Arrange Books order (a bestseller badge does not move a
  // book) - so despite the hook's name these are the top picks, not strictly the latest.
  const comics = query.data
    ?.filter((c) => c.id !== excludeComicId)
    .slice(0, count) ?? [];

  return { ...query, data: comics };
}

export function usePublicThemes() {
  return useQuery({
    queryKey: ["public-themes"],
    queryFn: () => fetchThemes(),
  });
}

import { fetchPublicCountries } from "@/app/actions/country";

// Handed over by the server pages with this same key (components/home/comicListHandover.ts).
export function usePublicCountries() {
  return useQuery({
    queryKey: ["public-countries"],
    queryFn: fetchPublicCountries,
    staleTime: 1000 * 60 * 60, // 1 hour
  });
}
