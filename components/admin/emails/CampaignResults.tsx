"use client";

import { Skeleton } from "@/components/ui/skeleton";
import { useBroadcastStats } from "@/hooks/useEmails";

import { emailErrorMessage, plainSentence } from "./campaignModel";
import { card } from "./EmailField";

/** Results of a campaign that has started: what happened to each email, and what people did after. */
export function CampaignResults({
  id,
  sending,
  showWaiting = true,
}: {
  id: string;
  sending: boolean;
  /** False when the screen already shows the waiting sentence from the broadcast itself. */
  showWaiting?: boolean;
}) {
  const stats = useBroadcastStats(id, sending);

  if (stats.isLoading) return <Skeleton className="h-40 w-full rounded-3xl bg-[#F8E7D2]/60" />;
  if (!stats.data) {
    return (
      <section className={card}>
        <h3 className="font-bold text-neutral-900">Results</h3>
        <p className="text-sm text-red-600 mt-1">
          {emailErrorMessage(stats.error, "Could not load the results.")}
        </p>
      </section>
    );
  }
  const s = stats.data;
  if (s.recipientCount === 0 && s.sent === 0 && s.queued === 0 && s.failed === 0) {
    return (
      <section className={card} aria-label="Results">
        <h3 className="font-bold text-neutral-900">Results</h3>
        <p className="text-sm text-neutral-600 mt-1">
          Nothing has been sent yet, so there are no results. They appear here once sending starts.
        </p>
      </section>
    );
  }
  const tiles: [string, number, string][] = [
    ["Recipients", s.recipientCount, "Fixed when sending started."],
    ["Waiting", s.queued, "Not yet sent."],
    ["Sent", s.sent, "Handed to the email provider."],
    ["Delivered", s.delivered, "Confirmed by the provider; can lag by minutes."],
    ["Bounced", s.bounced, "The address does not exist or refused the mail."],
    ["Complained", s.complained, "Reported the mail as spam."],
    ["Failed", s.failed, "Refused before sending."],
    ["Unsubscribed after", s.unsubscribedAfter, "Unsubscribed after getting this mail."],
    ["Clicks", s.clicks, "A few may be mail scanners."],
    ["People who clicked", s.uniqueClickers, "Counted once each."],
  ];
  return (
    <section className={card} aria-label="Results">
      <h3 className="font-bold text-neutral-900">Results</h3>
      {sending && showWaiting && plainSentence(s.waitingReason) ? (
        <p role="status" className="text-sm rounded-2xl border border-amber-200 bg-amber-50 text-amber-900 p-3 mt-3">
          <strong>Waiting:</strong> {plainSentence(s.waitingReason)}
        </p>
      ) : null}
      <dl className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2 mt-3">
        {tiles.map(([label, value, hint]) => (
          <div key={label} className="rounded-2xl bg-white border border-[#914A8C]/10 p-3">
            <dt className="text-xs font-semibold text-neutral-600">{label}</dt>
            <dd className="text-xl font-bold text-neutral-900">{value}</dd>
            <p className="text-[11px] leading-snug text-neutral-500 mt-0.5">{hint}</p>
          </div>
        ))}
      </dl>

      <h4 className="text-sm font-semibold text-neutral-900 mt-5">Clicks per link</h4>
      {s.links.length === 0 ? (
        <p className="text-sm text-neutral-500 mt-1">No link has been clicked yet.</p>
      ) : (
        <ul className="mt-2 divide-y divide-neutral-100 rounded-2xl bg-white border border-[#914A8C]/10">
          {s.links.map((l) => (
            <li key={l.url} className="flex items-center justify-between gap-3 px-3 py-2 text-sm">
              <span className="truncate text-neutral-700" title={l.url}>
                {l.url}
              </span>
              <strong className="shrink-0">{l.clicks}</strong>
            </li>
          ))}
        </ul>
      )}
      <p className="text-xs text-neutral-500 mt-3">
        Opens are not tracked, to protect privacy. Clicks are counted when someone uses a link in the
        email{sending ? "; these numbers refresh while the campaign is going out" : ""}.
      </p>
    </section>
  );
}
