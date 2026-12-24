"use client";

import { AlertTriangle } from "lucide-react";
import { useComics } from "@/hooks/useComics";
import { useBroadcastDraftAudience, useBroadcastSegments } from "@/hooks/useEmails";
import type {
  BroadcastCapacity,
  BroadcastDraftAudience,
  CapacityWarning,
} from "@/app/types/email";
import type { AudienceKey } from "./campaignModel";
import { RetryButton } from "@/components/shared/RetryButton";

const CHOICES: { key: AudienceKey; label: string; hint: string }[] = [
  {
    key: "OPTED_IN_ONLY",
    label: "Everyone who chose to hear from us",
    hint: "People who ticked “send me offers and news” at checkout, and people who confirmed the newsletter signup.",
  },
  {
    key: "OPTED_IN_AND_CUSTOMERS",
    label: "Those people, plus everyone who has bought a book",
    hint: "Includes customers who did not tick the box.",
  },
  {
    key: "CONFIRMED_SUBSCRIBERS",
    label: "Newsletter subscribers",
    hint: "Signed up through the form on the site and confirmed by email.",
  },
  {
    key: "CUSTOMERS",
    label: "Customers",
    hint: "Everyone with a paid order.",
  },
  {
    key: "PREVIEW_NOT_PAID",
    label: "Started a preview but never paid",
    hint: "Only people who chose to hear from us.",
  },
  {
    key: "BOUGHT_COMIC",
    label: "Bought one particular book",
    hint: "Choose the book below.",
  },
  {
    key: "BIRTH_MONTH",
    label: "Child's birthday is this month",
    hint: "Only people who chose to hear from us and gave a birth month.",
  },
];

/** The plain-words version of the capacity warning, with the numbers the admin needs to act on it. */
export function capacityMessage(
  warning: CapacityWarning,
  capacity: BroadcastCapacity,
  days: number,
): string {
  switch (warning) {
    case "NO_ROOM":
      return "At the current budget there is no room for campaigns today or any day. Raise the daily budget on the Reminders tab.";
    case "OVER_PLAN_LIMIT":
      return `Campaigns may send ${capacity.dailyCapacity} emails a day, but the email plan (${capacity.planName}) allows only ${capacity.planDailyLimit} a day and ${capacity.planMonthlyLimit} a month, so the extra would be refused. Lower the daily budget on the Reminders tab or move to a larger plan.`;
    case "OVER_KEEP_LIMIT":
      return `At ${capacity.dailyCapacity} a day this would take ${days} days, more than the ${capacity.keepDays} days a send may take, so it would be refused. Choose a smaller audience or raise the daily budget.`;
    case "MORE_THAN_ONE_DAY":
      return `At ${capacity.dailyCapacity} a day this will take about ${days} days to finish. The email plan (${capacity.planName}) allows ${capacity.planDailyLimit} a day.`;
  }
}

export function CapacityNotice({
  audience,
}: {
  audience: BroadcastDraftAudience | undefined;
}) {
  if (!audience?.warning) return null;
  const serious = audience.warning !== "MORE_THAN_ONE_DAY";
  return (
    <div
      role="status"
      className={`flex items-start gap-2 rounded-2xl border p-3 text-sm ${
        serious
          ? "bg-red-50 border-red-200 text-red-800"
          : "bg-amber-50 border-amber-200 text-amber-900"
      }`}
    >
      <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
      <p>{capacityMessage(audience.warning, audience.capacity, audience.daysToFinish)}</p>
    </div>
  );
}

/**
 * Who gets the campaign. Every choice shows its exact count, worked out when the screen opened. For a draft
 * that is already saved, the saved audience's own count and capacity warning are shown underneath.
 */
export function AudiencePicker({
  value,
  comicId,
  onChange,
  savedId,
  saveNeeded,
  wentTo,
}: {
  value: AudienceKey;
  comicId: string;
  onChange: (audience: AudienceKey, comicId: string) => void;
  /** The saved draft whose exact count is shown, or null for a new one. */
  savedId: string | null;
  /** The chosen audience differs from what is saved, so the saved count would be for the old choice. */
  saveNeeded: boolean;
  /** For a campaign that has started or is cancelled: how many it went to. The live counts no longer apply. */
  wentTo: number | null;
}) {
  const segments = useBroadcastSegments(
    value === "BOUGHT_COMIC" && comicId ? comicId : null,
    wentTo === null,
  );
  const comics = useComics();
  const draft = useBroadcastDraftAudience(savedId, !saveNeeded);

  const countOf = (key: AudienceKey): number | null | undefined => {
    const d = segments.data;
    if (!d) return undefined;
    if (key === "OPTED_IN_ONLY") return d.optedInOnly;
    if (key === "OPTED_IN_AND_CUSTOMERS") return d.optedInAndCustomers;
    return d.segments[key];
  };

  return (
    <fieldset className="space-y-2">
      <legend className="text-sm font-semibold text-neutral-900">Who gets it</legend>
      {wentTo === null && segments.isError ? (
        <p role="alert" className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-2xl p-3">
          Could not load the audience counts, so the numbers below are missing.{" "}
          <RetryButton onRetry={() => segments.refetch()} className="underline font-semibold">
            Try again
          </RetryButton>
        </p>
      ) : null}
      {CHOICES.map(({ key, label, hint }) => {
        const count = countOf(key);
        return (
          <div key={key}>
            <label className="flex items-start gap-2 text-sm text-neutral-800 cursor-pointer">
              <input
                type="radio"
                name="audience"
                checked={value === key}
                onChange={() => onChange(key, comicId)}
                className="mt-1 accent-[#914A8C]"
              />
              <span>
                {label}{" "}
                {wentTo !== null ? (
                  value === key ? (
                    <strong>
                      (went to {wentTo} {wentTo === 1 ? "person" : "people"})
                    </strong>
                  ) : null
                ) : count === undefined && !segments.isError ? (
                  <span
                    aria-label="Loading count"
                    className="inline-block align-middle h-4 w-10 rounded bg-[#F8E7D2] animate-pulse"
                  />
                ) : count === undefined ? null : (
                  <strong>({count === null ? "choose a book" : count})</strong>
                )}
                <span className="block text-xs text-neutral-500">{hint}</span>
              </span>
            </label>
            {key === "BOUGHT_COMIC" && value === key ? (
              <div className="ml-6 mt-2">
                <label htmlFor="audience-comic" className="sr-only">
                  Book
                </label>
                <select
                  id="audience-comic"
                  value={comicId}
                  onChange={(e) => onChange(key, e.target.value)}
                  disabled={comics.isLoading}
                  className="h-10 w-full max-w-sm rounded-xl border border-input bg-white px-3 text-sm"
                >
                  <option value="">
                    {comics.isLoading ? "Loading books…" : "Choose a book…"}
                  </option>
                  {(comics.data ?? []).map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.title}
                    </option>
                  ))}
                </select>
                {comics.isError ? (
                  <p className="text-xs text-red-600 mt-1">Could not load the books.</p>
                ) : null}
              </div>
            ) : null}
          </div>
        );
      })}
      <p className="text-xs text-neutral-500">
        People who unsubscribed, whose address bounced or who reported a mail as spam, and staff
        accounts are always left out. Everyone gets an unsubscribe link.
      </p>
      {wentTo === null && savedId !== null && !saveNeeded && draft.data ? (
        <div className="space-y-2 pt-1">
          <p className="text-sm text-neutral-800">
            Right now this campaign would go to <strong>{draft.data.count}</strong>{" "}
            {draft.data.count === 1 ? "person" : "people"}.
          </p>
          <CapacityNotice audience={draft.data} />
        </div>
      ) : null}
    </fieldset>
  );
}
