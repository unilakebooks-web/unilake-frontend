export type HeaderEntry = { key: string; value: string };

// Builds the content policy header from the policy text. Two modes, chosen by the caller:
// report only (the default): the browser lists what the policy would block and blocks nothing;
// enforced: the same policy blocks. Either way, violations are posted to `reportUrl` (report-uri, which every
// browser sends at once and without cookies), so they can be read in the server's log. report-to is left out on
// purpose: a browser that understands it then ignores report-uri, and in a local test Chrome never delivered
// its reports. The enforced policy replaces the frame-ancestors-only `Content-Security-Policy` entry in
// `protective` instead of sitting beside it as a second header with the same name (the policy carries its own
// frame-ancestors).
export function contentSecurityPolicyHeaders(
  protective: HeaderEntry[],
  policy: string,
  options: { enforce: boolean; reportUrl: string }
): HeaderEntry[] {
  const { enforce, reportUrl } = options;
  // The address is written into the policy, where a space, a quote, a comma or a semicolon would end it early.
  if (!/^https?:\/\/[^\s;,"']+$/.test(reportUrl)) {
    throw new Error("The content policy report address must be a full address without spaces or separators");
  }
  return [
    ...(enforce ? protective.filter((header) => header.key !== "Content-Security-Policy") : protective),
    { key: enforce ? "Content-Security-Policy" : "Content-Security-Policy-Report-Only", value: `${policy}; report-uri ${reportUrl}` },
  ];
}
