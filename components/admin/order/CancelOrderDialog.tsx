"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useCancelOrder } from "@/hooks/useOrders";
import type { AdminOrderDetail } from "@/app/types/order";
import { getErrorCode, getErrorMessage, twoDecimals } from "@/lib/utils";

// ⚠️ Same limits as cancelOrderBodySchema in the backend validators/order.schema.ts.
const MIN_REASON = 3;
const MAX_REASON = 300;

// ⚠️ Same value as MIN_INR_REFUND in the backend config/refunds.ts.
export function tooSmallToRefund(amount: string, currency: string): boolean {
  return currency === "INR" && Number(amount) > 0 && Number(amount) < 1;
}

export function CancelOrderDialog({
  order,
  onClose,
  onCouponNote,
}: {
  order: AdminOrderDetail;
  onClose: () => void;
  onCouponNote: (note: string | null) => void;
}) {
  const { mutateAsync, isPending } = useCancelOrder(order.id);
  const [reason, setReason] = useState(order.cancellation?.reason ?? "");
  const [printerInformed, setPrinterInformed] = useState(false);
  const [courierCancelled, setCourierCancelled] = useState(false);
  const [refundFee, setRefundFee] = useState(true);
  const [error, setError] = useState<{ code?: string; message: string } | null>(null);
  // Kept after a refusal: the order may only now turn out to need a confirmation.
  const [asked, setAsked] = useState({ printer: false, courier: false });

  const cancellation = order.cancellation;
  const needsPrinter = asked.printer || !!cancellation?.needsPrinterConfirmation;
  const needsCourier = asked.courier || !!cancellation?.needsCourierConfirmation;
  // After a courier failure the confirmation is offered, pressing again without it is also allowed.
  const offersCourier =
    needsCourier ||
    error?.code === "COURIER_CANCEL_FAILED" ||
    error?.code === "COURIER_CANCEL_UNKNOWN" ||
    (cancellation?.courier === "api" && !!cancellation.requestedAt);
  const remaining = order.refund?.remaining ?? "0";
  // The preview fee this order used; offered back together with the order.
  const preview = order.paidPreview;
  const usedFee = preview && !preview.refunded && Number(preview.advance) > 0 ? preview.fee : null;
  const tooSmall = tooSmallToRefund(remaining, order.currency);
  const refundAmount = Number(remaining) > 0 && !tooSmall ? remaining : null;
  const blocked =
    reason.trim().length < MIN_REASON ||
    (needsPrinter && !printerInformed) ||
    (needsCourier && !courierCancelled);

  const confirm = async () => {
    setError(null);
    try {
      const result = await mutateAsync({
        reason: reason.trim(),
        ...(printerInformed && { printerInformed: true }),
        ...(courierCancelled && { courierCancelled: true }),
        ...(usedFee && { refundPreviewFee: refundFee }),
      });
      onCouponNote(result.couponNote);
      onClose();
      if (!result.refund) {
        toast.success("Order cancelled. There was nothing left that could be refunded.");
      } else if (result.refund.status === "FAILED") {
        toast.error(
          `Order cancelled, but the refund failed. ${result.refund.failureReason ?? "Refund it from this page."}`
        );
      } else if (result.refund.status === "REQUESTED") {
        toast.warning("Order cancelled. Razorpay has not confirmed the refund yet, it will be sent again.");
      } else {
        toast.success(
          `Order cancelled. A refund of ${result.refund.currency} ${twoDecimals(result.refund.amount)} is on its way.`
        );
      }
    } catch (err) {
      const code = getErrorCode(err);
      if (code === "PRINTER_CONFIRMATION_REQUIRED") setAsked((a) => ({ ...a, printer: true }));
      if (code === "COURIER_CONFIRMATION_REQUIRED") setAsked((a) => ({ ...a, courier: true }));
      setError({ code, message: getErrorMessage(err, "Failed to cancel the order") });
    }
  };

  return (
    <Dialog open onOpenChange={(open) => !open && !isPending && onClose()}>
      <DialogContent
        showCloseButton={!isPending}
        className="max-h-[90vh] overflow-y-auto sm:max-w-md bg-white border border-[#914A8C]/20 shadow-xl rounded-2xl p-6"
      >
        <DialogHeader className="space-y-2">
          <DialogTitle className="text-xl font-bold text-neutral-900">Cancel this order?</DialogTitle>
          <DialogDescription className="text-xs text-neutral-500 font-medium">
            This cannot be undone.
          </DialogDescription>
        </DialogHeader>

        <ul className="list-disc pl-4 space-y-1 text-sm text-neutral-600">
          <li>
            {refundAmount
              ? `The customer is refunded ${order.currency} ${twoDecimals(refundAmount)}, less anything already refunded, and emailed.`
              : tooSmall
                ? `The ${order.currency} ${twoDecimals(remaining)} left is below what Razorpay can refund, so nothing more is refunded. The customer is emailed about the cancellation.`
                : "There is nothing left to refund. The customer is emailed about the cancellation."}
          </li>
          {cancellation?.courier === "api" && !needsCourier && (
            <li>The Shiprocket booking is cancelled first.</li>
          )}
          {cancellation?.courier === "api" && needsCourier && (
            <li>Shiprocket refused to cancel the booking: cancel the shipment in its panel before this.</li>
          )}
          {cancellation?.courier === "panel" && (
            <li>An AWB exists: cancel the shipment in the Shiprocket panel before this.</li>
          )}
          {cancellation?.releasesCoupon && order.couponCode && (
            <li className="break-words">The use of coupon {order.couponCode} is given back.</li>
          )}
        </ul>

        <div className="space-y-1.5">
          <Label htmlFor="cancel-reason" className="text-xs font-semibold text-neutral-700">
            Reason (at least {MIN_REASON} characters)
          </Label>
          <Textarea
            id="cancel-reason"
            value={reason}
            disabled={isPending}
            onChange={(e) => setReason(e.target.value)}
            maxLength={MAX_REASON}
            className="rounded-xl bg-white border-neutral-200"
          />
        </div>

        {usedFee && (
          <label className="flex items-start gap-2 text-sm text-neutral-900">
            <input
              type="checkbox"
              checked={refundFee}
              disabled={isPending}
              onChange={(e) => setRefundFee(e.target.checked)}
              className="mt-1"
            />
            Also refund the preview fee of {order.currency} {twoDecimals(usedFee)}.
          </label>
        )}
        {needsPrinter && (
          <label className="flex items-start gap-2 text-sm text-neutral-900">
            <input
              type="checkbox"
              checked={printerInformed}
              disabled={isPending}
              onChange={(e) => setPrinterInformed(e.target.checked)}
              className="mt-1"
            />
            This was sent to the printer. I have told the printer to stop.
          </label>
        )}
        {offersCourier && (
          <label className="flex items-start gap-2 text-sm text-neutral-900">
            <input
              type="checkbox"
              checked={courierCancelled}
              disabled={isPending}
              onChange={(e) => setCourierCancelled(e.target.checked)}
              className="mt-1"
            />
            I have cancelled the shipment in the Shiprocket panel.
          </label>
        )}

        {error && (
          <div role="alert" className="p-2 bg-red-50 text-red-800 text-xs font-semibold rounded-lg text-center break-words">
            {error.message}
          </div>
        )}

        <DialogFooter className="gap-2 pt-3 border-t border-neutral-100 mt-4">
          <Button type="button" variant="outline" disabled={isPending} onClick={onClose} className="rounded-xl">
            Keep order
          </Button>
          <Button
            type="button"
            disabled={isPending || blocked}
            onClick={confirm}
            className="rounded-xl bg-red-600 hover:bg-red-700 text-white font-semibold"
          >
            {isPending ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" /> Cancelling…
              </>
            ) : (
              "Cancel order"
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
