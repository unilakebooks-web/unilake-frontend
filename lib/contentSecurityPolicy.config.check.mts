// Run: npx tsx lib/contentSecurityPolicy.config.check.mts, and again with CSP_ENFORCE=on (exits non-zero on failure).
// Reads the real headers from next.config.ts and checks that every outside host the site loads from is still in the
// policy, and that the switch picks the right header. The frontend has no test runner.
import assert from "node:assert/strict";
import * as loaded from "../next.config";

// tsx hands a TypeScript config over with one extra "default" level.
type Config = { headers: () => Promise<{ source: string; headers: { key: string; value: string }[] }[]> };
const wrapped = loaded as unknown as { default: Config & { default?: Config } };
const config = wrapped.default.default ?? wrapped.default;
const sources = await config.headers();
const all = sources.find((s) => s.source === "/:path*")!.headers;
const find = (key: string) => all.filter((h) => h.key === key);
const enforce = process.env.CSP_ENFORCE === "on";

const policyHeader = find(enforce ? "Content-Security-Policy" : "Content-Security-Policy-Report-Only");
assert.equal(policyHeader.length, 1);
assert.equal(find(enforce ? "Content-Security-Policy-Report-Only" : "Content-Security-Policy").length, enforce ? 0 : 1);
const policy = policyHeader[0]!.value;
const directive = (name: string) => policy.split("; ").find((d) => d.startsWith(`${name} `)) ?? "";

// Payment window: script from the checkout host, its window and API in frames, API and logging calls.
assert.match(directive("script-src"), /https:\/\/checkout\.razorpay\.com/);
for (const host of ["https://checkout.razorpay.com", "https://api.razorpay.com"]) assert.ok(directive("frame-src").includes(host), host);
for (const host of ["https://api.razorpay.com", "https://lumberjack.razorpay.com"]) assert.ok(directive("connect-src").includes(host), host);
// Blog video players and the contact map.
for (const host of ["https://www.youtube-nocookie.com", "https://www.google.com"]) assert.ok(directive("frame-src").includes(host), host);
// Pictures: storage bucket, and the Google and Facebook profile picture hosts.
for (const host of ["r2.dev", "https://lh3.googleusercontent.com", "https://graph.facebook.com", "https://platform-lookaside.fbsbx.com", "https://*.fbcdn.net"]) {
  assert.ok(directive("img-src").includes(host), host);
}
// Direct photo and video uploads, and the photo check's WebAssembly.
assert.ok(directive("connect-src").includes("https://*.r2.cloudflarestorage.com"));
assert.ok(directive("script-src").includes("'wasm-unsafe-eval'"));
// Nothing that would widen the policy, and the page may never be framed by another site.
assert.ok(!/'unsafe-eval'/.test(policy));
assert.ok(!/ \* /.test(` ${policy} `));
assert.ok(policy.includes("frame-ancestors 'self'"));
assert.ok(policy.includes("object-src 'none'"));
// Reports go to the API's collector, in both modes.
assert.match(policy, /; report-uri https?:\/\/[^ ;]+\/api\/public\/csp-report$/);

console.log(`policy checks passed (${enforce ? "enforced" : "report only"})`);
