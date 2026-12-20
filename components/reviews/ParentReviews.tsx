"use client";

import { useRef } from "react";
import dynamic from "next/dynamic";
import { useNearViewport } from "@/hooks/useNearViewport";

const GoogleReviews = dynamic(() => import("@/components/home/GoogleReviews"), { ssr: false });

/**
 * The home page's "What parents say" reviews, for the bottom of other pages. Neither their code nor the list is
 * asked for until the visitor scrolls close, so the page above them loads as before.
 */
export default function ParentReviews({ showAllLink = true }: { showAllLink?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const isNear = useNearViewport(ref);

  return (
    // The banner art is made for the home page, which hides sideways overflow; the same is done here.
    <div ref={ref} className="w-full min-h-px overflow-x-clip">
      {isNear && <GoogleReviews showAllLink={showAllLink} />}
    </div>
  );
}
