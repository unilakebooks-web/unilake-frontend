// Display rules for the billing documents: no React. The server decides what is issued.
import type { BillingDocType } from "@/app/types/billing";
import type { PublicOrderStatus } from "@/app/types/order";

/** The name each document carries on its face. */
export const BILLING_DOC_LABEL: Record<BillingDocType, string> = {
  BOS: "Bill of Supply",
  RV: "Receipt Voucher",
  INV: "Tax Invoice",
  RFV: "Refund Voucher",
  CN: "Credit Note",
};

/** The document type of a serial prefix, in the order a filter lists them. */
export const BILLING_DOC_TYPES: BillingDocType[] = ["BOS", "RV", "INV", "RFV", "CN"];

/**
 * An India calendar day ("2026-12-25") as a date on that day in this browser, so it shows the same day everywhere.
 * `new Date("2026-12-25")` would be midnight UTC and show the day before west of Greenwich.
 */
export function dayFromIst(day: string): Date {
  const [year, month, date] = day.split("-").map(Number);
  return new Date(year, month - 1, date);
}

/** The financial year a serial belongs to as the year it starts in: 2026 is 2026-27. */
export function financialYearLabel(startYear: number): string {
  return `${startYear}-${String((startYear + 1) % 100).padStart(2, "0")}`;
}

/**
 * Whether an order can have bills: one still awaiting payment never does, and a cancelled one only if it was paid
 * first (it then carries its refund).
 */
export function orderCanHaveBills(order: { publicStatus: PublicOrderStatus; cancellation?: unknown }): boolean {
  const code = order.publicStatus.code;
  return code !== "AWAITING_PAYMENT" && (code !== "CANCELLED" || !!order.cancellation);
}
