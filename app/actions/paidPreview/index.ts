import api from "@/app/lib/axios";
import type {
  AdminPaidPreviewList,
  PaidPreviewCheckoutResponse,
  PaidPreviewSettings,
  PaidPreviewSettingsInput,
  PaidPreviewStatus,
  PublicPaidPreviewSettings,
  UserPaidPreview,
} from "@/app/types/paidPreview";

export async function fetchPublicPaidPreviewSettings(): Promise<PublicPaidPreviewSettings> {
  const { data } = await api.get<PublicPaidPreviewSettings>("/api/public/paid-preview/settings");
  return data;
}

/** `stateCode` is the buyer's two digit GST state code, needed while the new GST bills are on. */
export async function checkoutPaidPreview(
  sessionId: string,
  stateCode?: string
): Promise<PaidPreviewCheckoutResponse> {
  const { data } = await api.post<PaidPreviewCheckoutResponse>(
    `/api/public/sessions/${sessionId}/paid-preview/checkout`,
    stateCode ? { stateCode } : undefined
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

// Shows the extra pages of a preview bought for another photo on this book. No payment.
export async function movePaidPreview(sessionId: string): Promise<void> {
  await api.post(`/api/public/sessions/${sessionId}/paid-preview/move`);
}

// ----- Customer (My Orders) -----

export async function fetchUserPaidPreviews(): Promise<UserPaidPreview[]> {
  const { data } = await api.get<UserPaidPreview[]>("/api/user/paid-previews");
  return data;
}

/** The invoice of a fee whose book was not bought, saved as a file. */
export async function downloadPaidPreviewInvoice(
  paidPreviewId: string,
  invoiceNumber: string
): Promise<void> {
  const { data } = await api.get<Blob>(`/api/user/paid-previews/${paidPreviewId}/invoice`, {
    responseType: "blob",
  });

  const url = URL.createObjectURL(data);
  const link = document.createElement("a");
  link.href = url;
  link.download = `${invoiceNumber}.pdf`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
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

export async function fetchPaidPreviews(
  page: number,
  filters: { status?: string; search?: string } = {}
): Promise<AdminPaidPreviewList> {
  const { data } = await api.get<AdminPaidPreviewList>("/api/admin/paid-preview", {
    params: {
      page,
      ...(filters.status && { status: filters.status }),
      ...(filters.search && { search: filters.search }),
    },
  });
  return data;
}

/** Sends an unused preview fee back to the customer. */
export async function refundPaidPreview(paidPreviewId: string): Promise<void> {
  await api.post(`/api/admin/paid-preview/${paidPreviewId}/refund`);
}

/** Sends the refund of a fee again after the payment provider gave up on it. */
export async function retryPaidPreviewRefund(paidPreviewId: string): Promise<void> {
  await api.post(`/api/admin/paid-preview/${paidPreviewId}/retry-refund`);
}

/** The tax report of lapsed fee invoices issued from `from` to `to` (YYYY-MM-DD), saved as a file. */
export async function downloadPreviewTaxReport(from: string, to: string): Promise<void> {
  const { data, status } = await api.get<Blob>("/api/admin/paid-preview/tax-report", {
    params: { from, to },
    responseType: "blob",
    // A refusal arrives as a Blob too; its text is read below so the message reaches the screen.
    validateStatus: () => true,
  });
  if (status >= 400) {
    let message = "Could not download the report";
    try {
      message = JSON.parse(await data.text())?.error?.message ?? message;
    } catch {
      // Not JSON: keep the general text.
    }
    throw { code: "HTTP_ERROR", message };
  }

  const url = URL.createObjectURL(data);
  const link = document.createElement("a");
  link.href = url;
  link.download = `unilake-preview-tax-report-${from}-to-${to}.csv`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
