import api from "@/app/lib/axios";
import type {
  CancelOrderInput,
  CancelOrderResponse,
  OrderAttention,
  RefundOrderInput,
  ManualRefundInput,
  RefundOrderResponse,
  ChangeNotificationEmailInput,
  ChangeNotificationEmailResponse,
} from "@/app/types/order";
import type {
  AddressSyncResponse,
  AdminOrderPages,
  AdminOrderDetail,
  AdminOrdersFilters,
  AdminOrdersResponse,
  ConfirmDimensionsInput,
  ConfirmDimensionsResponse,
  EditOrderAddressInput,
  EditOrderAddressResponse,
  LabelResponse,
  MarkAddressSyncedInput,
  MarkAddressSyncedResponse,
  RefreshTrackingResponse,
  RegenerateOrderPagesInput,
  RegenerateOrderPagesResult,
  RetryShiprocketResponse,
  SetSentToPrinterResponse,
  UserFreePreview,
  UserOrderDetail,
  UserOrderRow,
  UserOrderTracking,
} from "@/app/types/order";

// ============================================================
// CUSTOMER (/api/user/orders)
// ============================================================

export async function fetchUserOrders(): Promise<UserOrderRow[]> {
  const { data } = await api.get<UserOrderRow[]>("/api/user/orders");
  return data;
}

/** The customer's free previews that have no order yet. */
export async function fetchUserFreePreviews(): Promise<UserFreePreview[]> {
  const { data } = await api.get<UserFreePreview[]>("/api/user/free-previews");
  return data;
}

export async function fetchUserOrder(orderId: string): Promise<UserOrderDetail> {
  const { data } = await api.get<UserOrderDetail>(`/api/user/orders/${orderId}`);
  return data;
}

export async function fetchOrderTracking(orderId: string): Promise<UserOrderTracking> {
  const { data } = await api.get<UserOrderTracking>(`/api/user/orders/${orderId}/tracking`);
  return data;
}

// ============================================================
// ADMIN (/api/admin/orders)
// ============================================================

export async function fetchAdminOrders(
  filters?: AdminOrdersFilters
): Promise<AdminOrdersResponse> {
  const params = new URLSearchParams();

  if (filters?.page) params.append("page", String(filters.page));
  if (filters?.pageSize) params.append("pageSize", String(filters.pageSize));
  if (filters?.status) params.append("status", filters.status);
  if (filters?.search) params.append("search", filters.search);
  if (filters?.sortBy) params.append("sortBy", filters.sortBy);
  if (filters?.sortOrder) params.append("sortOrder", filters.sortOrder);
  if (filters?.sentToPrinter) params.append("sentToPrinter", filters.sentToPrinter);
  if (filters?.awaitingCustomerPrint) params.append("awaitingCustomerPrint", filters.awaitingCustomerPrint);

  const query = params.toString();
  const { data } = await api.get<AdminOrdersResponse>(
    `/api/admin/orders${query ? `?${query}` : ""}`
  );
  return data;
}

export async function fetchAdminOrder(orderId: string): Promise<AdminOrderDetail> {
  const { data } = await api.get<AdminOrderDetail>(`/api/admin/orders/${orderId}`);
  return data;
}

export async function confirmDimensions(
  orderId: string,
  dimensions: ConfirmDimensionsInput
): Promise<ConfirmDimensionsResponse> {
  const { data } = await api.post<ConfirmDimensionsResponse>(
    `/api/admin/orders/${orderId}/confirm-dimensions`,
    dimensions
  );
  return data;
}

export async function retryShiprocket(orderId: string): Promise<RetryShiprocketResponse> {
  const { data } = await api.post<RetryShiprocketResponse>(
    `/api/admin/orders/${orderId}/retry-shiprocket`
  );
  return data;
}

export async function fetchOrdersNeedingAttention(): Promise<OrderAttention> {
  const { data } = await api.get<OrderAttention>("/api/admin/orders/attention");
  return data;
}

export async function cancelOrder(
  orderId: string,
  input: CancelOrderInput
): Promise<CancelOrderResponse> {
  const { data } = await api.post<CancelOrderResponse>(
    `/api/admin/orders/${orderId}/cancel`,
    input
  );
  return data;
}

export async function refundOrder(
  orderId: string,
  input: RefundOrderInput
): Promise<RefundOrderResponse> {
  const { data } = await api.post<RefundOrderResponse>(
    `/api/admin/orders/${orderId}/refund`,
    input
  );
  return data;
}

export async function recordManualRefund(
  orderId: string,
  input: ManualRefundInput
): Promise<RefundOrderResponse> {
  const { data } = await api.post<RefundOrderResponse>(
    `/api/admin/orders/${orderId}/manual-refund`,
    input
  );
  return data;
}

export async function retryPdf(orderId: string): Promise<{ orderId: string }> {
  const { data } = await api.post<{ orderId: string }>(`/api/admin/orders/${orderId}/retry-pdf`);
  return data;
}

export async function rerunPaidSteps(orderId: string): Promise<{ orderId: string }> {
  const { data } = await api.post<{ orderId: string }>(
    `/api/admin/orders/${orderId}/rerun-paid-steps`
  );
  return data;
}

export async function closeFailedRefund(
  orderId: string,
  refundId: string,
  reason: string
): Promise<RefundOrderResponse> {
  const { data } = await api.post<RefundOrderResponse>(
    `/api/admin/orders/${orderId}/refunds/${refundId}/close`,
    { reason }
  );
  return data;
}

// Shiprocket mints a fresh label URL per call and we deliberately never cache it,
// so this is fired on demand rather than fetched alongside the order.
export async function fetchOrderLabel(orderId: string): Promise<LabelResponse> {
  const { data } = await api.get<LabelResponse>(`/api/admin/orders/${orderId}/label`);
  return data;
}

/**
 * Downloads an order's Bill of Supply PDF. The backend builds it on every
 * request and stores nothing, so this always reflects the order as it is.
 *
 * Raw file, not the JSON envelope - fetched as a Blob and handed to the
 * browser as a download, same as downloadCustomersCsv. The file name is set
 * here because Content-Disposition is not readable cross-origin.
 */
export async function downloadBillOfSupply(
  orderId: string,
  fileName: string
): Promise<void> {
  const { data } = await api.get<Blob>(
    `/api/admin/orders/${orderId}/bill-of-supply`,
    { responseType: "blob" }
  );

  const url = URL.createObjectURL(data);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export async function setSentToPrinter(
  orderId: string,
  sent: boolean
): Promise<SetSentToPrinterResponse> {
  const { data } = await api.patch<SetSentToPrinterResponse>(
    `/api/admin/orders/${orderId}/sent-to-printer`,
    { sent }
  );
  return data;
}

export async function refreshTracking(orderId: string): Promise<RefreshTrackingResponse> {
  const { data } = await api.post<RefreshTrackingResponse>(
    `/api/admin/orders/${orderId}/refresh-tracking`
  );
  return data;
}

// ============================================================
// ADMIN: pages of a paid order (restart stuck or failed pages)
// ============================================================

// `wait` (seconds, at most 25) holds the request while something is in progress and
// nothing has changed since `sig`: a long poll that also keeps the server awake.
export async function fetchAdminOrderPages(
  orderId: string,
  opts: { wait?: number; sig?: string } = {}
): Promise<AdminOrderPages> {
  const params = new URLSearchParams();
  if (opts.wait) params.set("wait", String(opts.wait));
  if (opts.sig) params.set("sig", opts.sig);
  const query = params.toString();
  const { data } = await api.get<AdminOrderPages>(
    `/api/admin/orders/${orderId}/pages${query ? `?${query}` : ""}`
  );
  return data;
}

export async function regenerateOrderPages(
  orderId: string,
  input: RegenerateOrderPagesInput
): Promise<RegenerateOrderPagesResult> {
  const { data } = await api.post<RegenerateOrderPagesResult>(
    `/api/admin/orders/${orderId}/regenerate-pages`,
    input
  );
  return data;
}

export async function editOrderAddress(
  orderId: string,
  input: EditOrderAddressInput
): Promise<EditOrderAddressResponse> {
  const { data } = await api.patch<EditOrderAddressResponse>(
    `/api/admin/orders/${orderId}/shipping-address`,
    input
  );
  return data;
}

export async function retryAddressSync(orderId: string): Promise<AddressSyncResponse> {
  const { data } = await api.post<AddressSyncResponse>(
    `/api/admin/orders/${orderId}/shipping-address/retry-sync`
  );
  return data;
}

export async function markAddressSynced(
  orderId: string,
  input: MarkAddressSyncedInput
): Promise<MarkAddressSyncedResponse> {
  const { data } = await api.post<MarkAddressSyncedResponse>(
    `/api/admin/orders/${orderId}/shipping-address/mark-synced`,
    input
  );
  return data;
}

export async function changeNotificationEmail(
  orderId: string,
  input: ChangeNotificationEmailInput
): Promise<ChangeNotificationEmailResponse> {
  const { data } = await api.patch<ChangeNotificationEmailResponse>(
    `/api/admin/orders/${orderId}/notification-email`,
    input
  );
  return data;
}
