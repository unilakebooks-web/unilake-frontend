import api from "@/app/lib/axios";
import type { CustomRange } from "@/lib/statsRange";
import type {
  ContentHealth,
  StatsRange,
  StatsSummary,
  StatsTimeseries,
} from "@/app/types/stats";

// ============================================================
// ADMIN OVERVIEW (/api/admin/stats)
// ============================================================
//
// Three calls rather than one so the dashboard can render progressively - the
// triage band paints off /summary without waiting on the chart, and one failing
// aggregate degrades a single panel instead of blanking the page.
//
// The axios interceptor in app/lib/axios.ts already unwraps the
// { success, data } envelope, so these return the payload directly.

// A custom window (two India days, both included) is sent as from and to and
// replaces the preset; without one the request is exactly what it always was.
export function statsRangeQuery(range: StatsRange, custom?: CustomRange): string {
  return custom ? `from=${custom.from}&to=${custom.to}` : `range=${range}`;
}

export async function fetchStatsSummary(
  range: StatsRange,
  custom?: CustomRange
): Promise<StatsSummary> {
  const { data } = await api.get<StatsSummary>(
    `/api/admin/stats/summary?${statsRangeQuery(range, custom)}`
  );
  return data;
}

export async function fetchStatsTimeseries(
  range: StatsRange,
  custom?: CustomRange
): Promise<StatsTimeseries> {
  const { data } = await api.get<StatsTimeseries>(
    `/api/admin/stats/timeseries?${statsRangeQuery(range, custom)}`
  );
  return data;
}

// No range parameter - storefront configuration is always a statement about
// right now, and nothing on it varies with a date window.
export async function fetchContentHealth(): Promise<ContentHealth> {
  const { data } = await api.get<ContentHealth>(
    "/api/admin/stats/content-health"
  );
  return data;
}
