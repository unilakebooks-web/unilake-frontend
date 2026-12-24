"use client";

import { use, useEffect, useMemo, useState, type ReactNode } from "react";
import { useSessionPreview } from "@/hooks/useSessionPreview";
import PreviewViewer from "@/components/preview/PreviewViewer";
import SharePreviewControl from "@/components/share/SharePreviewControl";
import ComicPreloader from "@/components/comic/ComicPreloader";
import { usePublicComic } from "@/hooks/usePublicComics";
import HomeHeaderSection from "@/components/home/HomeHeaderSection";
import Footer from "@/components/home/Footer";
import { AlertTriangle, CheckCircle2, Eye, Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { clearSession, isValidSessionId, consumeShowPreloader, getSessionBySessionId } from "@/app/lib/session-storage";
import { useAuth } from "@/app/hooks/useAuth";
import { isStaff } from "@/app/types/auth";
import { SUPPORT_EMAIL } from "@/lib/dataDeletion";
import { ORDER_CANCELLED_TITLE, orderCancelledMessage } from "@/lib/orderCancelled";
import { PrivacyPolicyLink } from "@/components/shared/PrivacyPolicyLink";
import { comicHref } from "@/lib/comicUrl";
import ParentReviews from "@/components/reviews/ParentReviews";
import { retryWhileBusy } from "@/app/lib/pollBackoff";
import { getErrorMessage } from "@/lib/utils";
import { RetryButton } from "@/components/shared/RetryButton";

function PreviewErrorState({
  title,
  message,
  note,
  actionLabel,
  onAction,
}: {
  title: string;
  message: string;
  note?: ReactNode;
  actionLabel: string;
  onAction: () => void;
}) {
  return (
    <div className="flex flex-col items-center justify-center p-12 text-center max-w-md mx-auto">
      <h2 className="text-2xl font-bold text-[#3F3C95] mb-4">{title}</h2>
      <p className="text-gray-600 mb-8">{message}</p>
      {note && <p className="text-sm text-gray-500 mb-8 -mt-4">{note}</p>}
      <RetryButton
        onRetry={onAction}
        className="px-8 py-3 bg-[#3F3C95] text-white rounded-full font-medium hover:bg-[#3F3C95]/90 transition-colors"
      >
        {actionLabel}
      </RetryButton>
    </div>
  );
}

export default function PreviewPage({
  params,
  searchParams,
}: {
  params: Promise<{ sessionId: string }>;
  searchParams: Promise<{ view?: string | string[] }>;
}) {
  const resolvedParams = use(params);
  const resolvedSearchParams = use(searchParams);
  const router = useRouter();

  // Read-only admin view, opened from the "View customer's book" button on the
  // admin order page (`?view=admin`). It only takes effect for an actual admin:
  // a customer who adds the parameter to their own link just sees their normal
  // page. While auth is still loading it is assumed ON, so the action buttons
  // never flash in front of the admin before their role is known - for anyone
  // else they appear a moment later, once auth resolves.
  //
  // This hides buttons; it is not a permission. The backend's own checks are
  // unchanged, and an admin is no more able to act on a session from here than
  // anyone else holding its link.
  const { user, loading: authLoading } = useAuth();
  const adminViewRequested = resolvedSearchParams.view === "admin";
  const adminView =
    adminViewRequested && (authLoading || isStaff(user?.role));

  // The ID comes off the URL, so it can be anything. A malformed one 500s on the server
  // rather than 404ing (§13.1), so screen it here and never make the call at all.
  const sessionIdIsValid = isValidSessionId(resolvedParams.sessionId);
  const sessionId = sessionIdIsValid ? resolvedParams.sessionId : null;

  const [showPreloader, setShowPreloader] = useState(() => {
    return sessionIdIsValid ? consumeShowPreloader(resolvedParams.sessionId) : false;
  });

  const storedSession = sessionIdIsValid
    ? getSessionBySessionId(resolvedParams.sessionId)
    : null;

  const childNameFromStorage = storedSession?.childName ?? "";

  const {
    snapshot,
    isLoading,
    connectionTrouble,
    status,
    pagesReady,
    totalPreviewPages,
    hasNoPreviewPages,
    isExpired,
    isAwaitingPayment,
    isPaid,
    isSentToPrint,
    paidPagesReady,
    totalPaidPages,
    triggerGeneration,
    regeneratePage,
  } = useSessionPreview(sessionId);

  // The preloader renders before the session snapshot lands, so the comic id is
  // taken from localStorage first and only falls back to the snapshot. On a
  // revisit link opened in a different browser there is no stored session, in
  // which case facts simply arrive a moment later with the snapshot.
  //
  // This is the SAME query key PreviewViewer uses, so TanStack serves both from
  // one request rather than two.
  const comicIdForFacts = storedSession?.comicId ?? snapshot?.comicId ?? "";
  const { data: comicForFacts } = usePublicComic(comicIdForFacts);

  const preloaderFacts = useMemo(
    () =>
      (comicForFacts?.facts ?? [])
        .filter((fact) => fact.placement === "PRELOADER")
        .map((fact) => fact.text),
    [comicForFacts?.facts]
  );

  // The preloader is a deliberate stall, and it renders ahead of every error
  // branch below - so without this, someone whose session is already dead would
  // watch a progress bar for 55 seconds before being told so. These are exactly
  // the conditions renderBody() would have rendered an error for.
  //
  // `!isLoading` guards the `!snapshot` term: on the very first render there is
  // no snapshot yet and the fetch is still in flight, which is not a failure.
  // Without it the preloader would be killed instantly on every single load.
  const preloaderInterrupted =
    !sessionIdIsValid ||
    isExpired ||
    !!snapshot?.filesDeleted ||
    !!snapshot?.paidAfterDeletion ||
    !!snapshot?.cancellation ||
    hasNoPreviewPages ||
    status === "FAILED" ||
    (!isLoading && !snapshot);

  // Adjusted during render rather than in an effect: this is derived state, and
  // React re-renders immediately without committing the intermediate UI, so the
  // preloader never paints for a frame before the error replaces it.
  //
  // Writing it to state rather than deriving it inline makes the dismissal a
  // one-way door - otherwise a background refetch that recovered `snapshot`
  // would flip the condition back and pull the preloader over an error the user
  // had already started reading.
  if (showPreloader && preloaderInterrupted) {
    setShowPreloader(false);
  }

  // Automatically trigger generation if we just arrived with PHOTO_UPLOADED status.
  // Deliberately NOT depending on `snapshot`: it is a new object on every refetch, so
  // depending on it re-ran this effect constantly. `status` is a primitive derived from
  // it, and the hook itself guarantees /generate is only ever called once per session.
  useEffect(() => {
    if (status !== "PHOTO_UPLOADED") return;
    // Generation is a one-way door (§13.10). Don't walk through it for a comic that has
    // nothing to generate, or for a session whose socket will never connect.
    if (hasNoPreviewPages || isExpired) return;
    // Starting generation is the customer's action, never the admin's. (Orders only
    // exist from checkout onward, so an admin should never land here at
    // PHOTO_UPLOADED - this is the guard in case one ever does.) Checked against the
    // requested view, not `adminView`, so a slow auth load can't let it through.
    if (adminViewRequested) return;

    // A busy server is told to the customer in its own words and asked again, slower each time, instead of
    // leaving them to refresh.
    retryWhileBusy(() => triggerGeneration(), {
      onBusy: (err) =>
        toast.error(getErrorMessage(err, "We are busy right now. Please try again in a minute."), {
          id: "start-generation-busy",
        }),
    }).catch((err) => {
      console.error("Failed to auto-trigger generation:", err);
      toast.error(
        "We couldn't start creating your preview. Please refresh the page to try again."
      );
    });
  }, [status, hasNoPreviewPages, isExpired, adminViewRequested, triggerGeneration]);

  const handleStartAgain = () => {
    if (snapshot?.comicId) {
      clearSession(snapshot.comicId);
      router.push(comicHref({ id: snapshot.comicId }));
    } else {
      router.push("/");
    }
  };

  const renderBody = () => {
    if (showPreloader) {
      return (
        <ComicPreloader
          childName={childNameFromStorage}
          onComplete={() => setShowPreloader(false)}
          facts={preloaderFacts}
        />
      );
    }

    if (!sessionIdIsValid) {
      return (
        <PreviewErrorState
          title="This link isn't valid"
          message="That preview link looks incomplete or damaged. Please start again from the comic page."
          actionLabel="Browse Comics"
          onAction={() => router.push("/")}
        />
      );
    }

    if (isLoading) {
      return (
        <div className="flex flex-col items-center justify-center p-12">
          <Loader2 className="w-12 h-12 text-[#3F3C95] animate-spin mb-4" />
          <p className="text-xl text-[#3F3C95] font-medium">Loading session...</p>
        </div>
      );
    }

    // Only a total absence of data is fatal. TanStack keeps `error` populated
    // after a failed *background* refetch while `data` stays perfectly valid, so
    // testing `error` here would throw away a working preview every time a poll
    // or a tab-focus refetch blipped. Transient trouble is surfaced as a banner
    // below instead.
    if (!snapshot) {
      return (
        <PreviewErrorState
          title="Oops!"
          message="We couldn't load your session. It may have expired."
          actionLabel="Start Again"
          onAction={handleStartAgain}
        />
      );
    }

    // Checked before anything else about the session, because everything downstream -
    // live updates, regeneration - depends on a socket that will now be refused (§1.2).
    // Not for the admin view: an admin looking into an order (a paid book that
    // failed and later aged past its window, say) needs to see its pages, and the
    // read-only view uses none of what expiry breaks.
    //
    // Automatic data deletion: the snapshot's flags tell the three deleted cases apart, and none of them can show
    // the viewer (its files are gone), the admin view included. Delivered or not is not in the snapshot: a paid
    // book's files are only deleted after delivery, except one paid after the deletion (`paidAfterDeletion`).
    // An unpaid deleted session is already `isExpired`. A flag from an older backend is undefined: false.
    const adminNote = adminView ? " Admin view: the customer sees this same message." : "";

    // A cancelled order has no book being made, whatever its session still reads. The admin view
    // keeps the pages.
    if (snapshot.cancellation && !adminView) {
      return (
        <PreviewErrorState
          title={ORDER_CANCELLED_TITLE}
          message={orderCancelledMessage(snapshot.cancellation.refund)}
          note={`Write to ${SUPPORT_EMAIL}.`}
          actionLabel="Start Again"
          onAction={handleStartAgain}
        />
      );
    }
    if (snapshot.paidAfterDeletion && (snapshot.photoDeleted || snapshot.filesDeleted)) {
      return (
        <PreviewErrorState
          title="We could not make your book"
          message="Your order is paid. We could not make the book because your photo was removed. Please contact us."
          note={`Write to ${SUPPORT_EMAIL}.${adminNote}`}
          actionLabel="Contact Us"
          onAction={() => {
            window.location.href = `mailto:${SUPPORT_EMAIL}`;
          }}
        />
      );
    }
    if (snapshot.filesDeleted && !isExpired) {
      return (
        <PreviewErrorState
          title="This book has been deleted"
          message="For your privacy we delete photos and books after delivery, as described in our Privacy Policy."
          note={
            <>
              Read our <PrivacyPolicyLink /> or write to{" "}
              <a href={`mailto:${SUPPORT_EMAIL}`} className="underline hover:text-[#914A8C]">
                {SUPPORT_EMAIL}
              </a>
              .{adminNote}
            </>
          }
          actionLabel="Browse Comics"
          onAction={() => router.push("/")}
        />
      );
    }

    if (isExpired && (!adminView || snapshot.photoDeleted || snapshot.filesDeleted)) {
      return (
        <PreviewErrorState
          title="This preview has expired"
          // ⚠️ "7 days" repeats the backend preview lifetime (SESSION_LIFETIME_DAYS in services/session.service.ts)
          // and config/dataDeletion.ts, and PHOTO_CONFIDENTIAL_TEXT (components/comic/PhotoGuidelines.tsx). Two repos, change both.
          message={
            snapshot.paidPreview
              ? "This preview is no longer kept. Please personalize your comic again. It only takes a moment."
              : "Previews are kept for 7 days. Please personalize your comic again. It only takes a moment."
          }
          note={
            <>
              Photos and previews are deleted after a few days, as described in our <PrivacyPolicyLink />.
              {adminNote}
            </>
          }
          actionLabel="Start Again"
          onAction={handleStartAgain}
        />
      );
    }

    // Nothing was ever flagged as a free preview page, so no image will ever arrive.
    if (hasNoPreviewPages) {
      return (
        <PreviewErrorState
          title="This comic isn't ready yet"
          message="We can't generate a preview for this comic right now. Please contact support or try a different story."
          actionLabel="Browse Comics"
          onAction={() => router.push("/")}
        />
      );
    }

    // AWAITING_PAYMENT and every sent-to-print status used to replace the
    // viewer with a message screen. Both now fall through to it: an unpaid
    // customer sees what they are paying for (and resumes checkout from the
    // pricing section), and a printed book stays viewable read-only.

    // A session-level FAILED that is not an expiry means every preview page
    // exhausted its retries. This used to replace the whole viewer with
    // "There was an issue with your payment" - wrong on both counts: it is not
    // a payment problem, and FAILED is in the backend's REGENERATABLE_STATUSES,
    // so blocking the viewer removed the one route out. Keep the viewer mounted
    // and say what actually happened.
    return (
      <>
        {adminView && (
          <div className="w-full max-w-2xl mx-auto mt-4 px-4">
            <div className="flex items-start gap-2 rounded-2xl bg-[#914A8C]/10 border border-[#914A8C]/30 px-4 py-3 text-sm text-[#5e2f5b]">
              <Eye size={16} className="shrink-0 mt-0.5" />
              <span>
                <strong>Admin view: read-only.</strong> This is the
                customer&apos;s book exactly as they see it (status:{" "}
                <span className="font-mono">{status}</span>). Regenerate,
                checkout and Send to Print are hidden. Browsing versions here
                changes nothing for the customer.
              </span>
            </div>
          </div>
        )}

        {status === "FAILED" && !isExpired && !adminView && (
          <div className="w-full max-w-2xl mx-auto mt-4 px-4">
            <div className="flex items-start gap-2 rounded-2xl bg-amber-50 border border-amber-200 px-4 py-3 text-sm text-amber-900">
              <AlertTriangle size={16} className="shrink-0 mt-0.5" />
              <span>
                Our AI server had trouble creating your pages. Hit{" "}
                <strong>Regenerate</strong> on any page that didn&apos;t come
                out. Your photo and details are still saved.
              </span>
            </div>
          </div>
        )}

        {/* Customer-facing: its button goes to the viewer's OWN orders. */}
        {isSentToPrint && !adminView && (
          <div className="w-full max-w-2xl mx-auto mt-4 px-4">
            <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3 rounded-2xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-sm text-emerald-900">
              <CheckCircle2 size={18} className="shrink-0 text-emerald-600" />
              <span className="flex-1">
                <strong>Your book has been sent to print.</strong> These are the
                pages we&apos;re printing.
              </span>
              <button
                onClick={() => router.push("/dashboard/orders")}
                className="shrink-0 font-bold text-emerald-800 underline underline-offset-2 hover:text-emerald-950 cursor-pointer"
              >
                View my order
              </button>
            </div>
          </div>
        )}

        {/* Data is still good - we just couldn't reach the server on the last
            refresh. Say so quietly rather than replacing the whole preview. Only after two
            failed refreshes in a row: one failed poll is not worth a notice. */}
        {connectionTrouble && (
          <div className="w-full max-w-2xl mx-auto mt-4 px-4">
            <div className="flex items-center justify-center gap-2 rounded-full bg-amber-50 border border-amber-200 px-4 py-2 text-sm text-amber-800">
              <Loader2 size={14} className="animate-spin" />
              Having trouble reaching the server. Retrying...
            </div>
          </div>
        )}
        <PreviewViewer
          snapshot={snapshot}
          status={status}
          pagesReady={pagesReady}
          totalPreviewPages={totalPreviewPages}
          onRegenerate={regeneratePage}
          isAwaitingPayment={isAwaitingPayment}
          isPaid={isPaid}
          isSentToPrint={isSentToPrint}
          paidPagesReady={paidPagesReady}
          totalPaidPages={totalPaidPages}
          adminView={adminView}
          // Feature 14: shown only when the backend says this book can be shared (not a sample or a gone book).
          headerAction={
            sessionId && !adminView && !isExpired ? (
              <SharePreviewControl sessionId={sessionId} />
            ) : undefined
          }
        />
      </>
    );
  };

  // Reviews to read while the preview is being made. Not once it is ready, and not on an error screen.
  const isWaiting =
    showPreloader ||
    (!adminViewRequested && !preloaderInterrupted && (status === "PHOTO_UPLOADED" || status === "GENERATING_PREVIEW"));

  return (
    // #F9E3C8, matching ComicPreloader. This wrapper was #F1E0CA while the
    // preloader inside it was #F9E3C8, which drew a visible seam across the
    // screen where the preloader's block ended and the page showed through.
    <div className="min-h-screen bg-[#F9E3C8] flex flex-col">
      {/* Header stays hidden on upward scroll here and only returns at the top,
          so it never slides in over the comic pages while browsing variants. */}
      <HomeHeaderSection showOnlyAtTop />
      {/* pt-[86px]: the header is fixed and 86px tall, so without it the first thing on the page (the
          progress bar, a notice, or an error or loading message) sat behind it. Same as the dashboard
          layout. Not while the preloader shows: it already leaves room for the header itself. */}
      <main className={`grow flex flex-col items-center justify-center ${showPreloader ? "" : "pt-[86px]"}`}>
        {renderBody()}
      </main>
      {isWaiting && <ParentReviews />}
      <Footer />
    </div>
  );
}
