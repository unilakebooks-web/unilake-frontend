import type { NextConfig } from "next";
import { contentSecurityPolicyHeaders } from "./lib/contentSecurityPolicy";

// Pages that must never appear in search results. A header rather than robots.txt: Google can only
// obey a noindex it is allowed to fetch, and a path blocked in robots.txt can still be listed by its URL alone.
// `/share` stays crawlable on purpose (link previews fetch it), so it gets the header but no robots.txt rule.
// app/robots.ts blocks only /admin and /dashboard; keep the two lists in step.
const PRIVATE_PATHS = [
  "/personalize/:path*",
  "/share/:path*",
  "/unsubscribe",
  "/newsletter/confirm",
  "/review/:path*",
  "/login",
  "/dashboard/:path*",
  "/admin/:path*",
];

// Pages that stay reachable for customers but are kept out of search results, so that the site's main
// results show only the pages that sell and explain the product. Same header approach as above; links
// on them may still be followed.
const NOT_FOR_SEARCH_PATHS = ["/privacy", "/terms", "/refund", "/shipping", "/contact", "/team"];

// The only places the image optimiser loads pictures from: the storage bucket's public address (the host every
// stored picture address carries) and the site's own image domain when NEXT_PUBLIC_IMAGES_URL names one. Anything
// else is refused, so the optimiser cannot be used to fetch or serve pictures from arbitrary websites. A new
// bucket means new stored addresses, so its host has to be added here too.
const STORAGE_HOST = "pub-68a74d3878ae4e3cbc745bbec246f7ca.r2.dev";

// A value that is not a full address stops the build instead of quietly leaving every picture blank.
function imagesDomain(): { protocol: "http" | "https"; hostname: string } | null {
  const value = process.env.NEXT_PUBLIC_IMAGES_URL;
  if (!value) return null;
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new Error("NEXT_PUBLIC_IMAGES_URL must be a full address, for example https://images.example.com");
  }
  return { protocol: url.protocol === "http:" ? "http" : "https", hostname: url.hostname };
}
const IMAGES_DOMAIN = imagesDomain();

// Browser protection headers, sent on every page. They only tell the browser what it may do with our pages.
// Permissions-Policy: nothing on the site opens the camera, microphone or location (the photo check reads an uploaded
// file with MediaPipe, which needs no device access), so they are switched off. `payment` is not listed, so the
// browser's default applies to it; if the payment window ever needs it, the frame that embeds it needs the `allow`
// attribute as well.
const PROTECTIVE_HEADERS = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  // Pages are never shown inside another site. Sent twice: the CSP form is the current standard, the older header
  // covers browsers that predate it. It is a separate, enforced CSP because the full policy below only reports.
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "Content-Security-Policy", value: "frame-ancestors 'self'" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), usb=()" },
];

function originOf(value: string | undefined, fallback: string): string {
  try {
    return new URL(value || fallback).origin;
  } catch {
    return new URL(fallback).origin;
  }
}
const API_ORIGIN = originOf(process.env.NEXT_PUBLIC_AUTH_URL, "http://localhost:8080");
// The live progress socket uses the API address with ws or wss in front of it.
const API_SOCKET = API_ORIGIN.replace(/^http/, "ws");
const IMAGE_HOSTS = [
  `https://${STORAGE_HOST}`,
  ...(IMAGES_DOMAIN ? [`${IMAGES_DOMAIN.protocol}://${IMAGES_DOMAIN.hostname}`] : []),
];
// Profile pictures shown in the admin user list, both sign-in providers: Google's picture host, and Facebook's
// (the Graph API picture address, which redirects to the lookaside host, which serves from the fbcdn.net hosts).
const PROFILE_PICTURE_HOSTS = [
  "https://lh3.googleusercontent.com",
  "https://graph.facebook.com",
  "https://platform-lookaside.fbsbx.com",
  "https://*.fbcdn.net",
];
// Razorpay's own hosts: the payment window is served from checkout.razorpay.com and api.razorpay.com. Razorpay's
// published integration pages (read 2026-12-17) give no policy host list; these two come from the checkout script
// and from what its page loads. A test run with the payment window open (2026-12-17) also saw it send reports to
// lumberjack.razorpay.com, which is Razorpay's own logging address.
const RAZORPAY_HOSTS = ["https://checkout.razorpay.com", "https://api.razorpay.com"];
// The window's logging calls (fetch requests, so connect-src and not frame-src).
const RAZORPAY_LOGGING_HOST = "https://lumberjack.razorpay.com";
// Direct uploads go to presigned addresses on the storage account's own host. That host is set only on the backend
// and is not available to the frontend, so the account-wide wildcard stands in for it.
const UPLOAD_HOSTS = ["https://*.r2.cloudflarestorage.com"];

// Set CSP_ENFORCE=on (a build setting, so the site is built again) to make the browser block what the policy below
// does not allow. Anything else keeps it report only. Reports go to the API either way (see lib/contentSecurityPolicy.ts).
const CSP_ENFORCE = process.env.CSP_ENFORCE === "on";

// A full Content-Security-Policy in report-only mode: the browser lists in its console what the policy would block,
// and blocks nothing. Collect those lines on a test run (checkout, photo upload, admin, blog, contact) and add the
// missing hosts before the header is switched to enforcing. Scripts and styles allow inline code because a
// per-request nonce would make every page dynamic and undo the cached pages. `wasm-unsafe-eval` is for the
// photo check (MediaPipe WebAssembly files served from /mediapipe). Vercel Speed Insights and Web Analytics need no
// entry: in production their scripts and reports use this site's own address (under /_vercel/ or a path the build
// picks, (vercel.com/docs/analytics/package, read
// 2026-12-17); only the development build loads them from va.vercel-scripts.com, which is left out on purpose.
const CSP_POLICY = [
  "default-src 'self'",
  [
    "script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'",
    RAZORPAY_HOSTS[0],
    // The HEIC photo converter's worker builds code at run time (new Function) and follows the page's policy, so
    // without this a HEIC photo is never converted. The development server needs it as well.
    "'unsafe-eval'",
  ]
    .filter(Boolean)
    .join(" "),
  // The HEIC photo converter runs in a background worker that it builds in the browser (a blob: address). Without
  // this the worker is refused and a HEIC photo is never converted.
  "worker-src 'self' blob:",
  "style-src 'self' 'unsafe-inline'",
  // data: and blob: are for inline icons and the photo crops made in the browser. https: allows pictures from any
  // secure host: shared books load their pages from the API, and blog posts and campaign email previews can hold
  // pictures from anywhere. It covers pictures only; scripts, frames and connections stay limited to the hosts listed.
  ["img-src 'self' data: blob: https:", ...IMAGE_HOSTS, ...PROFILE_PICTURE_HOSTS].join(" "),
  // blob: is for the video previews the admin pages make from a file picked on the computer.
  ["media-src 'self' blob:", ...IMAGE_HOSTS].join(" "),
  "font-src 'self'",
  // The API, its socket, the storage bucket, direct uploads to it (presigned addresses) and Razorpay's API.
  // odml.pa.googleapis.com is left out on purpose: the photo check's library sends usage statistics there once a
  // minute, the face check works without them, and visitors' browsers should not report to Google.
  ["connect-src 'self'", API_ORIGIN, API_SOCKET, ...IMAGE_HOSTS, ...UPLOAD_HOSTS, RAZORPAY_HOSTS[1], RAZORPAY_LOGGING_HOST].join(" "),
  // The payment window, blog video players and the admin-set map on the contact page (a www.google.com/maps/embed
  // address, as the admin form's example shows). 'self' because live reports showed a frame of the site's own
  // address being blocked; our own pages may always be shown in a frame on the site.
  // The settings form accepts a Google address in any country (google.com, google.co.in, google.de, with or without
  // www), more than a policy can list, so the ones an Indian business can expect are allowed here; a map saved
  // with any other Google address stays blank on the contact page.
  [
    "frame-src 'self'",
    ...RAZORPAY_HOSTS,
    "https://www.youtube-nocookie.com",
    "https://www.google.com",
    "https://google.com",
    "https://www.google.co.in",
    "https://google.co.in",
  ].join(" "),
  "object-src 'none'",
  "base-uri 'self'",
  "frame-ancestors 'self'",
].join("; ");

const nextConfig: NextConfig = {
  // The framework name in a response header helps nobody but an attacker looking for known flaws.
  poweredByHeader: false,
  // The dev server must not write instruction files into the project, and neither it nor the build should print
  // upgrade instructions: updates are done by hand after checking them.
  agentRules: false,
  experimental: { agentUpgrade: false },
  async rewrites() {
    return [
      {
        source: "/api/auth/:path*",
        destination: `${process.env.NEXT_PUBLIC_AUTH_URL || "https://api.unilakekids.com"}/api/auth/:path*`,
      },
    ];
  },
  // Feature 14: a share link carries a private token, keep it out of any Referer header.
  async headers() {
    return [
      // First on purpose: for the same header name a later matching entry wins, so /share below keeps its own
      // Referrer-Policy.
      {
        source: "/:path*",
        headers: contentSecurityPolicyHeaders(PROTECTIVE_HEADERS, CSP_POLICY, {
          enforce: CSP_ENFORCE,
          reportUrl: `${API_ORIGIN}/api/public/csp-report`,
        }),
      },
      {
        source: "/share/:path*",
        headers: [{ key: "Referrer-Policy", value: "no-referrer" }],
      },
      // The review link of an email carries a private token, like a share link.
      {
        source: "/review/:path*",
        headers: [{ key: "Referrer-Policy", value: "no-referrer" }],
      },
      // Self-hosted fonts (their file names carry a content hash) and the site's own static files change rarely and
      // are not always renamed when they do, so they get a long, but not permanent, cache time instead of being
      // checked again on every visit.
      {
        source: "/fonts/:path*",
        headers: [{ key: "Cache-Control", value: "public, max-age=2592000" }],
      },
      {
        source: "/assets/:path*",
        headers: [{ key: "Cache-Control", value: "public, max-age=604800" }],
      },
      ...NOT_FOR_SEARCH_PATHS.map((source) => ({
        source,
        headers: [{ key: "X-Robots-Tag", value: "noindex" }],
      })),
      ...PRIVATE_PATHS.map((source) => ({
        source,
        headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }],
      })),
    ];
  },
  images: {
    remotePatterns: [
      { protocol: "https", hostname: STORAGE_HOST },
      ...(IMAGES_DOMAIN ? [IMAGES_DOMAIN] : []),
    ],
    // An allowed host that answers with a redirect would otherwise send the optimiser to any address.
    maximumRedirects: 0,
    // Keep each optimised picture for 31 days instead of the default 4 hours. The hosting plan allows a fixed number
    // of picture conversions a month and counts one every time an expired copy is made again, so a short lifetime
    // spends that allowance on the same pictures over and over. A stored picture that changes is saved under a new,
    // unique file name rather than replaced in place, so a long lifetime does not show an outdated picture. Replacing
    // a file under /assets with the same name could keep the old version for up to 31 days: give a changed file a new
    // name.
    // AVIF is deliberately not turned on here yet: it would convert every picture again in the new format and could
    // use up the monthly allowance. Turn it on only after this longer cache has settled and usage has gone down.
    minimumCacheTTL: 2678400,
  },
};

export default nextConfig;
