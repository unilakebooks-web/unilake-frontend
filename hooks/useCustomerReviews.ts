import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  fetchCustomerReviews,
  createCustomerReview,
  toggleCustomerReviewStatus,
  setCustomerReviewWaitScreen,
  deleteCustomerReview,
  reorderCustomerReviews,
} from "@/app/actions/customerReview";

export function useCustomerReviews() {
  return useQuery({
    queryKey: ["admin-customer-reviews"],
    queryFn: fetchCustomerReviews,
  });
}

export function useCreateCustomerReview() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: createCustomerReview,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-customer-reviews"] });
    },
  });
}

export function useToggleCustomerReviewStatus() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: toggleCustomerReviewStatus,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-customer-reviews"] });
    },
  });
}

export function useSetCustomerReviewWaitScreen() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: setCustomerReviewWaitScreen,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-customer-reviews"] });
    },
  });
}

export function useDeleteCustomerReview() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: deleteCustomerReview,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-customer-reviews"] });
    },
  });
}

export function useReorderCustomerReviews() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: reorderCustomerReviews,
    // The answer is the full list in the saved order: put it straight in the
    // cache so the screen does not flash while a refetch runs.
    onSuccess: (reviews) => {
      queryClient.setQueryData(["admin-customer-reviews"], reviews);
    },
  });
}
