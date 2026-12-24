"use client";

import { Skeleton } from "@/components/ui/skeleton";
import { useComicPageFunnel } from "@/hooks/useRevenueRecords";
import { getErrorMessage } from "@/lib/utils";
import type { StatsRange } from "@/app/types/stats";
import type { CustomRange } from "@/lib/statsRange";

const percent = (part: number, whole: number) =>
  whole > 0 ? `${Math.round((part / whole) * 100)}%` : "-";

/**
 * One comic, page by page: in how many of its books each page was asked for and made. It shows
 * where making a book stops, not where a visitor stops reading (that is the next table, ReaderStops).
 */
export function ComicPagesProgress({
  comicId,
  range,
  custom,
}: {
  comicId: string;
  range: StatsRange;
  custom?: CustomRange;
}) {
  const { data, isLoading, error } = useComicPageFunnel(comicId, range, custom);

  if (isLoading) return <Skeleton className="mt-5 h-32 w-full rounded-xl bg-[#F8E7D2]/70" />;
  if (error || !data) {
    return (
      <p className="mt-5 text-sm text-red-600">
        Couldn&apos;t load the pages: {getErrorMessage(error, "Network error")}
      </p>
    );
  }

  return (
    <div className="mt-6">
      <h3 className="text-[11px] font-bold text-[#914A8C] uppercase tracking-wider mb-2">
        Page by page: {data.title}
      </h3>
      {data.pages.length === 0 ? (
        <p className="text-sm text-neutral-500 py-4">This comic has no pages yet.</p>
      ) : (
        <>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-neutral-500 border-b border-neutral-100">
                  <th className="py-2 pr-3 font-semibold">Page</th>
                  <th className="py-2 px-3 font-semibold text-right">Asked for</th>
                  <th className="py-2 px-3 font-semibold text-right">Made</th>
                  <th className="py-2 pl-3 font-semibold text-right">Of books started</th>
                </tr>
              </thead>
              <tbody>
                {data.pages.map((page) => (
                  <tr key={page.pageId} className="border-b border-neutral-100">
                    <td className="py-2 pr-3 font-semibold text-neutral-700">
                      Page {page.pageNumber}
                      <span className="ml-2 text-xs font-normal text-neutral-500">
                        {page.isPreviewPage ? "free preview" : "full book"}
                      </span>
                    </td>
                    <td className="py-2 px-3 text-right tabular-nums">{page.asked}</td>
                    <td className="py-2 px-3 text-right font-bold text-neutral-900 tabular-nums">{page.made}</td>
                    <td className="py-2 pl-3 text-right text-neutral-500 tabular-nums">
                      {percent(page.made, data.started)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-3 text-xs text-neutral-500">
            {data.started} {data.started === 1 ? "book was" : "books were"} started for this comic in
            this period. Asked for means the book has a version of the page, made means one was
            finished. Only the free preview pages are made before payment. This shows where making a
            book stops, not where a visitor stops reading.
          </p>
        </>
      )}
    </div>
  );
}
