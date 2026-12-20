"use client";

import { Analytics } from "@vercel/analytics/next";
import { isUnder, PRIVATE_PREFIXES } from "@/components/shared/SpeedInsightsReporter";

/**
 * Page view counts, without cookies. Only public pages are counted: a page whose address carries a private token
 * or an account's data is not sent at all, and the query string is never sent.
 */
export function PageViewReporter() {
  return (
    <Analytics
      beforeSend={(event) => {
        const url = new URL(event.url);
        // Any capitals count, as /Share/<token> reaches the same not-found page.
        if (isUnder(url.pathname.toLowerCase(), PRIVATE_PREFIXES)) return null;
        return { ...event, url: `${url.origin}${url.pathname}` };
      }}
    />
  );
}
