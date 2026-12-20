"use client";

import { useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { SessionSnapshot } from "@/app/types/session";
import { confirmPayment, initiateCheckout } from "@/app/actions/session";
import { loadRazorpayScript } from "@/app/lib/razorpay";
import { toast } from "sonner";
import { Loader2, CreditCard } from "lucide-react";
import { usePublicComic } from "@/hooks/usePublicComics";
import api from "@/app/lib/axios";
import { isCouponRejection } from "./couponErrors";

/** Longest wait for our server to confirm a payment after the payment window is closed. */
const CONFIRM_ON_DISMISS_WAIT_MS = 3_000;

interface PaymentButtonProps {
  sessionId: string;
  snapshot: SessionSnapshot;
  /** `paymentId` is the payment just made, so the next screen can tell what happened to it. */
  onPaymentComplete: (paymentId: string) => void;
  onPaymentDismissed: (status: string) => void;
  /**
   * Coupon to send with checkout: undefined = none involved (no body, as before),
   * a code = apply it, null = remove the coupon already on the order.
   */
  couponCode?: string | null;
  /** The order's coupon code once checkout has created or changed the order. */
  onCheckoutStarted?: (couponCode: string | null) => void;
  /** The server refused the coupon at checkout (used up, expired...). */
  onCouponRejected?: () => void;
}

export default function PaymentButton({
  sessionId,
  snapshot,
  onPaymentComplete,
  onPaymentDismissed,
  couponCode,
  onCheckoutStarted,
  onCouponRejected,
}: PaymentButtonProps) {
  const router = useRouter();
  const [isProcessing, setIsProcessing] = useState(false);
  const { data: comicDetail } = usePublicComic(snapshot.comicId);

  // Ready when user is attached, cover is picked, and all shipping fields exist
  const isReady =
    snapshot.userId &&
    snapshot.coverType &&
    snapshot.shippingName &&
    snapshot.shippingLine1 &&
    snapshot.shippingCity &&
    snapshot.shippingState &&
    snapshot.shippingZip &&
    snapshot.shippingCountry &&
    snapshot.shippingPhone;

  const handlePayNow = async () => {
    if (!isReady || isProcessing || !comicDetail) return;
    setIsProcessing(true);

    try {
      // 1. Load Razorpay script
      await loadRazorpayScript();

      // The cover can be changed before payment, so this tab may be showing an old price.
      const { data: latest } = await api.get<SessionSnapshot>(`/api/public/sessions/${sessionId}`);
      if (latest.coverType !== snapshot.coverType) {
        toast.error("The cover of this book was changed. Check the new price before paying.");
        setTimeout(() => window.location.reload(), 2500);
        return;
      }

      // 2. Initiate checkout on backend
      const checkoutData = await initiateCheckout(sessionId, couponCode);
      onCheckoutStarted?.(checkoutData.couponCode);

      // 3. Open Razorpay modal
      const options = {
        key: checkoutData.razorpayKeyId,
        amount: checkoutData.amount, // in paise
        currency: checkoutData.currency,
        order_id: checkoutData.razorpayOrderId,
        name: "UniLake Creations",
        description: `Order: ${comicDetail.title}`,
        prefill: {
          name: snapshot.shippingName || undefined,
          email: checkoutData.notificationEmail || undefined,
          contact: snapshot.shippingPhone || undefined,
        },
        theme: {
          color: "#3F3C95",
        },
        handler: function (response: any) {
          // Payment succeeded on Razorpay's end
          console.log("Razorpay payment success:", response.razorpay_payment_id);
          onPaymentComplete(response.razorpay_payment_id);
        },
        modal: {
          ondismiss: async function () {
            // User closed the modal. Ask our server whether a payment went through
            // (a UPI payment can finish after the window is closed), then check status.
            // Waits at most CONFIRM_ON_DISMISS_WAIT_MS for the confirmation, so the button is not busy for long.
            try {
              let waitTimer: ReturnType<typeof setTimeout> | undefined;
              await Promise.race([
                confirmPayment(sessionId).catch(() => undefined),
                new Promise((resolve) => {
                  waitTimer = setTimeout(resolve, CONFIRM_ON_DISMISS_WAIT_MS);
                }),
              ]);
              clearTimeout(waitTimer);
              const { data: currentSnapshot } = await api.get<SessionSnapshot>(`/api/public/sessions/${sessionId}`);
              setIsProcessing(false);
              onPaymentDismissed(currentSnapshot.status);
            } catch (err) {
              setIsProcessing(false);
              onPaymentDismissed("AWAITING_PAYMENT");
            }
          },
          confirm_close: true,
        },
      };

      const razorpay = new window.Razorpay(options);
      
      razorpay.on('payment.failed', function (response: any) {
        toast.error(response.error.description || "Payment failed. Please try again.");
        setIsProcessing(false);
      });

      razorpay.open();
    } catch (error: any) {
      console.error("Checkout initiation failed:", error);
      // A coupon the server no longer accepts: drop it from the page so the
      // customer sees the real price, and the toast below says why.
      if (isCouponRejection(error?.code)) {
        onCouponRejected?.();
      }
      toast.error(error.message || "Failed to start payment. Please try again.");
      setIsProcessing(false);
      // The preview was deleted (automatic data deletion): the preview page offers "Start Again".
      if (error?.code === "PREVIEW_DELETED") {
        router.push(`/personalize/${sessionId}/preview`);
      }
    }
  };

  return (
    <div className="bg-white rounded-2xl p-6 border-2 border-gray-100 shadow-sm flex flex-col items-center justify-center">
      <h2 className="text-xl font-bold text-[#3F3C95] mb-4 w-full text-left">Payment</h2>
      
      {!isReady ? (
        <p className="text-gray-500 mb-6 text-center text-sm font-medium">
          Please complete your order summary and shipping details first.
        </p>
      ) : null}

      <button
        onClick={handlePayNow}
        disabled={!isReady || isProcessing}
        className="w-full h-14 bg-[#FFD54A] hover:bg-[#ffcd2b] text-[#3F3C95] rounded-full font-black text-xl uppercase tracking-wider shadow-md hover:shadow-lg transition-all border-[3px] border-[#3F3C95] flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
      >
        {isProcessing ? (
          <>
            <Loader2 className="animate-spin" size={24} />
            Starting Payment...
          </>
        ) : (
          <>
            <CreditCard size={24} />
            Pay Now
          </>
        )}
      </button>
      
      {/* Razorpay's own badge, from https://badges.razorpay.com/badge-light.png. Do not redraw or recolour it. */}
      <Image
        src="/assets/razorpay-badge-light.png"
        alt="Payments powered by Razorpay"
        width={113}
        height={45}
        className="mt-4"
      />
    </div>
  );
}
