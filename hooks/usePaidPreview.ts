import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  fetchPaidPreviewSettings,
  fetchPublicPaidPreviewSettings,
  fetchUserPaidPreviews,
  refundPaidPreview,
  savePaidPreviewSettings,
} from "@/app/actions/paidPreview";

/**
 * The paid preview offer. A failed call leaves `data` undefined, so nothing is
 * offered and the page looks as it does without the feature.
 */
export function usePublicPaidPreviewSettings() {
  return useQuery({
    queryKey: ["public-paid-preview-settings"],
    queryFn: fetchPublicPaidPreviewSettings,
    staleTime: 60 * 1000,
    retry: false,
  });
}

/** The customer's own list. A failed call leaves My Orders as it is without the feature. */
export function useUserPaidPreviews() {
  return useQuery({
    queryKey: ["user-paid-previews"],
    queryFn: fetchUserPaidPreviews,
    retry: false,
  });
}

export function usePaidPreviewSettings() {
  return useQuery({
    queryKey: ["admin-paid-preview-settings"],
    queryFn: fetchPaidPreviewSettings,
  });
}

export function useSavePaidPreviewSettings() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: savePaidPreviewSettings,
    onSuccess: (saved) => {
      queryClient.setQueryData(["admin-paid-preview-settings"], saved);
    },
  });
}

export function useRefundPaidPreview(orderId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: refundPaidPreview,
    // Also after a refusal: it means the screen is stale.
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["admin-order", orderId] }),
  });
}
