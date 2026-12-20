"use client";

import { useEffect, useState, type RefObject } from "react";

/**
 * True once the element has come close to the screen, and it stays true. For a video further down a page: its file
 * is left alone while the top of the page loads, and read before the visitor reaches it.
 */
export function useNearViewport(ref: RefObject<Element | null>): boolean {
  const [isNear, setIsNear] = useState(false);

  useEffect(() => {
    const element = ref.current;
    if (!element || isNear) return;

    // A browser without IntersectionObserver reads the file straight away, as before.
    if (typeof IntersectionObserver === "undefined") {
      const frame = requestAnimationFrame(() => setIsNear(true));
      return () => cancelAnimationFrame(frame);
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) setIsNear(true);
      },
      { rootMargin: "200px" }
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [ref, isNear]);

  return isNear;
}
