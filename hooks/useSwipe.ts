"use client";

import { useRef, type TouchEvent } from "react";

/** The shortest sideways finger move, in px, that counts as a swipe. */
const SWIPE_MIN_PX = 40;
/** A swipe moves at least this many times further sideways than up or down. */
const SWIPE_SIDEWAYS_RATIO = 2;
/** A finger that stays down longer than this, in ms, is scrolling or reading, not swiping. */
const SWIPE_MAX_MS = 600;

/**
 * Left and right finger swipes for a slider on a phone: spread the result on the slider's box. A swipe to the left
 * goes to the next slide, to the right to the previous one.
 *
 * Nothing calls preventDefault, and only a quick, clearly sideways move counts (at least twice as far sideways as up
 * or down, within SWIPE_MAX_MS), so a diagonal flick while scrolling the page does not change the slide: on the
 * preview that slide is the version sent to print. A tap moves too little to count, so buttons inside still work.
 * A touch that starts on a slider of its own (a video seek bar) or with two fingers (a pinch) is not a swipe.
 */
export function useSwipe(onPrevious: () => void, onNext: () => void) {
  const startRef = useRef<{ x: number; y: number; at: number } | null>(null);

  return {
    onTouchStart: (e: TouchEvent) => {
      const touch = e.touches[0];
      const onInput = e.target instanceof Element && !!e.target.closest("input");
      startRef.current = e.touches.length === 1 && !onInput ? { x: touch.clientX, y: touch.clientY, at: e.timeStamp } : null;
    },
    onTouchEnd: (e: TouchEvent) => {
      const start = startRef.current;
      startRef.current = null;
      const touch = e.changedTouches[0];
      if (!start || !touch || e.timeStamp - start.at > SWIPE_MAX_MS) return;
      const dx = touch.clientX - start.x;
      const dy = touch.clientY - start.y;
      if (Math.abs(dx) < SWIPE_MIN_PX || Math.abs(dx) < SWIPE_SIDEWAYS_RATIO * Math.abs(dy)) return;
      if (dx < 0) onNext();
      else onPrevious();
    },
    onTouchCancel: () => {
      startRef.current = null;
    },
  };
}
