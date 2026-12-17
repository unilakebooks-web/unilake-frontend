/**
 * The number for a wa.me link, which needs digits only with the country code.
 *
 * A saved 10 digit number is treated as Indian (91 is added), because the store
 * is Indian and admins usually type local numbers. Examples:
 *
 *   input                 result
 *   "98765 43210"         "919876543210"   10 digits, 91 added
 *   "098765 43210"        "919876543210"   leading 0 dropped, 91 added
 *   "+91 98765 43210"     "919876543210"   already has the code
 *   "0091 98765 43210"    "919876543210"   leading 00 international prefix removed
 *   "+91 098765 43210"    "919876543210"   stray 0 after the 91 dropped
 *   "+1 415 555 0100"     "14155550100"    other countries kept as typed
 *   "+65 8123 4567"       "6581234567"     a leading + is already international, no 91
 *   "091 98765 43210"     "919876543210"   trunk 0 before the 91 dropped
 *   "+65 8123 4567 ext 5" "6581234567"      an extension is not part of the number
 *   "98765.43210"         "919876543210"   separators ignored
 *   "" or no digits       ""               no link
 */
export function whatsappNumber(raw: string | null | undefined): string {
  // Anything after an extension marker is not part of the number.
  const text = (raw ?? "").trim().replace(/\s*(?:extension|ext\.?|x)\s*\d*\s*$/i, "");
  let digits = text.replace(/\D/g, "");
  if (text.startsWith("+")) {
    // Already international: keep as typed, apart from a trunk 0 typed after the Indian code.
    return digits.length === 13 && digits.startsWith("910") ? `91${digits.slice(3)}` : digits;
  }
  // A trunk 0 typed before the Indian code ("091 98765 43210").
  if (digits.length === 13 && digits.startsWith("091")) digits = digits.slice(1);
  if (digits.startsWith("00")) digits = digits.slice(2);
  else if (digits.length === 11 && digits.startsWith("0")) digits = digits.slice(1);
  return digits.length === 10 ? `91${digits}` : digits;
}
