import { useQuery, useMutation, useQueryClient, keepPreviousData } from "@tanstack/react-query";
import { fetchCouponOffers } from "@/app/actions/session";
import {
  fetchCoupons,
  fetchCouponBatch,
  setCouponBatchStatus,
  createCoupon,
  createBulkCoupons,
  updateCoupon,
  toggleCouponStatus,
  deleteCoupon,
  searchCouponCustomers,
} from "@/app/actions/coupon";
import type { CouponInput, CouponListFilters, CouponOffer } from "@/app/types/coupon";

export function useCoupons(filters?: CouponListFilters) {
  return useQuery({
    queryKey: ["coupons", filters],
    queryFn: () => fetchCoupons(filters),
    // Keep showing the last list while a search or page change loads, instead of flashing skeletons.
    placeholderData: keepPreviousData,
  });
}

/** The codes of one batch, for an opened batch row. Under "coupons", so every coupon change refreshes it. */
export function useCouponBatch(batchId: string) {
  return useQuery({
    queryKey: ["coupons", "batch", batchId],
    queryFn: () => fetchCouponBatch(batchId),
  });
}

export function useSetCouponBatchStatus() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ batchId, isActive }: { batchId: string; isActive: boolean }) =>
      setCouponBatchStatus(batchId, isActive),
    // Also after a failure: the batch may have changed or gone in another tab.
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ["coupons"] });
    },
  });
}

export function useCreateCoupon() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: createCoupon,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["coupons"] });
    },
  });
}

export function useCreateBulkCoupons() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ payload, quantity }: { payload: CouponInput; quantity: number }) =>
      createBulkCoupons(payload, quantity),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["coupons"] });
    },
  });
}

export function useUpdateCoupon() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: Partial<CouponInput> }) =>
      updateCoupon(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["coupons"] });
    },
  });
}

export function useToggleCouponStatus() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
      toggleCouponStatus(id, isActive),
    // Returned so the mutation stays pending until the list has re-sorted, which blocks a second click on a row
    // that has moved under the pointer.
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["coupons"] }),
  });
}

export function useDeleteCoupon() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: deleteCoupon,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["coupons"] });
    },
  });
}

export function useCouponCustomerSearch(search: string) {
  const text = search.trim();
  return useQuery({
    queryKey: ["coupon-customers", text],
    queryFn: () => searchCouponCustomers(text),
    enabled: text.length >= 2,
  });
}

const NO_OFFERS: CouponOffer[] = [];

/**
 * Coupons that fit this checkout. `keyParts` (country, cover) are in the query key so the
 * list is fetched again when they change. Errors are silent: the typed-code box always works.
 */
export function useCouponOffers(
  sessionId: string,
  enabled: boolean,
  keyParts: (string | null)[]
) {
  const query = useQuery({
    queryKey: ["coupon-offers", sessionId, ...keyParts],
    queryFn: async () => {
      try {
        return await fetchCouponOffers(sessionId);
      } catch {
        return NO_OFFERS;
      }
    },
    enabled,
  });
  return { offers: enabled ? (query.data ?? NO_OFFERS) : NO_OFFERS, refresh: query.refetch };
}
