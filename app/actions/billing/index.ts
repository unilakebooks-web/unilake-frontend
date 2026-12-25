import api from "@/app/lib/axios";
import type {
  AdminBillingDocumentFilters,
  AdminBillingDocumentList,
  AdminBillingDocument,
  CustomerBillingDocuments,
  GstSummary,
  OrderBillingDocuments,
} from "@/app/types/billing";

/** Hands a downloaded file to the browser. The file name is set here: Content-Disposition is not readable cross-origin. */
function saveBlob(data: Blob, fileName: string) {
  const url = URL.createObjectURL(data);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

/** A file route answers a refusal as a Blob too; its text is read so the message reaches the screen. */
async function downloadFile(path: string, fileName: string, params?: Record<string, string>) {
  const { data, status } = await api.get<Blob>(path, {
    params,
    responseType: "blob",
    validateStatus: () => true,
  });
  if (status >= 400) {
    let message = "Could not download the file";
    try {
      message = JSON.parse(await data.text())?.error?.message ?? message;
    } catch {
      // Not JSON: keep the general text.
    }
    throw { code: "HTTP_ERROR", message };
  }
  saveBlob(data, fileName);
}

// ----- Customer (My Orders) -----

export async function fetchMyBillingDocuments(): Promise<CustomerBillingDocuments> {
  const { data } = await api.get<CustomerBillingDocuments>("/api/user/billing-documents");
  return data;
}

/** One of the customer's own documents, saved as a file. */
export async function downloadMyBillingDocument(id: string, fileName: string): Promise<void> {
  await downloadFile(`/api/user/billing-documents/${id}/download`, fileName);
}

// ----- Admin (Master only) -----

export async function fetchAdminBillingDocuments(
  filters: AdminBillingDocumentFilters = {}
): Promise<AdminBillingDocumentList> {
  const { data } = await api.get<AdminBillingDocumentList>("/api/admin/billing-documents", {
    params: {
      ...(filters.docType && { docType: filters.docType }),
      ...(filters.financialYear && { financialYear: filters.financialYear }),
      ...(filters.status && { status: filters.status }),
      ...(filters.q && { q: filters.q }),
      ...(filters.from && { from: filters.from }),
      ...(filters.to && { to: filters.to }),
      page: filters.page ?? 1,
    },
  });
  return data;
}

export async function fetchOrderBillingDocuments(orderId: string): Promise<OrderBillingDocuments> {
  const { data } = await api.get<OrderBillingDocuments>(
    `/api/admin/orders/${orderId}/billing-documents`
  );
  return data;
}

export async function downloadAdminBillingDocument(id: string, fileName: string): Promise<void> {
  await downloadFile(`/api/admin/billing-documents/${id}/download`, fileName);
}

/** Marks a document cancelled. The serial stays taken and the document is never deleted. */
export async function cancelBillingDocument(
  id: string,
  reason: string
): Promise<AdminBillingDocument> {
  const { data } = await api.post<AdminBillingDocument>(
    `/api/admin/billing-documents/${id}/cancel`,
    { reason }
  );
  return data;
}

/**
 * Issues a Credit Note (against a Bill of Supply) or a Refund Voucher (against a Receipt Voucher) by hand. It moves
 * no money: the refund itself is made at Razorpay or by bank, and `refundRef` is printed on the document.
 * `amount` is text such as "499.50"; left out it means the whole original.
 */
export async function issueRefundDocument(
  kind: "credit-note" | "refund-voucher",
  originalId: string,
  body: { amount?: string; reason: string; refundRef?: string }
): Promise<AdminBillingDocument> {
  const { data } = await api.post<AdminBillingDocument>(
    `/api/admin/billing-documents/${originalId}/${kind}`,
    body
  );
  return data;
}

export async function fetchGstSummary(month: string): Promise<GstSummary> {
  const { data } = await api.get<GstSummary>("/api/admin/stats/gst-summary", { params: { month } });
  return data;
}

/** The monthly workbook for the accountant, saved as a file. */
export async function downloadGstPack(month: string): Promise<void> {
  await downloadFile("/api/admin/gst-pack", `Unilake_GST_Pack_${month}.xlsx`, { month });
}
