// Admin activity log: GET /api/admin/activity-log (Master admin only). Newest first.

export interface StaffActivityEntry {
  id: string;
  createdAt: string;
  userId: string;
  /** Null when the account has been removed. */
  userName: string | null;
  userEmail: string | null;
  role: string;
  method: string;
  /** The route as written in the router, for example /orders/:orderId/label. */
  route: string;
  /** Ids from the route, for example { orderId }. Never a request body. */
  targets: Record<string, string> | null;
  status: number;
  ip: string | null;
  /** Masked, for an order notification email change. */
  oldEmailMasked?: string | null;
  newEmailMasked?: string | null;
  /** For a role change. */
  newRole?: string | null;
}

export interface StaffActivityPagination {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

export interface StaffActivityStaff {
  id: string;
  /** Missing for an account that has been removed but is still in the log. */
  name?: string | null;
  email?: string | null;
}

export interface StaffActivityResponse {
  /** Every Master admin and sub-admin, for the staff filter. */
  staff: StaffActivityStaff[];
  entries: StaffActivityEntry[];
  pagination: StaffActivityPagination;
}

/** from and to are whole days, YYYY-MM-DD; "to" includes that day. */
export interface StaffActivityFilters {
  page?: number;
  pageSize?: number;
  userId?: string;
  route?: string;
  from?: string;
  to?: string;
}
