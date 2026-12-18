import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  createDataRequest,
  fetchDataRequestExport,
  fetchDataRequests,
  fetchErasurePreview,
  refuseDataRequest,
  runDataRequest,
} from "@/app/actions/dataRequest";
import type { DataRequestsFilters } from "@/app/types/dataRequest";

/** How often the open screen refreshes itself, in milliseconds. */
const STATUS_REFRESH_MS = 60_000;

const QUERY_KEY = ["admin-data-requests"];

export function useDataRequests(filters?: DataRequestsFilters) {
  return useQuery({
    queryKey: [...QUERY_KEY, filters],
    queryFn: () => fetchDataRequests(filters),
    refetchInterval: STATUS_REFRESH_MS,
  });
}

/** Read afresh each time the dialog opens: an old preview must not be what the admin confirms. */
export function useErasurePreview(id: string) {
  return useQuery({
    queryKey: ["admin-data-request-preview", id],
    queryFn: () => fetchErasurePreview(id),
    gcTime: 0,
    refetchOnWindowFocus: false,
  });
}

// A refused action means the screen is out of date, so the list is read again either way.
function useInvalidateDataRequests() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: QUERY_KEY });
}

export function useCreateDataRequest() {
  const invalidate = useInvalidateDataRequests();
  return useMutation({ mutationFn: createDataRequest, onSettled: invalidate });
}

export function useExportDataRequest() {
  const invalidate = useInvalidateDataRequests();
  return useMutation({ mutationFn: fetchDataRequestExport, onSettled: invalidate });
}

export function useRunDataRequest() {
  const invalidate = useInvalidateDataRequests();
  return useMutation({ mutationFn: runDataRequest, onSettled: invalidate });
}

export function useRefuseDataRequest() {
  const invalidate = useInvalidateDataRequests();
  return useMutation({ mutationFn: refuseDataRequest, onSettled: invalidate });
}
