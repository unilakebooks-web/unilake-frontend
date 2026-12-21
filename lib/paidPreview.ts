// Display rules for the preview credit: no React. The server decides what is charged.
import type { PreviewCredit } from "@/app/types/paidPreview";
import { PAYMENT_MINIMUM } from "@/components/checkout/couponOffers";

/** The paid preview is sold in India, in rupees. */
export const PAID_PREVIEW_COUNTRY = "IN";
export const PAID_PREVIEW_CURRENCY = "INR";

/**
 * A price with the preview credit taken off: the fee already paid, the extra
 * discount on top of it, and what is left to pay.
 */
export function applyPreviewCredit(
  price: string,
  credit: PreviewCredit,
  coverType: "HARDCOVER" | "SOFTCOVER"
) {
  const paise = (value: string) => Math.round(parseFloat(value) * 100);
  const list = paise(price);
  const adjustment = paise(
    coverType === "HARDCOVER" ? credit.hardcoverAdjustment : credit.softcoverAdjustment
  );
  const payable = Math.max(PAYMENT_MINIMUM * 100, list - adjustment);
  const advance = Math.min(paise(credit.fee), list - payable);
  return {
    advance: String(advance / 100),
    discount: String((list - payable - advance) / 100),
    payable: String(payable / 100),
  };
}

/** Places on the preview screen that the offer's buttons jump to. */
export const PAID_PREVIEW_CARD_ID = "paid-preview";
export const EXTRA_PAGES_ID = "extra-pages";

export function scrollToId(id: string) {
  document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
}

/** The wording of the move, which has no setting of its own. */
export const MOVE_PREVIEW_LINK = "Show the extra pages, already paid";

/**
 * The admin's live example: the placeholders filled as the server fills them for
 * customers (fillPlaceholders in the backend's utils/paidPreview.ts).
 */
export function fillPreviewText(
  text: string,
  values: {
    price: string;
    percent: string;
    softcoverOff: string;
    hardcoverOff: string;
    days: string;
  }
) {
  return text.replace(
    /\{(price|percent|softcoverOff|hardcoverOff|days)\}/g,
    (_, key: keyof typeof values) => values[key]
  );
}
