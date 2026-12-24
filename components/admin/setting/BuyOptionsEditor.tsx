"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import { toast } from "sonner";
import { ImageIcon, Loader2, Save, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useAdminBuyOptions, useSaveBuyOption } from "@/hooks/useBuyOptions";
import { requestBuyOptionUploadUrl } from "@/app/actions/buyOption";
import { uploadToR2 } from "@/app/lib/r2-upload";
import { getErrorMessage } from "@/lib/utils";
import {
  BUY_OPTION_DEFAULTS,
  BUY_OPTION_KEYS,
  BUY_OPTION_LABELS,
  BUY_OPTION_TEXT_MAX,
  BUY_OPTION_TITLE_MAX,
} from "@/lib/buyOptions";
import type { BuyOptionCard, BuyOptionKey } from "@/app/types/buyOption";

const ALLOWED_TYPES = ["image/png", "image/jpeg", "image/jpg", "image/webp"];

const WHERE: Record<BuyOptionKey, string> = {
  PAID_PREVIEW:
    "Shown only while the paid preview is on and can be bought. Left blank, it uses the heading and text of the Paid Preview screen. Its price is the preview fee.",
  SOFTCOVER: "Its price is the softcover price of the book. Left blank, it shows the built-in picture and wording.",
  HARDCOVER: "Its price is the hardcover price of the book. Left blank, it shows the built-in picture and wording.",
};

/** One card: its picture, title and short text. Saves on its own, like the store status switch. */
function BuyOptionCardForm({ optionKey, saved }: { optionKey: BuyOptionKey; saved: BuyOptionCard | undefined }) {
  const { mutateAsync, isPending } = useSaveBuyOption();
  const fileInput = useRef<HTMLInputElement>(null);

  const [title, setTitle] = useState(saved?.title ?? "");
  const [text, setText] = useState(saved?.text ?? "");
  const [file, setFile] = useState<File | null>(null);
  const [localPreview, setLocalPreview] = useState<string | null>(null);
  const [imageRemoved, setImageRemoved] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);

  const shownImage = imageRemoved ? null : (localPreview ?? saved?.imageUrl ?? null);
  const changed =
    title.trim() !== (saved?.title ?? "") ||
    text.trim() !== (saved?.text ?? "") ||
    !!file ||
    imageRemoved;

  const clearLocalPreview = () => {
    if (localPreview) URL.revokeObjectURL(localPreview);
    setLocalPreview(null);
  };

  const onPickFile = (event: React.ChangeEvent<HTMLInputElement>) => {
    const picked = event.target.files?.[0];
    event.target.value = "";
    if (!picked) return;
    if (!ALLOWED_TYPES.includes(picked.type.toLowerCase())) {
      toast.error("Only PNG, JPEG and WEBP pictures are accepted.");
      return;
    }
    clearLocalPreview();
    setFile(picked);
    setLocalPreview(URL.createObjectURL(picked));
    setImageRemoved(false);
  };

  const onRemoveImage = () => {
    clearLocalPreview();
    setFile(null);
    setImageRemoved(true);
  };

  const onSave = async () => {
    try {
      let imageKey: string | null | undefined;
      if (file) {
        const { uploadUrl, key } = await requestBuyOptionUploadUrl(file.name, file.type);
        setProgress(0);
        await uploadToR2({ uploadUrl, file, contentType: file.type, onProgress: setProgress });
        imageKey = key;
      } else if (imageRemoved) {
        imageKey = null;
      }
      // A blank box sends null: back to the built-in wording.
      await mutateAsync({
        key: optionKey,
        payload: {
          title: title.trim() === "" ? null : title.trim(),
          text: text.trim() === "" ? null : text.trim(),
          ...(imageKey !== undefined && { imageKey }),
        },
      });
      clearLocalPreview();
      setFile(null);
      setImageRemoved(false);
      toast.success(`${BUY_OPTION_LABELS[optionKey]} card saved.`);
    } catch (error) {
      toast.error(getErrorMessage(error, "Could not save the card. Please try again."));
    } finally {
      setProgress(null);
    }
  };

  const defaults = BUY_OPTION_DEFAULTS[optionKey];

  return (
    <div className="rounded-2xl border border-[#914A8C]/15 bg-white p-4 sm:p-5 space-y-4">
      <div>
        <h3 className="font-bold text-neutral-900">{BUY_OPTION_LABELS[optionKey]}</h3>
        <p className="text-xs text-neutral-500 mt-0.5">{WHERE[optionKey]}</p>
      </div>

      <div className="flex flex-col sm:flex-row gap-4">
        <div className="shrink-0 space-y-2">
          <div className="relative aspect-[2/1] w-full sm:w-[208px] overflow-hidden rounded-lg border border-neutral-300 bg-neutral-50">
            {shownImage ? (
              <Image src={shownImage} alt="" fill unoptimized sizes="208px" className="object-cover" />
            ) : (
              <span className="absolute inset-0 flex flex-col items-center justify-center gap-1 text-xs text-neutral-400">
                <ImageIcon size={22} aria-hidden="true" />
                Built-in picture
              </span>
            )}
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => fileInput.current?.click()}
              disabled={isPending}
              className="rounded-lg border border-neutral-300 px-3 py-1.5 text-xs font-semibold hover:bg-neutral-50 disabled:opacity-60 cursor-pointer"
            >
              {shownImage ? "Change picture" : "Add picture"}
            </button>
            {shownImage && (
              <button
                type="button"
                onClick={onRemoveImage}
                disabled={isPending}
                className="flex items-center gap-1 rounded-lg border border-neutral-300 px-3 py-1.5 text-xs font-semibold hover:bg-neutral-50 disabled:opacity-60 cursor-pointer"
              >
                <X size={12} />
                Remove
              </button>
            )}
          </div>
          <input ref={fileInput} type="file" accept={ALLOWED_TYPES.join(",")} onChange={onPickFile} className="hidden" />
          <p className="text-xs text-neutral-500">Wide picture, about twice as wide as high.</p>
        </div>

        <div className="flex-1 space-y-3 min-w-0">
          <div className="space-y-1.5">
            <label className="text-sm font-semibold text-neutral-900">Title</label>
            <Input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={BUY_OPTION_TITLE_MAX}
              placeholder={optionKey === "PAID_PREVIEW" ? "Heading of the Paid Preview screen" : defaults.title}
              className="h-11 rounded-xl bg-white"
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-sm font-semibold text-neutral-900">Short text</label>
            <Textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              maxLength={BUY_OPTION_TEXT_MAX}
              rows={3}
              placeholder={optionKey === "PAID_PREVIEW" ? "Text of the Paid Preview screen" : defaults.text}
              className="rounded-xl bg-white resize-none"
            />
            <p className="text-xs text-neutral-500 text-right">
              {text.length} / {BUY_OPTION_TEXT_MAX}
            </p>
          </div>
        </div>
      </div>

      <div className="flex items-center justify-end gap-3">
        {progress !== null && <span className="text-xs text-neutral-500">Uploading {progress}%</span>}
        <button
          type="button"
          onClick={onSave}
          disabled={!changed || isPending}
          className="flex items-center gap-2 rounded-xl bg-[#914A8C] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#7a3d76] disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
        >
          {isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          Save card
        </button>
      </div>
    </div>
  );
}

/**
 * The three cards of the Buy window on the preview page: picture, title and short text of each. Prices
 * are never edited here; the window reads them from the book's prices and the Paid Preview screen.
 */
export function BuyOptionsEditor() {
  const { data, isLoading, isError } = useAdminBuyOptions();

  return (
    <section className="bg-white/70 backdrop-blur-sm rounded-3xl border border-[#914A8C]/15 shadow-sm p-6 sm:p-8">
      <div className="mb-6">
        <h2 className="text-lg font-bold text-neutral-900">Buy window cards</h2>
        <p className="text-sm text-neutral-500 mt-0.5">
          The window that opens from the Buy button on the preview page shows these options. Change the picture and
          wording of each one. Leave a part empty to keep the built-in one.
        </p>
      </div>
      {isLoading ? (
        <Loader2 className="h-5 w-5 animate-spin text-neutral-400" />
      ) : isError ? (
        <p className="text-sm font-semibold text-red-600">Could not load the cards. Please reload the page.</p>
      ) : (
        <div className="space-y-4">
          {BUY_OPTION_KEYS.map((key) => {
            const saved = data?.find((card) => card.key === key);
            // Remounts when another save changes the stored card, so the boxes show what is stored.
            return <BuyOptionCardForm key={`${key}|${saved?.title ?? ""}|${saved?.text ?? ""}|${saved?.imageUrl ?? ""}`} optionKey={key} saved={saved} />;
          })}
        </div>
      )}
    </section>
  );
}
