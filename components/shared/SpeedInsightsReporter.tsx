"use client";

import { SpeedInsights } from "@vercel/speed-insights/next";

// Pages whose address carries a private token or an account's data. next.config.ts keeps the same pages out
// of search results.
export const PRIVATE_PREFIXES = [
  "/share",
  "/personalize",
  "/unsubscribe",
  "/newsletter/confirm",
  "/dashboard",
  "/admin",
  "/login",
];

// Staff and account pages are not measured: they are not what customers wait for, and the plan's monthly
// allowance is kept for customer pages.
const NOT_MEASURED_PREFIXES = ["/admin", "/dashboard", "/login"];

// A route parameter segment as Next.js names it: [token], [...slug].
const PARAM_SEGMENT = /^\[(\.\.\.)?[A-Za-z]+\]$/;
// A fixed word of a page address (checkout, orders, new-photo). Tokens and ids are long and mixed, never this.
const WORD_SEGMENT = /^[a-z][a-z-]{0,19}$/;

export const isUnder = (path: string, prefixes: string[]) =>
  prefixes.some((p) => path === p || path.startsWith(`${p}/`));

/**
 * Load times measured on visitors' own devices, so a slow page can be traced to its cause. The query
 * string is never sent. A public page is reported by its real address (/blog/my-post), so one slow post
 * can be found. A page under a private prefix is reported by its route pattern (/share/[token], not the
 * real link), and only when every part of that pattern is a parameter or a fixed word; anything else (a
 * not-found page under /share, a hand-made link) is not sent at all. Staff and account pages are not
 * measured.
 */
export function SpeedInsightsReporter() {
  return (
    <SpeedInsights
      beforeSend={(event) => {
        const url = new URL(event.url);
        // Any capitals count, as /Share/<token> reaches the same not-found page.
        const realPath = url.pathname.toLowerCase();
        if (isUnder(realPath, NOT_MEASURED_PREFIXES)) {
          return null;
        }
        if (!isUnder(realPath, PRIVATE_PREFIXES)) {
          return { ...event, url: `${url.origin}${url.pathname}` };
        }
        // Private: the check runs on the exact pattern that would be sent.
        const sent = event.route ?? url.pathname;
        const onlyPatternsAndWords = sent
          .split("/")
          .every(
            (s) => s === "" || PARAM_SEGMENT.test(s) || WORD_SEGMENT.test(s),
          );
        if (
          !onlyPatternsAndWords ||
          !isUnder(sent.toLowerCase(), PRIVATE_PREFIXES)
        ) {
          return null;
        }
        return { ...event, url: `${url.origin}${sent}` };
      }}
    />
  );
}
