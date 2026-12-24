import { useCallback } from "react";
import { reportPageView } from "@/app/actions/readerStats";

// A page counts as looked at when at least half of it, or half of the screen for a page taller than the screen, has
// been in view for this long without a break. The observer reports in steps of a tenth so a tall page is judged as it
// scrolls past.
const VISIBLE_SHARE = 0.5;
const DWELL_MS = 1000;
const THRESHOLDS = [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1];

function isLookedAt(entry: IntersectionObserverEntry): boolean {
  if (!entry.isIntersecting) return false;
  const screen = entry.rootBounds?.height ?? window.innerHeight;
  return entry.intersectionRatio >= VISIBLE_SHARE || entry.intersectionRect.height >= screen * VISIBLE_SHARE;
}

// Which pages this browser tab has already reported, so scrolling back and forth or reloading counts a page once. It
// lives in sessionStorage, which is cleared when the tab closes, and holds only comic and page numbers: nothing that
// names the visitor. Where the storage is blocked, the same list is kept in memory for as long as the page stays open.
const SEEN_KEY = "readerPagesSeen";
const seenInMemory = new Set<string>();

function hasSeen(key: string): boolean {
  if (seenInMemory.has(key)) return true;
  try {
    const list = JSON.parse(window.sessionStorage.getItem(SEEN_KEY) ?? "[]");
    return Array.isArray(list) && list.includes(key);
  } catch {
    return false;
  }
}

function markSeen(key: string): void {
  seenInMemory.add(key);
  try {
    const list = JSON.parse(window.sessionStorage.getItem(SEEN_KEY) ?? "[]");
    const next = Array.isArray(list) ? list : [];
    if (!next.includes(key)) window.sessionStorage.setItem(SEEN_KEY, JSON.stringify([...next, key]));
  } catch {
    // The in-memory list above still stops a second report.
  }
}

/**
 * A ref to put on the picture of one page of a book. Once the page has been on screen for a moment it reports one
 * anonymous view (comic and page number only) and stops watching. Nothing is reported without a comic id, which is
 * how a view by staff of a customer's book is left out.
 */
export function useReaderPageView(comicId: string | undefined, pageNumber: number) {
  return useCallback(
    (element: Element | null) => {
      if (!element || !comicId || typeof IntersectionObserver === "undefined") return;
      const key = `${comicId}:${pageNumber}`;
      if (hasSeen(key)) return;

      let timer: ReturnType<typeof setTimeout> | undefined;
      const observer = new IntersectionObserver(
        (entries) => {
          const visible = isLookedAt(entries[entries.length - 1]);
          if (visible && timer === undefined) {
            timer = setTimeout(() => {
              observer.disconnect();
              if (hasSeen(key)) return;
              markSeen(key);
              reportPageView(comicId, pageNumber);
            }, DWELL_MS);
          } else if (!visible && timer !== undefined) {
            clearTimeout(timer);
            timer = undefined;
          }
        },
        { threshold: THRESHOLDS }
      );
      observer.observe(element);

      return () => {
        clearTimeout(timer);
        observer.disconnect();
      };
    },
    [comicId, pageNumber]
  );
}
