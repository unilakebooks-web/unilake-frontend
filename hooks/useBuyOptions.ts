import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  fetchAdminBuyOptions,
  fetchPublicBuyOptions,
  saveBuyOption,
} from "@/app/actions/buyOption";
import type { BuyOptionKey, UpdateBuyOptionPayload } from "@/app/types/buyOption";

/**
 * What the admin saved for the Buy window cards. A failed call leaves `data` undefined, so the
 * window shows its built-in pictures and wording, as it does before anything is saved.
 */
export function usePublicBuyOptions() {
  return useQuery({
    queryKey: ["public-buy-options"],
    queryFn: fetchPublicBuyOptions,
    staleTime: 60 * 1000,
    retry: false,
  });
}

export function useAdminBuyOptions() {
  return useQuery({
    queryKey: ["admin-buy-options"],
    queryFn: fetchAdminBuyOptions,
  });
}

export function useSaveBuyOption() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ key, payload }: { key: BuyOptionKey; payload: UpdateBuyOptionPayload }) =>
      saveBuyOption(key, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-buy-options"] });
      queryClient.invalidateQueries({ queryKey: ["public-buy-options"] });
    },
  });
}
