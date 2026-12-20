/** What arrived since this staff member last opened each list. */
export interface UnreadCounts {
  orders: number;
  /** Null for a sub-admin, who has no enquiry pages. */
  contactEnquiries: number | null;
}

export type UnreadSection = "orders" | "contact-enquiries";
