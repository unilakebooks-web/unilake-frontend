"use client";

import { useState } from "react";
import { IndianRupee } from "lucide-react";
import type { StatsRange } from "@/app/types/stats";
import type { RevenueRecordKind } from "@/app/types/revenueRecords";
import { RangeSelector } from "@/components/admin/overview/RangeSelector";
import { CustomRangeInputs } from "@/components/admin/overview/CustomRangeInputs";
import { RevenueRecordsPanel } from "@/components/admin/revenue/RevenueRecordsPanel";
import { GstSummaryPanel } from "@/components/admin/revenue/GstSummaryPanel";
import { defaultCustomRange, formatCustomRange, type CustomRange } from "@/lib/statsRange";
import { cn } from "@/lib/utils";

const TABS: { kind: RevenueRecordKind; label: string }[] = [
  { kind: "book-revenue", label: "Book revenue" },
  { kind: "book-refunds", label: "Book refunds" },
  { kind: "preview-revenue", label: "Paid preview revenue" },
  { kind: "preview-refunds", label: "Paid preview refunds" },
];

const RANGE_SUBTITLE: Record<StatsRange, string> = {
  "7d": "Last 7 days",
  "30d": "Last 30 days",
  all: "All time",
};

/**
 * Book and paid preview money apart: revenue and refunds of each in its own tab, every record behind
 * the figures of the Overview, for the same dates.
 */
export default function RevenuePage() {
  // "gst" is the monthly GST summary, which has its own month picker instead of the date range.
  const [kind, setKind] = useState<RevenueRecordKind | "gst">("book-revenue");
  const [range, setRange] = useState<StatsRange>("30d");
  const [custom, setCustom] = useState<CustomRange | null>(null);

  return (
    <div className="space-y-5 max-w-6xl mx-auto py-2">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-[#914A8C]/10 flex items-center justify-center shrink-0">
            <IndianRupee className="w-6 h-6 text-[#914A8C]" />
          </div>
          <div className="min-w-0">
            <h1 className="text-2xl font-black text-[#914A8C] uppercase tracking-wide">Revenue</h1>
            <p className="text-sm font-semibold text-neutral-500 truncate">
              {kind === "gst" ? "GST summary by month" : custom ? formatCustomRange(custom) : RANGE_SUBTITLE[range]}
            </p>
          </div>
        </div>
        {kind !== "gst" && (
          <RangeSelector
            value={range}
            onChange={(next) => {
              setRange(next);
              setCustom(null);
            }}
            isCustom={custom !== null}
            onCustom={() => setCustom((current) => current ?? defaultCustomRange())}
          />
        )}
      </div>

      {kind !== "gst" && custom && <CustomRangeInputs value={custom} onChange={setCustom} />}

      <div
        role="tablist"
        aria-label="Revenue and refunds"
        className="flex flex-wrap gap-1 bg-white/70 backdrop-blur-sm p-1 rounded-2xl border border-[#914A8C]/15 shadow-sm w-fit max-w-full"
      >
        {[{ kind: "gst" as const, label: "GST summary" }, ...TABS].map((tab) => {
          const active = tab.kind === kind;
          return (
            <button
              key={tab.kind}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setKind(tab.kind)}
              className={cn(
                "px-3.5 py-1.5 rounded-xl text-xs font-bold transition-colors whitespace-nowrap",
                active
                  ? "bg-[#914A8C] text-white shadow-sm"
                  : "text-[#914A8C]/70 hover:bg-[#914A8C]/10 hover:text-[#914A8C]"
              )}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Keyed by tab so the page and the narrowed figure start again on each tab. */}
      {kind === "gst" ? (
        <GstSummaryPanel />
      ) : (
        <RevenueRecordsPanel key={kind} kind={kind} range={range} custom={custom ?? undefined} />
      )}
    </div>
  );
}
