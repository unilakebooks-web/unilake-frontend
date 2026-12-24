import { getErrorCode, getErrorMessage } from "@/lib/utils";

/**
 * The text for a failed Shiprocket call. The server's own message for these carries the courier's raw answer
 * (a path, a status code and a piece of JSON), so staff see a plain sentence and the detail goes to the
 * console. Every other error keeps its own message.
 */
export function courierErrorMessage(err: unknown, fallback: string): string {
  if (getErrorCode(err)?.startsWith("SHIPROCKET_")) {
    console.error("Shiprocket call failed:", err);
    return "The courier did not answer. Please try again in a minute.";
  }
  return getErrorMessage(err, fallback);
}
