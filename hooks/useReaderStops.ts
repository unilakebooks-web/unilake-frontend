import { useQuery } from "@tanstack/react-query";
import { fetchReaderStops } from "@/app/actions/stats/readerStops";
import type { StatsRange } from "@/app/types/stats";
import type { CustomRange } from "@/lib/statsRange";

/** One comic, page by page: how many times readers looked at each page, for the same dates as the books funnel. */
export function useReaderStops(comicId: string | null, range: StatsRange, custom?: CustomRange) {
  return useQuery({
    queryKey: custom
      ? ["admin-stats-reader-stops", comicId, "custom", custom.from, custom.to]
      : ["admin-stats-reader-stops", comicId, range],
    queryFn: () => fetchReaderStops(comicId!, range, custom),
    enabled: comicId !== null,
  });
}
