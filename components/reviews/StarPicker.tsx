"use client";

import { useState } from "react";
import { BOOK_REVIEW_MAX_STARS } from "@/app/types/bookReview";

const STAR_PATH = "M12 17.27L18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z";

const WORDS = ["", "Not good", "Could be better", "Good", "Very good", "Loved it"];

/**
 * Five stars to pick one from. Real radio buttons under the pictures, so the arrow keys, Tab, the space bar and a
 * screen reader all work as they do for any group of options; the stars are only the drawing of them.
 */
export default function StarPicker({
  value,
  onChange,
  invalid,
  describedBy,
}: {
  value: number;
  onChange: (rating: number) => void;
  invalid?: boolean;
  describedBy?: string;
}) {
  // The star under the finger or pointer is shown as if chosen, so the result is clear before the tap.
  const [hover, setHover] = useState(0);
  const shown = hover || value;

  return (
    <fieldset aria-describedby={describedBy}>
      <legend className={`text-sm font-bold mb-2 ${invalid ? "text-red-600" : "text-neutral-900"}`}>Your rating</legend>
      <div className="flex items-center gap-1" onMouseLeave={() => setHover(0)}>
        {Array.from({ length: BOOK_REVIEW_MAX_STARS }, (_, i) => i + 1).map((star) => (
          <label
            key={star}
            onMouseEnter={() => setHover(star)}
            className="relative w-11 h-11 flex items-center justify-center cursor-pointer"
          >
            <input
              type="radio"
              name="rating"
              value={star}
              checked={value === star}
              onChange={() => {
                setHover(0);
                onChange(star);
              }}
              className="peer sr-only"
            />
            <span className="absolute inset-0 rounded-full peer-focus-visible:ring-4 peer-focus-visible:ring-[#3F3C95]" />
            <svg
              aria-hidden="true"
              className={`relative w-9 h-9 fill-current transition-transform motion-reduce:transition-none hover:scale-110 ${
                star <= shown ? "text-yellow-400" : "text-gray-300"
              }`}
              viewBox="0 0 24 24"
            >
              <path d={STAR_PATH} />
            </svg>
            <span className="sr-only">
              {star} {star === 1 ? "star" : "stars"}, {WORDS[star]}
            </span>
          </label>
        ))}
        <span aria-hidden="true" className="ml-2 text-sm font-semibold text-[#914A8C] min-h-5">
          {WORDS[shown]}
        </span>
      </div>
    </fieldset>
  );
}
