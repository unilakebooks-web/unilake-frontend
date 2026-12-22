"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Loader2, LogIn } from "lucide-react";
import { SessionSnapshot } from "@/app/types/session";
import { AppliedCoupon } from "@/app/types/coupon";
import { attachUser, confirmPayment, getSession } from "@/app/actions/session";
import { useAuth } from "@/app/hooks/useAuth";
import { useCouponOffers } from "@/hooks/useCoupons";
import OrderSummary from "./OrderSummary";
import AddressPicker from "./AddressPicker";
import PaymentButton from "./PaymentButton";
import CouponBox from "./CouponBox";
import MarketingOptIn from "./MarketingOptIn";
import VerifyingPaymentOverlay from "./VerifyingPaymentOverlay";
import LoginModal from "./LoginModal";
import { retryWhileBusy } from "@/app/lib/pollBackoff";

const OTHER_ACCOUNT_MESSAGE =
  "This book is linked to a different account. Please log in with the account you used before.";
import ParentReviews from "@/components/reviews/ParentReviews";
import HomeHeaderSection from "@/components/home/HomeHeaderSection";
import Footer from "@/components/home/Footer";

/** Delays, after the payment window was closed without a confirmed payment, of the follow-up checks. */
const RECHECK_DELAYS_MS = [6_000, 18_000, 45_000, 90_000];

interface CheckoutPageProps {
  sessionId: string;
  initialSnapshot: SessionSnapshot;
}

export default function CheckoutPage({ sessionId, initialSnapshot }: CheckoutPageProps) {
  const [snapshot, setSnapshot] = useState<SessionSnapshot>(initialSnapshot);
  const [isVerifying, setIsVerifying] = useState(false);
  // The payment made on this visit, if the payment window reported one.
  const [paidPaymentId, setPaidPaymentId] = useState<string | null>(null);
  const [paymentStatus, setPaymentStatus] = useState<string | null>(null);
  const [loginDismissed, setLoginDismissed] = useState(false);
  // Set when linking the order to the account failed; "Try again" clears it and bumps the counter.
  const [attachFailed, setAttachFailed] = useState(false);
  const [attachTry, setAttachTry] = useState(0);

  // The coupon the customer applied on this page, with the delivery country it
  // was priced for (the price depends on it). A returning customer starts with
  // the coupon already on their unpaid order.
  const [applied, setApplied] = useState<{
    coupon: AppliedCoupon;
    country: string | null;
  } | null>(
    initialSnapshot.coupon
      ? { coupon: initialSnapshot.coupon, country: initialSnapshot.shippingCountry }
      : null
  );
  // The coupon code the unpaid order currently carries, as the server last told us.
  // Needed to know whether "no coupon applied" means "nothing to do" or "remove it".
  const [orderCouponCode, setOrderCouponCode] = useState<string | null>(
    initialSnapshot.coupon?.code ?? null
  );

  // The code the server refused at Pay, until another one is applied.
  const [rejectedCode, setRejectedCode] = useState<string | null>(null);

  const router = useRouter();
  const { user, isAuthenticated, loading: authLoading } = useAuth();
  // AuthContext builds a new `user` object every render; the id is stable.
  const userId = user?.id ?? null;

  // Logged out here means they cancelled the OAuth screen or opened the link
  // directly. Ask on this page rather than bouncing them back - the popup
  // returns them to this same page. Derived, not set from an effect; the only
  // state is whether they closed it.
  const needsLogin = !authLoading && !isAuthenticated;
  const showLoginModal = needsLogin && !loginDismissed;
  // The address is only entered once the order is linked to this account: an address saved on an
  // order that has no owner yet would later stop the link from being made. While the login is still
  // being read, an order that already has an owner is shown as before (no flash).
  const orderLinked = Boolean(snapshot.userId) && (authLoading || snapshot.userId === userId);
  const linkingOrder = !snapshot.userId && (authLoading || isAuthenticated);

  // Derived, not set from an effect: an applied coupon only counts while the
  // delivery country is the one it was priced for.
  const couponIsStale = applied !== null && applied.country !== snapshot.shippingCountry;
  const activeCoupon = applied && !couponIsStale ? applied.coupon : null;
  // undefined = no coupon involved (checkout sends no body, exactly as before),
  // a code = apply it, null = remove the one already on the order.
  const couponToSend = activeCoupon ? activeCoupon.code : orderCouponCode ? null : undefined;
  const canApplyCoupon = Boolean(
    snapshot.userId &&
      snapshot.coverType &&
      snapshot.shippingCountry &&
      (snapshot.status === "PREVIEW_READY" || snapshot.status === "AWAITING_PAYMENT")
  );
  // Offers fit the cover and country, so they load only once the page can price, and again when those change.
  const { offers, refresh: refreshOffers } = useCouponOffers(sessionId, canApplyCoupon, [
    snapshot.shippingCountry,
    snapshot.coverType,
  ]);

  // One link attempt per page visit - StrictMode runs effects twice in dev,
  // and a second PATCH while the first is in flight is pointless.
  const attachRequestedRef = useRef(false);
  // The address and email arrive empty when this page was built without the customer's login cookie.
  // One re-read in the browser, which does send it, brings them back for the owner.
  const detailsRefreshedRef = useRef(false);

  // A payment can go through while this page was not open (a UPI payment that finished after the
  // window was closed). When the page opens with payment already started, ask our server whether it
  // was received; if so, show the verifying step, which opens the preview once the order is paid.
  const confirmRequestedRef = useRef(false);
  // The "belongs to another account" notice and redirect happen at most once per page visit.
  const leftForOtherAccountRef = useRef(false);
  // Asks our server; a paid order opens the verifying step. A failed check only means "not confirmed yet":
  // the page works as before and a later check may succeed.
  // A busy server (not a missing payment) is asked again, slower each time, while this page is open.
  const leftPageRef = useRef(false);
  useEffect(() => {
    leftPageRef.current = false;
    return () => {
      leftPageRef.current = true;
    };
  }, []);
  const checkPaymentConfirmed = () =>
    retryWhileBusy(() => confirmPayment(sessionId), { isCancelled: () => leftPageRef.current })
      .then((result) => {
        if (result.confirmed) setIsVerifying(true);
      })
      .catch(() => undefined);
  useEffect(() => {
    if (confirmRequestedRef.current || initialSnapshot.status !== "AWAITING_PAYMENT") return;
    confirmRequestedRef.current = true;
    void checkPaymentConfirmed();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionId, initialSnapshot.status]);

  // Make sure the session belongs to the logged-in customer before they fill
  // in an address. The preview page's login popup sends a logged-out customer
  // straight here after Google/Facebook, so this page - not the preview - is
  // where an anonymous session first meets its account. PaymentButton (and the
  // backend's checkout) need `userId` set, so without this Pay would stay
  // disabled with no explanation.
  useEffect(() => {
    // Logged out is handled by the popup (see needsLogin above).
    if (authLoading || !isAuthenticated || !userId) return;

    const leaveForOtherAccount = () => {
      if (leftForOtherAccountRef.current) return;
      leftForOtherAccountRef.current = true;
      toast.error(OTHER_ACCOUNT_MESSAGE);
      router.replace(`/personalize/${sessionId}/preview`);
    };

    // Already linked - to this customer (nothing to do) or to someone else.
    if (snapshot.userId) {
      if (snapshot.userId !== userId) {
        leaveForOtherAccount();
      } else if (snapshot.detailsHidden && !detailsRefreshedRef.current) {
        detailsRefreshedRef.current = true;
        getSession(sessionId)
          .then(setSnapshot)
          .catch((err) => console.error("Failed to load the saved address on checkout", err));
      }
      return;
    }

    if (attachRequestedRef.current) return;
    attachRequestedRef.current = true;

    (async () => {
      try {
        await attachUser(sessionId);
        setSnapshot(await getSession(sessionId));
      } catch (err) {
        // 409 = the session already belongs to another account.
        if ((err as { code?: string } | null)?.code === "CONFLICT") {
          leaveForOtherAccount();
          return;
        }

        attachRequestedRef.current = false;
        setAttachFailed(true);
        console.error("Failed to link session to account on checkout", err);
        toast.error("We couldn't link this order to your account. Please try again.");
      }
    })();
  }, [authLoading, isAuthenticated, userId, snapshot.userId, snapshot.detailsHidden, sessionId, router, attachTry]);

  const retryAttach = () => {
    attachRequestedRef.current = false;
    setAttachFailed(false);
    setAttachTry((n) => n + 1);
  };

  const handleAddressApplied = async () => {
    // Re-read the session so `snapshot.shipping*` reflects what was just PATCHed -
    // PaymentButton gates on those fields, so a stale snapshot leaves Pay disabled.
    //
    // This MUST go through `getSession` (the axios instance), never a bare fetch():
    // a relative "/api/public/..." URL resolves against the Next server on :3000,
    // which only proxies /api/auth/*. It would 404, and the { success, data }
    // envelope would not be unwrapped even if it did not.
    try {
      const fresh = await getSession(sessionId);
      setSnapshot(fresh);
    } catch (e) {
      // Surface it. Failing silently here is what makes "Pay Now stays greyed out"
      // impossible to diagnose from the UI.
      console.error("Failed to refresh snapshot after address apply", e);
      toast.error(
        "Your address was saved, but we couldn't refresh this page. Please reload and try again."
      );
    }
  };

  const handlePaymentComplete = (paymentId: string) => {
    setPaidPaymentId(paymentId);
    setIsVerifying(true);
  };

  const handleCouponApplied = (coupon: AppliedCoupon) => {
    setRejectedCode(null);
    setApplied({ coupon, country: snapshot.shippingCountry });
    refreshOffers();
  };

  // Kept on screen (not just a toast) so the customer knows why the price went back up.
  const handleCouponRejected = () => {
    setRejectedCode(couponToSend ?? null);
    setApplied(null);
    refreshOffers();
  };

  // A payment still in flight when the window was closed (a bank app finishing a UPI payment) can land
  // seconds, even a minute or more, later: ask our server again at these delays before leaving it to a reload.
  useEffect(() => {
    if (paymentStatus !== "AWAITING_PAYMENT") return;
    const timers = RECHECK_DELAYS_MS.map((delay) =>
      setTimeout(() => void checkPaymentConfirmed(), delay)
    );
    return () => timers.forEach(clearTimeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paymentStatus, sessionId]);

  const handlePaymentDismissed = (status: string) => {
    setPaymentStatus(status);
    // Pay now moved the session on the server; read it again so this page (the address list in
    // particular) knows payment has started without a reload.
    getSession(sessionId)
      .then(setSnapshot)
      .catch(() => undefined);
    if (status !== "AWAITING_PAYMENT" && status !== "PREVIEW_READY") {
      setIsVerifying(true);
    }
  };

  return (
    <div className="min-h-screen bg-[#fcf9f2] flex flex-col">
      <HomeHeaderSection />
      
      <main className="grow py-12 px-4 w-full max-w-6xl mx-auto mt-20">
        <h1 className="text-3xl md:text-4xl font-black text-[#3F3C95] uppercase tracking-wide mb-8">
          Checkout
        </h1>

        {/* The popup can be dismissed; this keeps a way back to it. */}
        {needsLogin && !showLoginModal && (
          <div className="mb-8 flex flex-col sm:flex-row sm:items-center gap-3 p-4 bg-amber-50 border border-amber-200 text-amber-900 rounded-xl text-sm font-medium">
            <span className="flex-1">Please log in to add your address and complete your order.</span>
            <button
              type="button"
              onClick={() => setLoginDismissed(false)}
              className="inline-flex items-center justify-center gap-2 px-4 py-2 bg-[#3F3C95] hover:bg-[#3F3C95]/90 text-white font-bold rounded-full transition-colors cursor-pointer"
            >
              <LogIn size={16} />
              Log in
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Left Column: Address */}
          <div className="lg:col-span-2 space-y-8">
            {orderLinked && (
              <AddressPicker
                sessionId={sessionId}
                snapshot={snapshot}
                onAddressApplied={handleAddressApplied}
              />
            )}
            {linkingOrder && (
              <div className="bg-white rounded-2xl p-6 border-2 border-gray-100 shadow-sm flex flex-col items-center gap-4 py-12 text-center">
                {attachFailed ? (
                  <>
                    <p className="text-sm font-medium text-gray-700">
                      We couldn&apos;t link this order to your account.
                    </p>
                    <button
                      type="button"
                      onClick={retryAttach}
                      className="inline-flex items-center justify-center gap-2 px-4 py-2 bg-[#3F3C95] hover:bg-[#3F3C95]/90 text-white font-bold rounded-full transition-colors cursor-pointer"
                    >
                      Try again
                    </button>
                  </>
                ) : (
                  <>
                    <Loader2 className="animate-spin text-[#3F3C95]" size={32} />
                    <p className="text-sm font-medium text-gray-700">Linking your order to your account</p>
                  </>
                )}
              </div>
            )}
          </div>

          {/* Right Column: Summary & Payment */}
          <div className="space-y-8">
            <OrderSummary snapshot={snapshot} coupon={activeCoupon} />
            <CouponBox
              sessionId={sessionId}
              applied={activeCoupon}
              canApply={canApplyCoupon}
              notice={
                couponIsStale
                  ? "Your delivery country changed, so the code was removed. Apply it again if it still applies."
                  : rejectedCode
                    ? `Your code ${rejectedCode} is no longer valid, so the full price applies.`
                    : null
              }
              onApplied={handleCouponApplied}
              onRemoved={() => {
                setRejectedCode(null);
                setApplied(null);
                refreshOffers();
              }}
              offers={offers}
              onRefreshOffers={refreshOffers}
            />
            <MarketingOptIn userId={userId} />
            <PaymentButton 
              sessionId={sessionId} 
              snapshot={snapshot} 
              onPaymentComplete={handlePaymentComplete}
              onPaymentDismissed={handlePaymentDismissed}
              couponCode={couponToSend}
              onCheckoutStarted={setOrderCouponCode}
              onCouponRejected={handleCouponRejected}
            />
            
            {!!snapshot.refundedPaymentIds?.length && (
              <div role="alert" className="p-4 bg-amber-50 border border-amber-200 text-amber-800 rounded-xl text-sm font-medium">
                A payment made in an earlier payment window is being refunded to you in full. It did not pay
                for this order. We have emailed you the details.
              </div>
            )}

            {paymentStatus === "AWAITING_PAYMENT" && (
              <div className="p-4 bg-amber-50 border border-amber-200 text-amber-800 rounded-xl text-sm font-medium">
                Payment was not completed. You can try again when you&apos;re
                ready. If you already paid, this page will notice in a moment.
              </div>
            )}
          </div>
        </div>
      </main>

      {/* Below the payment column, and without the link away from checkout. */}
      <ParentReviews showAllLink={false} />

      <Footer />

      {isVerifying && <VerifyingPaymentOverlay sessionId={sessionId} paymentId={paidPaymentId} />}

      {/* No callbackPath: returning to this page is exactly what we want. */}
      <LoginModal
        isOpen={showLoginModal}
        onOpenChange={(open) => setLoginDismissed(!open)}
      />
    </div>
  );
}
