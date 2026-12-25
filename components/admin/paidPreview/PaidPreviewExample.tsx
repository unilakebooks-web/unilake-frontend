"use client";

import { useWatch, type Control } from "react-hook-form";
import { StripBox } from "@/components/preview/PaidPreviewStrip";
import { usePublicPaidPreviewSettings } from "@/hooks/usePaidPreview";
import { fillPreviewText } from "@/lib/paidPreview";
import type { PaidPreviewFormValues } from "./paidPreviewFormSchema";

const PLACES = [
  "Book page: the description, as one line above the free preview button.",
  "Preview page, under the child's name: the heading and the button.",
  "Preview page, after the free pages: the full card with the terms.",
  "Preview page, under the Buy button that floats at the bottom: the button label as a link. In the Buy window it is the third card (picture and wording are set in Settings).",
];

/** The offer as the form's values would show it to a customer. Nothing here can be pressed. */
export function PaidPreviewExample({ control }: { control: Control<PaidPreviewFormValues> }) {
  const values = useWatch({ control });
  const validDays = usePublicPaidPreviewSettings().data?.validDays;
  const fill = (text = "") =>
    fillPreviewText(text, {
      price: String(values.fee ?? ""),
      percent: String(values.previewPercent ?? ""),
      softcoverOff: String(values.softcoverAdjustment ?? ""),
      hardcoverOff: String(values.hardcoverAdjustment ?? ""),
      days: String(values.validDays || validDays || 30),
    });

  return (
    <>
      <div inert className="rounded-2xl bg-[#F9E3C8] p-4">
        <StripBox text={fill(values.heading)} action={fill(values.buttonLabel)} />
        <div className="mx-auto mt-4 max-w-[420px] rounded-3xl border-4 border-[#914BBC] bg-white px-4 py-5 text-center">
          <p className="text-lg font-bold text-black break-words">{fill(values.heading)}</p>
          <p className="mt-2 text-sm text-gray-600 whitespace-pre-line break-words">
            {fill(values.description)}
          </p>
          <span className="mt-4 inline-block rounded-full border-2 border-[#1e1c4a] bg-[#FFD54A] px-5 py-2 text-sm font-extrabold uppercase text-[#3F3C95]">
            {fill(values.buttonLabel)}
          </span>
          <p className="mt-3 text-xs text-gray-500 whitespace-pre-line break-words">
            {fill(values.termsText)}
          </p>
        </div>
      </div>
      <div>
        <p className="text-sm font-semibold text-neutral-900">Where it appears</p>
        <ul className="mt-1 list-disc pl-5 text-xs text-neutral-600 space-y-1">
          {PLACES.map((place) => (
            <li key={place}>{place}</li>
          ))}
        </ul>
      </div>
    </>
  );
}
