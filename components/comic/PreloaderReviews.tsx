"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Play } from "lucide-react";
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
 * What a customer video looks like until it is tapped: a card with the name and a play button. The video file is not
 * asked for at all before the tap, so the wait page stays light and nothing plays by itself.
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

  if (!started) {
    return (
      <button
        type="button"
        onClick={() => {
          setStarted(true);
          onActive(true);
        }}
        aria-label={`Play ${video.customerName}'s video review`}
        className={`relative ${VIDEO_FRAMES.vertical} max-w-full rounded-[24px] overflow-hidden border-[3px] border-black bg-gradient-to-b from-[#914A8C] to-[#3F3C95] text-white flex flex-col items-center justify-center gap-3 px-4 shadow-[5px_5px_0px_rgba(0,0,0,0.15)] cursor-pointer`}
      >
        <span className="w-14 h-14 rounded-full bg-white/30 flex items-center justify-center shadow-lg">
          <Play className="w-7 h-7 fill-current ml-0.5" />
        </span>
        <span className={`${hankenGrotesk.className} font-extrabold text-base leading-tight text-center`}>
          {video.customerName}
        </span>
        <span className={`${hankenGrotesk.className} text-xs text-white/85 text-center line-clamp-3`}>
          {video.description}
        </span>
      </button>
    );
  }

  return (
    <div className={`${VIDEO_FRAMES[shape]} max-w-full rounded-[24px] overflow-hidden border-[3px] border-black bg-black`}>
      <video
        ref={videoRef}
        src={video.videoUrl}
        controls
        playsInline
        preload="auto"
        aria-label={`${video.customerName}'s video review`}
        onLoadedMetadata={() => {
          const found = videoRef.current ? shapeOf(videoRef.current) : null;
          if (found) setShape(found);
        }}
        onEnded={stop}
        className="w-full h-full object-contain"
      />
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
    () => interleave(allReviews.slice(0, MAX_EACH), allVideos.slice(0, MAX_EACH)),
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
  const slide = slides[index % slides.length]!;

  return (
    // A fixed height so a taller card never pushes the page below it around while the cards change.
    <div
      className="w-full max-w-lg min-h-[400px] flex items-center justify-center px-6 pt-8 pb-4 mb-6 animate-in fade-in duration-500 motion-reduce:animate-none"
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
  );
}
