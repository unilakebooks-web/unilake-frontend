import { useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { fetchUnreadCounts, markSectionSeen } from "@/app/actions/unread";
import type { UnreadSection } from "@/app/types/unread";

const POLL_MS = 60_000;

/**
 * The sidebar's unread counts. While a staff member is on one of those lists, anything counted there
 * is marked as seen.
 */
export function useUnreadCounts(pathname: string) {
  const queryClient = useQueryClient();
  const { data } = useQuery({
    queryKey: ["admin-unread"],
    queryFn: fetchUnreadCounts,
    refetchInterval: POLL_MS,
  });
  const { mutate } = useMutation({
    mutationFn: (section: UnreadSection) => markSectionSeen(section),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-unread"] });
    },
  });

  const onOrders = pathname === "/admin/orders" && !!data?.orders;
  const onEnquiries = pathname === "/admin/contact-enquiries" && !!data?.contactEnquiries;

  useEffect(() => {
    if (onOrders) mutate("orders");
  }, [onOrders, mutate]);
  useEffect(() => {
    if (onEnquiries) mutate("contact-enquiries");
  }, [onEnquiries, mutate]);

  return data;
}
