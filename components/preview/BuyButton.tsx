"use client";

import { useState } from "react";
import { useCoverPricing } from "@/hooks/useCoverPricing";
import { useCountryStore } from "@/stores/useCountryStore";
import { poppins } from "@/app/fonts";
import { formatPrice, resolveMrp } from "@/lib/utils";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import PricingSection from "./PricingSection";
import { applyPreviewCredit, PAID_PREVIEW_CURRENCY } from "@/lib/paidPreview";

/**
 * The one Buy button that stands in for the cover choice on the preview page.
 * Tapping it opens the same PricingSection (both covers, prices, the failed
 * pages warning and the checkout button) in a panel, so nothing about the
 * choice or the checkout changes - it only stops crowding the pages.
 *
 * Used twice, like PricingSection was: full size below the last page, and
 * `compact` inside the floating CheckoutBar. Both are fed the same props.
 */
type PricingSectionProps = React.ComponentProps<typeof PricingSection>;

interface BuyButtonProps extends PricingSectionProps {
  compact?: boolean;
  /**
   * The login window is open. The panel steps aside while it is, so two
   * windows are never stacked, and comes back if the customer closes the login.
   */
  loginOpen?: boolean;
  /** The paid preview, when there is one to mention in the cover window. */
  offer?: { label: string; onSelect: () => void } | null;
}

export default function BuyButton({
  compact = false,
  loginOpen = false,
  offer,
  ...pricingProps
}: BuyButtonProps) {
  const [open, setOpen] = useState(false);
  const { isLoaded, softcoverRule, hardcoverRule, currencyCode } = useCoverPricing(pricingProps.comicId);

  // The country list may still be on its way for a first-time visitor: until
  // then nothing is known about prices, so no "not available" message.
  const countryKnown = useCountryStore((state) => state.selectedCountry !== null);

  if (!isLoaded) return null;

  // "From" the lowest price among the covers this country has a price for, after any preview credit.
  const credit = currencyCode === PAID_PREVIEW_CURRENCY ? pricingProps.previewCredit : null;
  const prices = [softcoverRule, hardcoverRule]
    .filter((rule): rule is NonNullable<typeof rule> => !!rule)
    .map((rule) => {
      const price = resolveMrp(rule).price;
      return credit ? Number(applyPreviewCredit(String(price), credit, rule.coverType).payable) : price;
    })
    .filter((price) => !Number.isNaN(price));
  const lowest = prices.length ? Math.min(...prices) : null;
  const canBuy = pricingProps.locked || lowest !== null;

  const label = pricingProps.locked
    ? "Complete payment"
    : !countryKnown
      ? "Buy this book"
      : lowest === null
        ? "Not available in your country"
        : `Buy this book, from ${formatPrice(String(lowest), currencyCode)}`;

  return (
    <div className={compact ? "w-full" : "w-full px-5 mt-8 mb-12"}>
      <button
        type="button"
        onClick={() => setOpen(true)}
        disabled={!canBuy}
        aria-haspopup="dialog"
        className={`${poppins.className} ${
          compact ? "py-2.5 text-sm" : "py-3 text-base"
        } max-w-[420px] mx-auto flex w-full items-center justify-center rounded-full border-2 border-[#1e1c4a] bg-[#3E419B] px-5 font-extrabold uppercase tracking-wide text-white shadow-[0px_4px_0px_#BF8902,0px_10px_20px_rgba(62,65,155,0.5)] transition-all hover:brightness-110 active:translate-y-[4px] active:shadow-[0px_0px_0px_#BF8902,0px_4px_10px_rgba(62,65,155,0.5)] disabled:cursor-not-allowed disabled:opacity-70`}
      >
        {label}
      </button>

      <Dialog open={open && !loginOpen} onOpenChange={setOpen}>
        <DialogContent className="max-h-[90vh] max-w-[calc(100%-1rem)] overflow-y-auto bg-transparent p-2 shadow-none ring-0 sm:max-w-[656px] [&_h2]:px-6 [&>div]:mb-0! [&>div]:mt-0! [&>div]:shadow-none! [&>[data-slot=dialog-close]]:top-5 [&>[data-slot=dialog-close]]:right-5">
          <DialogTitle className="sr-only">Choose your cover</DialogTitle>
          <PricingSection {...pricingProps} />
          {offer && (
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                // After the window has closed and given the page its scroll back.
                setTimeout(offer.onSelect, 300);
              }}
              className={`${poppins.className} mx-auto mt-2 block rounded-full border-2 border-[#914BBC] bg-white px-5 py-2 text-sm font-bold text-[#3F3C95] underline underline-offset-2`}
            >
              {offer.label}
            </button>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
