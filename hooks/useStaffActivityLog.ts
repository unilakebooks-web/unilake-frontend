import { useQuery } from "@tanstack/react-query";
import { fetchStaffActivityLog } from "@/app/actions/staffActivityLog";
import type { StaffActivityFilters } from "@/app/types/staffActivityLog";

export function useStaffActivityLog(filters?: StaffActivityFilters) {
  return useQuery({
    queryKey: ["admin-activity-log", filters],
    queryFn: () => fetchStaffActivityLog(filters),
  });
}
