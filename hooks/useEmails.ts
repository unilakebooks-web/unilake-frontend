import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  cancelBroadcast,
  createBroadcast,
  deleteBroadcast,
  duplicateBroadcast,
  fetchAudienceCounts,
  fetchBroadcast,
  fetchBroadcastDraftAudience,
  fetchBroadcastPreview,
  fetchBroadcastSegments,
  fetchBroadcastSender,
  fetchBroadcasts,
  fetchBroadcastStats,
  fetchMarketingConsent,
  fetchReminderSettings,
  fetchReminderStatus,
  saveMarketingConsent,
  saveBroadcastSender,
  saveReminderSettings,
  scheduleBroadcast,
  sendBroadcastTest,
  startBroadcast,
  subscribeNewsletter,
  updateBroadcast,
} from "@/app/actions/email";
import type {
  BroadcastPayload,
  MarketingConsent,
  SubscribeNewsletterPayload,
} from "@/app/types/email";

/** How often the open screens refresh themselves, in milliseconds. */
const STATUS_REFRESH_MS = 60_000;
const BROADCAST_PROGRESS_REFRESH_MS = 15_000;

export function useReminderSettings() {
  return useQuery({
    queryKey: ["admin-reminder-settings"],
    queryFn: fetchReminderSettings,
  });
}

export function useReminderStatus() {
  return useQuery({
    queryKey: ["admin-reminder-status"],
    queryFn: fetchReminderStatus,
    refetchInterval: STATUS_REFRESH_MS,
  });
}

export function useSaveReminderSettings() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: saveReminderSettings,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-reminder-settings"] });
      queryClient.invalidateQueries({ queryKey: ["admin-reminder-status"] });
    },
  });
}

export function useBroadcasts() {
  return useQuery({ queryKey: ["admin-broadcasts"], queryFn: fetchBroadcasts });
}

export function useAudienceCounts() {
  return useQuery({
    queryKey: ["admin-broadcast-audience"],
    queryFn: fetchAudienceCounts,
  });
}

/** Polls while the broadcast is sending so the counts move. */
export function useBroadcast(id: string | null) {
  return useQuery({
    queryKey: ["admin-broadcast", id],
    queryFn: () => fetchBroadcast(id as string),
    enabled: id !== null,
    refetchInterval: (query) =>
      query.state.data?.status === "SENDING"
        ? BROADCAST_PROGRESS_REFRESH_MS
        : false,
  });
}

export function useBroadcastPreview(id: string | null, enabled: boolean) {
  return useQuery({
    queryKey: ["admin-broadcast-preview", id],
    queryFn: () => fetchBroadcastPreview(id as string),
    enabled: id !== null && enabled,
    staleTime: 0,
  });
}

/** Exact counts for every audience choice; the comic is only needed for "bought this book". */
export function useBroadcastSegments(comicId: string | null, enabled = true) {
  return useQuery({
    queryKey: ["admin-broadcast-segments", comicId],
    queryFn: () => fetchBroadcastSegments(comicId),
    enabled,
    staleTime: 0,
  });
}

/** The exact count for a saved draft and the capacity warning; asked again each time it is opened. */
export function useBroadcastDraftAudience(id: string | null, enabled: boolean) {
  return useQuery({
    queryKey: ["admin-broadcast-draft-audience", id],
    queryFn: () => fetchBroadcastDraftAudience(id as string),
    enabled: id !== null && enabled,
    staleTime: 0,
  });
}

/** Refreshes while the campaign is going out, so the numbers move and provider events show up. */
export function useBroadcastStats(id: string | null, live: boolean) {
  return useQuery({
    queryKey: ["admin-broadcast-stats", id],
    queryFn: () => fetchBroadcastStats(id as string),
    enabled: id !== null,
    staleTime: 0,
    refetchInterval: live ? BROADCAST_PROGRESS_REFRESH_MS : false,
  });
}

export function useBroadcastSender() {
  return useQuery({
    queryKey: ["admin-broadcast-sender"],
    queryFn: fetchBroadcastSender,
  });
}

export function useSaveBroadcastSender() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: saveBroadcastSender,
    onSuccess: (data) => {
      queryClient.setQueryData(["admin-broadcast-sender"], data);
      queryClient.invalidateQueries({ queryKey: ["admin-broadcast-preview"] });
    },
  });
}

function useInvalidateBroadcasts() {
  const queryClient = useQueryClient();
  return () => {
    queryClient.invalidateQueries({ queryKey: ["admin-broadcasts"] });
    queryClient.invalidateQueries({ queryKey: ["admin-broadcast"] });
    queryClient.invalidateQueries({ queryKey: ["admin-broadcast-preview"] });
    queryClient.invalidateQueries({ queryKey: ["admin-broadcast-audience"] });
    queryClient.invalidateQueries({ queryKey: ["admin-broadcast-segments"] });
    queryClient.invalidateQueries({
      queryKey: ["admin-broadcast-draft-audience"],
    });
    queryClient.invalidateQueries({ queryKey: ["admin-broadcast-stats"] });
    queryClient.invalidateQueries({ queryKey: ["admin-reminder-status"] });
  };
}

export function useCreateBroadcast() {
  const invalidate = useInvalidateBroadcasts();
  return useMutation({
    mutationFn: (payload: BroadcastPayload) => createBroadcast(payload),
    onSuccess: invalidate,
  });
}

export function useUpdateBroadcast() {
  const invalidate = useInvalidateBroadcasts();
  return useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: string;
      payload: Partial<BroadcastPayload>;
    }) => updateBroadcast(id, payload),
    onSuccess: invalidate,
  });
}

export function useDeleteBroadcast() {
  const invalidate = useInvalidateBroadcasts();
  return useMutation({ mutationFn: deleteBroadcast, onSuccess: invalidate });
}

export function useSendBroadcastTest() {
  return useMutation({ mutationFn: sendBroadcastTest });
}

export function useStartBroadcast() {
  const invalidate = useInvalidateBroadcasts();
  return useMutation({
    mutationFn: ({ id, count }: { id: string; count: number }) =>
      startBroadcast(id, count),
    onSuccess: invalidate,
  });
}

export function useDuplicateBroadcast() {
  const invalidate = useInvalidateBroadcasts();
  return useMutation({ mutationFn: duplicateBroadcast, onSuccess: invalidate });
}

export function useScheduleBroadcast() {
  const invalidate = useInvalidateBroadcasts();
  return useMutation({
    mutationFn: ({
      id,
      scheduledAt,
      count,
    }: {
      id: string;
      scheduledAt: string;
      count: number;
    }) => scheduleBroadcast(id, scheduledAt, count),
    onSuccess: invalidate,
  });
}

export function useCancelBroadcast() {
  const invalidate = useInvalidateBroadcasts();
  return useMutation({ mutationFn: cancelBroadcast, onSuccess: invalidate });
}

/** The checkout box. Only runs for a signed-in customer. */
export function useMarketingConsent(userId: string | null) {
  // Keyed by the signed-in user, so a second person on the same browser never sees the first one's choice.
  return useQuery({
    queryKey: ["marketing-consent", userId],
    queryFn: fetchMarketingConsent,
    enabled: userId !== null,
  });
}

export function useSaveMarketingConsent() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: saveMarketingConsent,
    onSuccess: (data) =>
      queryClient.setQueriesData<MarketingConsent>(
        { queryKey: ["marketing-consent"] },
        (old) => (old ? { ...old, optedIn: data.optedIn } : old),
      ),
  });
}

/** The public signup form: nothing is cached or refreshed, the answer only drives the form's own state. */
export function useSubscribeNewsletter() {
  return useMutation({
    mutationFn: (payload: SubscribeNewsletterPayload) =>
      subscribeNewsletter(payload),
  });
}
