"use client";

import { ChevronDown, ChevronsDown } from "lucide-react";

interface ScrollDownHintProps {
  /** The id of the element a tap scrolls to. */
  targetId: string;
  label: string;
  /** The class that hides the hint once the page no longer stacks it above what it points to. */
  hideClassName?: string;
  /** Blinking double arrows on both sides of the label as well, for a page where the hint must not be missed. */
  sideArrows?: boolean;
}

/**
 * For phones, where what the visitor needs next starts below the first screen: a bouncing arrow with a short label
 * that scrolls there when tapped. The page never scrolls by itself. With reduced motion asked for, the arrow stays
 * still and the tap jumps instead of gliding.
 */
export function ScrollDownHint({ targetId, label, hideClassName = "md:hidden", sideArrows = false }: ScrollDownHintProps) {
  const scrollToTarget = () => {
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    document.getElementById(targetId)?.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
  };
  const sideArrow = <ChevronsDown size={22} strokeWidth={3} className="shrink-0 motion-safe:animate-[hint-blink_1s_step-end_infinite]" aria-hidden />;

  return (
    <button
      type="button"
      onClick={scrollToTarget}
      className={`${hideClassName} flex flex-col items-center gap-1 rounded-xl px-4 py-2 text-sm font-bold text-[#3F3C95] outline-none focus-visible:ring-2 focus-visible:ring-[#3F3C95] cursor-pointer`}
    >
      {sideArrows ? (
        <span className="flex items-center gap-2">
          {sideArrow}
          {label}
          {sideArrow}
        </span>
      ) : (
        label
      )}
      <ChevronDown size={28} strokeWidth={3} className="motion-safe:animate-bounce" aria-hidden />
    </button>
  );
}
