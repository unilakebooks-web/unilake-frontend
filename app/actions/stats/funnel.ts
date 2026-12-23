import api from "@/app/lib/axios";
import type { FunnelStats } from "@/app/types/funnel";
import type { StatsRange } from "@/app/types/stats";
import type { CustomRange } from "@/lib/statsRange";
import { statsRangeQuery } from "@/app/actions/stats";

export async function fetchFunnelStats(
  range: StatsRange,
  custom?: CustomRange
): Promise<FunnelStats> {
  const { data } = await api.get<FunnelStats>(
    `/api/admin/stats/funnel?${statsRangeQuery(range, custom)}`
  );
  return data;
}
