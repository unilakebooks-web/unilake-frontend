"use client";

import BuyButton from "./BuyButton";
import type { CoverFormat } from "@/hooks/useCheckoutFlow";
import type { PreviewCredit } from "@/app/types/paidPreview";
import type { BookPages } from "@/lib/pageLabel";

/**
 * Floats the Buy button at the bottom of the screen while the customer scrolls
 * through the preview pages.
 *
 * It renders the same BuyButton as the one below the last page, in its
 * `compact` size. This component only owns the floating - position, and
 * sliding in and out.
 *
 * PreviewViewer decides `visible`: shown while the button below the last page is still
 * below the screen, hidden once it (or anything after it) scrolls into view,
 * so the two are never on screen together.
 *
 * Fully controlled, fed from the same useCheckoutFlow state as the other
 * button, so a cover chosen from either one is the same choice.
 */
interface CheckoutBarProps {
  comicId: string;
  /** Slides the bar in/out. It stays mounted so the transition can run. */
  visible: boolean;
  failedPageNumbers: number[];
  bookPages: BookPages;
  selectedFormat: CoverFormat | null;
  onSelectFormat: (format: CoverFormat) => void;
  isUpdating: boolean;
  isCheckoutDisabled: boolean;
  onCheckout: () => void;
  /** Resuming an unpaid checkout - see PricingSection. */
  locked?: boolean;
  previewCredit?: PreviewCredit | null;
  /** The login window is open - see BuyButton. */
  loginOpen?: boolean;
  /** The paid preview, when there is one: a second line under the button. */
  offer?: React.ComponentProps<typeof BuyButton>["offer"];
}

export default function CheckoutBar({ visible, ...pricingProps }: CheckoutBarProps) {
  return (
    <div
      // Fixed, not sticky: it has to float over the pages from anywhere in the
      // scroll. translate + opacity rather than mount/unmount so it slides
      // instead of popping.
      //
      // Bottom padding leaves room for the button's drop shadow, which would
      // otherwise be cut off by the screen edge.
      //
      // `inert` while hidden takes the off-screen buttons out of the tab order
      // and away from screen readers, which translate alone would not.
      className={`fixed inset-x-0 bottom-0 z-40 px-3 pb-3 transition-all duration-300 ${
        visible ? "translate-y-0 opacity-100" : "translate-y-full opacity-0 pointer-events-none"
      }`}
      inert={!visible}
    >
      <div className="mx-auto w-full max-w-[420px]">
        <BuyButton {...pricingProps} compact />
        {pricingProps.offer && (
          <button
            type="button"
            onClick={pricingProps.offer.onSelect}
            className="mx-auto mt-2 block rounded-full border border-[#914BBC] bg-white px-4 py-1 text-xs font-bold text-[#3F3C95] underline underline-offset-2 shadow-sm"
          >
            {pricingProps.offer.label}
          </button>
        )}
      </div>
    </div>
  );
}
