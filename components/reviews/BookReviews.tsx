"use client";

import { useRef } from "react";
import { chauPhilomeneOne } from "@/app/fonts";
import GoogleReviewCard from "@/components/reviews/GoogleReviewCard";
import { useNearViewport } from "@/hooks/useNearViewport";
import { usePublicComicGoogleReviews } from "@/hooks/usePublicContent";

/**
 * The reviews the admin picked for this one book, on its page. The list is only asked for once the visitor scrolls
 * close, and a book with no picked reviews shows nothing at all (the reviews of every book still follow further down).
 */
export default function BookReviews({ comicId }: { comicId: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const isNear = useNearViewport(ref);
  const { data: reviews = [] } = usePublicComicGoogleReviews(comicId, isNear);

  return (
    <div ref={ref} className="w-full min-h-px">
      {reviews.length > 0 && (
        <section className="bg-[#F8E7D2] pt-8 pb-10 md:pb-14">
          <div className="max-w-7xl mx-auto px-8 sm:px-12 lg:px-16">
            <h2
              className={`${chauPhilomeneOne.className} text-3xl md:text-4xl text-center text-[#914A8C] mb-12`}
            >
              What parents say about this book
            </h2>
            <div className="flex flex-wrap justify-center gap-y-14 gap-x-10 lg:gap-x-12">
              {reviews.map((review) => (
                <div key={review.id} className="w-full sm:w-[340px]">
                  <GoogleReviewCard review={review} />
                </div>
              ))}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
