"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { format } from "date-fns";
import { Skeleton } from "@/components/ui/skeleton";
import { Input } from "@/components/ui/input";
import { OrderPagination } from "@/components/admin/order/OrderPagination";
import { RetryButton } from "@/components/shared/RetryButton";
import { useAdminBillingDocuments } from "@/hooks/useBillingDocuments";
import {
  BILLING_DOC_LABEL,
  BILLING_DOC_TYPES,
  dayFromIst,
  financialYearLabel,
} from "@/lib/billingDocuments";
import { istDay } from "@/lib/statsRange";
import { formatMoney, getErrorMessage } from "@/lib/utils";
import { BillingDocumentActions, BillingStatusBadge } from "./BillingDocumentActions";
import type { AdminBillingDocument, BillingDocStatus, BillingDocType } from "@/app/types/billing";

/** The first financial year there can be a document in is 2026-27. */
const FIRST_FINANCIAL_YEAR = 2026;

const selectClass = "h-10 rounded-xl border border-neutral-200 bg-white px-3 text-sm";

/** Financial years from the first one to the one after today's, newest first. */
function financialYearOptions(): number[] {
  // India's year starts on 1 April, read on the India date whatever the browser's time zone.
  const [istYear, istMonth] = istDay().split("-").map(Number);
  const current = istMonth >= 4 ? istYear : istYear - 1;
  const years: number[] = [];
  for (let year = Math.max(current + 1, FIRST_FINANCIAL_YEAR); year >= FIRST_FINANCIAL_YEAR; year--) {
    years.push(year);
  }
  return years;
}

function DocumentLinks({ doc }: { doc: AdminBillingDocument }) {
  return (
    <>
      {doc.orderId && (
        <Link href={`/admin/orders/${doc.orderId}`} className="block text-xs font-semibold text-[#914A8C] underline">
          View order
        </Link>
      )}
      {doc.linkedSerial && <span className="block text-xs text-neutral-500">Refers to <span className="whitespace-nowrap">{doc.linkedSerial}</span></span>}
    </>
  );
}

/** Every billing document, newest first, searchable by number, customer, phone or email, or a payment id. */
export function BillingDocumentsLedger() {
  const [page, setPage] = useState(1);
  const [docType, setDocType] = useState<BillingDocType | "">("");
  const [status, setStatus] = useState<BillingDocStatus | "">("");
  const [financialYear, setFinancialYear] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [typed, setTyped] = useState("");
  const [q, setQ] = useState("");

  // The search goes to the server a moment after typing stops.
  useEffect(() => {
    const timer = setTimeout(() => {
      setQ(typed.trim());
      setPage(1);
    }, 400);
    return () => clearTimeout(timer);
  }, [typed]);

  const { data, isLoading, error, refetch } = useAdminBillingDocuments({
    page,
    ...(docType && { docType }),
    ...(status && { status }),
    ...(financialYear && { financialYear: Number(financialYear) }),
    ...(from && { from }),
    ...(to && { to }),
    ...(q && { q }),
  });
  const filtered = !!(docType || status || financialYear || from || to || q);

  const reset = <T,>(set: (value: T) => void) => (value: T) => {
    set(value);
    setPage(1);
  };

  return (
    <section className="bg-white/70 backdrop-blur-sm rounded-3xl border border-[#914A8C]/15 shadow-sm p-6 sm:p-8">
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Input
          value={typed}
          onChange={(e) => setTyped(e.target.value)}
          placeholder="Number, customer, phone, email or payment id"
          aria-label="Search documents"
          className="h-10 w-full sm:w-80 rounded-xl bg-white border-neutral-200"
        />
        <select
          value={docType}
          onChange={(e) => reset(setDocType)(e.target.value as BillingDocType | "")}
          aria-label="Filter by type"
          className={selectClass}
        >
          <option value="">All types</option>
          {BILLING_DOC_TYPES.map((type) => (
            <option key={type} value={type}>
              {BILLING_DOC_LABEL[type]}
            </option>
          ))}
        </select>
        <select
          value={status}
          onChange={(e) => reset(setStatus)(e.target.value as BillingDocStatus | "")}
          aria-label="Filter by status"
          className={selectClass}
        >
          <option value="">Issued and cancelled</option>
          <option value="ISSUED">Issued</option>
          <option value="CANCELLED">Cancelled</option>
        </select>
        <select
          value={financialYear}
          onChange={(e) => reset(setFinancialYear)(e.target.value)}
          aria-label="Filter by financial year"
          className={selectClass}
        >
          <option value="">All financial years</option>
          {financialYearOptions().map((year) => (
            <option key={year} value={year}>
              {financialYearLabel(year)}
            </option>
          ))}
        </select>
        <div className="flex flex-wrap items-center gap-2">
          <Input
            type="date"
            value={from}
            max={to || undefined}
            onChange={(e) => reset(setFrom)(e.target.value)}
            aria-label="Issued from"
            className="h-10 w-auto rounded-xl bg-white border-neutral-200"
          />
          <span className="text-sm text-neutral-500">to</span>
          <Input
            type="date"
            value={to}
            min={from || undefined}
            onChange={(e) => reset(setTo)(e.target.value)}
            aria-label="Issued to"
            className="h-10 w-auto rounded-xl bg-white border-neutral-200"
          />
        </div>
      </div>
      <p className="mb-4 text-xs text-neutral-500">
        Dates are the India date printed on each document. A cancelled document keeps its number for good.
      </p>

      {isLoading ? (
        <Skeleton className="h-24 w-full rounded-2xl bg-[#F8E7D2]/80" />
      ) : !data ? (
        <div className="text-sm text-red-700">
          <p className="mb-3">Failed to load the documents: {getErrorMessage(error, "Unknown error")}</p>
          <RetryButton ui size="sm" variant="outline" onRetry={() => refetch()}>
            Try Again
          </RetryButton>
        </div>
      ) : data.rows.length === 0 ? (
        <p className="text-sm text-neutral-500">
          {filtered ? "No document matches these filters." : "No bill or receipt has been issued yet."}
        </p>
      ) : (
        <>
          {/* Narrow screens: one card per document, with its buttons in reach. */}
          <ul className="space-y-3 xl:hidden">
            {data.rows.map((doc) => (
              <li key={doc.id} className="rounded-2xl border border-neutral-200 bg-white p-4 text-sm space-y-2">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="font-semibold text-neutral-900">{BILLING_DOC_LABEL[doc.docType]}</div>
                    <div className="font-mono text-xs text-neutral-600 whitespace-nowrap">{doc.serial}</div>
                  </div>
                  <BillingStatusBadge doc={doc} />
                </div>
                <div className="text-neutral-700 break-words">
                  {doc.customerName}
                  <span className="text-neutral-500"> · {doc.stateName}</span>
                </div>
                <div className="text-xs text-neutral-500">
                  {format(dayFromIst(doc.issueDateIst), "d MMM yyyy")} · {formatMoney(doc.grandTotal, "INR")}
                </div>
                {doc.cancellation && (
                  <p className="text-xs text-red-700 break-words">Reason: {doc.cancellation.reason}</p>
                )}
                <DocumentLinks doc={doc} />
                <BillingDocumentActions doc={doc} all={data.rows} />
              </li>
            ))}
          </ul>
          <div className="hidden xl:block">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs uppercase tracking-wider text-[#914A8C] border-b border-[#914A8C]/15">
                  {["Document", "Date", "Customer and place of supply", "Total", "Status", ""].map((h) => (
                    <th key={h} className="px-2 py-2 font-bold whitespace-nowrap">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {data.rows.map((doc) => (
                  <tr key={doc.id} className="border-b border-neutral-100 last:border-0 align-top">
                    <td className="px-2 py-3">
                      <div className="font-semibold text-neutral-900 whitespace-nowrap">
                        {BILLING_DOC_LABEL[doc.docType]}
                      </div>
                      <div className="font-mono text-xs text-neutral-700 whitespace-nowrap">{doc.serial}</div>
                      <DocumentLinks doc={doc} />
                    </td>
                    <td className="px-2 py-3 whitespace-nowrap text-neutral-700">
                      {format(dayFromIst(doc.issueDateIst), "d MMM yyyy")}
                    </td>
                    <td className="px-2 py-3">
                      <div className="font-semibold text-neutral-900 break-words">{doc.customerName}</div>
                      <div className="text-xs text-neutral-500 break-words">{doc.contact}</div>
                      <div className="text-xs text-neutral-700">
                        {doc.stateName}
                        {doc.stateCode && ` (${doc.stateCode})`}
                      </div>
                    </td>
                    <td className="px-2 py-3 whitespace-nowrap">{formatMoney(doc.grandTotal, "INR")}</td>
                    <td className="px-2 py-3">
                      <BillingStatusBadge doc={doc} />
                      {doc.cancellation && (
                        <p className="mt-1 max-w-[12rem] text-xs text-red-700 break-words">{doc.cancellation.reason}</p>
                      )}
                    </td>
                    <td className="px-2 py-3">
                      <BillingDocumentActions doc={doc} all={data.rows} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <OrderPagination pagination={data.pagination} onPageChange={setPage} itemLabel="documents" />
        </>
      )}
    </section>
  );
}
