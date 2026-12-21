import api from "@/app/lib/axios";
import type {
  AudienceCounts,
  Broadcast,
  BroadcastDetail,
  BroadcastDraftAudience,
  BroadcastPayload,
  BroadcastPreview,
  BroadcastSegments,
  BroadcastSender,
  BroadcastStats,
  BroadcastTestResult,
  MarketingConsent,
  NewsletterConfirmInfo,
  ReminderSettings,
  ReminderStatus,
  SubscribeNewsletterPayload,
  UnsubscribeInfo,
  UnsubscribeScope,
  UpdateReminderSettingsPayload,
} from "@/app/types/email";

// Admin: reminders
export async function fetchReminderSettings(): Promise<ReminderSettings> {
  const { data } = await api.get<ReminderSettings>(
    "/api/admin/reminders/settings",
  );
  return data;
}

export async function saveReminderSettings(
  payload: UpdateReminderSettingsPayload,
): Promise<ReminderSettings> {
  const { data } = await api.patch<ReminderSettings>(
    "/api/admin/reminders/settings",
    payload,
  );
  return data;
}

export async function fetchReminderStatus(): Promise<ReminderStatus> {
  const { data } = await api.get<ReminderStatus>("/api/admin/reminders/status");
  return data;
}

// Admin: broadcast
export async function fetchBroadcasts(): Promise<Broadcast[]> {
  const { data } = await api.get<Broadcast[]>("/api/admin/broadcasts");
  return data;
}

export async function fetchAudienceCounts(): Promise<AudienceCounts> {
  const { data } = await api.get<AudienceCounts>(
    "/api/admin/broadcasts/audience",
  );
  return data;
}

export async function fetchBroadcast(id: string): Promise<BroadcastDetail> {
  const { data } = await api.get<BroadcastDetail>(
    `/api/admin/broadcasts/${id}`,
  );
  return data;
}

export async function createBroadcast(
  payload: BroadcastPayload,
): Promise<Broadcast> {
  const { data } = await api.post<Broadcast>("/api/admin/broadcasts", payload);
  return data;
}

export async function updateBroadcast(
  id: string,
  payload: Partial<BroadcastPayload>,
): Promise<Broadcast> {
  const { data } = await api.patch<Broadcast>(
    `/api/admin/broadcasts/${id}`,
    payload,
  );
  return data;
}

export async function deleteBroadcast(id: string): Promise<void> {
  await api.delete(`/api/admin/broadcasts/${id}`);
}

export async function fetchBroadcastPreview(
  id: string,
): Promise<BroadcastPreview> {
  const { data } = await api.get<BroadcastPreview>(
    `/api/admin/broadcasts/${id}/preview`,
  );
  return data;
}

/** Goes to the signed-in admin's own address only; the server takes no address. */
export async function sendBroadcastTest(
  id: string,
): Promise<BroadcastTestResult> {
  const { data } = await api.post<BroadcastTestResult>(
    `/api/admin/broadcasts/${id}/test`,
  );
  return data;
}

export async function startBroadcast(
  id: string,
  confirmRecipientCount: number,
): Promise<BroadcastDetail> {
  const { data } = await api.post<BroadcastDetail>(
    `/api/admin/broadcasts/${id}/send`,
    { confirmRecipientCount },
  );
  return data;
}

export async function cancelBroadcast(id: string): Promise<BroadcastDetail> {
  const { data } = await api.post<BroadcastDetail>(
    `/api/admin/broadcasts/${id}/cancel`,
  );
  return data;
}

export async function fetchBroadcastSegments(
  comicId: string | null,
): Promise<BroadcastSegments> {
  const { data } = await api.get<BroadcastSegments>(
    "/api/admin/broadcasts/segments",
    { params: comicId ? { comicId } : undefined },
  );
  return data;
}

export async function fetchBroadcastDraftAudience(
  id: string,
): Promise<BroadcastDraftAudience> {
  const { data } = await api.get<BroadcastDraftAudience>(
    `/api/admin/broadcasts/${id}/audience`,
  );
  return data;
}

export async function fetchBroadcastStats(id: string): Promise<BroadcastStats> {
  const { data } = await api.get<BroadcastStats>(
    `/api/admin/broadcasts/${id}/stats`,
  );
  return data;
}

export async function duplicateBroadcast(id: string): Promise<Broadcast> {
  const { data } = await api.post<Broadcast>(
    `/api/admin/broadcasts/${id}/duplicate`,
  );
  return data;
}

export async function scheduleBroadcast(
  id: string,
  scheduledAt: string,
  confirmRecipientCount: number,
): Promise<Broadcast> {
  const { data } = await api.post<Broadcast>(
    `/api/admin/broadcasts/${id}/schedule`,
    { scheduledAt, confirmRecipientCount },
  );
  return data;
}

export async function fetchBroadcastSender(): Promise<BroadcastSender> {
  const { data } = await api.get<BroadcastSender>(
    "/api/admin/broadcasts/sender",
  );
  return data;
}

export async function saveBroadcastSender(payload: {
  fromAddress: string;
  fromName: string;
}): Promise<BroadcastSender> {
  const { data } = await api.put<BroadcastSender>(
    "/api/admin/broadcasts/sender",
    payload,
  );
  return data;
}

// Public: the link in a bulk email (the token is the only thing in the URL)
export async function fetchUnsubscribeInfo(
  token: string,
): Promise<UnsubscribeInfo> {
  const { data } = await api.get<UnsubscribeInfo>(
    `/api/public/email/unsubscribe/${encodeURIComponent(token)}`,
  );
  return data;
}

export async function applyUnsubscribe(
  token: string,
): Promise<{ scope: UnsubscribeScope }> {
  const { data } = await api.post<{ scope: UnsubscribeScope }>(
    `/api/public/email/unsubscribe/${encodeURIComponent(token)}`,
  );
  return data;
}

// Public: newsletter signup. The answer is the same for a new and an already known address, so the form
// cannot be used to find out who is subscribed.
export async function subscribeNewsletter(
  payload: SubscribeNewsletterPayload,
): Promise<void> {
  await api.post("/api/public/newsletter/subscribe", payload);
}

// Public: the link in the confirmation email (the token is the only thing in the URL)
export async function fetchNewsletterConfirmInfo(
  token: string,
): Promise<NewsletterConfirmInfo> {
  const { data } = await api.get<NewsletterConfirmInfo>(
    `/api/public/newsletter/confirm/${encodeURIComponent(token)}`,
  );
  return data;
}

export async function confirmNewsletter(token: string): Promise<void> {
  await api.post(`/api/public/newsletter/confirm/${encodeURIComponent(token)}`);
}

// Signed-in customer: the unticked "send me offers and news" box at checkout
export async function fetchMarketingConsent(): Promise<MarketingConsent> {
  const { data } = await api.get<MarketingConsent>(
    "/api/user/marketing-consent",
  );
  return data;
}

export async function saveMarketingConsent(
  optedIn: boolean,
): Promise<{ optedIn: boolean }> {
  const { data } = await api.put<{ optedIn: boolean }>(
    "/api/user/marketing-consent",
    { optedIn },
  );
  return data;
}
