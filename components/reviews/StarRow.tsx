import { MAX_RATING } from "@/app/types/googleReview";

const STAR_PATH = "M12 17.27L18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z";

/** A read-only row of stars: `rating` filled, the rest grey. One label for screen readers, the drawn stars are hidden. */
export default function StarRow({ rating, className = "w-6 h-6" }: { rating: number; className?: string }) {
  return (
    <div className="flex items-center gap-0.5" role="img" aria-label={`${rating} out of ${MAX_RATING} stars`}>
      {Array.from({ length: MAX_RATING }, (_, i) => i + 1).map((star) => (
        <svg
          key={star}
          aria-hidden="true"
          className={`${className} fill-current ${star <= rating ? "text-yellow-400" : "text-gray-300"}`}
          viewBox="0 0 24 24"
        >
          <path d={STAR_PATH} />
        </svg>
      ))}
    </div>
  );
}
