// Run: npx tsx lib/contentSecurityPolicy.check.mts (exits non-zero on failure). The frontend has no test runner.
import assert from "node:assert/strict";
import { contentSecurityPolicyHeaders, type HeaderEntry } from "./contentSecurityPolicy";

const protective: HeaderEntry[] = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Content-Security-Policy", value: "frame-ancestors 'self'" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
];
const policy = "default-src 'self'; img-src 'self' https://images.example.com; frame-ancestors 'self'";
const reportUrl = "https://api.example.com/api/public/csp-report";
const find = (headers: HeaderEntry[], key: string) => headers.filter((h) => h.key === key);

// Report only: the old frame-ancestors entry stays, the full policy is added as report-only, nothing is enforced.
const reportOnly = contentSecurityPolicyHeaders(protective, policy, { enforce: false, reportUrl });
assert.deepEqual(find(reportOnly, "Content-Security-Policy"), [{ key: "Content-Security-Policy", value: "frame-ancestors 'self'" }]);
assert.equal(find(reportOnly, "Content-Security-Policy-Report-Only").length, 1);
assert.equal(
  find(reportOnly, "Content-Security-Policy-Report-Only")[0]!.value,
  `${policy}; report-uri ${reportUrl}`
);
assert.doesNotMatch(find(reportOnly, "Content-Security-Policy-Report-Only")[0]!.value, /report-to/);
// The other protective headers pass through untouched, in order.
assert.deepEqual(reportOnly.slice(0, 3), protective);

// Enforced: exactly one Content-Security-Policy, the full policy with its reports, and no report-only copy.
const enforced = contentSecurityPolicyHeaders(protective, policy, { enforce: true, reportUrl });
assert.equal(find(enforced, "Content-Security-Policy").length, 1);
assert.equal(find(enforced, "Content-Security-Policy")[0]!.value, `${policy}; report-uri ${reportUrl}`);
assert.equal(find(enforced, "Content-Security-Policy-Report-Only").length, 0);
assert.match(find(enforced, "Content-Security-Policy")[0]!.value, /frame-ancestors 'self'/);
assert.equal(find(enforced, "X-Content-Type-Options").length, 1);
assert.equal(find(enforced, "Referrer-Policy").length, 1);

// The input list is not changed.
assert.equal(protective.length, 3);

// A report address that could end the header value early is refused.
for (const bad of ["", "api.example.com/x", "https://a.example.com/x; script-src *", "https://a.example.com/x y", 'https://a.example.com/"x', "ftp://a.example.com/x", "https://a.example.com/a,b"]) {
  assert.throws(() => contentSecurityPolicyHeaders(protective, policy, { enforce: false, reportUrl: bad }), /report address/);
}

console.log("contentSecurityPolicy checks passed");
