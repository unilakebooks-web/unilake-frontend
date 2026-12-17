/** A moment in Indian time, for the admin screens: "18 Dec 2026, 2:05 pm". */
export function formatAdminDateTime(value: string | Date): string {
  return new Date(value).toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}
