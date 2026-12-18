"use client";

import { useState } from "react";
import { Share2 } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import ShareButton, { PILL_CLASSES } from "@/components/share/ShareButton";
import { shareUrl } from "@/components/share/shareUrl";
import { attachUser } from "@/app/actions/session";
import LoginModal from "@/components/checkout/LoginModal";
import { getSessionBySessionId } from "@/app/lib/session-storage";
import { useCreateShare, useShareState, useStopSharing, useUpdateShareName } from "@/hooks/useShare";

interface SharePreviewControlProps {
  sessionId: string;
}

/**
 * "Share my child's book" on the preview page (feature 14): a button that opens a small dialog. The link is made
 * only when the customer presses "Create link", and it is a view-only page that is different from this private
 * page. Only the account the book belongs to can manage the link, so others are asked to sign in. A book with no
 * account yet is saved to one here only in the browser that made it, never for someone who was sent the link. Hidden when the backend says sharing is not available (a sample, or a book that is gone) or cannot be
 * reached: the button simply does not appear, and nothing else on the page changes.
 */
export default function SharePreviewControl({ sessionId }: SharePreviewControlProps) {
  const [open, setOpen] = useState(false);
  const [showName, setShowName] = useState(false);
  const [showLogin, setShowLogin] = useState(false);
  const [claiming, setClaiming] = useState(false);
  const state = useShareState(sessionId);
  const create = useCreateShare(sessionId);
  const stop = useStopSharing(sessionId);
  const rename = useUpdateShareName(sessionId);

  if (!state.data?.available) return null;

  const active = state.data.active && !!state.data.token;
  const busy = claiming || create.isPending || stop.isPending || rename.isPending;
  const access = state.data.access;
  const askOtherAccount = () =>
    toast.error("This book belongs to a different account. Sign in with that account to share it.");
  // A book that expired, was deleted or whose link was stopped elsewhere answers NOT_FOUND: say so, and the state
  // that is re-read afterwards hides the button or shows the real link.
  const fail = (error?: unknown) => {
    const code = (error as { code?: string } | null)?.code;
    // The login lapsed, or the book belongs to another account.
    if (code === "UNAUTHORIZED" || code === "FORBIDDEN") {
      setOpen(false);
      if (code === "UNAUTHORIZED") setShowLogin(true);
      else askOtherAccount();
      return;
    }
    toast.error(
      code === "NOT_FOUND"
        ? "Sharing is no longer available for this book."
        : "Could not update sharing. Please try again."
    );
  };

  const handleOpenChange = (next: boolean) => {
    if (next && access === "signIn") return setShowLogin(true);
    if (next && access === "otherAccount") return void askOtherAccount();
    // Creating a link saves an unclaimed book to the account, so only the browser that made the book may do it.
    if (next && access === "claim" && !getSessionBySessionId(sessionId)) {
      return void toast.error(
        "Only the person who made this book can share it. If that is you, open it on the device you made it on."
      );
    }
    setOpen(next);
    if (next) {
      // Another tab may have created, changed or stopped the link: always start from the live state.
      void state.refetch().then((result) => setShowName(result.data?.active ? result.data.showName : false));
    }
  };

  const handleCreate = async () => {
    if (access === "claim") {
      // A book made before signing in is saved to this account first, as checkout does.
      setClaiming(true);
      try {
        await attachUser(sessionId);
      } catch (error) {
        // CONFLICT: another account took the book in the meantime.
        if ((error as { code?: string } | null)?.code !== "CONFLICT") return fail(error);
        setOpen(false);
        void state.refetch();
        return askOtherAccount();
      } finally {
        setClaiming(false);
      }
    }
    // While unclaimed the saved name setting is hidden from us: send it only if ticked, so an old link keeps its own.
    create.mutate(access === "claim" ? showName || undefined : showName, {
      onSuccess: (share) => setShowName(share.showName),
      onError: fail,
    });
  };
  const handleToggleName = (value: boolean) => {
    setShowName(value);
    if (!active) return;
    // Changes only the name of a live link: if it was stopped in another tab the backend refuses and nothing is revived.
    rename.mutate(value, {
      onError: (error) => {
        setShowName(!value);
        fail(error);
      },
    });
  };
  const handleStop = () => stop.mutate(undefined, { onError: fail });

  return (
    <>
      <div className="mt-4 flex justify-center">
        <button type="button" onClick={() => handleOpenChange(true)} className={`${PILL_CLASSES} cursor-pointer`}>
          <Share2 size={16} aria-hidden="true" />
          Share my child&apos;s book
        </button>
      </div>

      <Dialog open={open} onOpenChange={handleOpenChange}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Share your child&apos;s book</DialogTitle>
            <DialogDescription>
              Friends and family can look at the pages, but they cannot change anything or see your order,
              payment or address details. The link is different from your own private link.
            </DialogDescription>
          </DialogHeader>

          <p className="text-sm text-gray-600">
            Anyone with the link can see the pages, including your child&apos;s face. A link to a preview stops
            working when the preview expires; after you pay, it shows the whole book until the book&apos;s files
            are deleted.
          </p>

          <label className="flex items-start gap-3 text-sm text-gray-800 cursor-pointer">
            <input
              type="checkbox"
              checked={showName}
              disabled={busy}
              onChange={(e) => handleToggleName(e.target.checked)}
              className="mt-1 size-4 accent-[#3F3C95]"
            />
            <span>
              Show my child&apos;s first name in the page title, on the page and in the link preview. The pictures
              can still show the name and your child&apos;s face.
            </span>
          </label>

          {active ? (
            <div className="flex flex-col gap-3">
              <input
                readOnly
                value={shareUrl(`/share/${state.data.token}`)}
                aria-label="Your sharing link"
                onFocus={(e) => e.currentTarget.select()}
                className="w-full rounded-md border border-[#3F3C95]/30 bg-white px-3 py-2 text-xs text-[#3F3C95]"
              />
              <div className="flex flex-wrap items-center gap-3">
                <ShareButton
                  path={`/share/${state.data.token}`}
                  title="A personalised book from Unilake Kids"
                  variant="pill"
                />
                <Button
                  type="button"
                  variant="link"
                  onClick={handleStop}
                  disabled={busy}
                  className="px-0 font-semibold text-red-700 underline"
                >
                  Stop sharing
                </Button>
              </div>
            </div>
          ) : (
            <Button
              type="button"
              onClick={handleCreate}
              disabled={busy}
              className="justify-self-start h-10 rounded-full bg-[#3F3C95] px-6 font-bold text-white hover:bg-[#2B2882]"
            >
              {create.isPending ? "Creating link..." : "Create link"}
            </Button>
          )}
        </DialogContent>
      </Dialog>

      {/* Signing in comes back to this page. */}
      <LoginModal
        isOpen={showLogin}
        onOpenChange={setShowLogin}
        title="Sign in to share"
        description="You need to be signed in to share your child's book"
      />
    </>
  );
}
