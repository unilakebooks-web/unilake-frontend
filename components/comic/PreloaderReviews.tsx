"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Play } from "lucide-react";
import { hankenGrotesk } from "@/app/fonts";
import GoogleReviewCard from "@/components/reviews/GoogleReviewCard";
import { shapeOf, type Shape } from "@/components/reviews/ReviewVideo";
import { useVideoPlayback } from "@/hooks/useVideoPlayback";
import { useSwipe } from "@/hooks/useSwipe";
import { usePublicCustomerReviews, usePublicGoogleReviews } from "@/hooks/usePublicContent";
import { playOrFallBackToMuted } from "@/lib/videoPlay";
import type { CustomerReview } from "@/app/types/customerReview";
import type { GoogleReview } from "@/app/types/googleReview";

/** How long each card stays before the next one. A playing video holds the rotation until it stops. */
const ROTATE_MS = 8000;

/** The wait is under a minute, so only the first few of each list are ever reached. */
const MAX_EACH = 5;

type Slide =
  | { kind: "review"; id: string; review: GoogleReview }
  | { kind: "video"; id: string; video: CustomerReview };

/** The ones the admin left on for this screen. A list from a server that has no such choice yet is shown whole. */
function onWaitScreen<T extends { showOnWaitScreen?: boolean }>(items: T[]): T[] {
  return items.filter((item) => item.showOnWaitScreen !== false);
}

/** One review, one video, one review, and so on. When one list is shorter, the other carries on alone. */
function interleave(reviews: GoogleReview[], videos: CustomerReview[]): Slide[] {
  const out: Slide[] = [];
  const length = Math.max(reviews.length, videos.length);
  for (let i = 0; i < length; i++) {
    const review = reviews[i];
    const video = videos[i];
    if (review) out.push({ kind: "review", id: `r-${review.id}`, review });
    if (video) out.push({ kind: "video", id: `v-${video.id}`, video });
  }
  return out;
}

// A phone video is the usual shape; the frame follows the file once its header has arrived.
const VIDEO_FRAMES: Record<Shape, string> = {
  vertical: "h-[300px] aspect-[9/16]",
  square: "h-[260px] aspect-square",
  horizontal: "w-[min(100%,340px)] aspect-video",
};

/**
 * A customer video: its first picture, the name and a play button until it is tapped, the way the home page shows its
 * videos. Only the file's header and first picture are read before the tap (one card is on screen at a time), and
 * nothing plays by itself.
 */
function VideoSlide({ video, onActive }: { video: CustomerReview; onActive: (active: boolean) => void }) {
  const [started, setStarted] = useState(false);
  const [shape, setShape] = useState<Shape>("vertical");
  const videoRef = useRef<HTMLVideoElement>(null);
  useVideoPlayback(videoRef, video.videoUrl);

  useEffect(() => {
    if (!started || !videoRef.current) return;
    // The tap is what allows sound; a browser that still refuses gets it muted (the controls turn it on).
    void playOrFallBackToMuted(videoRef.current, () => {}).then((played) => {
      if (!played) {
        setStarted(false);
        onActive(false);
      }
    });
    // Only the tap starts it; the callback is new on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [started]);

  const stop = () => {
    setStarted(false);
    onActive(false);
  };

  return (
    <div className={`relative ${VIDEO_FRAMES[shape]} max-w-full rounded-[24px] overflow-hidden border-[3px] border-black bg-black shadow-[5px_5px_0px_rgba(0,0,0,0.15)]`}>
      <video
        ref={videoRef}
        src={video.videoUrl}
        controls={started}
        playsInline
        preload="metadata"
        aria-label={`${video.customerName}'s video review`}
        onLoadedMetadata={() => {
          const found = videoRef.current ? shapeOf(videoRef.current) : null;
          if (found) setShape(found);
        }}
        onEnded={stop}
        // Paused any other way too (by hand, scrolled past, another video started): the cards move on again.
        onPause={stop}
        className="w-full h-full object-contain"
      />
      {!started && (
        <button
          type="button"
          onClick={() => {
            setStarted(true);
            onActive(true);
          }}
          aria-label={`Play ${video.customerName}'s video review`}
          className="absolute inset-0 flex flex-col items-center justify-end gap-1 px-4 pb-4 text-white bg-gradient-to-t from-black/75 via-black/10 to-transparent cursor-pointer"
        >
          <span className="absolute inset-0 m-auto w-14 h-14 rounded-full bg-white/30 backdrop-blur-[2px] flex items-center justify-center shadow-lg">
            <Play className="w-7 h-7 fill-current ml-0.5" />
          </span>
          <span className={`${hankenGrotesk.className} font-extrabold text-base leading-tight text-center`}>
            {video.customerName}
          </span>
          <span className={`${hankenGrotesk.className} text-xs text-white/85 text-center line-clamp-2`}>
            {video.description}
          </span>
        </button>
      )}
    </div>
  );
}

/**
 * Under the progress bar of the wait page: a customer video and a Google review in turn, so the minute goes by reading
 * and watching instead of staring at a bar. Both lists are the cached public ones the home page reads (the review list
 * is shared with the reviews further down this page), so this adds no new kind of request. With nothing to show it
 * draws nothing, and the facts and the bar above are unaffected.
 */
export default function PreloaderReviews() {
  const { data: allReviews = [] } = usePublicGoogleReviews();
  const { data: allVideos = [] } = usePublicCustomerReviews();
  const slides = useMemo(
    () => interleave(onWaitScreen(allReviews).slice(0, MAX_EACH), onWaitScreen(allVideos).slice(0, MAX_EACH)),
    [allReviews, allVideos]
  );

  const [index, setIndex] = useState(0);
  const [videoActive, setVideoActive] = useState(false);

  useEffect(() => {
    // One card has nothing to rotate to, and a playing video must not be taken away from the visitor.
    if (slides.length <= 1 || videoActive) return;
    // A visitor who asked their device for less motion gets the first card and no rotation.
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = setTimeout(() => setIndex((i) => i + 1), ROTATE_MS);
    return () => clearTimeout(id);
  }, [index, slides.length, videoActive]);

  // A finger swipe steps through the cards too (and starts the wait for the next turn again), except away from a
  // playing video, which the rotation leaves alone as well.
  const canStep = slides.length > 1 && !videoActive;
  const swipe = useSwipe(
    () => canStep && setIndex((i) => i + slides.length - 1),
    () => canStep && setIndex((i) => i + 1)
  );

  if (slides.length === 0) return null;

  // Modulo, so a list that changes size meanwhile never leaves the index out of range.
  const position = index % slides.length;
  const slide = slides[position]!;

  // An arrow or a dot is a clear choice, so unlike a swipe it also leaves a playing video (changing the card stops it).
  const goTo = (next: number) => {
    // The card already showing: nothing changes, so a playing video is left alone.
    if ((next + slides.length) % slides.length === position) return;
    setVideoActive(false);
    setIndex((next + slides.length) % slides.length);
  };

  return (
    <div className="w-full max-w-lg flex flex-col items-center mb-6">
      {/* A fixed height so a taller card never pushes the page below it around while the cards change. */}
      <div
        className="w-full min-h-[400px] flex items-center justify-center px-6 pt-8 pb-4 animate-in fade-in duration-500 motion-reduce:animate-none"
        key={slide.id}
        {...swipe}
      >
        {slide.kind === "review" ? (
          <div className="w-full max-w-[340px]">
            <GoogleReviewCard review={slide.review} />
          </div>
        ) : (
          <VideoSlide video={slide.video} onActive={setVideoActive} />
        )}
      </div>

      {/* Arrows and dots on every screen size: on a laptop they move the cards, and on a phone they also show that a
          swipe left or right does. Same arrows as the review videos on the home page, same dots as a book's pictures. */}
      {slides.length > 1 && (
        <div className="flex items-center justify-center gap-2 sm:gap-3">
          <button
            type="button"
            onClick={() => goTo(position - 1)}
            aria-label="Previous review"
            className="w-9 h-9 sm:w-10 sm:h-10 md:w-12 md:h-12 shrink-0 rounded-full bg-[#914B8C] flex items-center justify-center text-white shadow-md transition-all duration-300 motion-reduce:transition-none hover:scale-110 hover:bg-[#7d3f78] active:scale-95 cursor-pointer"
          >
            <ChevronLeft className="w-6 h-6" />
          </button>
          <div className="flex items-center" role="group" aria-label="Choose a review">
            {slides.map((item, i) => (
              <button
                key={item.id}
                type="button"
                onClick={() => goTo(i)}
                aria-label={`Go to ${item.kind === "video" ? "video" : "review"} ${i + 1} of ${slides.length}`}
                aria-current={i === position ? "true" : undefined}
                className="group flex h-6 min-w-5 items-center justify-center cursor-pointer"
              >
                <span
                  className={`transition-all duration-300 motion-reduce:transition-none rounded-full ${
                    i === position ? "w-6 h-2 bg-[#914A8C]" : "w-2 h-2 bg-[#914A8C]/30 group-hover:bg-[#914A8C]/50"
                  }`}
                />
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => goTo(position + 1)}
            aria-label="Next review"
            className="w-9 h-9 sm:w-10 sm:h-10 md:w-12 md:h-12 shrink-0 rounded-full bg-[#914B8C] flex items-center justify-center text-white shadow-md transition-all duration-300 motion-reduce:transition-none hover:scale-110 hover:bg-[#7d3f78] active:scale-95 cursor-pointer"
          >
            <ChevronRight className="w-6 h-6" />
          </button>
        </div>
      )}
    </div>
  );
}
