import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  cancelMyErasure,
  fetchMyDataExport,
  fetchMyErasure,
  requestMyErasure,
} from "@/app/actions/dataRequest";

const QUERY_KEY = ["my-data-erasure"];

export function useMyErasure() {
  return useQuery({ queryKey: QUERY_KEY, queryFn: fetchMyErasure });
}

/** A mutation, so that a copy is built only when asked for and is never cached. */
export function useDownloadMyData() {
  return useMutation({ mutationFn: fetchMyDataExport });
}

// A refused action means the screen is out of date, so the request is read again either way.
export function useRequestMyErasure() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: requestMyErasure,
    onSettled: () => queryClient.invalidateQueries({ queryKey: QUERY_KEY }),
  });
}

export function useCancelMyErasure() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: cancelMyErasure,
    onSettled: () => queryClient.invalidateQueries({ queryKey: QUERY_KEY }),
  });
}
