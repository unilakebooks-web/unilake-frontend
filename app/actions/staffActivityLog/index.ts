import api from "@/app/lib/axios";
import type {
  StaffActivityFilters,
  StaffActivityResponse,
} from "@/app/types/staffActivityLog";

// ============================================================
// ADMIN (/api/admin/activity-log)
// ============================================================

export async function fetchStaffActivityLog(
  filters?: StaffActivityFilters
): Promise<StaffActivityResponse> {
  const params = new URLSearchParams();

  if (filters?.page) params.append("page", String(filters.page));
  if (filters?.pageSize) params.append("pageSize", String(filters.pageSize));
  if (filters?.userId) params.append("userId", filters.userId);
  if (filters?.route) params.append("route", filters.route);
  if (filters?.from) params.append("from", filters.from);
  if (filters?.to) params.append("to", filters.to);

  const query = params.toString();
  const { data } = await api.get<StaffActivityResponse>(
    `/api/admin/activity-log${query ? `?${query}` : ""}`
  );
  return data;
}
