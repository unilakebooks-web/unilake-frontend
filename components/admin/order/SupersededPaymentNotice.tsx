"use client";

import { useState } from "react";
import { TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/app/hooks/useAuth";
import { UserRole } from "@/app/types/auth";
import type { AdminOrderDetail } from "@/app/types/order";
import { CloseRefundDialog } from "./CloseRefundDialog";
import { twoDecimals } from "@/lib/utils";

type ReplacedRefund = NonNullable<AdminOrderDetail["replacedPaymentRefunds"]>[number];

const REFUND_STATE: Record<ReplacedRefund["status"], string> = {
  REQUESTED: "has not gone through yet and is tried again automatically",
  PENDING: "was accepted by Razorpay",
  PROCESSED: "is paid out",
  FAILED: "failed: refund it in Razorpay, or close it if it was settled another way",
};

/** The Razorpay payment id a stored payment message is about, if it has one. */
function paymentIdOf(payload: unknown): string | null {
  const message = payload as { payload?: { payment?: { entity?: { id?: unknown } } } } | null;
  const id = message?.payload?.payment?.entity?.id;
  return typeof id === "string" ? id : null;
}

/**
 * Shown when a payment arrived for an order that is still unpaid here, when a paid order
 * received a second payment, or when a payment from a replaced payment window was refunded.
 * The backend refunds only a payment made in a replaced window, and records it. Any other
 * extra payment (an amount that does not match, or one received before refunds were
 * automatic) has no such record and needs a person.
 */
export function SupersededPaymentNotice({ order }: { order: AdminOrderDetail }) {
  const captured = order.webhookEvents.filter((event) => event.eventType === "payment.captured");
  const refunds = order.replacedPaymentRefunds ?? [];
  const { user } = useAuth();
  const isMaster = user?.role === UserRole.ADMIN;
  const [closing, setClosing] = useState<ReplacedRefund | null>(null);
  // Unpaid here with a payment received, or paid here and a second payment received as well.
  const paidElsewhere = (order.status === "CREATED" && captured.length >= 1) || captured.length >= 2;
  if (!paidElsewhere && refunds.length === 0) return null;

  const handled = new Set(refunds.map((r) => r.razorpayPaymentId));
  if (order.payment.razorpayPaymentId) handled.add(order.payment.razorpayPaymentId);
  const unhandled =
    paidElsewhere &&
    captured.some((event) => {
      const id = paymentIdOf(event.payloadJson);
      // A message without a readable payment id counts as unhandled: better checked than missed.
      return !id || !handled.has(id);
    });

  return (
    <div
      role="alert"
      className="flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-red-900"
    >
      <TriangleAlert className="w-5 h-5 mt-0.5 shrink-0 text-red-600" />
      <div className="text-sm leading-relaxed">
        <p className="font-bold">
          {order.status === "CREATED"
            ? "A payment was received for this order, but it is still unpaid here."
            : "More than one payment was received for this order."}
        </p>
        {refunds.map((refund) => (
          <p key={refund.razorpayPaymentId} className="mt-1">
            Payment {refund.razorpayPaymentId} ({refund.currency} {twoDecimals(refund.amount)}) was made in a replaced
            payment window.{" "}
            {refund.closedAt
              ? "Its failed refund was closed as settled another way."
              : `Its automatic refund ${REFUND_STATE[refund.status]}.`}
            {isMaster && refund.status === "FAILED" && !refund.closedAt && (
              <Button
                type="button"
                variant="outline"
                onClick={() => setClosing(refund)}
                className="ml-2 h-8 rounded-xl bg-white text-xs font-semibold"
              >
                Close as settled
              </Button>
            )}
          </p>
        ))}
        {unhandled && (
          <p className="mt-1">
            At least one payment is not refunded automatically. Check the payments in Razorpay, then
            refund the extra one or contact the customer. The payment details are in the event log below.
          </p>
        )}
      </div>
      {closing && <CloseRefundDialog orderId={order.id} refund={closing} onClose={() => setClosing(null)} />}
    </div>
  );
}
