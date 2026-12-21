"use client";

import { useState } from "react";
import { Download } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { downloadPreviewTaxReport } from "@/app/actions/paidPreview";
import { getErrorMessage } from "@/lib/utils";

/** The invoices of lapsed fees issued in a date range, as a file for the accountant. */
export function TaxReportDownload() {
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [busy, setBusy] = useState(false);

  async function download() {
    setBusy(true);
    try {
      await downloadPreviewTaxReport(from, to);
    } catch (error) {
      toast.error(getErrorMessage(error, "Could not download the report"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-1">
      <div className="flex flex-wrap items-center gap-2">
        <Input
          type="date"
          value={from}
          max={to || undefined}
          onChange={(e) => setFrom(e.target.value)}
          aria-label="Invoices issued from"
          className="h-10 w-auto rounded-xl bg-white border-neutral-200"
        />
        <span className="text-sm text-neutral-500">to</span>
        <Input
          type="date"
          value={to}
          min={from || undefined}
          onChange={(e) => setTo(e.target.value)}
          aria-label="Invoices issued to"
          className="h-10 w-auto rounded-xl bg-white border-neutral-200"
        />
        <Button
          type="button"
          variant="outline"
          disabled={!from || !to || busy}
          onClick={download}
          title="The tax invoices of fees not used in time, issued in these dates: invoice number, date, buyer state, taxable value, CGST, SGST, IGST and total."
        >
          <Download className="w-4 h-4 mr-2" />
          {busy ? "Preparing..." : "Download tax report"}
        </Button>
      </div>
      <p className="text-xs text-neutral-500">
        Up to 400 days at a time, by issue date, in invoice number order, with a totals row. Receipts
        (no GSTIN) are rows of type Receipt with no tax, so the numbers match the taxable figure
        above. Where the buyer&apos;s state is not given, the file says it is treated as Uttar
        Pradesh.
      </p>
    </div>
  );
}
