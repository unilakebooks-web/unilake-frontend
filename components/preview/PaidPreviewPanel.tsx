"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import { toast } from "sonner";
import { CheckCircle2, Loader2 } from "lucide-react";
import { attachUser } from "@/app/actions/session";
import { checkoutPaidPreview, confirmPaidPreview } from "@/app/actions/paidPreview";
import { useAuth } from "@/app/hooks/useAuth";
import { loadRazorpayScript } from "@/app/lib/razorpay";
import { keepSessionUntil } from "@/app/lib/session-storage";
import { frutiger, poppins } from "@/app/fonts";
import { usePublicPaidPreviewSettings } from "@/hooks/usePaidPreview";
import { useOrdersPaused } from "@/hooks/useSiteSettings";
import { ORDERS_PAUSED_MESSAGE } from "@/lib/storeStatus";
import { useCountryStore } from "@/stores/useCountryStore";
import { PAID_PREVIEW_COUNTRY, PAID_PREVIEW_CURRENCY } from "@/lib/paidPreview";
import { formatPrice, getErrorCode, getErrorMessage } from "@/lib/utils";
import LoginModal from "../checkout/LoginModal";
import type { PreviewCredit } from "@/app/types/paidPreview";
import type { SessionSnapshot } from "@/app/types/session";

/** Marks the return from sign-in, so the payment window opens without a second press. */
const BUY_PARAM = "buy";
const BUY_VALUE = "preview";

/** Delays of the follow-up checks while a payment is not yet confirmed. */
const RECHECK_DELAYS_MS = [6_000, 18_000, 45_000, 90_000];

function CreditNote({ credit, title }: { credit: PreviewCredit; title: string }) {
  return (
    <div className="w-full max-w-[640px] mx-auto my-4 flex items-start gap-3 rounded-2xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-sm text-emerald-900">
      <CheckCircle2 size={18} className="shrink-0 mt-0.5 text-emerald-600" />
      <span>
        <strong>{title}</strong> Get{" "}
        {formatPrice(credit.softcoverAdjustment, PAID_PREVIEW_CURRENCY)} off the softcover or{" "}
        {formatPrice(credit.hardcoverAdjustment, PAID_PREVIEW_CURRENCY)} off the hardcover, valid
        until {format(new Date(credit.expiresAt), "d MMM yyyy")}.
      </span>
    </div>
  );
}

/**
 * The paid preview on the preview page: the offer, the payment, and afterwards
 * what the fee takes off the book. Draws nothing when there is neither an offer
 * nor a purchase.
 */
export default function PaidPreviewPanel({ snapshot }: { snapshot: SessionSnapshot }) {
  const sessionId = snapshot.id;
  const { data: settings } = usePublicPaidPreviewSettings();
  const selectedCountry = useCountryStore((state) => state.selectedCountry);
  const { user, isAuthenticated, loading: authLoading } = useAuth();
  const queryClient = useQueryClient();
  const ordersPaused = useOrdersPaused();

  const [isStarting, setIsStarting] = useState(false);
  const [isVerifying, setIsVerifying] = useState(false);
  const [showLogin, setShowLogin] = useState(false);
  const [notCompleted, setNotCompleted] = useState(false);

  const purchase = snapshot.paidPreview ?? null;
  const credit = snapshot.previewCredit ?? null;
  const bought = purchase?.status === "PAID";

  const inIndia =
    selectedCountry?.code === PAID_PREVIEW_COUNTRY &&
    (!snapshot.shippingCountry || snapshot.shippingCountry === PAID_PREVIEW_COUNTRY);
  const offered =
    !!settings?.enabled &&
    inIndia &&
    (snapshot.status === "PREVIEW_READY" || snapshot.status === "AWAITING_PAYMENT") &&
    (!purchase || purchase.status === "PENDING") &&
    !credit &&
    snapshot.pages.some((page) => !page.isPreviewPage && !page.isPaidPreview);

  const refresh = useCallback(
    () => queryClient.invalidateQueries({ queryKey: ["session", sessionId] }),
    [queryClient, sessionId]
  );

  // True once the server says the payment is in; the session is then read again.
  const checkPayment = useCallback(
    () =>
      confirmPaidPreview(sessionId)
        .then(async ({ status }) => {
          if (status === "PENDING") return false;
          await refresh();
          setIsVerifying(false);
          setNotCompleted(false);
          return true;
        })
        .catch(() => false),
    [sessionId, refresh]
  );

  // The paid book is kept for longer than a free preview, so this browser remembers it as long.
  const keepUntil = bought ? purchase?.expiresAt : undefined;
  useEffect(() => {
    if (keepUntil) keepSessionUntil(snapshot.comicId, sessionId, keepUntil);
  }, [keepUntil, snapshot.comicId, sessionId]);

  // A payment can finish after the window was closed or while this page was not open.
  const pending = purchase?.status === "PENDING";
  useEffect(() => {
    if (!isVerifying && !pending) return;
    if (!isAuthenticated) return;
    const timers = [0, ...RECHECK_DELAYS_MS].map((delay) =>
      setTimeout(() => void checkPayment(), delay)
    );
    return () => timers.forEach(clearTimeout);
  }, [isVerifying, pending, isAuthenticated, checkPayment]);

  const startPayment = async () => {
    if (isStarting || authLoading || !settings) return;
    if (ordersPaused) {
      toast.error(ORDERS_PAUSED_MESSAGE);
      return;
    }
    if (!isAuthenticated) {
      setShowLogin(true);
      return;
    }
    setIsStarting(true);
    setNotCompleted(false);
    try {
      await loadRazorpayScript();
      if (!snapshot.userId) await attachUser(sessionId);
      const checkout = await checkoutPaidPreview(sessionId);

      const razorpay = new window.Razorpay({
        key: checkout.razorpayKeyId,
        amount: checkout.amount,
        currency: checkout.currency,
        order_id: checkout.razorpayOrderId,
        name: "UniLake Creations",
        description: `Preview: ${snapshot.comic.title}`,
        prefill: {
          name: user?.name || undefined,
          email: checkout.notificationEmail || undefined,
        },
        theme: { color: "#3F3C95" },
        handler: () => {
          setIsStarting(false);
          setIsVerifying(true);
        },
        modal: {
          ondismiss: async () => {
            const paid = await checkPayment();
            setIsStarting(false);
            if (!paid) setNotCompleted(true);
          },
          confirm_close: true,
        },
      });
      razorpay.on("payment.failed", (response) => {
        const failure = response as { error?: { description?: string } };
        toast.error(failure.error?.description || "Payment failed. Please try again.");
        setIsStarting(false);
      });
      razorpay.open();
    } catch (error) {
      console.error("Preview checkout failed:", error);
      if (getErrorCode(error) === "FORBIDDEN") {
        setShowLogin(true);
      } else {
        toast.error(getErrorMessage(error, "Failed to start payment. Please try again."));
        void refresh();
      }
      setIsStarting(false);
    }
  };

  // Back from sign-in: carry on to the payment window, once.
  const resumedRef = useRef(false);
  useEffect(() => {
    if (resumedRef.current || authLoading || !isAuthenticated || !offered) return;
    const url = new URL(window.location.href);
    if (url.searchParams.get(BUY_PARAM) !== BUY_VALUE) return;
    resumedRef.current = true;
    url.searchParams.delete(BUY_PARAM);
    window.history.replaceState(null, "", url);
    // After this effect, as a press of the button would be.
    queueMicrotask(() => void startPayment());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authLoading, isAuthenticated, offered]);

  if (bought && purchase) {
    return <CreditNote credit={purchase} title="Your preview is paid." />;
  }
  if (credit) {
    return <CreditNote credit={credit} title="You have already paid a preview fee for this book." />;
  }
  if (purchase?.status === "REFUNDED") {
    return (
      <p className="w-full max-w-[640px] mx-auto my-4 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-center text-sm text-amber-900">
        Your preview fee of {formatPrice(purchase.fee, PAID_PREVIEW_CURRENCY)} has been refunded.
      </p>
    );
  }
  if (!offered && !isVerifying) return null;

  return (
    <div
      className={`${frutiger.className} w-full max-w-[640px] mx-auto my-4 rounded-[28px] border-[4px] border-[#914BBC] bg-white px-5 py-6 text-center shadow-[12px_12px_0px_#403A8B]`}
    >
      {isVerifying ? (
        <div role="status" className="flex flex-col items-center gap-3 py-4">
          <Loader2 className="animate-spin text-[#3F3C95]" size={32} />
          <p className="text-sm font-medium text-gray-700">
            Checking your payment. Your extra pages will start as soon as it is confirmed.
          </p>
        </div>
      ) : (
        settings && (
          <>
            <h2 className="text-xl md:text-[28px] font-bold leading-tight text-black break-words">
              {settings.heading}
            </h2>
            <p className="mt-3 text-sm md:text-base text-gray-600 whitespace-pre-line break-words">
              {settings.description}
            </p>
            <button
              type="button"
              onClick={startPayment}
              disabled={isStarting || authLoading}
              className={`${poppins.className} mt-5 mx-auto flex w-full max-w-[420px] items-center justify-center gap-2 rounded-full border-2 border-[#1e1c4a] bg-[#FFD54A] px-5 py-3 text-base font-extrabold uppercase tracking-wide text-[#3F3C95] transition-all hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-70`}
            >
              {isStarting && <Loader2 className="animate-spin" size={20} />}
              {isStarting ? "Starting Payment..." : settings.buttonLabel}
            </button>
            {notCompleted && (
              <p role="alert" className="mt-3 text-sm font-medium text-amber-800">
                Payment was not completed. If you already paid, this page will notice in a moment.
              </p>
            )}
            <p className="mt-4 text-xs text-gray-500 whitespace-pre-line break-words">
              {settings.termsText}
            </p>
          </>
        )
      )}

      <LoginModal
        isOpen={showLogin}
        onOpenChange={setShowLogin}
        description="You need to be signed in to buy the preview"
        callbackPath={`/personalize/${sessionId}/preview?${BUY_PARAM}=${BUY_VALUE}`}
      />
    </div>
  );
}
