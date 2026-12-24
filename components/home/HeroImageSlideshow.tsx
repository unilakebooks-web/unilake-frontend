"use client";

import { useState, useEffect, useRef } from "react";
import Image from "next/image";
import type { HeroImage } from "@/app/types/heroimage";
import { toImageUrl } from "@/lib/imageUrl";

interface HeroImageSlideshowProps {
  images: HeroImage[];
  fallbackSrc: string;
  width: number;
  height: number;
  className?: string;
}

export function HeroImageSlideshow({
  images,
  fallbackSrc,
  width,
  height,
  className = "",
}: HeroImageSlideshowProps) {
  const [currentIndex, setCurrentIndex] = useState(0);
  // The other slides stay in the page but are not fetched until the page has finished loading, so on a slow phone
  // their pictures do not share the connection with the first one, which is the largest thing on the screen.
  const [othersArmed, setOthersArmed] = useState(false);
  // Slides whose picture has arrived (or failed): the rotation only moves to a slide that is ready to be shown.
  const readySlides = useRef<Set<number>>(new Set([0]));

  useEffect(() => {
    const arm = () => setOthersArmed(true);
    if (document.readyState === "complete") {
      const timer = setTimeout(arm, 0);
      return () => clearTimeout(timer);
    }
    window.addEventListener("load", arm, { once: true });
    return () => window.removeEventListener("load", arm);
  }, []);

  useEffect(() => {
    if (images.length < 2) return;

    const interval = setInterval(() => {
      setCurrentIndex((prev) => {
        const next = (prev + 1) % images.length;
        return readySlides.current.has(next) ? next : prev;
      });
    }, 2000);

    return () => clearInterval(interval);
  }, [images.length]);

  // Fallback state if no images are active
  if (images.length === 0) {
    return (
      <div
        className={`relative overflow-hidden w-full max-w-full ${className}`}
        style={{ maxWidth: width, aspectRatio: `${width} / ${height}` }}
      >
        <Image
          src={fallbackSrc}
          alt="Hero Image"
          fill
          sizes="(max-width: 1024px) 100vw, 540px"
          className="object-cover w-full h-full"
          priority
          fetchPriority="high"
        />
      </div>
    );
  }

  return (
    <div
      className={`relative overflow-hidden w-full max-w-full ${className}`}
      style={{ maxWidth: width, aspectRatio: `${width} / ${height}` }}
    >
      {images.map((img, index) => (
        <div
          key={img.id}
          hidden={index > 0 && !othersArmed}
          className={`absolute inset-0 transition-opacity duration-700 ease-in-out ${
            index === currentIndex ? "opacity-100 z-10" : "opacity-0 z-0"
          }`}
        >
          <Image
            src={toImageUrl(img.imageUrl)}
            alt={img.imageAlt || "Hero Slideshow Image"}
            fill
            sizes="(max-width: 1024px) 100vw, 540px"
            className="object-cover w-full h-full"
            priority={index === 0}
            onLoad={() => readySlides.current.add(index)}
            onError={() => readySlides.current.add(index)}
            // The first slide is the largest thing on the page: tell the browser to fetch it before everything else.
            fetchPriority={index === 0 ? "high" : undefined}
          />
        </div>
      ))}
    </div>
  );
}
