import type { CancellationRefund } from "@/app/types/session";

/** What the customer reads about a cancelled order, on the preview page and after paying. */
export const ORDER_CANCELLED_TITLE = "Your order was cancelled";

const MESSAGES: Record<CancellationRefund, string> = {
  sent: "Your money has been refunded to the way you paid. It usually reaches your account in 5 to 7 working days. We have emailed you the details.",
  sending: "Your refund is being sent now. This page will update in a moment.",
  delayed: "Your refund has not gone through yet. Our team is looking after it. Please write to us if you do not see it soon.",
  settled: "Our team has settled your refund. If you have not received your money, please write to us.",
};

/** `refund` is left out for someone who is not signed in as the owner: nothing about money then. */
export function orderCancelledMessage(refund?: CancellationRefund): string {
  return refund
    ? MESSAGES[refund]
    : "This order was cancelled. Sign in to the account it was placed with to see the details.";
}

/** How often to look again while the refund is not settled; false when nothing more will change. */
export function cancellationRecheckMs(refund?: CancellationRefund): number | false {
  if (refund === "sending") return 3_000;
  return refund === "delayed" ? 30_000 : false;
}
