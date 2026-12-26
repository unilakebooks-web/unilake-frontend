"use client";

import { useRef, type TouchEvent } from "react";

/** The shortest sideways finger move, in px, that counts as a swipe. */
const SWIPE_MIN_PX = 40;

/**
 * Left and right finger swipes for a slider on a phone: spread the result on the slider's box. A swipe to the left
 * goes to the next slide, to the right to the previous one.
 *
 * Nothing calls preventDefault, and a move that is more up and down than sideways is left alone, so the page still
 * scrolls under the finger. A tap moves too little to count, so buttons inside still work. A touch that starts on a
 * slider of its own (a video seek bar) or with two fingers (a pinch) is not a swipe.
 */
export function useSwipe(onPrevious: () => void, onNext: () => void) {
  const startRef = useRef<{ x: number; y: number } | null>(null);

  return {
    onTouchStart: (e: TouchEvent) => {
      const touch = e.touches[0];
      const onInput = e.target instanceof Element && !!e.target.closest("input");
      startRef.current = e.touches.length === 1 && !onInput ? { x: touch.clientX, y: touch.clientY } : null;
    },
    onTouchEnd: (e: TouchEvent) => {
      const start = startRef.current;
      startRef.current = null;
      const touch = e.changedTouches[0];
      if (!start || !touch) return;
      const dx = touch.clientX - start.x;
      const dy = touch.clientY - start.y;
      if (Math.abs(dx) < SWIPE_MIN_PX || Math.abs(dx) <= Math.abs(dy)) return;
      if (dx < 0) onNext();
      else onPrevious();
    },
    onTouchCancel: () => {
      startRef.current = null;
    },
  };
}
