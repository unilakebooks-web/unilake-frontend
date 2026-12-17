const CURRENCY_SYMBOLS: Record<string, string> = {
  INR: "₹",
  USD: "$",
  EUR: "€",
  GBP: "£",
  AUD: "A$",
  CAD: "C$",
};

/** The symbol for a currency code, or the code itself when there is none. */
export function currencySymbolFor(code: string): string {
  return CURRENCY_SYMBOLS[code] || code;
}
