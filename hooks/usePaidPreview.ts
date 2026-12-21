import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  fetchPaidPreviews,
  fetchPaidPreviewSettings,
  fetchPublicPaidPreviewSettings,
  fetchUserPaidPreviews,
  refundPaidPreview,
  retryPaidPreviewRefund,
  savePaidPreviewSettings,
} from "@/app/actions/paidPreview";
import { PAID_PREVIEW_COUNTRY } from "@/lib/paidPreview";
import { useCountryStore } from "@/stores/useCountryStore";
import type { SessionSnapshot } from "@/app/types/session";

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

/**
 * What the preview screen has to offer for this book, read by every place that mentions it: a new
 * purchase (`offered`), or showing one already paid for on another photo (`move`). Neither outside
 * India.
 */
export function usePaidPreviewOffer(snapshot: SessionSnapshot) {
  const { data: settings } = usePublicPaidPreviewSettings();
  const selectedCountry = useCountryStore((state) => state.selectedCountry);
  const purchase = snapshot.paidPreview ?? null;

  const inIndia =
    selectedCountry?.code === PAID_PREVIEW_COUNTRY &&
    (!snapshot.shippingCountry || snapshot.shippingCountry === PAID_PREVIEW_COUNTRY);
  const offered =
    !!settings?.enabled &&
    inIndia &&
    (snapshot.status === "PREVIEW_READY" || snapshot.status === "AWAITING_PAYMENT") &&
    (!purchase ||
      purchase.status === "PENDING" ||
      // Refunded and paid out: the server says it can be bought again.
      (purchase.status === "REFUNDED" && purchase.canBuyAgain === true)) &&
    !snapshot.previewCredit &&
    snapshot.pages.some((page) => !page.isPreviewPage && !page.isPaidPreview);

  return { settings, offered, move: inIndia ? (snapshot.previewMove ?? null) : null };
}

/** The customer's own list. A failed call leaves My Orders as it is without the feature. */
export function useUserPaidPreviews(enabled = true) {
  return useQuery({
    enabled,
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

export function usePaidPreviews(page: number, filters: { status?: string; search?: string } = {}) {
  return useQuery({
    queryKey: ["admin-paid-previews", page, filters.status ?? "", filters.search ?? ""],
    queryFn: () => fetchPaidPreviews(page, filters),
    placeholderData: keepPreviousData,
  });
}

export function useRetryPaidPreviewRefund() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: retryPaidPreviewRefund,
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["admin-paid-previews"] }),
  });
}

export function useRefundPaidPreview() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: refundPaidPreview,
    // Also after a refusal: it means the screen is stale.
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: ["admin-order"] }),
        queryClient.invalidateQueries({ queryKey: ["admin-paid-previews"] }),
      ]),
  });
}
