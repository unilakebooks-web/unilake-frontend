import { useQuery } from "@tanstack/react-query";
import { fetchFunnelStats } from "@/app/actions/stats/funnel";
import type { StatsRange } from "@/app/types/stats";

export function useFunnelStats(range: StatsRange) {
  return useQuery({
    queryKey: ["admin-stats-funnel", range],
    queryFn: () => fetchFunnelStats(range),
  });
}
