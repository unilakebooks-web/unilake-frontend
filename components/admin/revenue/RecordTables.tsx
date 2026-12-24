"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { OrderStatusBadge } from "@/components/admin/order/OrderStatusBadge";
import { formatAdminDate, formatMoney } from "@/lib/utils";
import type {
  BookRefundLine,
  BookRefundRow,
  BookRevenueRow,
  PreviewRow,
} from "@/app/types/revenueRecords";

// Hand-built tables like the order list: the first cell carries the record's reference, customer and
// date, so on a phone nothing is lost when the other columns are hidden.

const TABLE = "w-full text-sm text-left";
const HEAD =
  "bg-[#914A8C]/5 text-[#914A8C] font-semibold border-b border-[#914A8C]/10 uppercase text-[11px] tracking-wider";
const BODY = "divide-y divide-neutral-100 text-neutral-700";
const TH = "px-3 sm:px-6 py-4";
const TD = "px-3 sm:px-6 py-3 align-top";

export function TableFrame({ children }: { children: ReactNode }) {
  return (
    <div className="bg-white/70 backdrop-blur-sm rounded-3xl border border-[#914A8C]/15 overflow-hidden shadow-sm">
      <div className="overflow-x-auto">{children}</div>
    </div>
  );
}

function OrderRef({ orderId }: { orderId: string }) {
  return (
    <Link href={`/admin/orders/${orderId}`} className="font-mono font-semibold text-[#914A8C] underline">
      {orderId.slice(0, 8)}
    </Link>
  );
}

/** Reference, book and, below the md width, customer and date as well. */
function RecordCell({
  reference,
  book,
  customer,
  date,
  extra,
}: {
  reference: ReactNode;
  book: string;
  customer: string | null;
  date: string;
  /** A line shown only where its own column is hidden. */
  extra?: string;
}) {
  return (
    <>
      <div className="flex flex-wrap items-center gap-x-2">{reference}</div>
      <div className="font-bold text-neutral-900 truncate max-w-[150px] sm:max-w-[220px]">{book}</div>
      <div className="text-xs text-neutral-500 lg:hidden">
        {customer ?? "-"} · {formatAdminDate(date)}
      </div>
      {extra && <div className="text-xs font-semibold text-neutral-600 lg:hidden">{extra}</div>}
    </>
  );
}

const money = (value: string, currency: string) => formatMoney(value, currency);

export function BookRevenueTable({ rows }: { rows: BookRevenueRow[] }) {
  return (
    <TableFrame>
      <table className={TABLE}>
        <thead className={HEAD}>
          <tr>
            <th className={TH}>Order</th>
            <th className={`${TH} hidden lg:table-cell`}>Date</th>
            <th className={`${TH} hidden lg:table-cell`}>Customer</th>
            <th className={`${TH} hidden 2xl:table-cell text-right`}>Charged</th>
            <th className={`${TH} hidden 2xl:table-cell text-right`}>Refunded</th>
            <th className={`${TH} hidden 2xl:table-cell text-right`}>Paid preview fee</th>
            <th className={`${TH} text-right`}>Book sales</th>
            <th className={`${TH} hidden md:table-cell`}>Status</th>
          </tr>
        </thead>
        <tbody className={BODY}>
          {rows.map((row) => (
            <tr key={row.id}>
              <td className={TD}>
                <RecordCell
                  reference={<OrderRef orderId={row.orderId} />}
                  book={row.childName ? `${row.comicTitle} (for ${row.childName})` : row.comicTitle}
                  customer={row.customerName}
                  date={row.date}
                />
              </td>
              <td className={`${TD} hidden lg:table-cell whitespace-nowrap`}>{formatAdminDate(row.date)}</td>
              <td className={`${TD} hidden lg:table-cell`}>
                <div className="truncate max-w-[180px] font-semibold text-neutral-900">{row.customerName ?? "-"}</div>
              </td>
              <td className={`${TD} hidden 2xl:table-cell text-right whitespace-nowrap`}>{money(row.charged, row.currency)}</td>
              <td className={`${TD} hidden 2xl:table-cell text-right whitespace-nowrap`}>
                {Number(row.refunded) > 0 ? `-${money(row.refunded, row.currency)}` : "-"}
              </td>
              <td className={`${TD} hidden 2xl:table-cell text-right whitespace-nowrap`}>
                {Number(row.previewCredit) > 0 ? `+${money(row.previewCredit, row.currency)}` : "-"}
              </td>
              <td className={`${TD} text-right whitespace-nowrap font-semibold text-neutral-900`}>
                {money(row.amount, row.currency)}
                {(Number(row.refunded) > 0 || Number(row.previewCredit) > 0) && (
                  <div className="hidden sm:block 2xl:hidden text-xs font-normal text-neutral-500">
                    {money(row.charged, row.currency)}
                    {Number(row.refunded) > 0 && ` - ${money(row.refunded, row.currency)} refunded`}
                    {Number(row.previewCredit) > 0 && ` + ${money(row.previewCredit, row.currency)} fee`}
                  </div>
                )}
              </td>
              <td className={`${TD} hidden md:table-cell`}>
                <OrderStatusBadge status={row.status} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </TableFrame>
  );
}

const REFUND_STATE: Record<BookRefundLine["status"], string> = {
  REQUESTED: "Asked for, not confirmed yet",
  PENDING: "Accepted, not paid out yet",
  PROCESSED: "Paid out",
  FAILED: "Failed",
};

function RefundLine({ line, currency }: { line: BookRefundLine; currency: string }) {
  return (
    <li className="text-xs text-neutral-600">
      <span className="font-semibold text-neutral-900">{money(line.amount, currency)}</span>
      {" · "}
      {REFUND_STATE[line.status]}
      {" · "}
      {formatAdminDate(line.date)}
      {" · by "}
      <span className="font-semibold">{line.by ?? "not recorded"}</span>
      {" · "}
      {line.reason ?? "no reason written"}
      {line.failureReason && <span className="text-red-700"> ({line.failureReason})</span>}
    </li>
  );
}

export function BookRefundsTable({ rows }: { rows: BookRefundRow[] }) {
  return (
    <TableFrame>
      <table className={TABLE}>
        <thead className={HEAD}>
          <tr>
            <th className={TH}>Order</th>
            <th className={`${TH} hidden lg:table-cell`}>Order date</th>
            <th className={`${TH} hidden lg:table-cell`}>Customer</th>
            <th className={`${TH} hidden 2xl:table-cell text-right`}>Order total</th>
            <th className={`${TH} text-right`}>Refunded</th>
            <th className={`${TH} hidden md:table-cell`}>Order status</th>
          </tr>
        </thead>
        <tbody className="text-neutral-700">
          {rows.map((row) => (
            <RefundRows key={row.id} row={row} />
          ))}
        </tbody>
      </table>
    </TableFrame>
  );
}

/** The record and, under it across the whole width, who refunded each part and why. */
function RefundRows({ row }: { row: BookRefundRow }) {
  return (
    <>
      <tr className="border-t border-neutral-100">
        <td className={TD}>
          <RecordCell
            reference={<OrderRef orderId={row.orderId} />}
            book={row.childName ? `${row.comicTitle} (for ${row.childName})` : row.comicTitle}
            customer={row.customerName}
            date={row.date}
          />
        </td>
        <td className={`${TD} hidden lg:table-cell whitespace-nowrap`}>{formatAdminDate(row.date)}</td>
        <td className={`${TD} hidden lg:table-cell`}>
          <div className="truncate max-w-[180px] font-semibold text-neutral-900">{row.customerName ?? "-"}</div>
        </td>
        <td className={`${TD} hidden 2xl:table-cell text-right whitespace-nowrap`}>{money(row.charged, row.currency)}</td>
        <td className={`${TD} text-right whitespace-nowrap font-semibold text-neutral-900`}>{money(row.amount, row.currency)}</td>
        <td className={`${TD} hidden md:table-cell`}>
          <OrderStatusBadge status={row.status} />
        </td>
      </tr>
      <tr>
        <td colSpan={6} className="px-3 sm:px-6 pb-3 pt-0">
          {row.refunds.length === 0 ? (
            <p className="text-xs text-neutral-500">No refund record found for this order.</p>
          ) : (
            <ul className="space-y-0.5 rounded-xl bg-[#F8E7D2]/40 px-3 py-2">
              {row.refunds.map((line) => (
                <RefundLine key={line.id} line={line} currency={row.currency} />
              ))}
            </ul>
          )}
        </td>
      </tr>
    </>
  );
}

const BUCKET_TEXT: Record<PreviewRow["bucket"], string> = {
  held: "Advance held",
  used: "Used on a book",
  taxable: "Taxable",
  refunded: "Refunded",
  refundPending: "Refund not completed",
  lostDispute: "Lost in a dispute",
};

/** The status in plain words, with the date or invoice that explains it. */
function previewStatus(row: PreviewRow): string {
  if (row.bucket === "held") return row.expiresAt ? `Held until ${formatAdminDate(row.expiresAt)}` : "Held";
  if (row.bucket === "taxable") {
    return Number(row.gst) > 0
      ? `Taxable: invoice ${row.invoiceNumber} (GST ${formatMoney(row.gst ?? "0.00", row.currency)})`
      : row.invoiceNumber
        ? `Receipt ${row.invoiceNumber} (no GST)`
        : "Receipt (no GST)";
  }
  return BUCKET_TEXT[row.bucket];
}

/** The two paid preview lists. `refunds` adds who refunded and why. */
export function PreviewTable({ rows, refunds }: { rows: PreviewRow[]; refunds: boolean }) {
  return (
    <TableFrame>
      <table className={TABLE}>
        <thead className={HEAD}>
          <tr>
            <th className={TH}>Paid preview</th>
            <th className={`${TH} hidden lg:table-cell`}>{refunds ? "Refund date" : "Date"}</th>
            <th className={`${TH} hidden lg:table-cell`}>Customer</th>
            <th className={`${TH} text-right`}>{refunds ? "Refunded" : "Fee"}</th>
            {!refunds && <th className={`${TH} hidden 2xl:table-cell text-right`}>Taxable value</th>}
            {!refunds && <th className={`${TH} hidden 2xl:table-cell text-right`}>GST</th>}
            <th className={`${TH} hidden lg:table-cell`}>Status</th>
          </tr>
        </thead>
        <tbody className="text-neutral-700">
          {rows.map((row) => (
            <PreviewRows key={row.id} row={row} refunds={refunds} />
          ))}
        </tbody>
      </table>
    </TableFrame>
  );
}

function PreviewRows({ row, refunds }: { row: PreviewRow; refunds: boolean }) {
  const columns = refunds ? 5 : 7;
  return (
    <>
      <tr className="border-t border-neutral-100">
        <td className={TD}>
          <RecordCell
            reference={
              <>
                <span className="font-mono font-semibold text-neutral-900">{row.previewId.slice(0, 8)}</span>
                {row.orderId && (
                  <Link href={`/admin/orders/${row.orderId}`} className="text-xs font-semibold text-[#914A8C] underline">
                    View order
                  </Link>
                )}
              </>
            }
            book={row.childName ? `${row.comicTitle} (for ${row.childName})` : row.comicTitle}
            customer={row.customerName ?? row.customerEmail}
            date={row.date}
            extra={previewStatus(row)}
          />
        </td>
        <td className={`${TD} hidden lg:table-cell whitespace-nowrap`}>{formatAdminDate(row.date)}</td>
        <td className={`${TD} hidden lg:table-cell`}>
          <div className="truncate max-w-[180px] font-semibold text-neutral-900">{row.customerName ?? "-"}</div>
          <div className="truncate max-w-[180px] text-xs text-neutral-500">{row.customerEmail ?? "-"}</div>
        </td>
        <td className={`${TD} text-right whitespace-nowrap font-semibold text-neutral-900`}>{money(row.amount, row.currency)}</td>
        {!refunds && (
          <td className={`${TD} hidden 2xl:table-cell text-right whitespace-nowrap`}>
            {row.taxableValue !== undefined ? money(row.taxableValue, row.currency) : "-"}
          </td>
        )}
        {!refunds && (
          <td className={`${TD} hidden 2xl:table-cell text-right whitespace-nowrap`}>
            {row.gst !== undefined ? money(row.gst, row.currency) : "-"}
          </td>
        )}
        <td className={`${TD} hidden lg:table-cell`}>{previewStatus(row)}</td>
      </tr>
      {refunds && row.refund && (
        <tr>
          <td colSpan={columns} className="px-3 sm:px-6 pb-3 pt-0">
            <p className="rounded-xl bg-[#F8E7D2]/40 px-3 py-2 text-xs text-neutral-600">
              {row.refund.status ? `${REFUND_STATE[row.refund.status]} · ` : ""}
              by <span className="font-semibold">{row.refund.by ?? "not recorded"}</span>
              {" · "}
              {row.refund.reason ?? "no reason recorded"}
              {row.refund.extraPayment && " · not the fee itself"}
              {row.refund.failureReason && <span className="text-red-700"> ({row.refund.failureReason})</span>}
            </p>
          </td>
        </tr>
      )}
    </>
  );
}
