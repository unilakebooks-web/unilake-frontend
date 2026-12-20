/**
 * True when a cached page is being refreshed by the production server (not during the build or in development).
 */
export function isPageRefresh(): boolean {
  return process.env.NODE_ENV === "production" && process.env.NEXT_PHASE !== "phase-production-build";
}

/**
 * During a refresh, throws if any of the page's calls failed, so the cached page is not replaced by one with
 * content missing. `check` is one more call that only has to succeed. Does nothing during the build, which must
 * not fail because of one call.
 */
export async function keepLastGoodPage(
  results: PromiseSettledResult<unknown>[],
  check: () => Promise<unknown>
): Promise<void> {
  if (!isPageRefresh()) return;
  if (results.some((result) => result.status === "rejected")) throw new Error("Could not refresh the cached page");
  await check();
}
