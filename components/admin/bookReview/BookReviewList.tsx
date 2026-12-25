"use client";

import { Eye, EyeOff, Loader2, MessageSquareQuote, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import StarRow from "@/components/reviews/StarRow";
import { STATUS_LABELS } from "@/components/admin/bookReview/BookReviewFilters";
import type { AdminBookReview, BookReviewStatus } from "@/app/types/bookReview";

const STATUS_STYLES: Record<BookReviewStatus, string> = {
  PENDING: "bg-amber-100 text-amber-800",
  PUBLISHED: "bg-emerald-100 text-emerald-700",
  HIDDEN: "bg-neutral-200 text-neutral-600",
};

interface BookReviewListProps {
  reviews: AdminBookReview[];
  busyId: string | null;
  hasFilters: boolean;
  onSetStatus: (review: AdminBookReview, status: "PUBLISHED" | "HIDDEN") => void;
  onDelete: (review: AdminBookReview) => void;
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" });
}

export function BookReviewList({ reviews, busyId, hasFilters, onSetStatus, onDelete }: BookReviewListProps) {
  if (reviews.length === 0) {
    return (
      <div className="bg-white/70 backdrop-blur-sm rounded-3xl border border-[#914A8C]/15 p-12 text-center">
        <MessageSquareQuote className="w-10 h-10 text-[#914A8C]/40 mx-auto mb-3" />
        <h3 className="font-bold text-neutral-900 mb-1">{hasFilters ? "No reviews match these filters" : "No book reviews yet"}</h3>
        <p className="text-sm text-neutral-500">
          {hasFilters
            ? "Try other filters, or press Clear."
            : "Reviews from buyers appear here after they use the link in the review request email."}
        </p>
      </div>
    );
  }

  return (
    <ul className="space-y-4">
      {reviews.map((review) => {
        const isBusy = busyId === review.id;
        return (
          <li
            key={review.id}
            className="flex flex-col lg:flex-row lg:items-start justify-between gap-4 p-5 bg-white/70 backdrop-blur-sm rounded-2xl border border-[#914A8C]/15 shadow-sm"
          >
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-x-3 gap-y-1 flex-wrap">
                <h3 className="font-bold text-neutral-900 leading-tight break-words">{review.comicTitle}</h3>
                <span className={`text-xs font-bold px-2.5 py-0.5 rounded-full ${STATUS_STYLES[review.status]}`}>
                  {STATUS_LABELS[review.status]}
                </span>
              </div>
              <div className="flex items-center gap-x-3 gap-y-1 flex-wrap mt-2">
                <StarRow rating={review.rating} className="w-4 h-4" />
                <span className="text-sm text-neutral-700 font-semibold break-words">{review.displayName}</span>
                <span className="text-xs text-neutral-500">{formatDate(review.createdAt)}</span>
              </div>
              <p className="text-sm text-neutral-700 mt-2 whitespace-pre-line break-words">{review.text}</p>
              {review.status === "PUBLISHED" && !review.visibleOnSite && (
                <p className="text-xs text-amber-700 font-semibold mt-2">
                  Published, but not shown on the website: it is below the minimum number of stars.
                </p>
              )}
            </div>

            <div className="flex items-center gap-2 shrink-0 flex-wrap">
              {review.status !== "PUBLISHED" && (
                <Button
                  disabled={isBusy}
                  onClick={() => onSetStatus(review, "PUBLISHED")}
                  className="rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold h-10 px-4 cursor-pointer"
                >
                  {isBusy ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Eye className="w-4 h-4 mr-2" />}
                  Publish
                </Button>
              )}
              {review.status !== "HIDDEN" && (
                <Button
                  variant="outline"
                  disabled={isBusy}
                  onClick={() => onSetStatus(review, "HIDDEN")}
                  className="rounded-xl border-neutral-300 font-semibold h-10 px-4 cursor-pointer"
                >
                  {isBusy ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <EyeOff className="w-4 h-4 mr-2" />}
                  Hide
                </Button>
              )}
              <button
                type="button"
                disabled={isBusy}
                onClick={() => onDelete(review)}
                className="p-2.5 rounded-xl text-neutral-500 hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer disabled:opacity-50"
                aria-label={`Delete the review of ${review.comicTitle} by ${review.displayName}`}
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
