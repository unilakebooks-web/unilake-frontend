import axios, { AxiosError } from "axios";
import type { ApiResponse } from "@/app/types/api";
import { parseRetryAfterMs } from "@/app/lib/pollBackoff";
import { retryDelayMs, shouldRetryGet } from "@/app/lib/retryGet";

const baseURL = process.env.NEXT_PUBLIC_AUTH_URL || "http://localhost:8080";

// Calls made while a page is built on the server must not hang it for ever (before this a stuck backend call kept
// the page waiting until the hosting platform cut it off). Longer than the slowest backend wake-up seen in a week of
// logs (14 s), so a slow but real answer is still used. The browser keeps no limit: uploads and the admin restart
// are slow on purpose. `next build` has one too, because it gives up on a page after 60 s: a hanging backend would
// otherwise fail the deploy. A page calls the settings and then its lists, so two limits must fit inside that. A
// page built with content missing is rebuilt once its cache time has passed.
const SERVER_REQUEST_TIMEOUT_MS = 25000;
const isServerRequestWithLimit = typeof window === "undefined";

/** The same limit in milliseconds for a server-side call that does not go through `api` (0 = none), such as a bare fetch. */
export const SERVER_REQUEST_TIMEOUT = isServerRequestWithLimit ? SERVER_REQUEST_TIMEOUT_MS : 0;

export const api = axios.create({
  baseURL,
  withCredentials: true,
  headers: {
    "Content-Type": "application/json",
  },
  timeout: SERVER_REQUEST_TIMEOUT,
});

// Server side only: when a read fails because the API was briefly out of capacity or not reachable, it is repeated
// once after a short random wait, instead of leaving a public page without its content. Never for a write.
type RetryMark = { retryStartedAt?: number; retried?: boolean };
if (isServerRequestWithLimit) {
  api.interceptors.request.use((config) => {
    (config as RetryMark).retryStartedAt = Date.now();
    return config;
  });
}

api.interceptors.response.use(
  (response) => {
    if (response.status === 204 || !response.data) {
      return response;
    }
    const res = response.data as ApiResponse<unknown>;
    if (res && typeof res === "object" && "success" in res) {
      if (res.success) {
        response.data = res.data;
      } else {
        return Promise.reject({
          code: res.error.code || "UNKNOWN_ERROR",
          message: res.error.message || "An error occurred",
        });
      }
    }
    return response;
  },
  async (error: AxiosError) => {
    const mark = (error.config ?? {}) as RetryMark;
    if (
      isServerRequestWithLimit &&
      error.config &&
      shouldRetryGet({
        method: error.config.method,
        status: error.response?.status,
        code: error.code,
        elapsedMs: Date.now() - (mark.retryStartedAt ?? Date.now()),
        alreadyRetried: !!mark.retried,
      })
    ) {
      await new Promise((resolve) => setTimeout(resolve, retryDelayMs()));
      return api.request({ ...error.config, retried: true } as typeof error.config);
    }
    // The status and the server's Retry-After let the session poll slow down; everything else reads code and message.
    const extra = {
      status: error.response?.status,
      retryAfterMs: parseRetryAfterMs(error.response?.headers?.["retry-after"]),
    };
    if (error.response?.data && typeof error.response.data === "object" && "success" in error.response.data) {
      const errRes = error.response.data as ApiResponse<unknown>;
      if (!errRes.success && errRes.error) {
        return Promise.reject({
          ...extra,
          code: errRes.error.code || "HTTP_ERROR",
          message: errRes.error.message || error.message || "Request failed",
        });
      }
    }
    return Promise.reject({
      ...extra,
      code: error.code || "NETWORK_ERROR",
      // A request that ran into its time limit (only the server-side client has one) has this code, and its own text
      // ("timeout of 20000ms exceeded") reaches customers. A request the browser aborted has it too, but no limit.
      message:
        error.code === "ECONNABORTED" && error.config?.timeout
          ? "The server took too long to answer."
          : // The hosting platform's own busy answer carries no message of ours, only the client library's text.
            extra.status && [429, 502, 503, 504].includes(extra.status)
            ? "We are busy right now. Please try again in a minute."
            : error.message || "Network request failed",
    });
  }
);

export default api;
