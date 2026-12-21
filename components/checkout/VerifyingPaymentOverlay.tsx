"use client";

import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import api from "@/app/lib/axios";
import { confirmPayment } from "@/app/actions/session";
import { CancellationRefund, SessionSnapshot } from "@/app/types/session";
import { useRouter } from "next/navigation";
import { chauPhilomeneOne } from "@/app/fonts";
import { ORDER_CANCELLED_TITLE, orderCancelledMessage, cancellationRecheckMs } from "@/lib/orderCancelled";
import { Button } from "@/components/ui/button";
import { isBusyError, nextPollDelay } from "@/app/lib/pollBackoff";

interface VerifyingPaymentOverlayProps {
  sessionId: string;
  /** The payment just made, when the payment window reported it. */
  paymentId?: string | null;
}

/** Gap between polls. Fast enough not to feel broken right after paying. */
const POLL_INTERVAL_MS = 2_000;
/** ~20s - soften the copy, the webhook is taking longer than usual. */
const SLOW_AFTER_POLLS = 10;
/** ~90s - stop polling and hand the user an explicit next step. */
const MAX_POLLS = 45;
/** Ask our server to confirm the payment with the payment provider on every Nth check (about every 6 s). */
const CONFIRM_EVERY_POLLS = 3;
/** The help address our emails give (SUPPORT_EMAIL in the backend's notification.service.ts): keep the two in step. */
const SUPPORT_EMAIL = "support@unilakekids.com";
/** While the server answers "busy" the retry budget is not spent, but the wait still ends after this long (about 10 min). */
const BUSY_GIVE_UP_MS = 10 * 60_000;

export default function VerifyingPaymentOverlay({ sessionId, paymentId }: VerifyingPaymentOverlayProps) {
  const router = useRouter();
  const [status, setStatus] = useState<
    "verifying" | "slow" | "timeout" | "failed" | "cancelled" | "sentBack"
  >("verifying");
  // Only read once the order is known to be cancelled.
  const [refund, setRefund] = useState<CancellationRefund | undefined>();
  // Bumped by "Check again" to restart the loop. It is the ONLY piece of state in
  // this effect's deps - see the note below.
  const [restartKey, setRestartKey] = useState(0);

  useEffect(() => {
    // The poll counter lives here, not in state, on purpose. Putting it in state and
    // listing it as a dep re-ran this effect on every tick, and the effect body fires
    // a request immediately - so each response triggered another request with no delay
    // and the whole retry budget burned in a few seconds instead of 90.
    //
    // Everything mutable is scoped to this closure and torn down by the cleanup, so at
    // most one request and one timer are ever in flight.
    let isActive = true;
    let timerId: ReturnType<typeof setTimeout> | null = null;
    let polls = 0;
    // Once the order is known to be cancelled, only the refund's state is still watched: the
    // "slow" and "timeout" screens must never replace the cancellation.
    let cancelled = false;
    // Busy answers in a row, and when the first of them came. A busy server says nothing about the payment.
    let busyFailures = 0;
    let busySince = 0;
    // Whether our server's own check of the payment was last answered "busy".
    let confirmBusy = false;

    // Slows the next check down and keeps the screen as it is, without using up the budget. False once the
    // server has been busy for BUSY_GIVE_UP_MS, when the normal budget applies again.
    const waitWhileBusy = (retryAfterMs?: number) => {
      if (!busyFailures) busySince = Date.now();
      if (Date.now() - busySince >= BUSY_GIVE_UP_MS) return false;
      busyFailures += 1;
      if (busyFailures >= 2 && !cancelled) setStatus("slow");
      timerId = setTimeout(poll, nextPollDelay(POLL_INTERVAL_MS, busyFailures, retryAfterMs) as number);
      return true;
    };

    const poll = async () => {
      if (!isActive) return;

      try {
        // On the first check and then every CONFIRM_EVERY_POLLS checks, ask our server to confirm the
        // payment with the payment provider itself, so a webhook that never arrives cannot leave
        // the customer waiting. A failure here only means "ask again next time".
        // Not awaited: a slow answer must not hold back the status checks (and so the time budget); the next
        // status check sees the order paid.
        if (!cancelled && polls % CONFIRM_EVERY_POLLS === 0) {
          void confirmPayment(sessionId).then(
            () => {
              confirmBusy = false;
            },
            (error) => {
              confirmBusy = isBusyError(error);
            }
          );
        }

        const { data: snapshot } = await api.get<SessionSnapshot>(
          `/api/public/sessions/${sessionId}`
        );
        if (!isActive) return;
        if (!confirmBusy) busyFailures = 0;

        const s = snapshot.status;

        // Before the status checks: a cancelled order's session can still read PAID.
        if (snapshot.cancellation) {
          cancelled = true;
          setRefund(snapshot.cancellation.refund);
          setStatus("cancelled");
          const again = cancellationRecheckMs(snapshot.cancellation.refund);
          if (again) timerId = setTimeout(poll, again);
          return;
        }
        // This payment was made in a replaced window: it is going back, and the order is not paid by it.
        // Only while the order is still unpaid: another payment may have paid it.
        if (s === "AWAITING_PAYMENT" && paymentId && snapshot.refundedPaymentIds?.includes(paymentId)) {
          setStatus("sentBack");
          return;
        }

        // Every paid page failed to generate. The money WAS taken - never phrase
        // this to the user as a failed payment.
        if (s === "FAILED") {
          setStatus("failed");
          return;
        }

        // Anything other than these two means the webhook has landed and the
        // session has moved on: GENERATING_PAID, PAID_PAGES_READY, CONFIRMED…
        if (s !== "AWAITING_PAYMENT" && s !== "PAID") {
          router.replace(`/personalize/${sessionId}/preview`);
          return;
        }

        // Still pending. If our server could not check the payment because it is busy, that is no reason to
        // use up the budget: look again later.
        if (confirmBusy && waitWhileBusy()) return;
        // Otherwise fall through to the retry budget below.
      } catch (error) {
        if (!isActive) return;
        // The server is busy for a moment: wait longer each time and keep the same waiting screen, without using
        // up the budget (the next check also asks the server to confirm the payment again).
        if (isBusyError(error) && waitWhileBusy((error as { retryAfterMs?: number }).retryAfterMs)) return;
        // A network blip spends a poll and keeps trying. Only the server moves this
        // session (the webhook, or its own check with the payment provider), so
        // there is nothing else to do here.
      }

      // A blip while watching a cancelled order's refund: look again, change nothing.
      if (cancelled) {
        timerId = setTimeout(poll, POLL_INTERVAL_MS);
        return;
      }

      polls += 1;

      if (polls >= MAX_POLLS) {
        setStatus("timeout");
        return;
      }
      if (polls >= SLOW_AFTER_POLLS) {
        setStatus("slow");
      }

      timerId = setTimeout(poll, POLL_INTERVAL_MS);
    };

    // First check runs immediately - the webhook has often already landed by the
    // time the Razorpay modal finishes closing.
    void poll();

    return () => {
      isActive = false;
      if (timerId) clearTimeout(timerId);
    };
    // `status` is deliberately NOT a dep: this effect writes it, and reading it back
    // here is what created the feedback loop. `restartKey` is the one intentional
    // re-entry point.
  }, [sessionId, paymentId, router, restartKey]);

  const handleRestartPoll = () => {
    setStatus("verifying");
    setRestartKey((k) => k + 1);
  };

  return (
    <div className="fixed inset-0 bg-[#fcf9f2]/95 backdrop-blur-sm z-50 flex flex-col items-center justify-center p-6 text-center">
      {status === "cancelled" || status === "sentBack" ? (
        <div className="max-w-md flex flex-col items-center" role="alert">
          <h2 className={`${chauPhilomeneOne.className} text-3xl text-[#3F3C95] mb-4`}>
            {status === "cancelled" ? ORDER_CANCELLED_TITLE : "Your payment is being refunded"}
          </h2>
          <p className="text-gray-600 mb-8">
            {status === "cancelled"
              ? orderCancelledMessage(refund)
              : "That payment was made in an earlier payment window, so we are refunding it in full. Your order is not paid yet. Reload the page to pay the current price."}
          </p>
          <div className="flex flex-wrap justify-center gap-4">
            <Button onClick={() => window.location.href = `mailto:${SUPPORT_EMAIL}`} variant="outline" className="rounded-full border-2 border-[#3F3C95] text-[#3F3C95] h-12 px-6">
              Contact Support
            </Button>
            {status === "cancelled" ? (
              <Button onClick={() => router.push("/")} className="bg-[#3F3C95] text-white hover:bg-[#3F3C95]/90 rounded-full h-12 px-6">
                Return Home
              </Button>
            ) : (
              <Button onClick={() => window.location.reload()} className="bg-[#3F3C95] text-white hover:bg-[#3F3C95]/90 rounded-full h-12 px-6">
                Reload Page
              </Button>
            )}
          </div>
        </div>
      ) : status === "failed" ? (
        <div className="max-w-md flex flex-col items-center">
          <div className="w-16 h-16 bg-red-100 text-red-600 rounded-full flex items-center justify-center mb-6">
            <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="10" />
              <line x1="12" y1="8" x2="12" y2="12" />
              <line x1="12" y1="16" x2="12.01" y2="16" />
            </svg>
          </div>
          <h2 className={`${chauPhilomeneOne.className} text-3xl text-[#3F3C95] mb-4`}>
            Something went wrong
          </h2>
          <p className="text-gray-600 mb-8">
            There was an issue processing your order. If your account was charged, please contact support and we'll fix it right away.
          </p>
          <Button onClick={() => window.location.href = `mailto:${SUPPORT_EMAIL}`} className="bg-[#3F3C95] text-white hover:bg-[#3F3C95]/90 rounded-full px-8 h-12">
            Contact Support
          </Button>
        </div>
      ) : status === "timeout" ? (
        <div className="max-w-md flex flex-col items-center">
          <Loader2 className="w-16 h-16 text-[#FFD54A] animate-spin mb-6" />
          <h2 className={`${chauPhilomeneOne.className} text-3xl text-[#3F3C95] mb-4`}>
            Still confirming...
          </h2>
          <p className="text-gray-600 mb-8">
            We're still waiting for the payment provider to confirm your order. If money was taken, your order is not lost: you'll receive an email as soon as your personalized comic starts generating, and you can write to {SUPPORT_EMAIL} at any time.
          </p>
          <div className="flex gap-4">
            <Button onClick={handleRestartPoll} variant="outline" className="rounded-full border-2 border-[#3F3C95] text-[#3F3C95] h-12 px-6">
              Check Again
            </Button>
            <Button onClick={() => router.push("/")} className="bg-[#3F3C95] text-white hover:bg-[#3F3C95]/90 rounded-full h-12 px-6">
              Return Home
            </Button>
          </div>
        </div>
      ) : (
        <div className="max-w-md flex flex-col items-center">
          <div className="relative mb-8">
            <div className="absolute inset-0 bg-[#FFD54A] rounded-full blur-xl opacity-50 animate-pulse"></div>
            <Loader2 className="w-20 h-20 text-[#3F3C95] animate-spin relative z-10" />
          </div>
          
          <h2 className={`${chauPhilomeneOne.className} text-3xl md:text-4xl text-[#3F3C95] mb-4 tracking-wide uppercase`}>
            Verifying your payment
          </h2>
          
          <p className="text-gray-600 text-lg font-medium">
            {status === "slow" 
              ? "Still working. Payment confirmations occasionally take a little longer." 
              : "Please don't close this window. This usually takes a few seconds."}
          </p>
        </div>
      )}
    </div>
  );
}
