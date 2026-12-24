// Response of GET /api/admin/stats/funnel/readers: one comic, page by page, how many times readers looked at it.
import type { StatsRange } from "@/app/types/stats";

export interface ReaderStopRow {
  pageNumber: number;
  /** Part of the free preview. */
  isPreviewPage: boolean;
  views: number;
  /** Views as a percent of page 1, one decimal. Null while page 1 has no views. */
  percentOfFirst: number | null;
}

export interface ReaderStops {
  range: StatsRange | "custom";
  from?: string;
  to?: string;
  comicId: string;
  title: string;
  /** False while the backend switch is off: an empty table then means "not counting", not "nobody read". */
  trackingOn: boolean;
  pages: ReaderStopRow[];
}
