// The three cards of the Buy window. Only what the admin saved comes from the server; the rest is the built-in card.

export type BuyOptionKey = "PAID_PREVIEW" | "SOFTCOVER" | "HARDCOVER";

/** One saved card. Every field may be null: that part shows the built-in picture or wording. */
export interface BuyOptionCard {
  key: BuyOptionKey;
  title: string | null;
  text: string | null;
  imageUrl: string | null;
}

export interface BuyOptionUploadUrlResponse {
  uploadUrl: string;
  key: string;
}

/** Omitted = unchanged; null = back to the built-in picture or wording. */
export interface UpdateBuyOptionPayload {
  title?: string | null;
  text?: string | null;
  imageKey?: string | null;
}
