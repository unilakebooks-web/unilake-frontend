import api from "@/app/lib/axios";
import type {
  CreateDataRequestPayload,
  DataRequest,
  DataRequestsFilters,
  DataRequestsResponse,
  ErasureOutcome,
  ErasurePreview,
  MyDataExport,
  MyErasure,
  MyErasureRequest,
} from "@/app/types/dataRequest";

// ============================================================
// ADMIN (/api/admin/data-requests)
// ============================================================

export async function fetchDataRequests(
  filters?: DataRequestsFilters
): Promise<DataRequestsResponse> {
  const params = new URLSearchParams();

  if (filters?.status) params.append("status", filters.status);
  if (filters?.page) params.append("page", String(filters.page));
  if (filters?.pageSize) params.append("pageSize", String(filters.pageSize));

  const query = params.toString();
  const { data } = await api.get<DataRequestsResponse>(
    `/api/admin/data-requests${query ? `?${query}` : ""}`
  );
  return data;
}

export async function createDataRequest(
  payload: CreateDataRequestPayload
): Promise<DataRequest> {
  const { data } = await api.post<DataRequest>("/api/admin/data-requests", payload);
  return data;
}

export async function fetchErasurePreview(id: string): Promise<ErasurePreview> {
  const { data } = await api.get<ErasurePreview>(
    `/api/admin/data-requests/${id}/preview`
  );
  return data;
}

export async function fetchDataRequestExport(id: string): Promise<MyDataExport> {
  const { data } = await api.get<MyDataExport>(`/api/admin/data-requests/${id}/export`);
  return data;
}

export async function runDataRequest(id: string): Promise<ErasureOutcome> {
  const { data } = await api.post<ErasureOutcome>(
    `/api/admin/data-requests/${id}/run`,
    { confirm: "ERASE" }
  );
  return data;
}

export async function refuseDataRequest({
  id,
  reason,
}: {
  id: string;
  reason: string;
}): Promise<void> {
  await api.post(`/api/admin/data-requests/${id}/refuse`, { reason });
}

// ============================================================
// SIGNED-IN CUSTOMER (/api/user)
// ============================================================

export async function fetchMyDataExport(): Promise<MyDataExport> {
  const { data } = await api.get<MyDataExport>("/api/user/data-export");
  return data;
}

export async function fetchMyErasure(): Promise<MyErasure> {
  const { data } = await api.get<MyErasure>("/api/user/data-erasure");
  return data;
}

export async function requestMyErasure(): Promise<MyErasureRequest> {
  const { data } = await api.post<MyErasureRequest>("/api/user/data-erasure", {
    confirm: "DELETE",
  });
  return data;
}

export async function cancelMyErasure(): Promise<void> {
  await api.delete("/api/user/data-erasure");
}
