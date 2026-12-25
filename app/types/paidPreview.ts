// Paid preview types. Money values are decimal STRINGS, exactly as the API sends them.

import type { PreviewMoneyBuckets } from "./stats";

export type PaidPreviewStatus = "PENDING" | "PAID" | "APPLIED" | "LAPSED" | "REFUNDED";

/** The preview credit a buyer can use on a book. */
export interface PreviewCredit {
  fee: string;
  softcoverAdjustment: string;
  hardcoverAdjustment: string;
  expiresAt: string;
  /** Set when the fee was paid for another book than the one being looked at. */
  paidFor?: (PaidPreviewSource & { movedAway: boolean }) | null;
}

/** The book a preview fee was paid for. */
export interface PaidPreviewSource {
  childName: string | null;
  paidAt: string | null;
}

/** The paid preview bought on a session, with the values promised at purchase. */
export interface SessionPaidPreview extends PreviewCredit {
  status: PaidPreviewStatus;
  canRetry: boolean;
  /** On a refunded fee: whether the preview can be bought again, decided by the server. Older backends omit it. */
  canBuyAgain?: boolean;
  /** On a refunded fee: PAID_OUT, ON_ITS_WAY (asked for, not paid out yet), LOOKING_INTO (failed, staff follow it) or LOST (taken back by the bank). */
  refund?: { state: "PAID_OUT" | "ON_ITS_WAY" | "LOOKING_INTO" | "LOST"; startedAt: string | null };
}

/** The offer as customers see it. The four texts arrive with their placeholders filled. */
export interface PublicPaidPreviewSettings {
  enabled: boolean;
  fee: string;
  softcoverAdjustment: string;
  hardcoverAdjustment: string;
  previewPercent: number;
  validDays: number;
  heading: string;
  description: string;
  buttonLabel: string;
  termsText: string;
  /**
   * Whether the new GST bills are on, which is when the buyer's state must be asked for. Older backends leave it
   * out; the state is then asked for, which a backend with the new bills off simply ignores.
   */
  gstBillingEnabled?: boolean;
}

export interface PaidPreviewCheckoutResponse {
  razorpayOrderId: string;
  razorpayKeyId: string;
  /** In paise. */
  amount: number;
  currency: string;
  notificationEmail: string | null;
}

/** The settings as the admin API returns them. The texts keep their placeholders. */
export interface PaidPreviewSettings {
  enabled: boolean;
  fee: string;
  softcoverAdjustment: string;
  hardcoverAdjustment: string;
  previewPercent: number;
  /** How many days an unused preview fee stays valid (1 to 90). Older backends omit it. */
  validDays?: number;
  heading: string;
  description: string;
  buttonLabel: string;
  termsText: string;
  gstin: string | null;
  sacCode: string | null;
  gstRatePercent: string | null;
  /** True while the new GST bills are on: the tax invoice then ignores the three tax settings. Older backends omit it. */
  taxFixedByBilling?: boolean;
}

export interface PaidPreviewSettingsInput {
  enabled: boolean;
  fee: number;
  softcoverAdjustment: number;
  hardcoverAdjustment: number;
  previewPercent: number;
  /** Left out when the backend does not know the setting. */
  validDays?: number;
  heading: string;
  description: string;
  buttonLabel: string;
  termsText: string;
  /** The three tax settings are left out while the new bills are on; the server then keeps what it has. */
  gstin?: string | null;
  sacCode?: string | null;
  gstRatePercent?: number | null;
}

/** One of the signed-in customer's paid previews, as listed in My Orders. */
export interface UserPaidPreview {
  id: string;
  orderSessionId: string;
  /** Optional: an older backend does not send it. */
  comicId?: string;
  comicTitle: string;
  status: Exclude<PaidPreviewStatus, "PENDING">;
  fee: string;
  paidAt: string | null;
  expiresAt: string | null;
  invoiceNumber: string | null;
}

/** One purchase in the admin's list. */
export interface AdminPaidPreview {
  id: string;
  customerName: string | null;
  customerEmail: string | null;
  childName: string | null;
  comicTitle: string;
  fee: string;
  status: Exclude<PaidPreviewStatus, "PENDING">;
  paidAt: string | null;
  expiresAt: string | null;
  orderId: string | null;
  refundable: boolean;
  /** The fields below are missing from older backends. */
  refundedAt?: string | null;
  /** For a refunded fee: accepted by the payment provider, taken by the bank, failed, or not sent yet. */
  feeRefund?: "DONE" | "PENDING" | "LOST_DISPUTE" | "FAILED" | "WAITING" | null;
  /** When the refund of the fee was asked for. */
  feeRefundAt?: string | null;
  invoiceNumber?: string | null;
  /** The GST inside a lapsed fee, in rupees. */
  invoiceGst?: string | null;
}

export interface AdminPaidPreviewList {
  /** All time. Older backends omit it. */
  summary?: PreviewMoneyBuckets & { nextHeldUntil: string | null };
  entries: AdminPaidPreview[];
  pagination: { page: number; pageSize: number; total: number; totalPages: number };
}
