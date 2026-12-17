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
 *   "+1 415 555 0100"     "14155550100"    other countries kept as typed
 *   "" or no digits       ""               no link
 */
export function whatsappNumber(raw: string | null | undefined): string {
  let digits = (raw ?? "").replace(/\D/g, "");
  if (digits.startsWith("00")) digits = digits.slice(2);
  else if (digits.length === 11 && digits.startsWith("0")) digits = digits.slice(1);
  return digits.length === 10 ? `91${digits}` : digits;
}
