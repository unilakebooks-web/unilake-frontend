"use client";

import { useState } from "react";
import { Filter } from "lucide-react";
import { OverviewPanel } from "@/components/admin/overview/OverviewPanel";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useFunnelStats } from "@/hooks/useFunnelStats";
import { ComicPagesProgress } from "./ComicPagesProgress";
import { ReaderStops } from "./ReaderStops";
import type { FunnelCounts, FunnelRow } from "@/app/types/funnel";
import type { StatsRange } from "@/app/types/stats";
import type { CustomRange } from "@/lib/statsRange";

const ALL_BOOKS = "all";

const STEPS: { key: keyof FunnelCounts; label: string }[] = [
  { key: "started", label: "Books started" },
  { key: "photoUploaded", label: "Photo uploaded" },
  { key: "previewRequested", label: "Preview requested" },
  { key: "previewProduced", label: "Preview produced" },
  { key: "signedIn", label: "Signed in after preview" },
  { key: "deliveryFilled", label: "Delivery details filled" },
  { key: "checkoutStarted", label: "Checkout started" },
  { key: "paid", label: "Paid" },
  { key: "shipped", label: "Shipped" },
  { key: "delivered", label: "Delivered" },
];

/**
 * How far the books started in the selected range have got.
 *
 * These are attempts, not visitors: the text under the table says so, because
 * the numbers are easy to read as people.
 */
export function BooksFunnel({
  range,
  custom,
}: {
  range: StatsRange;
  custom?: CustomRange;
}) {
  const [comicId, setComicId] = useState(ALL_BOOKS);
  const { data, isLoading, error, refetch } = useFunnelStats(range, custom);

  const comics = data?.comics ?? [];
  // A comic picked earlier may have no books in a shorter range.
  const selected = comics.find((comic) => comic.comicId === comicId);
  const shown: FunnelRow[] = selected ? [selected] : comics;

  const counts = STEPS.map(({ key, label }) => ({
    label,
    count: shown.reduce((sum, comic) => sum + comic[key], 0),
  }));

  return (
    <OverviewPanel
      title="Books started and how far they got"
      icon={Filter}
      isLoading={isLoading}
      error={error}
      onRetry={() => refetch()}
      skeletonRows={5}
      // The comic list is wide: on a phone it goes under the title instead of cutting the title off.
      className="[&>header]:flex-wrap"
      action={
        comics.length > 0 && (
          <Select
            value={selected ? selected.comicId : ALL_BOOKS}
            onValueChange={(value) => setComicId(value ?? ALL_BOOKS)}
          >
            <SelectTrigger
              aria-label="Comic"
              className="w-40 sm:w-56 h-8 text-xs rounded-xl bg-white border-[#914A8C]/15"
            >
              <SelectValue>{selected?.title ?? "All comics"}</SelectValue>
            </SelectTrigger>
            <SelectContent className="rounded-xl">
              <SelectItem value={ALL_BOOKS} className="text-xs">
                All comics
              </SelectItem>
              {comics.map((comic) => (
                <SelectItem
                  key={comic.comicId}
                  value={comic.comicId}
                  className="text-xs"
                >
                  {comic.title}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )
      }
    >
      {comics.length === 0 ? (
        <p className="text-sm text-neutral-500 py-6 text-center">
          No books were started in this period.
        </p>
      ) : (
        <>
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs text-neutral-500 border-b border-neutral-100">
                <th className="py-2 pr-3 font-semibold">Step</th>
                <th className="py-2 px-3 font-semibold text-right">Books</th>
                <th className="py-2 pl-3 font-semibold text-right">
                  Kept from step before
                </th>
              </tr>
            </thead>
            <tbody>
              {counts.map((step, index) => {
                const before = index > 0 ? counts[index - 1].count : 0;

                return (
                  <tr key={step.label} className="border-b border-neutral-100">
                    <td className="py-2 pr-3 font-semibold text-neutral-700">
                      {step.label}
                    </td>
                    <td className="py-2 px-3 text-right font-bold text-neutral-900 tabular-nums">
                      {step.count}
                    </td>
                    <td className="py-2 pl-3 text-right text-neutral-500 tabular-nums">
                      {before > 0
                        ? `${Math.round((step.count / before) * 100)}%`
                        : "-"}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <p className="mt-3 text-xs text-neutral-500">
            These are books started, not visitors: one person who tries again is
            counted again. Each book counts on the day it was started, up to the
            furthest step it reached. Admin sample books are left out. Page views
            and where visitors came from are not counted. Older unpaid books may
            show fewer steps once their files or details are deleted.
          </p>
          {selected && (
            <ComicPagesProgress comicId={selected.comicId} range={range} custom={custom} />
          )}
          {selected && <ReaderStops comicId={selected.comicId} range={range} custom={custom} />}
        </>
      )}
    </OverviewPanel>
  );
}
