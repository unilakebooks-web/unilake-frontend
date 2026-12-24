// The Buy window cards: what is shown when the admin has saved nothing, and how a saved card is laid over it.
// No React, and no prices: those come from the price and preview settings.
import type { BuyOptionCard, BuyOptionKey } from "@/app/types/buyOption";

export const BUY_OPTION_KEYS: BuyOptionKey[] = ["PAID_PREVIEW", "SOFTCOVER", "HARDCOVER"];

/** The same limits as the server (validators/buyOption.schema.ts). */
export const BUY_OPTION_TITLE_MAX = 60;
export const BUY_OPTION_TEXT_MAX = 240;

/** The built-in wording. The paid preview's own heading and description (its settings) stand in for its title and text. */
export const BUY_OPTION_DEFAULTS: Record<BuyOptionKey, { title: string; text: string }> = {
  PAID_PREVIEW: { title: "Paid Preview", text: "See most of your book before you decide." },
  SOFTCOVER: { title: "Softcover", text: "Lightweight" },
  HARDCOVER: { title: "Hardcover", text: "Long Lasting" },
};

/** What the admin screen calls each card. */
export const BUY_OPTION_LABELS: Record<BuyOptionKey, string> = {
  PAID_PREVIEW: "Paid preview",
  SOFTCOVER: "Softcover",
  HARDCOVER: "Hardcover",
};

export interface ResolvedBuyOption {
  title: string;
  text: string;
  /** The admin's picture, or null for the built-in one. */
  imageUrl: string | null;
}

/** A saved part wins; a missing or blank part falls back to the built-in (or given) wording. */
export function resolveBuyOption(
  cards: BuyOptionCard[] | undefined,
  key: BuyOptionKey,
  fallback: { title: string; text: string } = BUY_OPTION_DEFAULTS[key]
): ResolvedBuyOption {
  const saved = cards?.find((card) => card.key === key);
  return {
    title: saved?.title?.trim() || fallback.title,
    text: saved?.text?.trim() || fallback.text,
    imageUrl: saved?.imageUrl || null,
  };
}
