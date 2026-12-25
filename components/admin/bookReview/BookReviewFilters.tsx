"use client";

import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { useComics } from "@/hooks/useComics";
import type { BookReviewStatus } from "@/app/types/bookReview";

export const STATUS_LABELS: Record<BookReviewStatus, string> = {
  PENDING: "Waiting for approval",
  PUBLISHED: "Published",
  HIDDEN: "Hidden",
};

export type BookReviewFilterValues = {
  status: BookReviewStatus | "ALL";
  rating: string;
  comicId: string;
};

interface BookReviewFiltersProps {
  values: BookReviewFilterValues;
  onChange: (values: BookReviewFilterValues) => void;
}

export function BookReviewFilters({ values, onChange }: BookReviewFiltersProps) {
  const { data: comics = [] } = useComics();
  const hasActiveFilters = values.status !== "ALL" || values.rating !== "ALL" || values.comicId !== "ALL";
  const comicTitle = comics.find((c) => c.id === values.comicId)?.title;

  return (
    <div className="flex flex-col sm:flex-row sm:flex-wrap gap-3 items-center bg-white/60 backdrop-blur-sm p-3 rounded-2xl border border-[#914A8C]/15 shadow-sm">
      <Select value={values.status} onValueChange={(val) => onChange({ ...values, status: (val as BookReviewFilterValues["status"]) || "ALL" })}>
        <SelectTrigger aria-label="Status" className="w-full sm:w-[210px] h-10 rounded-xl bg-white border-neutral-200">
          <SelectValue placeholder="Status">{values.status === "ALL" ? "All statuses" : STATUS_LABELS[values.status]}</SelectValue>
        </SelectTrigger>
        <SelectContent className="rounded-xl">
          <SelectItem value="ALL">All statuses</SelectItem>
          {(Object.keys(STATUS_LABELS) as BookReviewStatus[]).map((s) => (
            <SelectItem key={s} value={s}>
              {STATUS_LABELS[s]}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      <Select value={values.rating} onValueChange={(val) => onChange({ ...values, rating: val || "ALL" })}>
        <SelectTrigger aria-label="Stars" className="w-full sm:w-[150px] h-10 rounded-xl bg-white border-neutral-200">
          <SelectValue placeholder="Stars">
            {values.rating === "ALL" ? "All stars" : `${values.rating} ${values.rating === "1" ? "star" : "stars"}`}
          </SelectValue>
        </SelectTrigger>
        <SelectContent className="rounded-xl">
          <SelectItem value="ALL">All stars</SelectItem>
          {[5, 4, 3, 2, 1].map((n) => (
            <SelectItem key={n} value={String(n)}>
              {n} {n === 1 ? "star" : "stars"}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      <Select value={values.comicId} onValueChange={(val) => onChange({ ...values, comicId: val || "ALL" })}>
        <SelectTrigger aria-label="Book" className="w-full sm:w-[260px] h-10 rounded-xl bg-white border-neutral-200">
          <SelectValue placeholder="Book">{values.comicId === "ALL" ? "All books" : comicTitle ?? "Selected book"}</SelectValue>
        </SelectTrigger>
        <SelectContent className="rounded-xl">
          <SelectItem value="ALL">All books</SelectItem>
          {comics.map((comic) => (
            <SelectItem key={comic.id} value={comic.id}>
              {comic.title}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      {hasActiveFilters && (
        <Button
          variant="ghost"
          onClick={() => onChange({ status: "ALL", rating: "ALL", comicId: "ALL" })}
          className="h-10 px-3 text-neutral-500 hover:text-neutral-900 rounded-xl shrink-0"
        >
          Clear
        </Button>
      )}
    </div>
  );
}
