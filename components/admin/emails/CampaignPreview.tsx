"use client";

import { useState } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { useBroadcastPreview } from "@/hooks/useEmails";

import { emailErrorMessage } from "./campaignModel";
import { card } from "./EmailField";

const VIEWS = [
  { key: "desktop", label: "Desktop", width: 640 },
  { key: "phone", label: "Phone", width: 375 },
  { key: "text", label: "Plain text", width: 0 },
] as const;

/** The email as it will arrive: the full page in a frame at desktop or phone width, or its plain text part. */
export function CampaignPreview({ id }: { id: string }) {
  const preview = useBroadcastPreview(id, true);
  const [view, setView] = useState<(typeof VIEWS)[number]["key"]>("desktop");
  const current = VIEWS.find((v) => v.key === view)!;

  return (
    <section className={card} aria-label="Preview">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <h3 className="font-bold text-neutral-900">Preview</h3>
        <div className="flex gap-1" role="group" aria-label="Preview view">
          {VIEWS.map((v) => (
            <button
              key={v.key}
              type="button"
              aria-pressed={view === v.key}
              onClick={() => setView(v.key)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-full border transition-colors ${
                view === v.key
                  ? "bg-[#914A8C] border-[#914A8C] text-white"
                  : "bg-white border-[#914A8C]/25 text-neutral-700 hover:border-[#914A8C]/60"
              }`}
            >
              {v.label}
            </button>
          ))}
        </div>
      </div>
      {preview.isLoading ? (
        <Skeleton className="h-64 w-full bg-[#F8E7D2]/60" />
      ) : preview.data ? (
        <>
          <p className="text-sm text-neutral-700">
            From:{" "}
            <strong>
              {preview.data.fromName} &lt;{preview.data.fromAddress}&gt;
            </strong>
          </p>
          <p className="text-sm text-neutral-700 mb-3">
            Subject: <strong>{preview.data.subject}</strong>
          </p>
          {view === "text" ? (
            <pre className="whitespace-pre-wrap break-words text-xs sm:text-sm text-neutral-800 bg-white rounded-xl border border-neutral-200 p-4 max-h-[520px] overflow-auto font-mono">
              {preview.data.text}
            </pre>
          ) : (
            <div className="overflow-x-auto rounded-xl bg-neutral-100 p-2 sm:p-4">
              <iframe
                title={`Email preview, ${current.label.toLowerCase()} width`}
                sandbox=""
                srcDoc={preview.data.html}
                style={{ width: view === "phone" ? `min(${current.width}px, 100%)` : current.width }}
                className="mx-auto block max-w-none h-[560px] rounded-lg border border-neutral-200 bg-white"
              />
            </div>
          )}
          <p className="text-xs text-neutral-500 mt-2">
            In a real send the unsubscribe link is personal to each person, and links are tracked.
          </p>
        </>
      ) : (
        <p className="text-sm text-red-600">
          {emailErrorMessage(preview.error, "Could not load the preview.")}
        </p>
      )}
    </section>
  );
}
