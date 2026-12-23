"use client";

import { useState } from "react";

import { poppins, protestStrike } from "@/app/fonts";
import { cn } from "@/lib/utils";
import PaidPhotoChangeDialog from "./PaidPhotoChangeDialog";

interface ChangePhotoAfterPaymentCardProps {
  sessionId: string;
  /** Photo changes this paid book has used, and the most it may use. */
  used: number;
  max: number;
  /** Same two places as the Upload Another Photo card before payment. */
  variant: "floating" | "inline";
  /** The book is being made again: the old choices on screen no longer apply. */
  onChanged: () => void;
}

/**
 * Shown on a paid book whose pages are ready, until it is sent to print. A change makes the whole book again
 * from a new photo; the customer sees how many of the changes are left, and a plain note once they are used up.
 */
export default function ChangePhotoAfterPaymentCard({
  sessionId,
  used,
  max,
  variant,
  onChanged,
}: ChangePhotoAfterPaymentCardProps) {
  const [showDialog, setShowDialog] = useState(false);
  const left = Math.max(max - used, 0);
  const isFloating = variant === "floating";

  return (
    <div
      className={cn(
        "flex flex-col items-center text-center",
        isFloating
          ? "w-56 rounded-2xl bg-[#F8E7D2]/95 backdrop-blur-sm border border-[#3F3C95]/15 shadow-lg p-4"
          : "w-full px-4 py-6",
      )}
    >
      <h3
        className={cn(
          poppins.className,
          "font-semibold text-[#222] leading-snug",
          isFloating ? "text-[13px]" : "text-base sm:text-lg max-w-md",
        )}
      >
        {left > 0 ? (
          <>
            Want To Try A Different Photo?
            <br />
            {left} Of {max} Photo Changes Left.
          </>
        ) : (
          <>You Have Used All {max} Photo Changes For This Book.</>
        )}
      </h3>

      {left > 0 && (
        <>
          <p className={cn("mt-2 text-gray-600", isFloating ? "text-xs" : "text-sm max-w-md")}>
            Your whole book is made again from the new photo, free of charge. You can change it until you send the
            book to print.
          </p>
          <button
            type="button"
            onClick={() => setShowDialog(true)}
            className={cn(
              protestStrike.className,
              "rounded-full bg-[#FFD54A] text-[#3F3C95] uppercase tracking-wide transition-all cursor-pointer hover:brightness-105",
              "shadow-[4px_4px_0px_#3F3C95] active:translate-x-[2px] active:translate-y-[2px] active:shadow-[2px_2px_0px_#3F3C95]",
              isFloating ? "mt-3 px-4 py-2 text-[11px] leading-none" : "mt-4 px-7 py-2.5 text-sm",
            )}
          >
            Change Photo
          </button>
        </>
      )}

      <PaidPhotoChangeDialog
        sessionId={sessionId}
        open={showDialog}
        onOpenChange={setShowDialog}
        changesLeft={left}
        changesMax={max}
        onChanged={onChanged}
      />
    </div>
  );
}
