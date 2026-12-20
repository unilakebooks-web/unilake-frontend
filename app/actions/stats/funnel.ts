import api from "@/app/lib/axios";
import type { FunnelStats } from "@/app/types/funnel";
import type { StatsRange } from "@/app/types/stats";

export async function fetchFunnelStats(
  range: StatsRange
): Promise<FunnelStats> {
  const { data } = await api.get<FunnelStats>(
    `/api/admin/stats/funnel?range=${range}`
  );
  return data;
}
