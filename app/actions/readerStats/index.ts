import api from "@/app/lib/axios";

// Tells the backend that one page of a book was looked at, so the admin can see where readers stop. The report
// holds the comic and the page number and nothing else: no cookies are sent (credentials are left out), no
// visitor or session id exists to send, and the answer is ignored. `keepalive` lets it finish when the visitor
// leaves the page straight after. A failure is never shown to anyone.
export function reportPageView(comicId: string, pageNumber: number): void {
  try {
    void fetch(`${api.defaults.baseURL}/api/public/reader-stats/page-view`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ comicId, pageNumber }),
      keepalive: true,
      credentials: "omit",
    }).catch(() => {});
  } catch {
    // Counting must never get in the way of reading.
  }
}
