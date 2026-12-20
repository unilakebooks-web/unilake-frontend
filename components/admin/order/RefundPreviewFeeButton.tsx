"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useAuth } from "@/app/hooks/useAuth";
import { UserRole } from "@/app/types/auth";
import { useRefundPaidPreview } from "@/hooks/usePaidPreview";
import { getErrorMessage } from "@/lib/utils";
import type { AdminOrderDetail } from "@/app/types/order";

/**
 * Refunds a preview fee that no paid order has used. Master admin only; the server refuses a fee
 * that turns out to be used.
 */
export function RefundPreviewFeeButton({ order }: { order: AdminOrderDetail }) {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const { mutateAsync, isPending } = useRefundPaidPreview(order.id);
  const preview = order.paidPreview;

  const unused =
    preview &&
    !preview.refunded &&
    (Number(preview.advance) === 0 || order.status === "CREATED" || order.status === "CANCELLED");
  if (!unused || user?.role !== UserRole.ADMIN) return null;

  const confirm = async () => {
    try {
      await mutateAsync(preview.id);
      toast.success("The preview fee is being refunded.");
    } catch (err) {
      toast.error(getErrorMessage(err, "Failed to refund the preview fee"));
    }
    setOpen(false);
  };

  return (
    <>
      <Button type="button" size="sm" variant="outline" onClick={() => setOpen(true)} className="rounded-lg">
        Refund preview fee
      </Button>
      <Dialog open={open} onOpenChange={(next) => !isPending && setOpen(next)}>
        <DialogContent className="sm:max-w-md bg-white border border-[#914A8C]/20 shadow-xl rounded-2xl p-6">
          <DialogHeader className="space-y-2">
            <DialogTitle className="text-xl font-bold text-neutral-900">Refund the preview fee?</DialogTitle>
            <DialogDescription className="text-sm text-neutral-600">
              {order.currency} {preview.fee} goes back to the customer, who then gets no discount on the
              book for it. This cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 pt-3">
            <Button type="button" variant="outline" disabled={isPending} onClick={() => setOpen(false)} className="rounded-xl">
              Keep it
            </Button>
            <Button
              type="button"
              disabled={isPending}
              onClick={confirm}
              className="rounded-xl bg-red-600 hover:bg-red-700 text-white font-semibold"
            >
              {isPending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              Refund fee
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
