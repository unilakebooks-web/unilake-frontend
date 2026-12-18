// Customer data requests: /api/admin/data-requests (Master admin only).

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
  code: "STAFF_ACCOUNT" | "ORDER_NOT_DELIVERED" | "PAYMENT_OPEN" | "BOOK_BEING_MADE";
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
