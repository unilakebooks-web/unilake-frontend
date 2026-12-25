"use client";

import { useState } from "react";
import Image from "next/image";
import { hankenGrotesk } from "@/app/fonts";
import { MAX_RATING, type GoogleReview } from "@/app/types/googleReview";

/** A review longer than this is cut after a few lines until "Read more" is pressed, so one long text cannot stretch its row. */
const LONG_REVIEW_CHARS = 500;

/** One review card of the "What parents say" lists: the home page, the pages that end with it and the book page. */
export default function GoogleReviewCard({ review }: { review: GoogleReview }) {
  const [expanded, setExpanded] = useState(false);
  const isLong = review.reviewText.length > LONG_REVIEW_CHARS;

  return (
    <div className="flex justify-center">
      {/* Wobbly outline bubble card */}
      <div
        className="
          relative
          w-full
          max-w-[340px]
          bg-white
          border-[3px] border-black
          rounded-tr-[45px] rounded-bl-[45px]
          rounded-tl-[12px] rounded-br-[12px]
          pt-10 pb-8 px-8
          shadow-[5px_5px_0px_rgba(0,0,0,0.15)]
          transition-all duration-300
          hover:scale-[1.02]
          hover:shadow-[8px_8px_0px_rgba(0,0,0,0.2)]
        "
      >
        {/* Circle baby avatar mounted on the top-left */}
        <div
          className="
            absolute
            -top-6
            -left-6
            w-16
            h-16
            rounded-full
            border-[3px] border-black
            overflow-hidden
            bg-white
            shadow-md
            z-20
          "
        >
          <Image
            src={review.imageUrl}
            alt={review.imageAlt || review.customerName}
            fill
            sizes="64px"
            className="object-cover"
          />
        </div>

        {/* Stars Row - fills `rating` stars and greys out the rest.
            Previously hardcoded to five filled stars, which would
            have shown every review as 5/5 regardless of its rating. */}
        <div
          className="flex items-center gap-0.5 mb-4 pl-6"
          role="img"
          aria-label={`${review.rating} out of ${MAX_RATING} stars`}
        >
          {Array.from({ length: MAX_RATING }, (_, i) => i + 1).map(
            (star) => (
              <svg
                key={star}
                className={`w-6 h-6 fill-current ${
                  star <= review.rating
                    ? "text-yellow-400"
                    : "text-gray-300"
                }`}
                viewBox="0 0 24 24"
              >
                <path d="M12 17.27L18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z" />
              </svg>
            )
          )}
        </div>

        {/* Review Text */}
        <p className={`${hankenGrotesk.className} text-[#333333] text-sm sm:text-base font-medium leading-relaxed ${isLong ? "mb-2" : "mb-5"} ${isLong && !expanded ? "line-clamp-6" : ""}`}>
          {review.reviewText}
        </p>
        {isLong && (
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            aria-expanded={expanded}
            className={`${hankenGrotesk.className} mb-5 text-sm font-bold text-[#914A8C] underline underline-offset-2 hover:text-[#7d3f78] cursor-pointer`}
          >
            {expanded ? "Show less" : "Read more"}
          </button>
        )}

        {/* Author Name */}
        <h3 className={`${hankenGrotesk.className} text-[#000000] font-extrabold text-base sm:text-lg`}>
          {review.customerName}
        </h3>

        {/* Solid Black Quotation Mark in bottom-right */}
        <div
          className="
            absolute
            -bottom-5
            -right-4
            w-12
            h-12
            bg-black
            rounded-full
            flex items-center justify-center
            shadow-md
            z-20
          "
        >
          <span className="text-white text-3xl font-serif leading-none mt-2 select-none">
            ”
          </span>
        </div>
      </div>
    </div>
  );
}
