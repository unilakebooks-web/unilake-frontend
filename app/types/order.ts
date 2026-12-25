import type { CancellationRefund } from "./session";
export type OrderStatus =
  | "CREATED"
  | "PAID"
  | "GENERATED"
  | "CONFIRMED"
  | "SHIPROCKET_FAILED"
  | "READY_TO_SHIP"
  | "SHIPPED"
  | "DELIVERED"
  | "CANCELLED";

export const ORDER_STATUSES: OrderStatus[] = [
  "CREATED",
  "PAID",
  "GENERATED",
  "CONFIRMED",
  "SHIPROCKET_FAILED",
  "READY_TO_SHIP",
  "SHIPPED",
  "DELIVERED",
  "CANCELLED",
];

/** What the courier did to a parcel that ended the shipment early. */
export type CourierOutcome = "CANCELLED" | "RETURNING" | "RETURNED" | "LOST";

/** The customer's extra line for that case. The backend words the label. */
export interface ShipmentIssue {
  code: CourierOutcome;
  label: string;
}

// ⚠️ Cancel and refund shapes. Same as the backend (utils/refundState.ts and
// services/order.service.ts). Money is a string.
export type RefundState = "NONE" | "PARTIAL" | "FULL";

export type RefundStatus = "REQUESTED" | "PENDING" | "PROCESSED" | "FAILED";

export interface Refund {
  id: string;
  amount: string;
  currency: string;
  status: RefundStatus;
  source: "ADMIN" | "RAZORPAY" | "DISPUTE_LOST" | "MANUAL";
  reason: string | null;
  failureReason: string | null;
  razorpayRefundId: string | null;
  requestedById: string | null;
  createdAt: string;
  processedAt: string | null;
  /** A failed refund with this set needs no action. */
  closedAt: string | null;
}

export interface OrderCancellation {
  action: "cancel" | "refund" | "none";
  blockedReason: string | null;
  courier: "none" | "api" | "panel" | null;
  releasesCoupon: boolean;
  needsPrinterConfirmation: boolean;
  needsCourierConfirmation: boolean;
  /** Held by a cancellation that can no longer happen. */
  holdToRemove: boolean;
  /** Cancelled, but the courier booking may still be live. */
  courierBookingLive: boolean;
  requestedAt: string | null;
  cancelledAt: string | null;
  reason: string | null;
  cancelledById: string | null;
}

/** What the customer is shown of a refund. */
export interface CustomerRefund {
  state: "PARTIAL" | "FULL";
  amount: string;
}

export interface CancelOrderInput {
  reason: string;
  printerInformed?: boolean;
  courierCancelled?: boolean;
  /** Also send back the preview fee this order used. Left out means yes. */
  refundPreviewFee?: boolean;
}

export interface CancelOrderResponse {
  orderId: string;
  status: "CANCELLED";
  refund: Refund | null;
  couponNote: string | null;
}

export interface RefundOrderInput {
  /** Left out: everything not yet refunded. */
  amount?: string;
  /** The refunded total the screen showed, so a stale screen is refused. */
  alreadyRefunded: string;
  reason: string;
}

export interface RefundOrderResponse {
  orderId: string;
  refund: Refund;
}

/** Money already paid back outside Razorpay. Same as manualRefundBodySchema in the backend. */
export interface ManualRefundInput {
  amount: string;
  alreadyRefunded: string;
  method: "BANK_TRANSFER" | "UPI" | "CASH";
  reference?: string;
  reason: string;
}

export type OrderSortBy = "createdAt" | "updatedAt";
export type SortOrder = "asc" | "desc";

export interface AdminOrdersFilters {
  page?: number;
  pageSize?: number;
  status?: OrderStatus;
  search?: string;
  sortBy?: OrderSortBy;
  sortOrder?: SortOrder;
  sentToPrinter?: "sent" | "not_sent";
  /** "true": paid and ready, waiting for the customer to press Send to Print. */
  awaitingCustomerPrint?: "true";
}

/**
 * The personalised page-1 image for one order - the cover this child's book
 * actually opens on, as opposed to `comic.coverThumbnailUrls`, which is the
 * marketing thumbnail of the template and is identical for every customer.
 */
export interface GeneratedCover {
  /** Web derivative (webp, 1600px). Falls back to the print master when absent. */
  imageUrl: string;
  variantIndex: number;
  /**
   * True once the customer sent the book to print - then this is literally the
   * cover that was printed. False means generation finished but the customer
   * has not confirmed their pick yet, so it can still change.
   */
  isSelected: boolean;
}

export interface AdminOrderRow {
  id: string;
  createdAt: string;
  customerName: string | null;
  customerEmail: string | null;
  customerPhone: string | null;
  /** Prisma Decimal serialised - a string, never a number. */
  amount: string;
  currency: string;
  /** The coupon used, if any. `amount` is what was actually paid. */
  couponCode: string | null;
  /** A payment arrived that the order has not accounted for: check it in Razorpay. */
  needsPaymentCheck: boolean;
  status: OrderStatus;
  /** Set on a failed shipment the courier ended; `undefined` from an older backend. */
  courierOutcome?: CourierOutcome | null;
  /** Delivered after the courier reported a problem; `undefined` from an older backend. */
  courierDelivered?: boolean;
  trackingStatus: string | null;
  awbNumber: string | null;
  courierName: string | null;
  shippedAt: string | null;
  deliveredAt: string | null;
  /** When the PDF was sent to the printer; null when not yet. */
  sentToPrinterAt: string | null;
  childName: string | null;
  comicTitle: string;
  /** Null when page 1 has not generated yet or the files were deleted - render a placeholder, not the template art. */
  coverImageUrl: string | null;
  /** Automatic data deletion; `undefined` (a backend that predates it) is read as false. */
  photoDeleted?: boolean;
  filesDeleted?: boolean;
  pdfDeleted?: boolean;
  /** Paid after the photo and files were deleted: no book can be made. */
  paidAfterDeletion?: boolean;
  /** Refunds and cancellation; `undefined` from an older backend. */
  refundState?: RefundState;
  refundedAmount?: string;
  cancelPending?: boolean;
}

export interface AdminOrdersPagination {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

export interface AdminOrdersResponse {
  orders: AdminOrderRow[];
  pagination: AdminOrdersPagination;
}

export type PublicOrderStatusCode =
  | "AWAITING_PAYMENT"
  | "PREPARING"
  /**
   * Paid, every page generated, waiting on the customer to pick variants and
   * send to print. Nothing is happening server-side - the UI must prompt them.
   */
  | "AWAITING_SELECTION"
  | "PROCESSING"
  | "SHIPPED"
  | "DELIVERED"
  | "CANCELLED";

export interface PublicOrderStatus {
  code: PublicOrderStatusCode;
  label: string;
}

export interface AdminOrderDetail {
  id: string;
  createdAt: string;
  updatedAt: string;

  amount: string;
  currency: string;
  /** Price before the coupon; null when no coupon was used. */
  listAmount: string | null;
  discountAmount: string;
  couponCode: string | null;
  countryCode: string;
  coverType: "HARDCOVER" | "SOFTCOVER";

  status: OrderStatus;
  /** Set on a failed shipment the courier ended; `undefined` from an older backend. */
  courierOutcome?: CourierOutcome | null;
  /** Delivered after the courier reported a problem; `undefined` from an older backend. */
  courierDelivered?: boolean;
  publicStatus: PublicOrderStatus;

  customer: {
    notificationEmail: string | null;
    /** Null when the session was never attached to a logged-in account. */
    user: { id: string; name: string | null; email: string } | null;
  };

  shipping: {
    name: string | null;
    line1: string | null;
    line2: string | null;
    city: string | null;
    state: string | null;
    zip: string | null;
    country: string | null;
    phone: string | null;
  };

  payment: {
    razorpayOrderId: string | null;
    razorpayPaymentId: string | null;
  };

  /**
   * Bill of Supply. Null when the order has none - non-INR orders, and orders
   * paid before billing existed. The download is only offered when set.
   */
  bill: {
    /** e.g. "BOS-26-00001", or "BOS-26-27-00001" once the new GST bills are on (printed with a leading "#"). */
    billNumber: string;
    /** The payment time - the bill's Date of Issue. */
    billIssuedAt: string;
    /** e.g. "BOS-26-00001_Aarav_Hardcover_The_Magic_Treehouse_3f6a1c2e.pdf": the bill number, then the name of the book's print PDF. A new-style bill names its file as the backend sends it. */
    fileName?: string;
    /** Only on a bill in the new numbering: the order is cancelled and its Bill of Supply still has no Credit Note. */
    creditNoteDue?: boolean;
  } | null;

  pdf: {
    pdfUrl: string | null;
    /** Null once the PDF was deleted. */
    pdfDownloadUrl: string | null;
    pdfDownloadExpiry: string | null;
    pdfDeleted?: boolean;
  };

  /** Absent when the backend predates automatic data deletion. */
  deletion?: {
    photoDeleted: boolean;
    filesDeleted: boolean;
    pdfDeleted: boolean;
    paidAfterDeletion: boolean;
  };

  shipment: {
    shiprocketOrderId: string | null;
    shiprocketShipmentId: string | null;
    awbNumber: string | null;
    courierId: number | null;
    courierName: string | null;
    /** Raw Shiprocket string - admin-only, never shown to customers. */
    trackingStatus: string | null;
    trackingUrl: string | null;
    trackingUpdatedAt: string | null;
    isInternational: boolean;
  };

  dimensions: {
    finalLength: number | null;
    finalBreadth: number | null;
    finalHeight: number | null;
    finalWeight: number | null;
  };

  timestamps: {
    awbGeneratedAt: string | null;
    labelGeneratedAt: string | null;
    pickupScheduledDate: string | null;
    pickupGeneratedAt: string | null;
    shippedAt: string | null;
    deliveredAt: string | null;
    sentToPrinterAt: string | null;
  };

  /** These three are `undefined` from an older backend. */
  refund?: {
    state: RefundState;
    refundedAmount: string;
    /** Still open to a new refund: unconfirmed requests are already taken off. */
    remaining: string;
    history: Refund[];
  };
  cancellation?: OrderCancellation;
  dispute?: {
    id: string;
    status: "open" | "under_review" | "action_required" | "won" | "lost" | "closed";
  } | null;

  /** Decided by the server (print-ready PDF exists, order not cancelled). */
  canMarkSentToPrinter: boolean;
  /** The print file failed or stalled and can be queued again; `undefined` from an older backend. */
  canRetryPdf?: boolean;

  session: {
    id: string;
    childName: string | null;
    pronounKey: "HE" | "SHE" | "THEY" | null;
    age: number | null;
    comic: { id: string; title: string; coverThumbnailUrls: string[] };
  };

  /** Null when page 1 has not generated yet - an order at CREATED, or a failed page 1. */
  generatedCover: GeneratedCover | null;

  /** The preview fee behind this order. Absent from an older backend. */
  paidPreview?: {
    id: string;
    fee: string;
    advance: string;
    discount: string;
    refunded: boolean;
  } | null;

  webhookEvents: WebhookEvent[];

  /**
   * Payments made in a replaced payment window, each refunded by the backend.
   * ⚠️ From the backend's order.service.ts; `undefined` from an older backend.
   */
  replacedPaymentRefunds?: {
    id: string;
    /** A failed one an admin closed as settled another way. */
    closedAt: string | null;
    razorpayPaymentId: string;
    amount: string;
    currency: string;
    status: "REQUESTED" | "PENDING" | "PROCESSED" | "FAILED";
  }[];

  /** Absent when the backend predates address edits: treat as "no history, not editable". */
  addressEditable?: { editable: boolean; reason: string | null };
  addressHistory?: AddressChange[];
}

export interface WebhookEvent {
  id: string;
  source: string;
  eventId: string;
  eventType: string;
  processedAt: string;
  payloadJson: unknown;
}

// ============================================================
// DELIVERY ADDRESS EDITS (admin)
// ============================================================

// ⚠️ Also written out in the backend prisma/schema.prisma (enum AddressSyncStatus) and in
// components/admin/order/AddressHistory.tsx (labels, colours and the list of open states).
export type AddressSyncStatus =
  | "NOT_REQUIRED"
  | "PENDING"
  | "SYNCING"
  | "SYNCED"
  | "FAILED"
  | "UNVERIFIED"
  | "MANUAL";

// ⚠️ The same keys are stored as JSON in the backend's order_address_changes (before and after;
// see ShippingAddress in services/orderAddress.service.ts).
export interface OrderAddressValues {
  name: string | null;
  line1: string | null;
  line2: string | null;
  city: string | null;
  state: string | null;
  zip: string | null;
  country: string | null;
  phone: string | null;
}

export interface AddressChange {
  id: string;
  /** Order of the changes of one order; the list arrives newest first. */
  seq: number;
  createdAt: string;
  before: OrderAddressValues;
  after: OrderAddressValues;
  changedByEmail: string;
  syncStatus: AddressSyncStatus;
  syncError: string | null;
  syncNote: string | null;
  syncedAt: string | null;
  syncedByEmail: string | null;
}

export interface EditOrderAddressInput {
  /** The newest change the form was filled in from (0 when there was none); a stale save is refused. */
  expectedSeq: number;
  name: string;
  line1: string;
  line2?: string;
  city: string;
  state: string;
  zip: string;
  phone: string;
}

export type EditOrderAddressResponse =
  | { changed: false; /** A change is still waiting for Shiprocket (Retry sync). */ unsynced: boolean }
  | { changed: true; changeId: string; seq: number; syncStatus: AddressSyncStatus };

export interface AddressSyncResponse {
  status: "SYNCED" | "FAILED" | "UNVERIFIED";
  error: string | null;
  covered: number;
}

export interface MarkAddressSyncedInput {
  note: string;
  /** The newest change the admin saw when the dialog opened; newer ones are never marked for them. */
  upToSeq: number;
}

export interface MarkAddressSyncedResponse {
  marked: number;
}

// ============================================================
// CUSTOMER-FACING ORDERS (/api/user/orders)
// ============================================================
//
// The API also sends `trackingStatus` (raw Shiprocket text) on the list and
// detail responses, and `awbNumber` on the detail response. The backend
// designates both admin-only - getTrackingForUser says so explicitly and omits
// them, while these two endpoints send them anyway. They are deliberately
// absent from the types below so rendering one is a compile error rather than
// a judgement call.

export interface OrderComicSummary {
  id: string;
  title: string;
  coverThumbnailUrls: string[];
}

/**
 * The child's generated page 1 for their own order views. Same pick as the
 * admin's GeneratedCover (printed variant, else newest), plus the page's real
 * pixel size so it can be drawn at its true shape. width/height are null only
 * when the page has no recorded dimensions.
 */
export interface UserGeneratedCover extends GeneratedCover {
  width: number | null;
  height: number | null;
}

export interface UserOrderRow {
  id: string;
  /**
   * Links back into the personalize flow: resuming payment on an unpaid order,
   * and reaching the preview to finish an order awaiting selection.
   */
  sessionId: string;
  comic: OrderComicSummary;
  /** Null until page 1 has generated - fall back to comic.coverThumbnailUrls. */
  generatedCover: UserGeneratedCover | null;
  coverType: "HARDCOVER" | "SOFTCOVER";
  amount: string;
  currency: string;
  publicStatus: PublicOrderStatus;
  /** The courier cancelled, returned or lost the parcel; `undefined` from an older backend. */
  shipmentIssue?: ShipmentIssue | null;
  /** `undefined` from an older backend. */
  refund?: CustomerRefund | null;
  /** A cancelled, paid order: where its money stands. `undefined` from an older backend. */
  cancellation?: { refund: CancellationRefund } | null;
  createdAt: string;
  /** Automatic data deletion; `undefined` (a backend that predates it) is read as false. */
  photoDeleted?: boolean;
  filesDeleted?: boolean;
  pdfDeleted?: boolean;
  /** Paid after the photo and files were deleted: no book can be made. */
  paidAfterDeletion?: boolean;
}

/**
 * A free preview with no order yet, listed in My Orders so it can be turned into a paid preview or
 * a book. Same shape as the backend's listUserFreePreviews.
 */
export interface UserFreePreview {
  sessionId: string;
  comic: OrderComicSummary;
  /** Null until page 1 has generated - fall back to comic.coverThumbnailUrls. */
  generatedCover: UserGeneratedCover | null;
  childName: string | null;
  /** The pages are made and can be opened; false while they are still being made. */
  ready: boolean;
  createdAt: string;
  /** After this the preview is gone. */
  expiresAt: string;
}

export interface UserOrderDetail {
  id: string;
  sessionId: string;
  comic: OrderComicSummary;
  /** Null until page 1 has generated - fall back to comic.coverThumbnailUrls. */
  generatedCover: UserGeneratedCover | null;
  coverType: "HARDCOVER" | "SOFTCOVER";
  amount: string;
  currency: string;
  /** Price before the coupon; null when no coupon was used. */
  listAmount: string | null;
  discountAmount: string;
  couponCode: string | null;
  /** Preview fee already paid and the discount on top of it. Absent from an older backend. */
  previewAdvance?: string;
  previewDiscount?: string;
  publicStatus: PublicOrderStatus;
  shipmentIssue?: ShipmentIssue | null;
  refund?: CustomerRefund | null;
  /** As on the order list row. */
  cancellation?: { refund: CancellationRefund } | null;
  shipping: {
    name: string | null;
    line1: string | null;
    line2: string | null;
    city: string | null;
    state: string | null;
    zip: string | null;
    country: string | null;
    phone: string | null;
  };
  pdfDownloadUrl: string | null;
  pdfDownloadExpiry: string | null;
  courierName: string | null;
  /** `undefined` from an older backend. */
  trackingUrl?: string | null;
  createdAt: string;
  updatedAt: string;
  /** Automatic data deletion; `undefined` (a backend that predates it) is read as false. */
  photoDeleted?: boolean;
  filesDeleted?: boolean;
  pdfDeleted?: boolean;
  /** Paid after the photo and files were deleted: no book can be made. */
  paidAfterDeletion?: boolean;
}

export interface UserOrderTracking {
  status: PublicOrderStatus;
  courierName: string | null;
  shippedAt: string | null;
  deliveredAt: string | null;
  pickupScheduledDate: string | null;
  /** Internal bookkeeping - fetched but never shown to the customer. */
  trackingUpdatedAt: string | null;
}

export interface ConfirmDimensionsInput {
  length: number;
  breadth: number;
  height: number;
  weight: number;
}

export interface ConfirmDimensionsResponse {
  awbCode: string;
  courierName: string;
  pickupScheduledDate: string | null;
}

export interface RetryShiprocketResponse {
  shiprocketOrderId: string;
  shiprocketShipmentId: string;
  status: "READY_TO_SHIP";
  /** True when Shiprocket already had the shipment and we only reconciled our DB. */
  recovered: boolean;
}

export interface LabelResponse {
  labelUrl: string;
  message: string;
}

export interface TrackActivity {
  date: string | null;
  courierStatus: string;
  activity: string;
  location: string;
  shiprocketStatusLabel: string;
}

export interface SetSentToPrinterResponse {
  id: string;
  sentToPrinterAt: string | null;
}

export interface RefreshTrackingResponse {
  shiprocket: {
    /** "pending" means no courier scans yet - normal right after AWB assignment. */
    state: "pending" | "tracked";
    currentStatus: string;
    courierName: string;
    trackUrl: string;
    estimatedDelivery: string | null;
    activities: TrackActivity[];
    pickupDate: string | null;
    deliveredDate: string | null;
  };
  /** What actually changed in our DB. All null when only trackingUpdatedAt moved. */
  updated: {
    orderStatus: OrderStatus | null;
    trackingStatus: string | null;
    trackingUrl: string | null;
    courierName: string | null;
    shippedAt: string | null;
    deliveredAt: string | null;
  };
}

// ============================================================
// ADMIN: pages of a paid order (restart stuck or failed pages)
// ============================================================

export type AdminPageStateName =
  | "READY"
  | "BLOCKED" // a finished variant exists, but a newer retry is stuck and holds the book back
  | "WAITING"
  | "IN_PROGRESS"
  | "STUCK"
  | "FAILED"
  | "NOT_STARTED";

export interface AdminOrderPage {
  pageNumber: number;
  isPreviewPage: boolean;
  state: AdminPageStateName;
  /** The server's verdict: nothing is offered when the order or the queue does not allow it. */
  restartable: boolean;
  /** Needs "Restart anyway": the page may still be running at the image service. */
  requiresForce: boolean;
  cooldownEndsAt: string | null;
  lastError: string | null;
  lastUpdatedAt: string | null;
  /** A finished page with a retry that is running. */
  retryRunning: boolean;
  /** The page goes through the image service (RunPod), so a restart can spend credit. */
  usesImageService: boolean;
}

export interface AdminOrderPages {
  orderId: string;
  sessionId: string;
  orderStatus: OrderStatus;
  sessionStatus: string;
  canRegenerate: boolean;
  blockedReason: string | null;
  queueAvailable: boolean;
  /** Every page is finished but the order never moved on. */
  needsRepair: boolean;
  signature: string;
  summary: {
    total: number;
    ready: number;
    waiting: number;
    inProgress: number;
    stuck: number;
    blocked: number;
    failed: number;
    notStarted: number;
  };
  pages: AdminOrderPage[];
}

export interface RegenerateOrderPagesInput {
  pageNumbers?: number[];
  force?: boolean;
  /** "Finish this order": only move the order on, never restart a page. */
  repairOnly?: boolean;
}

export type RegenerateSkipReason =
  | "FINISHED"
  | "ALREADY_RUNNING"
  | "CHANGED"
  | "COOLING_DOWN"
  | "NOT_IN_BOOK";

export interface RegenerateOrderPagesResult {
  queued: { pageNumber: number; pageVersionId: string }[];
  skipped: {
    pageNumber: number;
    reason: RegenerateSkipReason;
    message: string;
    cooldownEndsAt?: string;
  }[];
  notTouched: { finished: number; running: number };
  sessionRestored: boolean;
  /** More pages were restarted than were named (a failed session restarts all its failed pages). */
  expanded: boolean;
  repaired: boolean;
  message: string | null;
}

// PATCH /api/admin/orders/:orderId/notification-email
export interface ChangeNotificationEmailInput {
  email: string;
}

export interface ChangeNotificationEmailResponse {
  orderId: string;
  notificationEmail: string;
}

/** Why an order is stuck. ⚠️ Same keys as the backend (services/orderAttention.service.ts). */
export type AttentionKey =
  | "paidNotStarted"
  | "bookFailed"
  | "generationStuck"
  | "pdfFailed"
  | "printStalled"
  | "latePayment"
  | "paidAfterDeletion";

export interface AttentionOrder {
  id: string;
  status: OrderStatus;
  amount: string;
  currency: string;
  createdAt: string;
  comicTitle: string;
  canRetryPdf: boolean;
}

export interface AttentionCategory {
  key: AttentionKey;
  /** All of them; `orders` holds at most the newest few dozen. */
  total: number;
  orders: AttentionOrder[];
}

/** Cancellations and refunds that need a person. ⚠️ Same keys as the backend (services/refundAttention.service.ts). */
export type RefundAttentionKey =
  | "cancelUnfinished"
  | "courierBookingLive"
  | "refundMissing"
  | "refundWaiting"
  | "outsideRefund"
  | "disputeOpen";

export interface RefundAttentionOrder {
  id: string;
  status: OrderStatus;
  amount: string;
  refundedAmount: string;
  currency: string;
  createdAt: string;
  comicTitle: string;
}

export interface RefundAttentionCategory {
  key: RefundAttentionKey;
  total: number;
  orders: RefundAttentionOrder[];
}

export interface OrderAttention {
  categories: AttentionCategory[];
  /** `undefined` from an older backend. */
  refundCategories?: RefundAttentionCategory[];
  /** Paid previews with failed pages or a stuck refund. They have no order to link to. */
  paidPreviews?: {
    id: string;
    status: string;
    fee: string;
    paidAt: string | null;
    orderSessionId: string;
    comicTitle: string;
  }[];
}
