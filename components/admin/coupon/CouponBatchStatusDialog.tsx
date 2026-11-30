"use client";

import { useRef, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Layers, Loader2 } from "lucide-react";
import type { CouponBatch } from "@/app/types/coupon";
import { getErrorMessage } from "@/lib/utils";

interface CouponBatchStatusDialogProps {
  /** The batch to switch on; null when closed. */
  batch: CouponBatch | null;
  onClose: () => void;
  onConfirm: (batch: CouponBatch) => Promise<void>;
}

/**
 * Asks before every code of a batch is switched on: that also brings back codes turned off
 * one by one (a leaked code, for example). Switching a batch off needs no question.
 */
export function CouponBatchStatusDialog({
  batch,
  onClose,
  onConfirm,
}: CouponBatchStatusDialogProps) {
  const [isSaving, setIsSaving] = useState(false);
  // A second click can land before the button is disabled; send the change once.
  const sending = useRef(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  if (!batch) return null;

  const handleConfirm = async () => {
    if (sending.current) return;
    sending.current = true;
    setIsSaving(true);
    setErrorMessage(null);
    try {
      await onConfirm(batch);
      onClose();
    } catch (err) {
      setErrorMessage(getErrorMessage(err, "Failed to change the batch"));
    } finally {
      sending.current = false;
      setIsSaving(false);
    }
  };

  return (
    <Dialog open onOpenChange={(open) => !open && !isSaving && onClose()}>
      <DialogContent className="sm:max-w-md bg-white border border-[#914A8C]/20 shadow-xl rounded-2xl p-6 grid-cols-[minmax(0,1fr)]">
        <DialogHeader className="space-y-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-full bg-[#914A8C]/10 text-[#914A8C] flex items-center justify-center shrink-0">
              <Layers className="w-6 h-6" />
            </div>
            <div>
              <DialogTitle className="text-xl font-bold text-neutral-900">
                Turn all codes on?
              </DialogTitle>
              <DialogDescription className="text-xs text-neutral-500 font-medium">
                Every code of this batch is switched on, including codes you
                turned off one by one. Used-up and expired codes stay off.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="my-4 p-3.5 bg-neutral-50 rounded-xl border border-neutral-200 text-neutral-700">
          <p className="text-sm font-bold break-words">{batch.name}</p>
          <p className="text-xs text-neutral-500">
            {batch.codeCount} codes, {batch.activeCount} on now
          </p>
        </div>

        {errorMessage && (
          <div
            role="alert"
            className="p-3 bg-red-50 border border-red-200 rounded-xl text-red-800 text-xs font-semibold"
          >
            {errorMessage}
          </div>
        )}

        <DialogFooter className="gap-2 pt-3 border-t border-neutral-100 flex-wrap -mx-6 -mb-6 px-6 rounded-b-2xl">
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
            disabled={isSaving}
            className="rounded-xl border-neutral-300 hover:bg-neutral-100 font-semibold h-10 px-5 cursor-pointer"
          >
            Cancel
          </Button>
          <Button
            type="button"
            onClick={handleConfirm}
            disabled={isSaving}
            className="rounded-xl bg-[#914A8C] hover:bg-[#914A8C]/90 text-white font-semibold h-10 px-5 flex items-center gap-2 cursor-pointer"
          >
            {isSaving && <Loader2 className="w-4 h-4 animate-spin" />}
            Turn all on
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
