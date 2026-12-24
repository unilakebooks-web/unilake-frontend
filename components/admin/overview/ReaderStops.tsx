"use client";

import { Skeleton } from "@/components/ui/skeleton";
import { useReaderStops } from "@/hooks/useReaderStops";
import { getErrorMessage } from "@/lib/utils";
import type { StatsRange } from "@/app/types/stats";
import type { CustomRange } from "@/lib/statsRange";

/**
 * One comic, page by page: how many times readers looked at each page, and what share of page 1 that is. It
 * shows where readers stop inside a book. The counts are anonymous totals per page and day: who looked is not
 * known or kept.
 */
export function ReaderStops({
  comicId,
  range,
  custom,
}: {
  comicId: string;
  range: StatsRange;
  custom?: CustomRange;
}) {
  const { data, isLoading, error } = useReaderStops(comicId, range, custom);

  if (isLoading) return <Skeleton className="mt-5 h-32 w-full rounded-xl bg-[#F8E7D2]/70" />;
  if (error || !data) {
    return (
      <p className="mt-5 text-sm text-red-600">
        Couldn&apos;t load where readers stop: {getErrorMessage(error, "Network error")}
      </p>
    );
  }

  const first = data.pages[0]?.views ?? 0;

  return (
    <div className="mt-6">
      <h3 className="text-[11px] font-bold text-[#914A8C] uppercase tracking-wider mb-2">
        Where readers stop: {data.title}
      </h3>
      {data.pages.length === 0 ? (
        <p className="text-sm text-neutral-500 py-4">This comic has no pages yet.</p>
      ) : (
        <>
          {!data.trackingOn && (
            <p className="mb-2 rounded-lg bg-amber-50 border border-amber-200 px-3 py-2 text-xs text-amber-800">
              Counting page views is switched off, so nothing is added to this table yet.
            </p>
          )}
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-neutral-500 border-b border-neutral-100">
                  <th className="py-2 pr-3 font-semibold">Page</th>
                  <th className="py-2 px-3 font-semibold text-right">Views</th>
                  <th className="py-2 pl-3 font-semibold text-right">Of page 1</th>
                </tr>
              </thead>
              <tbody>
                {data.pages.map((page) => (
                  <tr key={page.pageNumber} className="border-b border-neutral-100">
                    <td className="py-2 pr-3 font-semibold text-neutral-700">
                      Page {page.pageNumber}
                      <span className="ml-2 text-xs font-normal text-neutral-500">
                        {page.isPreviewPage ? "free preview" : "full book"}
                      </span>
                    </td>
                    <td className="py-2 px-3 text-right font-bold text-neutral-900 tabular-nums">{page.views}</td>
                    <td className="py-2 pl-3 text-right text-neutral-500 tabular-nums">
                      <div className="flex items-center justify-end gap-2">
                        <div className="hidden sm:block h-2 w-24 rounded-full bg-neutral-100 overflow-hidden" aria-hidden="true">
                          <div
                            className="h-full rounded-full bg-[#914A8C]"
                            style={{ width: `${Math.min(100, page.percentOfFirst ?? 0)}%` }}
                          />
                        </div>
                        <span className="w-12">
                          {page.percentOfFirst === null ? "-" : `${Math.round(page.percentOfFirst)}%`}
                        </span>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-3 text-xs text-neutral-500">
            {first} {first === 1 ? "view" : "views"} of page 1 in this period. A view is a page that was on a reader&apos;s
            screen for a moment, counted once for each browser tab. It covers the free preview, the full book and
            shared links; staff looking at a customer&apos;s book are left out. Nothing about the reader is saved, only
            these totals, and counting only started on the day it was switched on. Pages behind the preview are
            counted once the book is paid for.
          </p>
        </>
      )}
    </div>
  );
}
