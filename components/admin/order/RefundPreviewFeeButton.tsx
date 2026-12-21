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
import { getErrorMessage, twoDecimals } from "@/lib/utils";
import type { AdminOrderDetail } from "@/app/types/order";

/**
 * Refunds a preview fee that no paid order has used. Master admin only; the server refuses a fee
 * that turns out to be used.
 */
export function RefundPreviewFeeButton({ order }: { order: AdminOrderDetail }) {
  const preview = order.paidPreview;

  const unused =
    preview &&
    !preview.refunded &&
    (Number(preview.advance) === 0 || order.status === "CREATED" || order.status === "CANCELLED");
  if (!unused) return null;
  return (
    <RefundPreviewDialog
      previewId={preview.id}
      amount={`${order.currency} ${twoDecimals(preview.fee)}`}
      customer={order.customer.user?.name || order.customer.user?.email || order.shipping.name || undefined}
      book={order.session.comic.title}
    />
  );
}

/** The button and its confirmation, also used by the list of purchases. */
export function RefundPreviewDialog({
  previewId,
  amount,
  customer,
  book,
}: {
  previewId: string;
  amount: string;
  /** Who gets the money, so the admin can see which row this is. */
  customer?: string;
  book?: string;
}) {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const { mutateAsync, isPending } = useRefundPaidPreview();

  if (user?.role !== UserRole.ADMIN) return null;

  const confirm = async () => {
    try {
      await mutateAsync(previewId);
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
              {amount} goes back to {customer ? <strong className="break-words">{customer}</strong> : "the customer"}
              {book && (
                <>
                  , for the preview of <strong className="break-words">{book}</strong>
                </>
              )}
              , who then gets no discount on the book for it. This cannot be undone.
            </DialogDescription>
          </DialogHeader>
          {/* The safe choice comes first and stands out, on a phone as on a desktop. */}
          <DialogFooter className="flex-col gap-2 pt-3 sm:flex-row">
            <Button
              type="button"
              disabled={isPending}
              onClick={() => setOpen(false)}
              className="w-full rounded-xl bg-[#914A8C] hover:bg-[#7a3e75] text-white font-semibold sm:w-auto"
            >
              Keep it
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={isPending}
              onClick={confirm}
              className="w-full rounded-xl border-red-300 text-red-700 hover:bg-red-50 font-semibold sm:w-auto"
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
