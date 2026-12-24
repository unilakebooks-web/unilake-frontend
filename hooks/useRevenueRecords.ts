import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { fetchComicPageFunnel, fetchRevenueRecords } from "@/app/actions/stats/records";
import type { PreviewFigure, RevenueRecordKind } from "@/app/types/revenueRecords";
import type { StatsRange } from "@/app/types/stats";
import type { CustomRange } from "@/lib/statsRange";

// The Revenue screen. The previous page stays on screen while the next one loads, so paging and
// switching the figure do not flash to a skeleton.
export function useRevenueRecords(
  kind: RevenueRecordKind,
  range: StatsRange,
  custom: CustomRange | undefined,
  bucket: PreviewFigure | null,
  page: number
) {
  return useQuery({
    queryKey: custom
      ? ["admin-revenue-records", kind, "custom", custom.from, custom.to, bucket, page]
      : ["admin-revenue-records", kind, range, bucket, page],
    queryFn: () => fetchRevenueRecords(kind, range, custom, bucket, page),
    placeholderData: keepPreviousData,
  });
}

/** One comic, page by page, for the same dates as the books funnel. */
export function useComicPageFunnel(comicId: string | null, range: StatsRange, custom?: CustomRange) {
  return useQuery({
    queryKey: custom
      ? ["admin-stats-funnel-pages", comicId, "custom", custom.from, custom.to]
      : ["admin-stats-funnel-pages", comicId, range],
    queryFn: () => fetchComicPageFunnel(comicId!, range, custom),
    enabled: comicId !== null,
  });
}
