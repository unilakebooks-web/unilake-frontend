import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  cancelBillingDocument,
  fetchAdminBillingDocuments,
  fetchGstSummary,
  fetchMyBillingDocuments,
  fetchOrderBillingDocuments,
  issueRefundDocument,
} from "@/app/actions/billing";
import type { AdminBillingDocumentFilters } from "@/app/types/billing";

/**
 * The customer's own documents. A failed call leaves `data` undefined and `isError` set: the screens then say
 * the bills could not be loaded, with a way to try again.
 */
export function useMyBillingDocuments(enabled = true) {
  return useQuery({
    enabled,
    queryKey: ["my-billing-documents"],
    queryFn: fetchMyBillingDocuments,
    retry: false,
  });
}

export function useAdminBillingDocuments(filters: AdminBillingDocumentFilters) {
  return useQuery({
    queryKey: ["admin-billing-documents", filters],
    queryFn: () => fetchAdminBillingDocuments(filters),
    placeholderData: keepPreviousData,
  });
}

/** The documents of one order and of the paid preview it used. */
export function useOrderBillingDocuments(orderId: string, enabled = true) {
  return useQuery({
    enabled,
    queryKey: ["admin-order-billing-documents", orderId],
    queryFn: () => fetchOrderBillingDocuments(orderId),
    retry: false,
  });
}

export function useCancelBillingDocument() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) => cancelBillingDocument(id, reason),
    // Also after a refusal: it means the screen is stale.
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: ["admin-billing-documents"] }),
        queryClient.invalidateQueries({ queryKey: ["admin-order-billing-documents"] }),
        queryClient.invalidateQueries({ queryKey: ["admin-gst-summary"] }),
      ]),
  });
}

export function useIssueRefundDocument() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      kind,
      originalId,
      body,
    }: {
      kind: "credit-note" | "refund-voucher";
      originalId: string;
      body: { amount?: string; reason: string; refundRef?: string };
    }) => issueRefundDocument(kind, originalId, body),
    // Also after a refusal: it means the screen is stale.
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: ["admin-billing-documents"] }),
        queryClient.invalidateQueries({ queryKey: ["admin-order-billing-documents"] }),
        queryClient.invalidateQueries({ queryKey: ["admin-gst-summary"] }),
      ]),
  });
}

/** The four cards for one month (YYYY-MM). */
export function useGstSummary(month: string) {
  return useQuery({
    queryKey: ["admin-gst-summary", month],
    queryFn: () => fetchGstSummary(month),
    placeholderData: keepPreviousData,
  });
}
