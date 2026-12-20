"use client";

import { useCoverPricing } from "@/hooks/useCoverPricing";
import { frutiger, poppins } from "@/app/fonts";
import Image from "next/image";
import softcoverPicture from "@/public/assets/home_page/new_softcover.png";
import hardcoverPicture from "@/public/assets/home_page/hardcover.jpeg";

import { Check, Loader2 } from "lucide-react";
import { formatPrice, resolveMrp } from "@/lib/utils";
import type { CoverFormat } from "@/hooks/useCheckoutFlow";
import type { PreviewCredit } from "@/app/types/paidPreview";
import { applyPreviewCredit, PAID_PREVIEW_CURRENCY } from "@/lib/paidPreview";

/**
 * The cover-format selector and checkout call to action. Shown in the panel that
 * BuyButton opens, on the preview page.
 *
 * Presentational and fully controlled: selection, in-flight state and the
 * login modal live once in useCheckoutFlow, shared by both Buy buttons, so they
 * always agree about what the customer picked.
 */
/**
 * The close-up shown in each option's picture box: the book's corner, where
 * the spine (hardcover) or the thin page edge (softcover) is visible - the
 * detail that tells the two apart at a glance.
 *
 * Both are purpose-shot close-ups at 2:1, the same shape as the picture box
 * (`aspect-[2/1]` below), so each image is shown whole - nothing cropped and
 * no empty bands.
 *
 * ⚠️ new_softcover.png is actually a JPEG despite its extension. Browsers and
 * the Next.js image optimizer detect the real format from the file, so it
 * works as-is; just don't rely on the extension if processing it elsewhere.
 *
 * Imported rather than given as paths, so the build embeds a tiny blurred copy
 * of each that shows at once: on a slow phone connection, while the comic pages
 * download, the real pictures can take a while and the boxes used to sit empty.
 */
const COVER_OPTIONS = {
  SOFTCOVER: {
    name: "Softcover",
    tagline: "Lightweight",
    src: softcoverPicture, // 615x307
  },
  HARDCOVER: {
    name: "Hardcover",
    tagline: "Long Lasting",
    src: hardcoverPicture, // 750x375
  },
} as const;

/**
 * Every size in the section. The cards stack below md.
 *
 * Complete class strings, never assembled from pieces: Tailwind only generates
 * classes it can find written out in full in the source.
 */
const SIZES = {
  full: {
    container:
      "max-w-[640px] py-6 px-5 rounded-[28px] border-[4px] shadow-[12px_12px_0px_#403A8B] mt-8 mb-12",
    heading: "text-xl md:text-[28px] leading-tight mb-1",
    row: "flex-col md:flex-row gap-3 md:gap-4 mb-5 mt-4",
    card: "gap-3 px-3 py-2.5 rounded-[18px] max-w-[280px]",
    cardSelected: "border-[4px]",
    badge: "-top-2.5 -right-2.5 w-6 h-6",
    badgeIcon: 14,
    tagline: "text-[11px] whitespace-nowrap mb-1",
    picture: "w-[104px] rounded-lg",
    right: "gap-1.5",
    name: "text-lg tracking-wide",
    mrp: "text-sm mb-1",
    price: "text-2xl",
    choose: "text-xs",
    warning: "mb-4 px-4 py-2.5 text-xs",
    button:
      "px-5 py-2.5 text-base max-w-[260px] shadow-[0px_4px_0px_#BF8902,0px_10px_20px_rgba(62,65,155,0.5)] active:translate-y-[4px]",
    spinner: 20,
  },
} as const;

interface PricingSectionProps {
  comicId: string;
  /**
   * Preview pages that exhausted every retry and have no finished variant.
   * Non-empty blocks checkout: a customer must not be able to pay for a book
   * with a page that does not exist, and the fix is free - regenerate it.
   */
  failedPageNumbers: number[];
  selectedFormat: CoverFormat | null;
  onSelectFormat: (format: CoverFormat) => void;
  /** Drives the spinner. Shared, so every block reflects one submission. */
  isUpdating: boolean;
  isCheckoutDisabled: boolean;
  onCheckout: () => void;
  /**
   * Resuming an unpaid checkout (session at AWAITING_PAYMENT). The cover can
   * still be changed, and the button resumes payment.
   */
  locked?: boolean;
  /** A preview fee already paid, taken off whichever cover is bought. */
  previewCredit?: PreviewCredit | null;
}

export default function PricingSection({
  comicId,
  failedPageNumbers,
  selectedFormat,
  onSelectFormat,
  isUpdating,
  isCheckoutDisabled,
  onCheckout,
  locked = false,
  previewCredit,
}: PricingSectionProps) {
  const { isLoaded, softcoverRule, hardcoverRule, currencyCode } =
    useCoverPricing(comicId);

  if (!isLoaded) return null;

  const s = SIZES.full;
  const credit = currencyCode === PAID_PREVIEW_CURRENCY ? previewCredit : null;

  /**
   * Price block for one cover option: struck-through MRP above the price.
   * "N/A" when the comic isn't priced for the selected country; the MRP line
   * is dropped when there is no real discount to show.
   */
  const renderPrice = (rule: typeof softcoverRule, format: CoverFormat) => {
    if (!rule) return <span className={`${s.price} font-bold`}>N/A</span>;

    const { price, mrp, showMrp } = resolveMrp(rule);

    return (
      <div className="flex flex-col items-center">
        {showMrp && (
          <span className={`${s.mrp} text-gray-500 line-through leading-none whitespace-nowrap`}>
            {formatPrice(String(mrp), currencyCode)}
          </span>
        )}
        <span className={`${s.price} font-bold leading-none whitespace-nowrap`}>
          {formatPrice(String(price), currencyCode)}
        </span>
        {credit && (
          <span className={`${s.choose} mt-1 font-bold text-green-700 whitespace-nowrap`}>
            You pay {formatPrice(applyPreviewCredit(String(price), credit, format).payable, currencyCode)}
          </span>
        )}
      </div>
    );
  };

  /**
   * One selectable cover option. Tagline + close-up on the left, name + price
   * on the right. A real <button> so it is reachable and selectable from the
   * keyboard; `aria-pressed` tells screen readers which one is chosen.
   *
   * The selected card is marked three ways: the purple border, a light purple
   * tint and a ✓ badge on its corner. The border alone did not read as a
   * selection - it is the same #914BBC as the section's own outline, so the
   * chosen card blended into its frame.
   */
  const renderOption = (format: CoverFormat, rule: typeof softcoverRule) => {
    const option = COVER_OPTIONS[format];
    const isSelected = selectedFormat === format;
    const isDisabled = !rule;

    return (
      <button
        type="button"
        onClick={() => !isDisabled && onSelectFormat(format)}
        disabled={isDisabled}
        aria-pressed={isSelected}
        className={`${s.card} relative grid grid-cols-[auto_1fr] items-center w-full text-black transition-all ${
          isDisabled
            ? "opacity-50 cursor-not-allowed border border-gray-200"
            : isSelected
              ? `${s.cardSelected} border-[#914BBC] bg-[#914BBC]/10 scale-[1.02] cursor-pointer`
              : "border border-black bg-white hover:border-gray-500 cursor-pointer"
        }`}
      >
        {isSelected && !isDisabled && (
          <span
            aria-hidden="true"
            className={`${s.badge} absolute z-10 flex items-center justify-center rounded-full bg-[#914BBC] text-white ring-2 ring-white`}
          >
            <Check size={s.badgeIcon} strokeWidth={3} />
          </span>
        )}

        {/* Left: tagline over the close-up picture. */}
        <div className="flex flex-col items-center">
          <span className={`${s.tagline} leading-tight`}>{option.tagline}</span>
          <div className={`${s.picture} relative aspect-[2/1] border border-black/70 overflow-hidden bg-white`}>
            <Image
              src={option.src}
              alt={`${option.name} book`}
              fill
              // The box is 104px wide at most; this lets the optimizer serve a
              // sharp 2x copy.
              sizes="104px"
              // Blurred copy until the picture arrives, so the box is never blank;
              // eager so the request is not held back by the lazy-loading check.
              placeholder="blur"
              loading="eager"
              className="object-cover"
            />
          </div>
        </div>

        {/* Right: name over price. */}
        <div className={`${s.right} flex flex-col items-center min-w-0`}>
          <span className={`${s.name} font-bold leading-none`}>{option.name}</span>
          {renderPrice(rule, format)}
        </div>
      </button>
    );
  };

  // Still needed locally for the warning banner below. The checkout guard that
  // used the same value now lives in useCheckoutFlow, which computes it from
  // the same prop.
  //
  // Never shown when locked: it tells the customer to regenerate, which the
  // backend refuses at AWAITING_PAYMENT.
  const hasFailedPages = !locked && failedPageNumbers.length > 0;

  return (
    // max-w-[640px] fits two ~280px option cards plus "Choose" in one row from
    // md up; below md the cards stack.
    //
    // Frutiger is set ONCE here and inherited by everything inside - heading,
    // cards, prices and warning. Only its two real weights are used:
    // font-bold for the heading, cover names, prices and "Choose"; regular for
    // taglines, MRP and helper text (see app/fonts.ts). The button is the one
    // exception and sets Poppins itself.
    <div className={`${frutiger.className} ${s.container} w-full mx-auto flex flex-col items-center bg-[#FFFFFF] border-[#914BBC] relative`}>
      <h2 className={`${s.heading} text-center text-black font-bold`}>
        {locked
          ? "Complete Your Payment to Unlock the Full Story"
          : "Complete Your Order to Unlock the Full Story"}
      </h2>

      {locked && (
        <p className={`${s.choose} mt-1 text-center text-gray-500`}>
          You can still change the cover before paying
        </p>
      )}

      <div className={`${s.row} flex items-center justify-center w-full`}>
        {renderOption("SOFTCOVER", softcoverRule)}

        <span className={`${s.choose} font-bold text-black whitespace-nowrap`}>Choose</span>

        {renderOption("HARDCOVER", hardcoverRule)}
      </div>

      {credit && (
        <p className={`${s.warning} w-full max-w-[400px] rounded-2xl border border-emerald-200 bg-emerald-50 text-center text-emerald-900`}>
          Your preview fee of {formatPrice(credit.fee, currencyCode)} counts towards this book:{" "}
          {formatPrice(credit.softcoverAdjustment, currencyCode)} off softcover,{" "}
          {formatPrice(credit.hardcoverAdjustment, currencyCode)} off hardcover.
        </p>
      )}

      {hasFailedPages && (
        <div
          className={`${s.warning} w-full max-w-[400px] rounded-2xl border border-amber-300 bg-amber-50 text-center text-amber-900`}
        >
          <span className="font-bold">
            {failedPageNumbers.length === 1
              ? `Page ${failedPageNumbers[0]} couldn't be created.`
              : `Pages ${failedPageNumbers.join(", ")} couldn't be created.`}
          </span>{" "}
          Scroll up and hit Regenerate on {failedPageNumbers.length === 1 ? "it" : "them"} before checking out.
        </div>
      )}

      <button
        onClick={onCheckout}
        disabled={isCheckoutDisabled}
        // Solid #3E419B rather than the old two-stop gradient: a single
        // specified colour cannot be expressed as a gradient without inventing
        // a second shade. Hover uses brightness rather than a hand-picked hex
        // for the same reason - and matches how the personalize form's button
        // handles its hover. Bottom edge and drop shadow are #BF8902 and a
        // tint of the new blue, so nothing purple or yellow is left behind.
        // Narrower button AND larger text pull against each other, so the
        // horizontal padding drops from px-6 to px-5 to buy back the room.
        // whitespace-nowrap is the safety net: at 20 uppercase characters this
        // is close enough to the limit that a narrow viewport could otherwise
        // break "CONTINUE TO CHECKOUT" across two lines, which looks broken in
        // a pill. Narrow this further and the text size has to come back down.
        // Poppins ExtraBold, not Frutiger: the heavy rounded call to action is
        // set on the button itself so it overrides the container's Frutiger.
        className={`${poppins.className} ${s.button} bg-[#3E419B] hover:brightness-110 text-white rounded-full font-extrabold uppercase tracking-wide whitespace-nowrap transition-all w-full border-2 border-[#1e1c4a] active:shadow-[0px_0px_0px_#BF8902,0px_4px_10px_rgba(62,65,155,0.5)] flex items-center justify-center gap-2 disabled:opacity-70 disabled:cursor-not-allowed`}
      >
        {isUpdating ? (
          <>
            <Loader2 className="animate-spin" size={s.spinner} />
            Updating...
          </>
        ) : locked ? (
          "COMPLETE PAYMENT"
        ) : (
          "CONTINUE TO CHECKOUT"
        )}
      </button>

      {/* No LoginModal here. Both Buy buttons open this section, and one modal
          per copy would mount two dialogs for a single login. PreviewViewer renders exactly one, driven by the shared
          useCheckoutFlow state. */}
    </div>
  );
}
