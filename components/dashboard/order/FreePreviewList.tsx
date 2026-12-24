"use client";

import Link from "next/link";
import { format } from "date-fns";
import { BookOpen, Sparkles } from "lucide-react";
import { useUserFreePreviews } from "@/hooks/useOrders";
import type { UserFreePreview } from "@/app/types/order";
import { OrderCoverImage } from "./OrderCoverImage";

function FreePreviewCard({ preview }: { preview: UserFreePreview }) {
  const Icon = preview.ready ? BookOpen : Sparkles;
  return (
    <div className="flex flex-col p-5 bg-white rounded-2xl border-2 border-[#914A8C]/20 hover:border-[#914A8C]/40 shadow-sm transition-all">
      <div className="flex gap-4">
        <OrderCoverImage
          generatedCover={preview.generatedCover}
          comic={preview.comic}
          longEdgePx={85}
        />

        <div className="flex-1 min-w-0 space-y-2">
          <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-2">
            <h3 className="min-w-0 break-words font-bold text-gray-900 leading-tight">
              {preview.comic.title}
            </h3>
            <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-bold border bg-[#914A8C]/10 text-[#914A8C] border-[#914A8C]/30 max-w-full">
              Free Preview
            </span>
          </div>

          {preview.childName && (
            <div className="text-sm text-gray-500 break-words">For {preview.childName}</div>
          )}
          <div className="text-sm text-gray-500">
            Started {format(new Date(preview.createdAt), "d MMM yyyy")}
          </div>
        </div>
      </div>

      <div className="mt-5 pt-4 border-t border-gray-100 space-y-3">
        <p className="text-sm font-medium text-[#914A8C]">
          {preview.ready
            ? "Your free preview is ready. Open it to buy the book."
            : "We're still making your preview pages."}
        </p>
        <p className="text-sm text-gray-500">
          Kept until {format(new Date(preview.expiresAt), "d MMM yyyy")}
        </p>
        <Link
          href={`/personalize/${preview.sessionId}/preview`}
          className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#914A8C] hover:bg-[#7a3e75] text-white font-bold text-sm rounded-xl transition-colors shadow-sm"
        >
          <Icon size={16} />
          {preview.ready ? "View Preview" : "View Progress"}
        </Link>
      </div>
    </div>
  );
}

/** The customer's free previews that have no order yet. Draws nothing when there are none. */
export function FreePreviewList() {
  const { data: previews } = useUserFreePreviews();
  if (!previews?.length) return null;

  return (
    <section className="space-y-3">
      <h2 className="text-lg font-bold text-gray-900">Free previews</h2>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {previews.map((preview) => (
          <FreePreviewCard key={preview.sessionId} preview={preview} />
        ))}
      </div>
    </section>
  );
}
