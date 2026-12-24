"use client";

import { useState } from "react";
import Link from "next/link";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useErasurePreview, useRunDataRequest } from "@/hooks/useDataRequests";
import { formatAdminDateTime, getErrorMessage } from "@/lib/utils";
import type { DataRequest, ErasureBlocker, ErasurePreview } from "@/app/types/dataRequest";
import { RetryButton } from "@/components/shared/RetryButton";

const CHANGE_LABELS: [keyof ErasurePreview["changes"], string][] = [
  ["account", "Account to empty"],
  ["books", "Books"],
  ["ordersAnonymised", "Orders to strip of name, address and phone"],
  ["addressHistory", "Address history entries"],
  ["savedAddresses", "Saved addresses"],
  ["sharedLinks", "Shared links"],
  ["contactMessages", "Contact form messages"],
  ["emailRecords", "Email records"],
];

const FILE_LABELS: [keyof ErasurePreview["files"], string][] = [
  ["photos", "Photo files"],
  ["pages", "Page files"],
  ["pdfs", "PDF files"],
];

function Blockers({ blockers }: { blockers: ErasureBlocker[] }) {
  return (
    <div role="alert" className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-amber-900 space-y-1">
      <p className="font-bold">Cannot be deleted yet</p>
      <ul className="list-disc pl-4 space-y-1">
        {blockers.map((blocker, index) => (
          <li key={`${blocker.code}-${blocker.orderId ?? index}`} className="break-words">
            {blocker.message}
            {blocker.orderId && (
              <>
                {" "}
                <Link href={`/admin/orders/${blocker.orderId}`} target="_blank" className="underline font-mono">
                  {blocker.orderId.slice(0, 8)}
                </Link>
              </>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

function CountList<K extends string>({ labels, counts }: { labels: [K, string][]; counts: Record<K, number> }) {
  return (
    <dl className="space-y-1">
      {labels.map(([key, label]) => (
        <div key={key} className="flex justify-between gap-4">
          <dt className="text-neutral-500">{label}</dt>
          <dd className="font-semibold text-neutral-900 tabular-nums">{counts[key]}</dd>
        </div>
      ))}
    </dl>
  );
}

/**
 * Preview first, then erase. The preview changes nothing. The word can be typed only once the preview
 * is on screen, nothing blocks it and the waiting period is over.
 */
export function EraseDialog({
  request,
  now,
  onClose,
}: {
  request: DataRequest;
  now: number;
  onClose: () => void;
}) {
  const [typed, setTyped] = useState("");
  const preview = useErasurePreview(request.id);
  const run = useRunDataRequest();

  const coolingOff = !!request.runAfter && new Date(request.runAfter).getTime() > now;
  const outcome = run.data;
  const blockers = outcome?.blockers ?? preview.data?.blockers ?? [];
  const canConfirm =
    !!preview.data && !preview.isFetching && blockers.length === 0 && !coolingOff && !outcome;

  const onRun = async () => {
    try {
      const result = await run.mutateAsync(request.id);
      if (result.status === "DONE") {
        toast.success("The customer's data has been deleted");
        onClose();
      }
    } catch {
      // Shown in the dialog from run.error.
    }
  };

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !run.isPending) onClose();
      }}
    >
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Delete customer data</DialogTitle>
          <DialogDescription className="break-words">
            {request.emailAtRequest}. This preview changes nothing. Deleted data
            cannot be brought back.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3 text-sm">
          {coolingOff && (
            <p className="rounded-xl bg-blue-50 border border-blue-200 p-3 text-blue-900">
              Waiting period: this can be run from {formatAdminDateTime(request.runAfter)} (IST).
            </p>
          )}

          {preview.isLoading ? (
            <div className="space-y-2">
              <Skeleton className="h-5 w-full bg-[#F8E7D2]/80" />
              <Skeleton className="h-5 w-3/4 bg-[#F8E7D2]/60" />
              <Skeleton className="h-5 w-1/2 bg-[#F8E7D2]/80" />
            </div>
          ) : preview.error && !preview.data ? (
            <div role="alert" className="rounded-xl bg-red-50 border border-red-200 p-3 text-red-700 space-y-2">
              <p className="break-words">{getErrorMessage(preview.error, "Failed to load the preview")}</p>
              <RetryButton ui size="sm" variant="outline" onRetry={() => preview.refetch()}>
                Try again
              </RetryButton>
            </div>
          ) : preview.data ? (
            <>
              {blockers.length > 0 && <Blockers blockers={blockers} />}
              <p className="font-bold text-neutral-900">What will be deleted or changed</p>
              <CountList labels={CHANGE_LABELS} counts={preview.data.changes} />
              <CountList labels={FILE_LABELS} counts={preview.data.files} />
              <p className="font-bold text-neutral-900">What is kept</p>
              <ul className="list-disc pl-4 text-neutral-600">
                {preview.data.kept.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
              {preview.data.notCovered.length > 0 && (
                <>
                  <p className="font-bold text-neutral-900">Not covered (address not verified)</p>
                  <ul className="list-disc pl-4 text-amber-800">
                    {preview.data.notCovered.map((line) => (
                      <li key={line}>{line}</li>
                    ))}
                  </ul>
                </>
              )}
            </>
          ) : null}

          {outcome && outcome.status !== "DONE" && (
            <p role="alert" className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-amber-900">
              {outcome.status === "WAITING"
                ? "Not deleted: something is in the way. The request is now waiting."
                : outcome.status === "FAILED"
                  ? "The deletion did not finish. It is safe to run it again from the list."
                  : "Another run is already working on this request. Check the list in a few minutes."}
            </p>
          )}

          {run.error ? (
            <p role="alert" className="rounded-xl bg-red-50 border border-red-200 p-3 text-red-700 break-words">
              {getErrorMessage(run.error, "Failed to delete the data")}
            </p>
          ) : null}

          {canConfirm && (
            <div className="space-y-1.5">
              <label htmlFor="data-request-confirm" className="font-semibold text-neutral-900">
                Type <span className="font-mono select-all">ERASE</span> to confirm
              </label>
              <Input
                id="data-request-confirm"
                value={typed}
                onChange={(e) => setTyped(e.target.value)}
                autoComplete="off"
                className="h-10 rounded-xl bg-white"
              />
            </div>
          )}
        </div>

        <DialogFooter>
          <Button variant="ghost" onClick={onClose} disabled={run.isPending} className="rounded-xl">
            Close
          </Button>
          <Button
            onClick={onRun}
            disabled={!canConfirm || typed !== "ERASE" || run.isPending}
            className="rounded-xl bg-red-700 hover:bg-red-800 text-white"
          >
            {run.isPending ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : null}
            {run.isPending ? "Deleting…" : "Delete data"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
