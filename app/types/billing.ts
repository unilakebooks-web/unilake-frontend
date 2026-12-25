// Billing document types (Bill of Supply, Receipt Voucher, Tax Invoice, Refund Voucher, Credit Note) and the monthly
// GST figures. Money values are decimal STRINGS with two decimals, exactly as the API sends them.

export type BillingDocType = "BOS" | "RV" | "INV" | "RFV" | "CN";
export type BillingDocStatus = "ISSUED" | "CANCELLED";

/** A document as the customer sees it: no payment ids, no fees. */
export interface CustomerBillingDocument {
  id: string;
  docType: BillingDocType;
  serial: string;
  issuedAt: string;
  /** The India date the document carries, YYYY-MM-DD. */
  issueDateIst: string;
  grandTotal: string;
  /** The serial of the document this one settles or reverses (an advance on a bill, a bill on a credit note). */
  linkedSerial: string | null;
  fileName: string;
}

export interface CustomerBillingGroup {
  childName: string | null;
  bookTitle: string;
  documents: CustomerBillingDocument[];
}

/** The signed-in customer's documents, grouped by paid preview and by order. */
export interface CustomerBillingDocuments {
  paidPreviews: (CustomerBillingGroup & { paidPreviewId: string })[];
  orders: (CustomerBillingGroup & { orderId: string })[];
}

export interface AdminBillingDocument {
  id: string;
  docType: BillingDocType;
  serial: string;
  financialYear: number;
  status: BillingDocStatus;
  issuedAt: string;
  issueDateIst: string;
  linkedDocumentId: string | null;
  linkedSerial: string | null;
  orderId: string | null;
  paidPreviewId: string | null;
  razorpayPaymentId: string | null;
  razorpayRefundId: string | null;
  customerName: string;
  contact: string;
  stateName: string;
  stateCode: string;
  buyerGstin: string | null;
  hsnSac: string;
  basePrice: string;
  discount: string;
  advanceAdjusted: string;
  balancePaid: string;
  taxableValue: string;
  cgst: string;
  sgst: string;
  igst: string;
  roundOff: string;
  grandTotal: string;
  razorpayFee: string | null;
  razorpayFeeGst: string | null;
  fileName: string;
  hasStoredPdf: boolean;
  emailedAt: string | null;
  cancellation: { reason: string; cancelledAt: string; cancelledById: string | null } | null;
}

export interface AdminBillingDocumentFilters {
  docType?: BillingDocType;
  /** The year the financial year starts in: 2026 is 2026-27. */
  financialYear?: number;
  status?: BillingDocStatus;
  q?: string;
  /** India calendar days, YYYY-MM-DD, both included. */
  from?: string;
  to?: string;
  page?: number;
}

export interface AdminBillingDocumentList {
  rows: AdminBillingDocument[];
  pagination: { page: number; pageSize: number; total: number; totalPages: number };
}

export interface OrderBillingDocuments {
  orderId: string;
  documents: AdminBillingDocument[];
}

/** The four cards of the Revenue screen for one month, and the line that checks they agree. */
export interface GstSummary {
  month: string;
  /** Which date each card goes by, in words. */
  dates: {
    cashCollected: string;
    realRevenue: string;
    openAdvances: string;
    gstPayable: string;
  };
  cashCollected: {
    net: string;
    gross: string;
    directBooks: string;
    advancesCaptured: string;
    balancesPaid: string;
    refunds: string;
    bookRefunds: string;
    advanceRefunds: string;
    /** Null when no payment of the month has its gateway fee saved yet. */
    razorpayFee: string | null;
    razorpayFeeGst: string | null;
    feesComplete: boolean;
    documentsWithoutFee: number;
  };
  realRevenue: {
    books: {
      bills: string;
      billCount: number;
      creditNotes: string;
      creditNoteCount: number;
      net: string;
    };
    designerCharges: { taxableValue: string; roundOff: string; invoiceCount: number };
    total: string;
  };
  openAdvances: { amount: string; count: number };
  gstPayable: { cgst: string; sgst: string; igst: string; total: string };
  selfCheck: {
    books: string;
    invoiceTotal: string;
    openAdvances: string;
    carriedInAdvances: string;
    expectedNetCash: string;
    netCashCollected: string;
    difference: string;
    balanced: boolean;
  };
}
