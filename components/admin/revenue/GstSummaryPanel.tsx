"use client";

import { useState } from "react";
import { CheckCircle2, Download, TriangleAlert } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { RetryButton } from "@/components/shared/RetryButton";
import { downloadGstPack } from "@/app/actions/billing";
import { useGstSummary } from "@/hooks/useBillingDocuments";
import { istDay } from "@/lib/statsRange";
import { cn, formatMoney, getErrorMessage } from "@/lib/utils";
import type { GstSummary } from "@/app/types/billing";

/** The first month there can be a figure for: the new bills start in 2026. */
const FIRST_YEAR = 2026;
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

const rupees = (amount: string) => formatMoney(amount, "INR");
/** A figure that is taken away, shown with a minus when it is not zero. */
const minus = (amount: string) => (Number(amount) === 0 ? rupees(amount) : `-${rupees(amount)}`);

function Card({
  label,
  value,
  note,
  help,
  children,
}: {
  label: string;
  value: string;
  /** Which date the card goes by. */
  note: string;
  help: string;
  children: React.ReactNode;
}) {
  return (
    <div title={help} className="rounded-2xl border border-[#914A8C]/15 bg-white/70 p-3 sm:p-4 min-w-0">
      <div className="text-[11px] font-bold uppercase tracking-wider text-[#914A8C]">{label}</div>
      <div className="text-xl sm:text-2xl font-black tabular-nums text-neutral-900 mt-1 break-words">{value}</div>
      <div className="text-[11px] font-medium text-neutral-400 mt-0.5">{note}</div>
      <dl className="mt-3 space-y-1 text-xs">{children}</dl>
    </div>
  );
}

function Line({ label, value, strong }: { label: string; value: React.ReactNode; strong?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <dt className={cn("text-neutral-500 min-w-0", strong && "font-semibold text-neutral-700")}>{label}</dt>
      <dd className={cn("tabular-nums text-right text-neutral-800 shrink-0", strong && "font-bold")}>{value}</dd>
    </div>
  );
}

function monthParts(month: string) {
  const [year, number] = month.split("-").map(Number);
  return { year, number };
}

/** The month as two lists, month and year: every browser has them, a month box does not exist in some. */
function MonthPicker({ value, onChange }: { value: string; onChange: (month: string) => void }) {
  const { year, number } = monthParts(value);
  const thisYear = Number(istDay().slice(0, 4));
  const years: number[] = [];
  for (let y = FIRST_YEAR; y <= Math.max(thisYear, FIRST_YEAR); y++) years.push(y);
  const className = "h-10 rounded-xl border border-neutral-200 bg-white px-3 text-sm";
  const set = (nextYear: number, nextNumber: number) =>
    onChange(`${nextYear}-${String(nextNumber).padStart(2, "0")}`);
  return (
    <div className="flex items-center gap-2">
      <select
        value={number}
        onChange={(e) => set(year, Number(e.target.value))}
        aria-label="Month"
        className={className}
      >
        {MONTHS.map((name, index) => (
          <option key={name} value={index + 1}>
            {name}
          </option>
        ))}
      </select>
      <select
        value={year}
        onChange={(e) => set(Number(e.target.value), number)}
        aria-label="Year"
        className={className}
      >
        {years.map((y) => (
          <option key={y} value={y}>
            {y}
          </option>
        ))}
      </select>
    </div>
  );
}

function Cards({ summary }: { summary: GstSummary }) {
  const { cashCollected: cash, realRevenue: revenue, openAdvances, gstPayable, selfCheck } = summary;
  return (
    <>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <Card
          label="Cash collected (net)"
          value={rupees(cash.net)}
          note={summary.dates.cashCollected}
          help="Direct book payments, advances received and the balances paid on converted books, less money given back. It should match the bank and Razorpay."
        >
          <Line label="Direct book payments" value={rupees(cash.directBooks)} />
          <Line label="Paid previews received" value={rupees(cash.advancesCaptured)} />
          <Line label="Balances paid on converted books" value={rupees(cash.balancesPaid)} />
          <Line label="Money given back" value={minus(cash.refunds)} />
          {cash.razorpayFee !== null ? (
            <Line
              label="Razorpay fees and GST on them (not taken off above)"
              value={`${rupees(cash.razorpayFee)} + ${rupees(cash.razorpayFeeGst ?? "0.00")}`}
            />
          ) : (
            <Line label="Razorpay fees" value="not saved yet" />
          )}
          {cash.razorpayFee !== null && !cash.feesComplete && (
            <Line label="Payments without a fee saved" value={cash.documentsWithoutFee} />
          )}
        </Card>

        <Card
          label="Real revenue earned"
          value={rupees(revenue.total)}
          note={summary.dates.realRevenue}
          help="Books (Bills of Supply, with the advance inside, less Credit Notes) plus the taxable value of Tax Invoices of lapsed advances. GST is not revenue."
        >
          <Line label={`Books, net of credit notes`} value={rupees(revenue.books.net)} strong />
          <Line label={`Bills of Supply (${revenue.books.billCount})`} value={rupees(revenue.books.bills)} />
          <Line label={`Credit Notes (${revenue.books.creditNoteCount})`} value={minus(revenue.books.creditNotes)} />
          <Line
            label={`Designer charges, before GST (${revenue.designerCharges.invoiceCount} invoices)`}
            value={rupees(revenue.designerCharges.taxableValue)}
            strong
          />
          <Line label="Round off on those invoices" value={rupees(revenue.designerCharges.roundOff)} />
        </Card>

        <Card
          label="Open advances"
          value={rupees(openAdvances.amount)}
          note={summary.dates.openAdvances}
          help="Paid previews still inside their days. Money held for a book: not revenue until the book is bought or the advance lapses."
        >
          <Line label="Paid previews still open" value={openAdvances.count} />
        </Card>

        <Card
          label="GST payable"
          value={rupees(gstPayable.total)}
          note={summary.dates.gstPayable}
          help="CGST, SGST and IGST from Tax Invoices. Bills of Supply and Receipt Vouchers carry no GST."
        >
          <Line label="CGST" value={rupees(gstPayable.cgst)} />
          <Line label="SGST" value={rupees(gstPayable.sgst)} />
          <Line label="IGST" value={rupees(gstPayable.igst)} />
        </Card>
      </div>

      <div
        role="status"
        className={cn(
          "rounded-2xl border p-4 text-sm",
          selfCheck.balanced ? "border-emerald-200 bg-emerald-50 text-emerald-900" : "border-red-200 bg-red-50 text-red-900"
        )}
      >
        <div className="flex items-start gap-2">
          {selfCheck.balanced ? (
            <CheckCircle2 className="w-5 h-5 shrink-0 text-emerald-600 mt-0.5" />
          ) : (
            <TriangleAlert className="w-5 h-5 shrink-0 text-red-600 mt-0.5" />
          )}
          <div className="min-w-0 space-y-1">
            <p className="font-bold">
              {selfCheck.balanced
                ? "The figures agree"
                : `The figures do not agree: difference ${rupees(selfCheck.difference)}`}
            </p>
            <p className="break-words">
              Books {rupees(selfCheck.books)} + Tax Invoices {rupees(selfCheck.invoiceTotal)} + Open advances{" "}
              {rupees(selfCheck.openAdvances)}
              {Number(selfCheck.carriedInAdvances) > 0 && <> - advances already open at the start {rupees(selfCheck.carriedInAdvances)}</>} ={" "}
              {rupees(selfCheck.expectedNetCash)}, and the net cash collected is {rupees(selfCheck.netCashCollected)}.
            </p>
          </div>
        </div>
      </div>
    </>
  );
}

/** The month's four figures, the check that they agree, and the pack for the accountant. */
export function GstSummaryPanel() {
  const [month, setMonth] = useState(() => istDay().slice(0, 7));
  const [busy, setBusy] = useState(false);
  const { data, isLoading, error, refetch } = useGstSummary(month);

  async function download() {
    setBusy(true);
    try {
      await downloadGstPack(month);
    } catch (err) {
      toast.error(getErrorMessage(err, "Could not download the pack"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <MonthPicker value={month} onChange={setMonth} />
        <Button
          type="button"
          variant="outline"
          onClick={download}
          disabled={busy}
          title="One Excel file for your accountant: exempt book sales, taxable invoices, HSN and SAC summary, the number register and every document line by line."
          className="rounded-xl"
        >
          <Download className="w-4 h-4 mr-2" />
          {busy ? "Preparing..." : "Download Monthly GST Pack"}
        </Button>
      </div>
      <p className="text-xs text-neutral-500">
        Every date is an India date. Each card says which date it counts by, so they can differ from the Overview,
        which counts by the day an order was placed.
      </p>
      {isLoading ? (
        <div className="space-y-3">
          <Skeleton className="h-40 w-full rounded-2xl bg-[#F8E7D2]/70" />
          <Skeleton className="h-24 w-full rounded-2xl bg-[#F8E7D2]/70" />
        </div>
      ) : !data ? (
        <div className="text-sm text-red-700">
          <p className="mb-3">Failed to load the figures: {getErrorMessage(error, "Unknown error")}</p>
          <RetryButton ui size="sm" variant="outline" onRetry={() => refetch()}>
            Try Again
          </RetryButton>
        </div>
      ) : (
        <Cards summary={data} />
      )}
    </div>
  );
}
