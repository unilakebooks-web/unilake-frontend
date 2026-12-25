"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { BadgeCheck, ChevronLeft, ChevronRight } from "lucide-react";
import { chauPhilomeneOne, hankenGrotesk } from "@/app/fonts";
import StarRow from "@/components/reviews/StarRow";
import { useNearViewport } from "@/hooks/useNearViewport";
import { usePublicComicBookReviews } from "@/hooks/usePublicContent";
import type { PublicBookReview } from "@/app/types/bookReview";

/** The gap between two cards, in px (the `gap-6` of the row below). */
const GAP = 24;

/** A longer review is cut after a few lines until "Read more" is pressed. */
const LONG_TEXT = 260;

/** The mouse has to move this far before it counts as a drag and not a click. */
const DRAG_THRESHOLD = 6;

function reviewMonth(iso: string | null): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleDateString("en-IN", { month: "long", year: "numeric", timeZone: "Asia/Kolkata" });
}

function ReviewCard({ review }: { review: PublicBookReview }) {
  const [open, setOpen] = useState(false);
  const long = review.text.length > LONG_TEXT;
  const month = reviewMonth(review.publishedAt);

  return (
    <article
      className="
        snap-center shrink-0
        w-[85%] sm:w-[400px] lg:w-[440px]
        bg-white
        border-[3px] border-black
        rounded-tr-[45px] rounded-bl-[45px]
        rounded-tl-[12px] rounded-br-[12px]
        shadow-[5px_5px_0px_rgba(0,0,0,0.15)]
        p-6 sm:p-8
        flex flex-col
      "
    >
      <StarRow rating={review.rating} className="w-7 h-7" />

      <blockquote className="mt-4 flex-1">
        <p
          className={`${hankenGrotesk.className} text-[#222222] text-lg md:text-xl font-medium leading-relaxed whitespace-pre-line break-words ${
            long && !open ? "line-clamp-6" : ""
          }`}
        >
          {review.text}
        </p>
        {long && (
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            className={`${hankenGrotesk.className} mt-2 text-sm font-bold text-[#914A8C] underline underline-offset-2 hover:text-[#7d3f78] cursor-pointer`}
          >
            {open ? "Show less" : "Read more"}
          </button>
        )}
      </blockquote>

      <div className="mt-5 pt-4 border-t border-neutral-200">
        <p className={`${hankenGrotesk.className} text-[#000000] font-extrabold text-base sm:text-lg break-words`}>
          {review.displayName}
        </p>
        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
          <span
            className={`${hankenGrotesk.className} inline-flex items-center gap-1 text-xs sm:text-sm font-bold text-[#3F3C95]`}
          >
            <BadgeCheck className="w-4 h-4" aria-hidden="true" />
            Verified buyer
          </span>
          {month && <span className={`${hankenGrotesk.className} text-xs sm:text-sm text-neutral-500`}>{month}</span>}
        </div>
      </div>
    </article>
  );
}

/**
 * The reviews of the people who bought this book, on its page: a row of cards that snaps from one to the next.
 * It moves by swipe, by dragging with the mouse, by the arrow keys when the row has focus and by the two buttons,
 * which only exist when the cards do not all fit. Nothing moves by itself. With no approved reviews it draws nothing.
 *
 * Only the newest reviews are listed; the heading says whose they are and does not claim they are all of them.
 * No review markup for search engines is made from these (the page shows them to people only).
 */
export default function VerifiedBookReviews({ comicId }: { comicId: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const isNear = useNearViewport(ref);
  const { data } = usePublicComicBookReviews(comicId, isNear);
  // A failed fetch simply shows no section: this block is a nice to have and must never break the book page.
  const reviews = data?.reviews ?? [];

  const rowRef = useRef<HTMLDivElement>(null);
  const [canPrev, setCanPrev] = useState(false);
  const [canNext, setCanNext] = useState(false);
  const [dragging, setDragging] = useState(false);
  const drag = useRef<{ x: number; left: number; moved: boolean } | null>(null);

  const measure = useCallback(() => {
    const row = rowRef.current;
    if (!row) return;
    setCanPrev(row.scrollLeft > 1);
    setCanNext(row.scrollLeft + row.clientWidth < row.scrollWidth - 1);
  }, []);

  useEffect(() => {
    const row = rowRef.current;
    if (!row) return;
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(row);
    return () => observer.disconnect();
  }, [measure, reviews.length]);

  const step = (direction: 1 | -1) => {
    const row = rowRef.current;
    if (!row) return;
    const card = row.firstElementChild as HTMLElement | null;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    row.scrollBy({ left: direction * ((card?.offsetWidth ?? row.clientWidth) + GAP), behavior: reduce ? "auto" : "smooth" });
  };

  if (reviews.length === 0) return <div ref={ref} className="w-full min-h-px" />;

  const overflowing = canPrev || canNext;

  return (
    <div ref={ref} className="w-full min-h-px">
      <section className="bg-[#F8E7D2] pt-8 pb-10 md:pb-14" aria-labelledby="verified-reviews-heading">
        <div className="max-w-7xl mx-auto px-4 sm:px-12 lg:px-16">
          <h2
            id="verified-reviews-heading"
            className={`${chauPhilomeneOne.className} text-3xl md:text-4xl text-center text-[#914A8C]`}
          >
            Verified buyer reviews
          </h2>
          <p className={`${hankenGrotesk.className} text-center text-[#555555] font-medium mt-2 mb-10`}>
            From parents who bought this book
          </p>

          <div
            ref={rowRef}
            role="region"
            aria-roledescription="carousel"
            aria-label="Reviews from verified buyers"
            tabIndex={0}
            onScroll={measure}
            onKeyDown={(e) => {
              if (e.target !== e.currentTarget) return;
              if (e.key === "ArrowRight") {
                e.preventDefault();
                step(1);
              } else if (e.key === "ArrowLeft") {
                e.preventDefault();
                step(-1);
              }
            }}
            // A mouse drags the row like a finger would; touch already scrolls it natively.
            onPointerDown={(e) => {
              if (e.pointerType !== "mouse" || e.button !== 0 || !rowRef.current) return;
              drag.current = { x: e.clientX, left: rowRef.current.scrollLeft, moved: false };
            }}
            onPointerMove={(e) => {
              const start = drag.current;
              const row = rowRef.current;
              if (!start || !row) return;
              const dx = e.clientX - start.x;
              if (!start.moved && Math.abs(dx) < DRAG_THRESHOLD) return;
              if (!start.moved) {
                start.moved = true;
                setDragging(true);
              }
              row.scrollLeft = start.left - dx;
            }}
            onPointerUp={() => {
              drag.current = null;
              setDragging(false);
            }}
            onPointerLeave={() => {
              if (!drag.current) return;
              drag.current = null;
              setDragging(false);
            }}
            // A drag that ends over a button must not press it.
            onClickCapture={(e) => {
              if (drag.current?.moved) e.stopPropagation();
            }}
            className={`flex gap-6 overflow-x-auto pb-6 px-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#3F3C95]/50 rounded-2xl [&>:first-child]:ml-auto [&>:last-child]:mr-auto ${
              dragging ? "snap-none cursor-grabbing select-none" : "snap-x snap-mandatory"
            } ${overflowing ? "cursor-grab" : ""}`}
          >
            {reviews.map((review) => (
              <ReviewCard key={review.id} review={review} />
            ))}
          </div>

          {overflowing && (
            <div className="flex items-center justify-center gap-4 mt-4">
              <button
                type="button"
                onClick={() => step(-1)}
                disabled={!canPrev}
                aria-label="Previous reviews"
                className="w-12 h-12 rounded-full bg-[#914B8C] flex items-center justify-center text-white shadow-md transition-all duration-300 motion-reduce:transition-none hover:scale-110 hover:bg-[#7d3f78] active:scale-95 disabled:opacity-40 disabled:hover:scale-100 cursor-pointer disabled:cursor-default"
              >
                <ChevronLeft className="w-6 h-6" />
              </button>
              <div className="w-8 h-1 bg-[#914B8C] rounded-full" aria-hidden="true" />
              <button
                type="button"
                onClick={() => step(1)}
                disabled={!canNext}
                aria-label="Next reviews"
                className="w-12 h-12 rounded-full bg-[#914B8C] flex items-center justify-center text-white shadow-md transition-all duration-300 motion-reduce:transition-none hover:scale-110 hover:bg-[#7d3f78] active:scale-95 disabled:opacity-40 disabled:hover:scale-100 cursor-pointer disabled:cursor-default"
              >
                <ChevronRight className="w-6 h-6" />
              </button>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
