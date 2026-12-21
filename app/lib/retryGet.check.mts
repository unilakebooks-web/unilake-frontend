// Run: npx tsx app/lib/retryGet.check.mts (exits non-zero on failure). The frontend has no test runner.
import assert from "node:assert/strict";
import axios from "axios";
import { retryDelayMs, shouldRetryGet } from "./retryGet";

const fail = (over: Partial<Parameters<typeof shouldRetryGet>[0]>) =>
  shouldRetryGet({ method: "get", elapsedMs: 100, alreadyRetried: false, ...over });

// reads: the statuses a second try can fix
for (const status of [429, 502, 503, 504]) assert.equal(fail({ status }), true, String(status));
// network errors
for (const code of ["ERR_NETWORK", "ECONNRESET", "ECONNREFUSED", "ENOTFOUND", "EAI_AGAIN"]) assert.equal(fail({ code }), true, code);
// a timeout is not repeated
assert.equal(fail({ code: "ECONNABORTED" }), false);
assert.equal(fail({ code: "ETIMEDOUT" }), false);
// a 500 only after a long wait
assert.equal(fail({ status: 500, elapsedMs: 100 }), false);
assert.equal(fail({ status: 500, elapsedMs: 9_000 }), true);
// other 4xx and 501 are real answers
for (const status of [400, 401, 403, 404, 409, 422, 501]) assert.equal(fail({ status }), false, String(status));
// no status and no known code
assert.equal(fail({}), false);
assert.equal(fail({ code: "SOMETHING_ELSE" }), false);
// only once
assert.equal(fail({ status: 503, alreadyRetried: true }), false);
// never for writes
for (const method of ["post", "put", "patch", "delete", "POST"]) assert.equal(fail({ status: 503, method }), false, method);
assert.equal(fail({ status: 503, method: "GET" }), true);

// delay between 300 and 800 ms
assert.equal(retryDelayMs(() => 0), 300);
assert.equal(retryDelayMs(() => 1), 800);
for (let i = 0; i < 50; i++) {
  const d = retryDelayMs();
  assert.ok(d >= 300 && d <= 800);
}

// End to end through the real client: server side (no window in node), with a fake adapter.
const { api } = await import("./axios");
let calls = 0;
const script: Array<{ status: number; data?: unknown; headers?: Record<string, string> }> = [];
const adapter = async (config: import("axios").InternalAxiosRequestConfig) => {
  calls++;
  const step = script.shift()!;
  const response = { data: step.data ?? "", status: step.status, statusText: "", headers: step.headers ?? {}, config };
  if (step.status >= 400) throw new axios.AxiosError("failed", "ERR_BAD_RESPONSE", config, null, response as never);
  return response;
};
api.defaults.adapter = adapter as never;

// 503 then success: one retry, result unwrapped
calls = 0;
script.push({ status: 503 }, { status: 200, data: { success: true, data: { a: 1 } } });
assert.deepEqual((await api.get("/x")).data, { a: 1 });
assert.equal(calls, 2);
// 503 twice: only one retry, then the plain error with its status
calls = 0;
script.push({ status: 503 }, { status: 503, headers: { "retry-after": "12" } });
await assert.rejects(api.get("/x"), (e: { status?: number; retryAfterMs?: number }) => e.status === 503 && e.retryAfterMs === 12_000);
assert.equal(calls, 2);
// 404 is not repeated
calls = 0;
script.push({ status: 404 });
await assert.rejects(api.get("/x"));
assert.equal(calls, 1);
// a POST is not repeated
calls = 0;
script.push({ status: 503 });
await assert.rejects(api.post("/x", {}));
assert.equal(calls, 1);

console.log("retryGet checks passed");
