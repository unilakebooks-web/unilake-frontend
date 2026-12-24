"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Loader2 } from "lucide-react";
import { confirmNewsletter, fetchNewsletterConfirmInfo } from "@/app/actions/email";
import { Button } from "@/components/ui/button";
import { getErrorMessage } from "@/lib/utils";
import { RetryButton } from "@/components/shared/RetryButton";

const GENERIC_ERROR = "Something went wrong. Please try again.";

type View =
  | { step: "loading" }
  | { step: "ask" }
  | { step: "already" }
  | { step: "done" }
  | { step: "expired" }
  | { step: "error"; message: string };

/**
 * Opening the link only shows a button; the button's POST confirms the signup, so a mail scanner that
 * opens every link in an email cannot subscribe anyone.
 */
export default function NewsletterConfirmView({ token }: { token: string }) {
  const [view, setView] = useState<View>(
    token ? { step: "loading" } : { step: "expired" },
  );
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    fetchNewsletterConfirmInfo(token)
      .then((info) => {
        if (!cancelled)
          setView(
            info.state === "READY"
              ? { step: "ask" }
              : info.state === "ALREADY_CONFIRMED"
                ? { step: "already" }
                : { step: "expired" },
          );
      })
      .catch((err) => {
        if (!cancelled)
          setView({
            step: "error",
            message: getErrorMessage(err, GENERIC_ERROR),
          });
      });
    return () => {
      cancelled = true;
    };
  }, [token]);

  const confirm = async () => {
    setBusy(true);
    try {
      await confirmNewsletter(token);
      setView({ step: "done" });
    } catch (err) {
      const code = (err as { code?: string } | null)?.code;
      setView(
        code === "NOT_FOUND"
          ? { step: "expired" }
          : { step: "error", message: getErrorMessage(err, GENERIC_ERROR) },
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="min-h-screen bg-[#FFF8EE] flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-md bg-white rounded-3xl border border-[#914A8C]/15 shadow-sm p-6 sm:p-8 text-center">
        {view.step === "loading" ? (
          <div role="status">
            <Loader2 className="w-6 h-6 animate-spin mx-auto text-[#914A8C]" />
            <span className="sr-only">Loading</span>
          </div>
        ) : view.step === "ask" ? (
          <>
            <h1 className="text-xl font-bold text-neutral-900">
              Confirm your subscription
            </h1>
            <p className="text-sm text-neutral-600 mt-3">
              Confirm and we will send you occasional emails from Unilake about
              new books, offers and news. You can unsubscribe at any time from
              the link at the bottom of every email. Your order emails are not
              affected either way.
            </p>
            <Button
              onClick={confirm}
              disabled={busy}
              className="mt-6 w-full h-11 rounded-xl bg-[#914A8C] hover:bg-[#7d3f79] text-white font-semibold"
            >
              Yes, subscribe me
            </Button>
          </>
        ) : view.step === "already" ? (
          <>
            <h1 className="text-xl font-bold text-neutral-900">
              You are already signed up
            </h1>
            <p className="text-sm text-neutral-600 mt-3">
              This address is already on our list. There is nothing more to
              do.
            </p>
          </>
        ) : view.step === "done" ? (
          <>
            <h1 className="text-xl font-bold text-neutral-900">
              You are subscribed
            </h1>
            <p className="text-sm text-neutral-600 mt-3">
              Thank you. Our next email will be on its way to you soon.
            </p>
          </>
        ) : view.step === "expired" ? (
          <>
            <h1 className="text-xl font-bold text-neutral-900">
              This link has expired or is not valid
            </h1>
            <p className="text-sm text-neutral-600 mt-3">
              Confirmation links work for 7 days and only once. You can sign up
              again and we will send a fresh link.
            </p>
            <Link
              href="/#newsletter"
              className="inline-flex items-center justify-center mt-5 h-11 px-6 rounded-xl bg-[#914A8C] hover:bg-[#7d3f79] text-white text-sm font-semibold"
            >
              Sign up again
            </Link>
          </>
        ) : (
          <>
            <h1 className="text-xl font-bold text-neutral-900">
              Something went wrong
            </h1>
            <p className="text-sm text-red-600 mt-3">{view.message}</p>
            <RetryButton
              ui
              variant="outline"
              onRetry={() => window.location.reload()}
              className="mt-4 rounded-xl"
            >
              Try again
            </RetryButton>
          </>
        )}
        <Link
          href="/"
          className="block mt-6 text-xs text-neutral-500 underline"
        >
          Back to Unilake
        </Link>
      </div>
    </main>
  );
}
