"use client";

import { useState } from "react";
import { format } from "date-fns";
import { toast } from "sonner";
import { Undo2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/app/hooks/useAuth";
import { UserRole } from "@/app/types/auth";
import { useCancelOrder } from "@/hooks/useOrders";
import type { AdminOrderDetail, Refund, RefundStatus } from "@/app/types/order";
import { cn, getErrorMessage, twoDecimals } from "@/lib/utils";
import { CancelOrderDialog, tooSmallToRefund } from "./CancelOrderDialog";
import { RefundOrderDialog } from "./RefundOrderDialog";
import { CloseRefundDialog } from "./CloseRefundDialog";
import { ManualRefundDialog } from "./ManualRefundDialog";

const REFUND_STATUS: Record<RefundStatus, { label: string; className: string }> = {
  REQUESTED: { label: "Waiting for Razorpay", className: "bg-amber-100 text-amber-900 border-amber-300" },
  PENDING: { label: "Accepted, not paid out yet", className: "bg-sky-50 text-sky-700 border-sky-200" },
  PROCESSED: { label: "Paid out", className: "bg-emerald-100 text-emerald-800 border-emerald-200" },
  FAILED: { label: "Failed", className: "bg-red-100 text-red-800 border-red-300" },
};

const REFUND_SOURCE: Record<Refund["source"], string> = {
  ADMIN: "Admin panel",
  RAZORPAY: "Made in Razorpay",
  DISPUTE_LOST: "Lost dispute",
  MANUAL: "Paid outside Razorpay",
};

// ⚠️ The open ones are those in which the backend (config/refunds.ts) refuses a refund.
const DISPUTE_STATUS = {
  open: { label: "Open", isOpen: true },
  under_review: { label: "Under review", isOpen: true },
  action_required: { label: "Action required", isOpen: true },
  won: { label: "Won", isOpen: false },
  lost: { label: "Lost", isOpen: false },
  closed: { label: "Closed", isOpen: false },
};

function fmt(date: string) {
  return format(new Date(date), "MMM d, yyyy · h:mm a");
}

/** Lets go of an order held by a cancellation that can no longer happen. */
function RemoveHoldButton({ orderId, reason }: { orderId: string; reason: string | null }) {
  const { mutateAsync, isPending } = useCancelOrder(orderId);

  const handleClick = async () => {
    try {
      await mutateAsync({ reason: reason ?? "Remove hold" });
    } catch (err) {
      // The expected answer is a refusal that says the hold was removed.
      toast.info(getErrorMessage(err, "Could not remove the hold"));
    }
  };

  return (
    <Button
      type="button"
      variant="outline"
      disabled={isPending}
      onClick={handleClick}
      className="rounded-xl border-neutral-300 font-semibold h-10 px-5 bg-white"
    >
      {isPending ? "Removing…" : "Remove hold"}
    </Button>
  );
}

/** The admin's word that a booking which could not be taken back is now cancelled. */
function BookingCancelledButton({ orderId, reason }: { orderId: string; reason: string | null }) {
  const { mutateAsync, isPending } = useCancelOrder(orderId);

  const handleClick = async () => {
    try {
      await mutateAsync({ reason: reason ?? "Booking cancelled", courierCancelled: true });
      toast.success("Recorded: the booking is cancelled in Shiprocket.");
    } catch (err) {
      toast.error(getErrorMessage(err, "Could not record it"));
    }
  };

  return (
    <Button
      type="button"
      variant="outline"
      disabled={isPending}
      onClick={handleClick}
      className="rounded-xl border-neutral-300 font-semibold h-auto min-h-10 px-5 py-2 bg-white whitespace-normal"
    >
      {isPending ? "Saving…" : "Booking cancelled in Shiprocket"}
    </Button>
  );
}

/**
 * Cancel and refund of one order. The buttons are for a Master admin only; staff still see
 * what happened. Renders nothing when there is nothing to show or do.
 */
export function CancelRefundSection({ order }: { order: AdminOrderDetail }) {
  const { user } = useAuth();
  const isMaster = user?.role === UserRole.ADMIN;
  const [cancelOpen, setCancelOpen] = useState(false);
  const [refundOpen, setRefundOpen] = useState(false);
  const [closing, setClosing] = useState<Refund | null>(null);
  const [manualOpen, setManualOpen] = useState(false);
  // Sent only once, in the answer to the cancellation.
  const [couponNote, setCouponNote] = useState<string | null>(null);

  const { refund, cancellation, dispute } = order;
  // An older backend sends none of this.
  if (!refund || !cancellation) return null;

  const isCancelled = order.status === "CANCELLED";
  const isPending = !isCancelled && !!cancellation.requestedAt;
  const canCancel = isMaster && cancellation.action === "cancel";
  const canRefund =
    isMaster &&
    cancellation.action === "refund" &&
    Number(refund.remaining) > 0 &&
    !tooSmallToRefund(refund.remaining, order.currency);
  // No Razorpay minimum here, and an order not yet cancelled may have been paid back too.
  const canRecord = isMaster && order.status !== "CREATED" && Number(refund.remaining) > 0;
  // One made at Razorpay does not block the rest.
  const refundInProgress = refund.history.some(
    (row) => (row.status === "REQUESTED" || row.status === "PENDING") && row.source !== "RAZORPAY"
  );
  const disputeOpen = !!dispute && DISPUTE_STATUS[dispute.status]?.isOpen;

  if (
    !canCancel &&
    !canRefund &&
    !canRecord &&
    !isCancelled &&
    !isPending &&
    !dispute &&
    refund.history.length === 0 &&
    !cancelOpen &&
    !refundOpen &&
    !manualOpen
  ) {
    return null;
  }

  return (
    <div className="bg-white/70 backdrop-blur-sm rounded-3xl border border-[#914A8C]/15 p-6 shadow-sm space-y-4">
      <div className="flex items-center gap-2 text-[#914A8C]">
        <Undo2 className="w-4 h-4" />
        <h2 className="font-bold uppercase text-xs tracking-wider">Cancellation and refunds</h2>
      </div>

      {dispute && (
        <p
          role="alert"
          className={cn(
            "text-sm rounded-xl border px-4 py-3",
            disputeOpen
              ? "text-red-900 bg-red-50 border-red-200"
              : "text-neutral-600 bg-neutral-50 border-neutral-200"
          )}
        >
          <span className="font-bold">
            Payment dispute: {DISPUTE_STATUS[dispute.status]?.label ?? dispute.status}.
          </span>{" "}
          {disputeOpen && "Answer it in the Razorpay dashboard. No refund is possible while it is open. "}
          <span className="font-mono text-xs break-all">{dispute.id}</span>
        </p>
      )}

      {isPending && (
        <p role="alert" className="text-sm rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-amber-900">
          A cancellation started on {fmt(cancellation.requestedAt!)} has not finished. The order is on
          hold.{" "}
          {cancellation.holdToRemove
            ? `It can no longer be cancelled. ${isMaster ? "Remove the hold so it can move on." : "Ask a Master admin to remove the hold."}`
            : isMaster
              ? "Press Cancel order again."
              : "Ask a Master admin to finish it."}
        </p>
      )}

      {isMaster && cancellation.holdToRemove && (
        <RemoveHoldButton orderId={order.id} reason={cancellation.reason} />
      )}

      {isCancelled && (
        <div className="text-sm text-neutral-600">
          <p className="font-semibold text-neutral-900">
            Cancelled{cancellation.cancelledAt ? ` on ${fmt(cancellation.cancelledAt)}` : ""}
          </p>
          {cancellation.reason && <p className="break-words">Reason: {cancellation.reason}</p>}
        </div>
      )}

      {cancellation.courierBookingLive && (
        <div className="space-y-3">
          <p role="alert" className="text-sm rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-red-900">
            The courier booking could not be cancelled and may still be live. Cancel it in the
            Shiprocket panel{isMaster ? ", then confirm here." : "."}
          </p>
          {isMaster && <BookingCancelledButton orderId={order.id} reason={cancellation.reason} />}
        </div>
      )}

      {couponNote && (
        <p className="text-sm rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-amber-900">
          {couponNote}
        </p>
      )}

      {refund.state !== "NONE" && (
        <p className="text-sm font-semibold text-neutral-900">
          {refund.state === "FULL" ? "Refunded" : "Partly refunded"}: {order.currency}{" "}
          {twoDecimals(refund.refundedAmount)} of {order.currency} {twoDecimals(order.amount)}
        </p>
      )}

      {refund.history.length > 0 && (
        <ul className="space-y-2">
          {refund.history.map((row) => (
            <li key={row.id} className="rounded-2xl border border-neutral-200 bg-white p-4 text-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-bold text-neutral-900">
                  {row.currency} {twoDecimals(row.amount)}
                </span>
                <span
                  className={cn(
                    "inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold border",
                    row.status === "FAILED" && row.closedAt
                      ? "bg-neutral-100 text-neutral-600 border-neutral-200"
                      : REFUND_STATUS[row.status]?.className
                  )}
                >
                  {row.status === "FAILED" && row.closedAt
                    ? "Failed, no action needed"
                    : (REFUND_STATUS[row.status]?.label ?? row.status)}
                </span>
              </div>
              <p className="text-xs text-neutral-500 mt-1 break-words">
                {fmt(row.createdAt)} · {REFUND_SOURCE[row.source] ?? row.source}
                {row.processedAt ? ` · paid out ${fmt(row.processedAt)}` : ""}
              </p>
              {row.reason && <p className="text-neutral-600 mt-1 break-words">{row.reason}</p>}
              {row.failureReason && (
                <p className={cn("mt-1 break-words", row.closedAt ? "text-neutral-500" : "text-red-700")}>
                  {row.failureReason}
                </p>
              )}
              {row.razorpayRefundId && (
                <p className="font-mono text-xs text-neutral-500 mt-1 break-all">{row.razorpayRefundId}</p>
              )}
              {isMaster && row.status === "FAILED" && !row.closedAt && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setClosing(row)}
                  className="rounded-lg mt-2"
                >
                  No further action
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}

      {isMaster && !isCancelled && cancellation.action === "refund" && cancellation.blockedReason && (
        <p className="text-sm text-neutral-500">{cancellation.blockedReason}</p>
      )}

      {(canCancel || canRefund || canRecord) && (
        <div className="flex flex-wrap items-center gap-3">
          {canCancel && (
            <Button
              type="button"
              onClick={() => setCancelOpen(true)}
              className="rounded-xl bg-red-600 hover:bg-red-700 text-white font-semibold h-10 px-5"
            >
              Cancel order
            </Button>
          )}
          {canRefund && (
            <Button
              type="button"
              variant="outline"
              disabled={refundInProgress || disputeOpen}
              onClick={() => setRefundOpen(true)}
              className="rounded-xl border-neutral-300 font-semibold h-10 px-5 bg-white"
            >
              Refund
            </Button>
          )}
          {canRecord && (
            <Button
              type="button"
              variant="outline"
              disabled={refundInProgress || disputeOpen}
              onClick={() => setManualOpen(true)}
              className="rounded-xl border-neutral-300 font-semibold h-auto min-h-10 px-5 py-2 bg-white whitespace-normal"
            >
              Record refund paid elsewhere
            </Button>
          )}
          {(canRefund || canRecord) && refundInProgress && (
            <p className="text-sm text-neutral-500">A refund is still in progress.</p>
          )}
        </div>
      )}

      {cancelOpen && (
        <CancelOrderDialog order={order} onClose={() => setCancelOpen(false)} onCouponNote={setCouponNote} />
      )}
      {refundOpen && <RefundOrderDialog order={order} onClose={() => setRefundOpen(false)} />}
      {manualOpen && <ManualRefundDialog order={order} onClose={() => setManualOpen(false)} />}
      {closing && (
        <CloseRefundDialog orderId={order.id} refund={closing} onClose={() => setClosing(null)} />
      )}
    </div>
  );
}
