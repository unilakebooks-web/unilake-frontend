/** What the customer reads about a cancelled order, on the preview page and after paying. */
export const ORDER_CANCELLED_TITLE = "Your order was cancelled";

export function orderCancelledMessage(refunded: boolean): string {
  return refunded
    ? "Your money has been refunded to the way you paid. It usually reaches your account in 5 to 7 working days. We have emailed you the details."
    : "Your refund has not gone through yet. Our team is looking after it, and we will email you when it is on its way.";
}
