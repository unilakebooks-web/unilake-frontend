// Customer data requests: /api/admin/data-requests (Master admin only) and, for the signed-in
// customer, /api/user/data-export and /api/user/data-erasure.

export type DataRequestType = "EXPORT" | "ERASE";

export const DATA_REQUEST_STATUSES = [
  "SCHEDULED",
  "WAITING",
  "RUNNING",
  "DONE",
  "FAILED",
  "REFUSED",
  "CANCELLED",
] as const;

export type DataRequestStatus = (typeof DATA_REQUEST_STATUSES)[number];

export interface DataRequest {
  id: string;
  userId: string | null;
  /** Starts with "sha256:" once the person's data has been erased. */
  emailAtRequest: string;
  emailConfirmed: boolean;
  type: DataRequestType;
  status: DataRequestStatus;
  requestedAt: string;
  dueAt: string;
  /** End of the waiting period; null for a copy of the data. */
  runAfter: string | null;
  runStartedAt: string | null;
  filesStartedAt: string | null;
  doneAt: string | null;
  /** Why it is waiting or failed, or the reason given when it was refused. */
  waitReason: string | null;
  handledBy: string | null;
  /** True while the request can still be cancelled or refused. */
  canCancel: boolean;
  /** Failed or abandoned runs so far. */
  attempts: number;
  /** What an erasure or a copy leaves out because the address was never verified. */
  notCovered: string[];
}

export interface DataRequestsFilters {
  status?: DataRequestStatus;
  page?: number;
  pageSize?: number;
}

export interface DataRequestsResponse {
  requests: DataRequest[];
  pagination: {
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
  };
}

export interface ErasureBlocker {
  code:
    | "STAFF_ACCOUNT"
    | "ORDER_NOT_DELIVERED"
    | "PAYMENT_OPEN"
    | "REFUND_UNFINISHED"
    | "BOOK_BEING_MADE";
  message: string;
  orderId?: string;
}

export interface ErasurePreview {
  blockers: ErasureBlocker[];
  changes: {
    account: number;
    books: number;
    ordersAnonymised: number;
    addressHistory: number;
    savedAddresses: number;
    sharedLinks: number;
    contactMessages: number;
    emailRecords: number;
  };
  files: { photos: number; pages: number; pdfs: number };
  kept: string[];
  notCovered: string[];
}

export interface ErasureOutcome {
  status: DataRequestStatus;
  blockers?: ErasureBlocker[];
}

export interface CreateDataRequestPayload {
  email: string;
  type: DataRequestType;
  confirmedControl: true;
}

// -- The customer's own account --------------------------------------------------

/** What a customer is shown of their own erasure request. */
export interface MyErasureRequest {
  id: string;
  status: DataRequestStatus;
  requestedAt: string;
  dueAt: string;
  runAfter: string | null;
  /** Set only while the request is waiting. */
  waitReason: string | null;
  canCancel: boolean;
}

export interface MyErasure {
  request: MyErasureRequest | null;
  blockers: ErasureBlocker[];
}

/** The downloaded copy. Only the fields the screen reads are typed; the rest goes to the file as it is. */
export interface MyDataExport {
  contactMessagesIncluded: boolean;
  /** What was left out because the email address was never verified. */
  notCovered?: string[];
}
