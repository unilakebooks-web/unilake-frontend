"use client";

import { useState, useTransition } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { ChevronLeft, ChevronRight, Loader2, XIcon } from "lucide-react";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { PublicComicListItem } from "@/app/types/comic";
import { hankenGrotesk, poppins, protestStrike } from "@/app/fonts";
import { formatAgeGroup, formatGender } from "@/lib/comicTags";
import { toImageUrl } from "@/lib/imageUrl";
import { comicHref } from "@/lib/comicUrl";
import { useSwipe } from "@/hooks/useSwipe";

/** Price as StoryCard already resolved it - null when not sold in the country. */
export interface QuickViewPrice {
  price: number;
  mrp: number;
  showMrp: boolean;
  currencySymbol: string;
}

interface ComicQuickViewModalProps {
  comic: PublicComicListItem;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /**
   * The covers the card shows - its default and its hover image, fallback
   * included - so one or two entries. Shown as a slider.
   */
  coverImages: string[];
  pages: number;
  pricing: QuickViewPrice | null;
  countryName: string | undefined;
}

const PILL =
  "whitespace-nowrap text-[11px] leading-[1.5] font-extrabold rounded-full px-3 py-1 uppercase tracking-wide border";

const PERSONALISE_BUTTON = `
  bg-gradient-to-b from-[#3F3C95] to-[#2B2882]
  text-white text-base sm:text-lg leading-[1.5] font-extrabold uppercase tracking-wider
  px-8 py-2.5 rounded-full
  border-b-[4px] border-[#C8942A]
  shadow-[0_4px_10px_rgba(63,60,149,0.3)]
  transition-all
`;

/** Same yellow-and-indigo arrows as the comic page's ComicThumbnailCarousel, sized for the popup. */
const SLIDER_ARROW =
  "absolute top-1/2 -translate-y-1/2 z-10 flex items-center justify-center size-9 bg-[#FFD54A] border-[3px] border-[#3F3C95] rounded-full text-[#3F3C95] shadow-lg hover:scale-110 transition-transform cursor-pointer";

function formatAmount(value: number): string {
  return value.toLocaleString(undefined, {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  });
}

/**
 * The popup's cover box: one image at a time, with arrows and dots when there
 * is more than one.
 *
 * Rendered inside DialogContent, which unmounts on close, so the slider is back
 * on the first cover - the one the card shows - every time the popup opens.
 *
 * Every image stays mounted and only the active one is visible, so switching
 * is instant instead of waiting on a fresh load.
 */
function CoverSlider({
  images,
  alts,
  title,
  isBestseller,
}: {
  images: string[];
  /** The admin's cover descriptions, same positions as `images`; an empty or missing entry falls back to the title. */
  alts?: string[];
  title: string;
  isBestseller: boolean;
}) {
  const [index, setIndex] = useState(0);
  const hasMany = images.length > 1;

  const previous = () => setIndex((i) => (i === 0 ? images.length - 1 : i - 1));
  const next = () => setIndex((i) => (i === images.length - 1 ? 0 : i + 1));
  // A finger swipe on the cover does what the arrows do.
  const swipe = useSwipe(previous, next);

  return (
    <div className="flex flex-col items-center gap-3">
      <div className="relative w-full aspect-[4/3] rounded-2xl overflow-hidden bg-[#F8E7D2]" {...swipe}>
        {/* object-contain so the whole cover shows. The card crops covers
            to fit its blackboard; here the point is to see all of it. */}
        {images.map((src, i) => (
          <Image
            key={`${i}-${src}`}
            src={toImageUrl(src)}
            alt={alts?.[i]?.trim() || (hasMany ? `${title} - cover ${i + 1} of ${images.length}` : title)}
            fill
            sizes="(max-width: 768px) 92vw, 340px"
            aria-hidden={i !== index}
            className={`object-contain transition-opacity duration-300 ${
              i === index ? "opacity-100" : "opacity-0"
            }`}
          />
        ))}

        {isBestseller && (
          <span className="absolute top-3 left-3 whitespace-nowrap text-[11px] leading-[1.5] font-extrabold text-[#3F3C95] bg-[#FFD54A] border border-[#3F3C95]/30 rounded-full px-3 py-1 uppercase tracking-wide shadow-sm">
            ★ Bestseller
          </span>
        )}

        {hasMany && (
          <>
            <button
              type="button"
              onClick={previous}
              aria-label="Previous cover"
              className={`${SLIDER_ARROW} left-2`}
            >
              <ChevronLeft size={20} strokeWidth={3} />
            </button>
            <button
              type="button"
              onClick={next}
              aria-label="Next cover"
              className={`${SLIDER_ARROW} right-2`}
            >
              <ChevronRight size={20} strokeWidth={3} />
            </button>
          </>
        )}
      </div>

      {hasMany && (
        <div className="-my-2 flex items-center">
          {images.map((src, i) => (
            <button
              key={`${i}-${src}`}
              type="button"
              onClick={() => setIndex(i)}
              aria-label={`Show cover ${i + 1}`}
              aria-current={i === index}
              className="group flex h-6 min-w-6 items-center justify-center cursor-pointer"
            >
              <span
                className={`transition-all duration-300 rounded-full ${
                  i === index
                    ? "w-8 h-2 bg-[#914A8C]"
                    : "w-2 h-2 bg-[#914A8C]/30 group-hover:bg-[#914A8C]/50"
                }`}
              />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/**
 * Quick look at a comic, opened by clicking anywhere on a StoryCard (or its
 * "Read more"). StoryCard's own Personalise button links straight to
 * /comic/[id]; this popup's button goes to the same place.
 *
 * Shows what the card has to clip - the full description in particular - and
 * hands off to /comic/[id] for the actual personalisation form. Everything here
 * comes from the catalogue list item the card already holds, so opening it
 * costs no request.
 *
 * The price is passed in from the card rather than recomputed, so the card and
 * the popup can never disagree. Age groups, themes and genders are listed in
 * full here - every value gets its own pill, unlike the card's condensed row.
 */
export default function ComicQuickViewModal({
  comic,
  open,
  onOpenChange,
  coverImages,
  pages,
  pricing,
  countryName,
}: ComicQuickViewModalProps) {
  const router = useRouter();

  // The book page is built on the server, so the first click waits on it; show that straight away.
  const [isOpening, startOpening] = useTransition();
  const personalise = () => startOpening(() => router.push(comicHref(comic)));
  const buttonState = !pricing
    ? "opacity-50 cursor-not-allowed"
    : "hover:brightness-110 active:translate-y-[2px] active:border-b-[2px] cursor-pointer";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {/* LAYOUT - a flex column, not the shared dialog's default grid.
          The grid's single `auto` column grows to its widest child, which on a
          phone made rows wider than the popup and clipped them on the right.
          As a flex column each child is bounded by the popup's width instead.

          The popup itself never scrolls (overflow-hidden). Only the middle
          region does, which is what lets the close button and - on phones -
          the Personalise footer stay put while a long description scrolls.

          Width: the shared base keeps a 1rem gutter each side on phones
          (max-w-[calc(100%-2rem)]); sm:max-w-3xl caps it on larger screens.
          dvh rather than vh so mobile browser toolbars don't push the footer
          off-screen. */}
      <DialogContent
        showCloseButton={false}
        className={`${hankenGrotesk.className} flex flex-col gap-0 p-0 overflow-hidden sm:max-w-3xl max-h-[90dvh] rounded-[24px] sm:rounded-[28px] border border-[#3F3C95]/15 bg-white shadow-xl`}
      >
        {/* Own close button rather than the shared one: it sits over the cover
            on phones, so it needs a solid backing to stay visible on dark art. */}
        <DialogClose
          aria-label="Close"
          className="absolute top-3 right-3 z-20 flex items-center justify-center size-9 rounded-full bg-white/95 text-[#3F3C95] shadow-md ring-1 ring-[#3F3C95]/10 hover:bg-white transition-colors cursor-pointer"
        >
          <XIcon className="size-5" />
        </DialogClose>

        {/* -- Scrollable body ---------------------------------------- */}
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-4 sm:p-6 md:p-7">
          <div className="flex flex-col md:flex-row gap-5 md:gap-8 min-w-0">
            {/* -- Cover ------------------------------------------------ */}
            <div className="w-full md:w-[45%] shrink-0 min-w-0">
              <CoverSlider
                images={coverImages}
                alts={comic.coverThumbnailAlts}
                title={comic.title}
                isBestseller={comic.isBestseller}
              />
            </div>

            {/* -- Details ---------------------------------------------- */}
            <div className="flex flex-col min-w-0 flex-1">
              {/* Tags wrap here - unlike the card there is no fixed height to
                  protect, so every age group, theme and gender gets its own
                  pill and long theme names show in full. The right padding on
                  md+ clears the close button, which sits above this column
                  there; on phones it sits over the cover instead. */}
              <div className="flex flex-wrap items-center gap-2 mb-3 md:pr-10">
                {comic.ageGroups.length > 0 ? (
                  comic.ageGroups.map((ageGroup) => (
                    <span key={ageGroup} className={`${PILL} text-[#5C53C6] bg-[#EBE7FF] border-[#D6CFFF]/50`}>
                      Age: {formatAgeGroup(ageGroup)}
                    </span>
                  ))
                ) : (
                  <span className={`${PILL} text-[#5C53C6] bg-[#EBE7FF] border-[#D6CFFF]/50`}>
                    All Ages
                  </span>
                )}
                {comic.themes.length > 0 ? (
                  comic.themes.map((theme) => (
                    <span key={theme.id} className={`${PILL} text-[#177A52] bg-[#E3F8EE] border-[#CCEFE2]/50`}>
                      {theme.name}
                    </span>
                  ))
                ) : (
                  <span className={`${PILL} text-[#177A52] bg-[#E3F8EE] border-[#CCEFE2]/50`}>
                    General
                  </span>
                )}
                <span className={`${PILL} text-[#B04C1C] bg-[#FFF0E6] border-[#FFE1D1]/50`}>
                  {pages} Pages
                </span>
                {comic.genderTags.map((gender) => (
                  <span key={gender} className={`${PILL} text-[#914A8C] bg-[#F7E8F5] border-[#EBCFE7]/50`}>
                    {formatGender(gender)}
                  </span>
                ))}
              </div>

              {/* DialogTitle labels the dialog for assistive tech. */}
              <DialogTitle
                className={`${hankenGrotesk.className} text-xl sm:text-2xl md:text-[26px] font-bold text-black uppercase leading-tight break-words`}
              >
                {comic.title}
              </DialogTitle>

              {pricing ? (
                <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 mt-3">
                  <span className={`${protestStrike.className} text-2xl sm:text-[28px] text-black leading-none`}>
                    {pricing.currencySymbol} {formatAmount(pricing.price)}
                  </span>
                  {pricing.showMrp && (
                    <span className={`${protestStrike.className} text-lg sm:text-xl text-[#6B7280] leading-none line-through`}>
                      {pricing.currencySymbol} {formatAmount(pricing.mrp)}
                    </span>
                  )}
                </div>
              ) : (
                <p className="mt-3 text-sm font-bold text-red-500">
                  Not available for shipping in {countryName || "this country"}
                </p>
              )}

              <div className="h-px bg-[#3F3C95]/10 my-4" />

              {/* Full, unclamped description. whitespace-pre-wrap keeps any line
                  breaks the admin typed. Plain text - never rendered as HTML. */}
              <DialogDescription
                className={`${poppins.className} text-sm sm:text-[15px] leading-relaxed text-black/75 whitespace-pre-wrap break-words`}
              >
                {comic.description || "A personalized storybook adventure for your child."}
              </DialogDescription>

              {/* md and up: the button follows the description inside the
                  details column. Below md it lives in the pinned footer
                  instead - the two are never visible at the same time. */}
              <button
                type="button"
                onClick={personalise}
                disabled={!pricing || isOpening}
                className={`hidden md:block mt-6 min-w-[220px] self-start ${PERSONALISE_BUTTON} ${buttonState}`}
              >
                {isOpening && <Loader2 className="inline-block w-5 h-5 mr-2 animate-spin align-text-bottom" />}
                Free Preview
              </button>
            </div>
          </div>
        </div>

        {/* -- Pinned footer (phones / small tablets only) --------------
            shrink-0 keeps it out of the scroll region, so the button is
            always on screen however long the description is. */}
        <div className="md:hidden shrink-0 border-t border-[#3F3C95]/10 bg-white px-4 sm:px-6 pt-3 pb-4">
          <button
            type="button"
            onClick={personalise}
            disabled={!pricing || isOpening}
            className={`w-full ${PERSONALISE_BUTTON} ${buttonState}`}
          >
            {isOpening && <Loader2 className="inline-block w-5 h-5 mr-2 animate-spin align-text-bottom" />}
            Free Preview
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
