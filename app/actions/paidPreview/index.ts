import api from "@/app/lib/axios";
import type {
  PaidPreviewCheckoutResponse,
  PaidPreviewSettings,
  PaidPreviewSettingsInput,
  PaidPreviewStatus,
  PublicPaidPreviewSettings,
} from "@/app/types/paidPreview";

export async function fetchPublicPaidPreviewSettings(): Promise<PublicPaidPreviewSettings> {
  const { data } = await api.get<PublicPaidPreviewSettings>("/api/public/paid-preview/settings");
  return data;
}

export async function checkoutPaidPreview(sessionId: string): Promise<PaidPreviewCheckoutResponse> {
  const { data } = await api.post<PaidPreviewCheckoutResponse>(
    `/api/public/sessions/${sessionId}/paid-preview/checkout`
  );
  return data;
}

// Asks our server whether the payment for the preview was received.
export async function confirmPaidPreview(sessionId: string): Promise<{ status: PaidPreviewStatus }> {
  const { data } = await api.post<{ status: PaidPreviewStatus }>(
    `/api/public/sessions/${sessionId}/paid-preview/confirm`
  );
  return data;
}

// ----- Admin -----

export async function fetchPaidPreviewSettings(): Promise<PaidPreviewSettings> {
  const { data } = await api.get<PaidPreviewSettings>("/api/admin/paid-preview/settings");
  return data;
}

export async function savePaidPreviewSettings(
  payload: PaidPreviewSettingsInput
): Promise<PaidPreviewSettings> {
  const { data } = await api.put<PaidPreviewSettings>("/api/admin/paid-preview/settings", payload);
  return data;
}

/** Sends an unused preview fee back to the customer. */
export async function refundPaidPreview(paidPreviewId: string): Promise<void> {
  await api.post(`/api/admin/paid-preview/${paidPreviewId}/refund`);
}
