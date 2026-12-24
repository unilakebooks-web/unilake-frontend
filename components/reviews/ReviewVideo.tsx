"use client";

import { useEffect, useRef, useState } from "react";
import { useVideoPlayback } from "@/hooks/useVideoPlayback";
import { useNearViewport } from "@/hooks/useNearViewport";

export type Shape = "vertical" | "square" | "horizontal";

/**
 * The frame each kind of video is shown in. Horizontal videos fill the card as before. A vertical or square video gets
 * a frame of its own shape, centred on the card, so it is not shown as a small strip inside a wide player. The
 * vertical frame is capped in height (a phone video would otherwise be taller than the screen on a one-column
 * layout) and the square one in width.
 */
const FRAMES: Record<Shape, { wrapper: string; frame: string }> = {
  horizontal: { wrapper: "", frame: "w-full aspect-video" },
  square: {
    wrapper: "flex justify-center px-4 pt-4",
    frame: "w-full max-w-[26rem] aspect-square rounded-2xl overflow-hidden",
  },
  vertical: {
    wrapper: "flex justify-center px-4 pt-4",
    frame: "h-[min(32rem,80vh)] max-w-full aspect-[9/16] rounded-2xl overflow-hidden",
  },
};

// A video narrower than 9:10 is shown in the vertical frame (4:5 and 3:4 included) and one wider than 10:9 in the
// horizontal one; anything between is close enough to square.
export function shapeOf(video: HTMLVideoElement): Shape | null {
  if (!video.videoWidth || !video.videoHeight) return null;
  const ratio = video.videoWidth / video.videoHeight;
  if (ratio < 0.9) return "vertical";
  if (ratio > 1.1) return "horizontal";
  return "square";
}

/**
 * A customer review video on the Reviews page. The page itself is a server component (the review text must be in
 * the first HTML), so the part that needs a browser lives here: the same playing rules as the other players of
 * the site, one video at a time and a pause when the visitor scrolls past it. The file is only read from when the
 * card is near the screen, and then only its header: that is what tells whether the video is vertical, square or
 * horizontal, so the frame can match. Until then the frame is the vertical one, which is how most reviews are filmed.
 */
export default function ReviewVideo({
  src,
  label,
}: {
  src: string;
  label: string;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [shape, setShape] = useState<Shape>("vertical");
  useVideoPlayback(videoRef, src);
  const isNear = useNearViewport(videoRef);

  const readShape = () => {
    const found = videoRef.current ? shapeOf(videoRef.current) : null;
    if (found) setShape(found);
  };

  useEffect(() => {
    // The header may already have arrived before this page was hydrated, and then no event follows.
    const video = videoRef.current;
    const found = video && video.readyState >= 1 ? shapeOf(video) : null;
    if (found) setShape(found);
  }, [src]);

  const { wrapper, frame } = FRAMES[shape];

  return (
    <div className={wrapper}>
      <div className={`${frame} bg-black`}>
        <video
          ref={videoRef}
          src={src}
          controls
          preload={isNear ? "metadata" : "none"}
          playsInline
          aria-label={label}
          onLoadedMetadata={readShape}
          className="w-full h-full bg-black object-contain"
        />
      </div>
    </div>
  );
}
