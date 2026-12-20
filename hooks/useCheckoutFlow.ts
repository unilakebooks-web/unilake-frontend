"use client";

import { useCallback, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { useQueryClient } from "@tanstack/react-query";
import { updateSession, attachUser } from "@/app/actions/session";
import { useAuth } from "@/app/hooks/useAuth";
import { useOrdersPaused } from "@/hooks/useSiteSettings";
import { ORDERS_PAUSED_MESSAGE } from "@/lib/storeStatus";
import { getErrorMessage } from "@/lib/utils";
import type { SessionSnapshot } from "@/app/types/session";

export type CoverFormat = "SOFTCOVER" | "HARDCOVER";

interface UseCheckoutFlowArgs {
  sessionId: string;
  snapshot: SessionSnapshot;
  /**
   * Preview pages that exhausted every retry and have no finished variant.
   * Non-empty blocks checkout: a customer must not be able to pay for a book
   * with a page that does not exist, and the fix is free - regenerate it.
   */
  failedPageNumbers: number[];
}

/**
 * Owns the cover-selection and checkout flow for one session.
 *
 * This lives in a hook rather than inside PricingSection because the preview
 * page has two Buy buttons (below the last page and in the floating bar), each
 * opening its own copy of that section. Calling this once and feeding both from
 * it means there is a single selection, a single in-flight flag, and a single
 * LoginModal.
 *
 * `isUpdating` is shared deliberately: it disables every checkout button at
 * once, so the other copy cannot start a duplicate submission while the first
 * is still running.
 */
export function useCheckoutFlow({
  sessionId,
  snapshot,
  failedPageNumbers,
}: UseCheckoutFlowArgs) {
  const [pickedFormat, setPickedFormat] = useState<CoverFormat | null>(null);
  const [isUpdating, setIsUpdating] = useState(false);
  const [showLoginModal, setShowLoginModal] = useState(false);

  const { isAuthenticated, loading: authLoading } = useAuth();
  const ordersPaused = useOrdersPaused();
  const router = useRouter();
  const queryClient = useQueryClient();

  // Resume: checkout was already started, so an unpaid Order + Razorpay order
  // exist, priced for the cover chosen back then. That cover shows as selected
  // until the customer picks the other one, which is saved (and repriced by the
  // backend) only when they press the button.
  const isResume = snapshot.status === "AWAITING_PAYMENT";
  const selectedFormat: CoverFormat | null =
    pickedFormat ?? (isResume ? snapshot.coverType : null);

  const hasFailedPages = failedPageNumbers.length > 0;

  const handleCheckout = useCallback(async () => {
    if (isResume) {
      // None of the fresh-checkout guards apply when resuming:
      //   - orders paused: the backend lets an existing unpaid order finish by
      //     design, so blocking here would strand someone mid-payment;
      //   - failed pages: checkout was already gated on them, and regeneration
      //     is refused at AWAITING_PAYMENT, so the customer could not fix it;
      //   - the coverType PATCH: only when the other cover was picked.
      if (authLoading) return;
      if (!isAuthenticated) {
        setShowLoginModal(true);
        return;
      }
      setIsUpdating(true);
      if (selectedFormat && selectedFormat !== snapshot.coverType) {
        try {
          const saved = await updateSession(sessionId, { coverType: selectedFormat });
          if (saved.couponRemoved) {
            toast.info(
              `The code ${saved.couponRemoved} does not apply to this cover, so it was removed.`
            );
          }
          await queryClient.invalidateQueries({ queryKey: ["session", sessionId] });
        } catch (error) {
          console.error(error);
          if ((error as { code?: string } | null)?.code === "FORBIDDEN") {
            setShowLoginModal(true);
          } else {
            toast.error(getErrorMessage(error, "We couldn't change the cover. Please try again."));
          }
          setIsUpdating(false);
          return;
        }
      }
      router.push(`/personalize/${sessionId}/checkout`);
      return;
    }

    // Store closed - stop here, on this page.
    //
    // Deliberately the FIRST thing in this function, before the cover-type
    // PATCH, before the login modal, before anything touches the network.
    // There is no point saving a format, asking someone to log in, or walking
    // them through an address form for an order that cannot be placed.
    //
    // This is a courtesy, not the enforcement. The backend rejects checkout on
    // its own, so a stale flag here (the public settings query caches for five
    // minutes) can only mean someone gets to the address page and is stopped a
    // step later - never that an order goes through.
    if (ordersPaused) {
      toast.error(ORDERS_PAUSED_MESSAGE);
      return;
    }

    // Guarded here as well as on the disabled button: the button can be
    // re-enabled from devtools, and this is the path to a real payment.
    if (hasFailedPages) {
      toast.error(
        "Some pages could not be created. Please regenerate them before checking out."
      );
      return;
    }

    if (!selectedFormat) {
      toast.error("Please select a cover format");
      return;
    }

    if (authLoading) return;

    // An order that already belongs to an account refuses writes from anyone
    // else, so for a logged-out visitor the cover cannot be saved here: ask for
    // the login first. An order with no owner yet still saves the cover first
    // (checkout needs it), exactly as before.
    if (!isAuthenticated && snapshot.userId) {
      setShowLoginModal(true);
      return;
    }

    setIsUpdating(true);
    try {
      // 1. PATCH coverType
      await updateSession(sessionId, { coverType: selectedFormat });

      // 2. Check auth. The popup's login returns the customer straight to the
      //    checkout page (see PreviewViewer), which links the session to the
      //    account itself - so step 3 below only runs for someone who was
      //    already logged in.
      if (!isAuthenticated) {
        setShowLoginModal(true);
        setIsUpdating(false);
        return;
      }

      // 3. Attach user if missing
      if (!snapshot.userId) {
        await attachUser(sessionId);
      }

      // 4. Navigate to checkout
      router.push(`/personalize/${sessionId}/checkout`);
    } catch (error) {
      console.error(error);
      // Refused because the order belongs to another account (or the login
      // lapsed meanwhile): ask for the right login instead of a message that
      // retrying cannot fix.
      if ((error as { code?: string } | null)?.code === "FORBIDDEN") {
        setShowLoginModal(true);
        setIsUpdating(false);
        return;
      }
      toast.error("Failed to update order details. Please try again.");
      setIsUpdating(false);
    }
  }, [
    isResume,
    ordersPaused,
    hasFailedPages,
    selectedFormat,
    authLoading,
    sessionId,
    isAuthenticated,
    snapshot.userId,
    snapshot.coverType,
    router,
    queryClient,
  ]);

  return {
    selectedFormat,
    setSelectedFormat: setPickedFormat,
    isResume,
    isUpdating,
    hasFailedPages,
    // Every checkout button shares this, so one in-flight submission disables
    // all of them rather than just the block that was clicked.
    isCheckoutDisabled:
      isUpdating || authLoading || (!isResume && hasFailedPages),
    handleCheckout,
    showLoginModal,
    setShowLoginModal,
  };
}
