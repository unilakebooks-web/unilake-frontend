"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import { toast } from "sonner";
import { CheckCircle2, Loader2 } from "lucide-react";
import { attachUser, getSession } from "@/app/actions/session";
import {
  checkoutPaidPreview,
  confirmPaidPreview,
  movePaidPreview,
} from "@/app/actions/paidPreview";
import { useAuth } from "@/app/hooks/useAuth";
import { loadRazorpayScript } from "@/app/lib/razorpay";
import { keepSessionUntil } from "@/app/lib/session-storage";
import { frutiger, poppins } from "@/app/fonts";
import { usePaidPreviewOffer } from "@/hooks/usePaidPreview";
import { useAddresses } from "@/hooks/useAddresses";
import { useOrdersPaused } from "@/hooks/useSiteSettings";
import { ORDERS_PAUSED_MESSAGE } from "@/lib/storeStatus";
import { PAID_PREVIEW_CURRENCY, recallPreviewState, rememberPreviewState } from "@/lib/paidPreview";
import { gstStateByName } from "@/lib/gstStates";
import { waitForPreviewPayment } from "@/lib/waitForPreviewPayment";
import { formatDisplayDate, formatPrice, getErrorCode, getErrorMessage } from "@/lib/utils";
import LoginModal from "../checkout/LoginModal";
import { StateSelect } from "../shared/StateSelect";
import type { PreviewCredit, PublicPaidPreviewSettings } from "@/app/types/paidPreview";
import type { SessionSnapshot } from "@/app/types/session";

/** The question the server asks when it needs the buyer's state and the page did not send one. */
const STATE_REQUIRED_MESSAGE = "Choose your state to continue.";

function isStateRequiredError(error: unknown): boolean {
  // The server sends no code of its own for this question, so the words are compared, ignoring case and spaces.
  return (
    getErrorCode(error) === "VALIDATION_ERROR" &&
    getErrorMessage(error, "").trim().toLowerCase() === STATE_REQUIRED_MESSAGE.toLowerCase()
  );
}

/** Marks the return from sign-in, so the payment window opens without a second press. */
const BUY_PARAM = "buy";
const BUY_VALUE = "preview";

function CreditNote({
  credit,
  title,
  children,
}: {
  credit: PreviewCredit;
  title: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="w-full max-w-[640px] mx-auto my-4 flex items-start gap-3 rounded-2xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-sm text-emerald-900">
      <CheckCircle2 size={18} className="shrink-0 mt-0.5 text-emerald-600" />
      <span>
        <strong>{title}</strong> Get{" "}
        {formatPrice(credit.softcoverAdjustment, PAID_PREVIEW_CURRENCY)} off the softcover or{" "}
        {formatPrice(credit.hardcoverAdjustment, PAID_PREVIEW_CURRENCY)} off the hardcover, valid
        until {formatDisplayDate(credit.expiresAt)}.
        {children}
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
  const { settings, offered, move } = usePaidPreviewOffer(snapshot);
  const { user, isAuthenticated, loading: authLoading } = useAuth();
  const queryClient = useQueryClient();
  const ordersPaused = useOrdersPaused();

  const [isStarting, setIsStarting] = useState(false);
  const [isVerifying, setIsVerifying] = useState(false);
  const [gaveUp, setGaveUp] = useState(false);
  const verifyingRef = useRef(false);
  const [showLogin, setShowLogin] = useState(false);
  const [notCompleted, setNotCompleted] = useState(false);
  const [isMoving, setIsMoving] = useState(false);

  // The buyer's state decides the tax on the receipt, so it is asked before the payment window opens. What the
  // customer picked is kept for this tab (signing in leaves the page); a state taken from their saved address is
  // only a suggestion, so after signing in the payment never starts on a state they did not pick themselves.
  const [stateName, setStateName] = useState(() =>
    typeof window === "undefined" ? "" : (gstStateByName(recallPreviewState(sessionId))?.name ?? "")
  );
  const [stateChosen, setStateChosen] = useState(stateName !== "");
  const [stateMissing, setStateMissing] = useState(false);
  const stateTriggerRef = useRef<HTMLButtonElement>(null);
  const { data: addresses } = useAddresses(isAuthenticated);

  const purchase = snapshot.paidPreview ?? null;
  const credit = snapshot.previewCredit ?? null;
  const bought = purchase?.status === "PAID";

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

  // A payment can finish after the window was closed or while this page was not open. Our server's
  // confirmation can be refused for a moment (a busy server answers "try again"), so it is asked again
  // quickly, and the session is read alongside it: the payment provider tells our server directly, so
  // the purchase may already be recorded when no confirmation has got through.
  const pending = purchase?.status === "PENDING";
  const waiting = isVerifying || pending;
  useEffect(() => {
    verifyingRef.current = isVerifying;
  }, [isVerifying]);
  useEffect(() => {
    if (!waiting || !isAuthenticated) return;
    let cancelled = false;
    void waitForPreviewPayment({
      isCancelled: () => cancelled,
      checks: [
        () => confirmPaidPreview(sessionId).then(({ status }) => status !== "PENDING"),
        () =>
          getSession(sessionId).then(
            (current) => !!current.paidPreview && current.paidPreview.status !== "PENDING"
          ),
      ],
    }).then(async (paid) => {
      if (cancelled) return;
      if (paid) {
        await refresh();
        setNotCompleted(false);
      } else if (verifyingRef.current) {
        setGaveUp(true);
      }
      setIsVerifying(false);
    });
    return () => {
      cancelled = true;
    };
  }, [waiting, isAuthenticated, sessionId, refresh]);

  // Older backends do not say; they are asked, and one with the new bills off ignores the answer.
  const askState = settings?.gstBillingEnabled !== false;
  // Until the customer picks one, the field suggests the state of the default saved address (in India).
  const savedAddress = addresses?.find((address) => address.isDefault && address.country === "IN");
  const shownState = stateName || (gstStateByName(savedAddress?.state)?.name ?? "");
  const stateCode = gstStateByName(shownState)?.code;

  const chooseState = (state: string) => {
    const name = gstStateByName(state)?.name ?? state;
    setStateName(name);
    setStateChosen(true);
    setStateMissing(false);
    rememberPreviewState(sessionId, name);
  };

  // Points the customer at the state field: the hint, the field in view and the list ready to open.
  const askForState = () => {
    setStateMissing(true);
    stateTriggerRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    stateTriggerRef.current?.focus();
  };

  // Set when the server asked for a state the page did not know to ask for: once the field is drawn, it is brought into view.
  const askWhenShownRef = useRef(false);
  useEffect(() => {
    if (!askState || !askWhenShownRef.current) return;
    askWhenShownRef.current = false;
    askForState();
  }, [askState]);

  const startPayment = async () => {
    if (isStarting || authLoading || !settings) return;
    if (ordersPaused) {
      toast.error(ORDERS_PAUSED_MESSAGE);
      return;
    }
    if (askState && !stateCode) {
      askForState();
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
      const checkout = await checkoutPaidPreview(sessionId, askState ? stateCode : undefined);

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
          setGaveUp(false);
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
      } else if (!askState && isStateRequiredError(error)) {
        // The page was told the new bills are off, but they have been switched on since: read the settings again,
        // and the state field appears without reloading the page.
        const settingsKey = ["public-paid-preview-settings"];
        await queryClient.invalidateQueries({ queryKey: settingsKey });
        if (queryClient.getQueryData<PublicPaidPreviewSettings>(settingsKey)?.gstBillingEnabled === false) {
          toast.error(getErrorMessage(error, "Failed to start payment. Please try again."));
        } else {
          askWhenShownRef.current = true;
          setStateMissing(true);
        }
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
    // Without a state the customer picked themselves, the card opens at the state field instead of paying.
    if (askState && !stateChosen) {
      queueMicrotask(askForState);
      return;
    }
    // After this effect, as a press of the button would be.
    queueMicrotask(() => void startPayment());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authLoading, isAuthenticated, offered]);

  const startMove = async () => {
    setIsMoving(true);
    try {
      await movePaidPreview(sessionId);
    } catch (error) {
      toast.error(getErrorMessage(error, "Could not show the extra pages. Please try again."));
    }
    await refresh();
    setIsMoving(false);
  };

  if (bought && purchase) {
    return <CreditNote credit={purchase} title="Your preview is paid." />;
  }
  if (credit) {
    const paidFor = credit.paidFor;
    const title = paidFor
      ? `You paid the preview fee${
          paidFor.paidAt ? ` on ${formatDisplayDate(paidFor.paidAt)}` : ""
        } for another copy of ${snapshot.comic.title}${
          paidFor.childName ? `, made for ${paidFor.childName}` : ""
        }.${paidFor.movedAway ? " Its extra pages are shown there now." : ""}`
      : "You have already paid a preview fee for this book.";
    return (
      <CreditNote credit={credit} title={title}>
        {move && (
          <span className="mt-3 block">
            <button
              type="button"
              onClick={startMove}
              disabled={isMoving}
              className={`${poppins.className} flex w-full items-center justify-center gap-2 rounded-full border-2 border-[#1e1c4a] bg-[#FFD54A] px-4 py-2.5 text-sm font-extrabold text-[#3F3C95] hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-70`}
            >
              {isMoving && <Loader2 className="animate-spin" size={18} />}
              Show the extra pages for this photo, already paid
            </button>
            <span className="mt-2 block text-xs">
              No new fee. You can do this once, and the extra pages of the earlier book are then
              locked again.
            </span>
          </span>
        )}
      </CreditNote>
    );
  }
  if (purchase?.status === "REFUNDED" && !purchase.canBuyAgain) {
    const fee = formatPrice(purchase.fee, PAID_PREVIEW_CURRENCY);
    const started = purchase.refund?.startedAt
      ? format(new Date(purchase.refund.startedAt), "d MMM yyyy")
      : null;
    // A fee the bank took back after a lost dispute has nothing to say or to buy.
    if (purchase.refund?.state === "LOST") return null;
    return (
      <p className="w-full max-w-[640px] mx-auto my-4 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-center text-sm text-amber-900">
        {purchase.refund?.state === "ON_ITS_WAY"
          ? `Your refund of ${fee} is on its way.${
              started ? ` It was started on ${started}.` : ""
            } If you do not see it in 5 to 7 working days, please write to support.`
          : purchase.refund?.state === "LOOKING_INTO"
            ? `We are looking into your refund of ${fee}. Please write to support and we will sort it out.`
            : `Your preview fee of ${fee} has been refunded.`}
      </p>
    );
  }
  if (!offered && !isVerifying && !gaveUp) return null;

  return (
    <div
      className={`${frutiger.className} w-full max-w-[640px] mx-auto my-4 rounded-[28px] border-[4px] border-[#914BBC] bg-white px-5 py-6 text-center shadow-[12px_12px_0px_#403A8B]`}
    >
      {isVerifying ? (
        <div role="status" className="flex flex-col items-center gap-3 py-4">
          <Loader2 className="animate-spin text-[#3F3C95]" size={32} />
          <p className="text-sm font-medium text-gray-700">
            Payment received, unlocking your pages.
          </p>
          <p className="text-xs text-gray-500">
            This takes a few seconds. Please keep this page open.
          </p>
        </div>
      ) : gaveUp ? (
        <div role="status" className="flex flex-col items-center gap-3 py-4">
          <p className="text-sm font-medium text-gray-700">
            Your payment was received. Your extra pages will appear shortly. Nothing needs to be
            paid again.
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className={`${poppins.className} rounded-full border-2 border-[#1e1c4a] bg-[#FFD54A] px-5 py-2.5 text-sm font-extrabold text-[#3F3C95] hover:brightness-105`}
          >
            Refresh this page
          </button>
        </div>
      ) : (
        settings && (
          <>
            {purchase?.status === "REFUNDED" && (
              <p className="mb-3 rounded-xl bg-amber-50 px-3 py-2 text-sm font-medium text-amber-900">
                Your earlier fee was refunded. You can buy the preview again.
              </p>
            )}
            <h2 className="text-xl md:text-[28px] font-bold leading-tight text-black break-words">
              {settings.heading}
            </h2>
            <p className="mt-3 text-sm md:text-base text-gray-600 whitespace-pre-line break-words">
              {settings.description}
            </p>
            {askState && (
              <div className="mt-5 mx-auto w-full max-w-[420px] text-left">
                <label htmlFor="paid-preview-state" className="text-sm font-semibold text-gray-800">
                  Your state (for your receipt)
                </label>
                <StateSelect
                  id="paid-preview-state"
                  value={shownState}
                  onChange={chooseState}
                  triggerRef={stateTriggerRef}
                  aria-invalid={stateMissing && !stateCode}
                  placeholder="Choose your state"
                  className="mt-1 h-11 w-full rounded-xl border-gray-300 bg-white text-base"
                />
                {stateMissing && !stateCode && (
                  <p role="alert" className="mt-1 text-xs font-medium text-amber-800">
                    Choose your state to continue.
                  </p>
                )}
              </div>
            )}
            <button
              type="button"
              onClick={startPayment}
              disabled={isStarting || authLoading}
              className={`${poppins.className} ${askState ? "mt-4" : "mt-5"} mx-auto flex w-full max-w-[420px] items-center justify-center gap-2 rounded-full border-2 border-[#1e1c4a] bg-[#FFD54A] px-5 py-3 text-base font-extrabold uppercase tracking-wide text-[#3F3C95] transition-all hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-70`}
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
