import { useQuery } from "@tanstack/react-query";
import { fetchFunnelStats } from "@/app/actions/stats/funnel";
import type { StatsRange } from "@/app/types/stats";
import type { CustomRange } from "@/lib/statsRange";

export function useFunnelStats(range: StatsRange, custom?: CustomRange) {
  return useQuery({
    queryKey: custom
      ? ["admin-stats-funnel", "custom", custom.from, custom.to]
      : ["admin-stats-funnel", range],
    queryFn: () => fetchFunnelStats(range, custom),
  });
}
