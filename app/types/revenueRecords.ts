// Response of GET /api/admin/stats/records: the records behind one money figure of the overview.
// Money values are decimal STRINGS, exactly as the API sends them.

import type { OrderStatus } from "./order";
import type { PaidPreviewStatus } from "./paidPreview";
import type { StatsRange } from "./stats";

export type RevenueRecordKind =
  | "book-revenue"
  | "book-refunds"
  | "preview-revenue"
  | "preview-refunds";

export type PreviewFigure =
  | "held"
  | "used"
  | "taxable"
  | "refunded"
  | "refundPending"
  | "lostDispute";

/** One figure of the overview, the same number the tile shows for the same dates. */
export interface RecordTotal {
  key: string;
  currency: string;
  count: number;
  amount: string;
  /** Only on the taxable fees of the paid preview list. */
  taxableValue?: string;
  gst?: string;
}

export interface RecordsPagination {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

interface RecordsBase<K extends RevenueRecordKind, Row> {
  kind: K;
  range: StatsRange | "custom";
  from?: string;
  to?: string;
  totals: RecordTotal[];
  rows: Row[];
  pagination: RecordsPagination;
}

interface BookRowBase {
  id: string;
  /** The day the order was placed. */
  date: string;
  orderId: string;
  customerName: string | null;
  childName: string | null;
  comicTitle: string;
  currency: string;
  charged: string;
  /** Book sales: charged, less refunds, plus the fee paid earlier. Refunds: the money given back. */
  amount: string;
  status: OrderStatus;
}

export interface BookRevenueRow extends BookRowBase {
  refunded: string;
  previewCredit: string;
}

export type BookRefundStatus = "REQUESTED" | "PENDING" | "PROCESSED" | "FAILED";

export interface BookRefundLine {
  id: string;
  date: string;
  amount: string;
  status: BookRefundStatus;
  source: "ADMIN" | "RAZORPAY" | "DISPUTE_LOST" | "MANUAL";
  by: string | null;
  reason: string | null;
  failureReason: string | null;
}

export interface BookRefundRow extends BookRowBase {
  refunds: BookRefundLine[];
}

export interface PreviewRow {
  /** The refund for a refund list, the purchase for a revenue list. */
  id: string;
  date: string;
  previewId: string;
  orderId: string | null;
  customerName: string | null;
  customerEmail: string | null;
  childName: string | null;
  comicTitle: string;
  currency: string;
  bucket: PreviewFigure;
  amount: string;
  status: PaidPreviewStatus;
  expiresAt: string | null;
  invoiceNumber: string | null;
  /** Only on taxable fees. */
  taxableValue?: string;
  gst?: string;
  /** Only on the refund list. */
  refund?: {
    status: BookRefundStatus | null;
    extraPayment: boolean;
    by: string | null;
    reason: string | null;
    failureReason: string | null;
  };
}

export type BookRevenueRecords = RecordsBase<"book-revenue", BookRevenueRow>;
export type BookRefundRecords = RecordsBase<"book-refunds", BookRefundRow>;
export type PreviewRevenueRecords = RecordsBase<"preview-revenue", PreviewRow> & {
  bucket: PreviewFigure | null;
};
export type PreviewRefundRecords = RecordsBase<"preview-refunds", PreviewRow> & {
  bucket: PreviewFigure | null;
};

export type RevenueRecords =
  | BookRevenueRecords
  | BookRefundRecords
  | PreviewRevenueRecords
  | PreviewRefundRecords;

// Response of GET /api/admin/stats/funnel/pages: one comic, page by page.
export interface ComicPageRow {
  pageId: string;
  pageNumber: number;
  /** Part of the free preview. */
  isPreviewPage: boolean;
  /** Books in which this page was asked for. */
  asked: number;
  /** Books in which it was made. */
  made: number;
}

export interface ComicPageFunnel {
  range: StatsRange | "custom";
  from?: string;
  to?: string;
  comicId: string;
  title: string;
  /** Books of this comic started in the window. */
  started: number;
  pages: ComicPageRow[];
}
