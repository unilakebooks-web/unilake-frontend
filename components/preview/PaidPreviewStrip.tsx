"use client";

import { poppins } from "@/app/fonts";
import { usePaidPreviewOffer } from "@/hooks/usePaidPreview";
import { EXTRA_PAGES_ID, PAID_PREVIEW_CARD_ID, scrollToId } from "@/lib/paidPreview";
import type { SessionSnapshot } from "@/app/types/session";

const STRIP_BUTTON_CLASS = `${poppins.className} shrink-0 rounded-full border-2 border-[#1e1c4a] bg-[#FFD54A] px-4 py-1.5 text-sm font-extrabold text-[#3F3C95] hover:brightness-105`;

export function StripBox({
  text,
  action,
  onClick,
}: {
  text: string;
  action: string;
  onClick?: () => void;
}) {
  return (
    <div className="mx-auto mt-3 flex w-full max-w-[640px] flex-col items-center gap-2 rounded-2xl border-2 border-[#914BBC] bg-white px-4 py-3 sm:flex-row sm:justify-between sm:gap-4">
      <p role="status" className="text-sm font-semibold text-[#1e1c4a] sm:text-left break-words">
        {text}
      </p>
      <button
        type="button"
        onClick={onClick}
        className={STRIP_BUTTON_CLASS}
      >
        {action}
      </button>
    </div>
  );
}

/**
 * The short line under the heading of the preview page: the offer, or what became
 * of a fee already paid. Draws nothing when there is neither.
 */
export default function PaidPreviewStrip({ snapshot }: { snapshot: SessionSnapshot }) {
  const { settings, offered, move } = usePaidPreviewOffer(snapshot);
  const toCard = () => scrollToId(PAID_PREVIEW_CARD_ID);

  if (offered && settings) {
    // A phone shows the button alone: with the line beside it, the top of the page pushed the first page too far down.
    return (
      <>
        <div className="mt-3 flex justify-center md:hidden">
          <button type="button" onClick={toCard} className={STRIP_BUTTON_CLASS}>
            {settings.buttonLabel}
          </button>
        </div>
        <div className="hidden md:block">
          <StripBox text={settings.heading} action={settings.buttonLabel} onClick={toCard} />
        </div>
      </>
    );
  }
  if (move) {
    return (
      <StripBox
        text="You already paid to see more of this story. No new fee for this photo."
        action="Show me"
        onClick={toCard}
      />
    );
  }

  const extraPages = snapshot.pages.filter((p) => p.isPaidPreview && !p.isPreviewPage);
  if (snapshot.paidPreview?.status !== "PAID" || extraPages.length === 0) return null;
  const waiting = extraPages.filter((p) => !p.variants.some((v) => v.status === "SD_READY"));
  const failed = waiting.some((p) => p.variants.some((v) => v.status === "FAILED"));
  return (
    <StripBox
      text={
        waiting.length === 0
          ? "Your extra pages are ready."
          : failed
            ? "Some of your extra pages did not come out."
            : "Your extra pages are being made."
      }
      action="See them"
      onClick={() => scrollToId(EXTRA_PAGES_ID)}
    />
  );
}
