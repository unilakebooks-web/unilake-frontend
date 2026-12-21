import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"
import { currencySymbolFor } from "@/lib/currencySymbol"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

/**
 * Reads `.message` off a rejected value.
 *
 * Worth a helper because errors from the API are NOT Error instances: the
 * axios interceptor in app/lib/axios.ts rejects with a plain
 * `{ code, message }` object, so `err instanceof Error` is false and
 * `err.message` is only reachable by widening the type.
 */
export function getErrorMessage(error: unknown, fallback: string): string {
  if (error && typeof error === "object" && "message" in error) {
    const message = (error as { message?: unknown }).message;
    if (typeof message === "string" && message.length > 0) return message;
  }
  return fallback;
}

/**
 * Reads the API's error `code` (e.g. "NOT_FOUND", "CONFLICT") off a rejected
 * value. Returns undefined for anything that isn't shaped like our envelope.
 */
export function getErrorCode(error: unknown): string | undefined {
  if (error && typeof error === "object" && "code" in error) {
    const code = (error as { code?: unknown }).code;
    if (typeof code === "string") return code;
  }
  return undefined;
}

/**
 * Digit grouping follows the currency: lakh grouping ("1,00,000") is for rupees
 * only; every other currency uses the usual thousands grouping ("100,000").
 */
function localeForCurrency(currency: string): string {
  return currency === "INR" ? "en-IN" : "en-US";
}

/** Decimal places the currency uses (0 for JPY and similar, 2 when unknown). */
function currencyDecimals(currency: string): number {
  try {
    return new Intl.NumberFormat("en-US", { style: "currency", currency }).resolvedOptions()
      .maximumFractionDigits ?? 2;
  } catch {
    return 2;
  }
}

/**
 * Renders an API money value for display - "₹48,500.00" rather than
 * "INR 48500.00".
 *
 * Amounts arrive as STRINGS (Prisma serialises Decimal that way) and stay
 * strings everywhere else in the app. This is the one place they become a
 * number, and only at the very last step, purely so `Intl.NumberFormat` can
 * group the digits and attach the right symbol. Nothing downstream consumes the
 * result arithmetically, so there is no float rounding to leak anywhere.
 *
 * Deliberately NOT used in dense tables - OrderListTable's `{currency} {amount}`
 * is correct there, where a column of bare aligned numbers reads better than a
 * column of symbols. This is for headline figures.
 *
 * An unrecognised currency code falls back to "CODE 1,234.00" instead of
 * throwing, so a newly enabled country can never break the dashboard.
 */
/** An amount from the API with two decimals, "749.1" -> "749.10". Anything not numeric is left as it is. */
export function twoDecimals(amount: string | number | null | undefined): string {
  if (amount === null || amount === undefined || amount === "") return "0.00";
  const value = Number(amount);
  return Number.isNaN(value) ? String(amount) : value.toFixed(2);
}

export function formatMoney(
  amount: string,
  currency: string,
  options: { trimWhole?: boolean } = {}
): string {
  const value = parseFloat(amount);
  if (Number.isNaN(value)) return `${currency} ${amount}`;

  // Customer screens: symbol from the store's table, no decimals on whole numbers.
  if (options.trimWhole) {
    const digits = Number.isInteger(value) ? 0 : currencyDecimals(currency);
    const grouped = value.toLocaleString(localeForCurrency(currency), {
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
    });
    const symbol = currencySymbolFor(currency);
    return /^[A-Za-z]+$/.test(symbol) ? `${symbol} ${grouped}` : `${symbol}${grouped}`;
  }

  try {
    return new Intl.NumberFormat(localeForCurrency(currency), {
      style: "currency",
      currency,
      maximumFractionDigits: 2,
    }).format(value);
  } catch {
    return `${currency} ${value.toLocaleString(localeForCurrency(currency), {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;
  }
}

/**
 * Price for customer screens: the store's currency symbol and digit
 * grouping that suits the currency (lakh for rupees only), with no decimals when the amount is a whole number ("₹1,200") and
 * two when it is not ("₹1,199.50"). Same input as `formatMoney`; the symbol
 * comes from the same table as the country picker, so the screens agree.
 */
export function formatPrice(amount: string, currency: string): string {
  return formatMoney(amount, currency, { trimWhole: true });
}

/**
 * Compact form for stat tiles where the full figure would wrap - 48500 → "48.5K".
 * Keeps the currency symbol. Falls back to the full format below the threshold,
 * because "850" is not improved by being written "0.9K".
 */
export function formatMoneyCompact(amount: string, currency: string): string {
  const value = parseFloat(amount);
  if (Number.isNaN(value)) return `${currency} ${amount}`;
  if (Math.abs(value) < 100_000) return formatMoney(amount, currency);

  try {
    return new Intl.NumberFormat(localeForCurrency(currency), {
      style: "currency",
      currency,
      notation: "compact",
      maximumFractionDigits: 1,
    }).format(value);
  } catch {
    return formatMoney(amount, currency);
  }
}

/**
 * Works out what to render for a pricing rule's MRP.
 *
 * Prices arrive from the API as strings (Prisma serializes Decimal that way),
 * and `mrp` is additionally nullable - the column was added after launch, so
 * rows written before then have none.
 *
 * `showMrp` folds both awkward cases into one flag:
 *   - no MRP on the row at all (legacy data)
 *   - an MRP that is not actually higher than the price (no real discount)
 *
 * In either case the strike-through is meaningless, so callers render the
 * price alone. That keeps the null-handling in one place instead of spread
 * across every component that shows a price.
 */
export function resolveMrp(rule: { mrp: string | null; price: string }) {
  const price = parseFloat(rule.price);
  const mrp = rule.mrp === null ? NaN : parseFloat(rule.mrp);

  const showMrp = !Number.isNaN(mrp) && !Number.isNaN(price) && mrp > price;

  return { mrp, price, showMrp };
}

/** A Date for the admin formatters, or null for a missing, empty or unparseable value (shown as "-"). */
function parseAdminDate(value: string | number | Date | null | undefined): Date | null {
  if (value === null || value === undefined || value === "") return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

/** Admin date and time in one fixed style, "1 Dec 2026, 2:53 am", instead of the browser's own default. */
export function formatAdminDateTime(value: string | number | Date | null | undefined): string {
  const date = parseAdminDate(value);
  if (!date) return "-";
  return date.toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
}

/** Admin date alone, "1 Dec 2026". */
export function formatAdminDate(value: string | number | Date | null | undefined): string {
  const date = parseAdminDate(value);
  if (!date) return "-";
  return date.toLocaleDateString("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

/**
 * Customer date, "1 Dec 2026", the style of the order pages. Read in India time, so the server and the
 * browser show the same day.
 */
export function formatDisplayDate(value: string): string {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Kolkata",
    day: "numeric",
    month: "short",
    year: "numeric",
  }).formatToParts(new Date(value));
  const part = (type: Intl.DateTimeFormatPartTypes) => parts.find((p) => p.type === type)?.value;
  return `${part("day")} ${part("month")} ${part("year")}`;
}

/** Cards that open a list are on screen at once, so this many of their pictures load without waiting. */
export const EAGER_CARD_COUNT = 3;
