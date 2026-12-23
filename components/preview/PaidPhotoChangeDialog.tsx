"use client";

import { useCallback, useState } from "react";
import Image from "next/image";
import { useDropzone, type FileRejection } from "react-dropzone";
import { toast } from "sonner";
import { Check, CloudUpload, Loader2, X } from "lucide-react";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { hankenGrotesk } from "@/app/fonts";
import { normalizePhoto, PHOTO_FILE_TYPES, rejectedPhotoMessage } from "@/app/lib/photo-normalize";
import { warmUpFaceDetector } from "@/app/lib/photo-validate";
import { NO_CONNECTION_MESSAGE } from "@/app/lib/r2-upload";
import { getErrorCode, getErrorMessage } from "@/lib/utils";
import { useChangePhoto } from "@/hooks/useChangePhoto";
import ImageCropModal, { PHOTO_WARNING_ADDED, PhotoWarning } from "@/components/comic/ImageCropModal";

interface PaidPhotoChangeDialogProps {
  sessionId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Changes still left, this one included. */
  changesLeft: number;
  changesMax: number;
  /** The book is being made again from the new photo. */
  onChanged: () => void;
}

/**
 * Pick a new photo for a book that is already paid for. The photo goes through the same checks as the first
 * one (normalise, face found, crop window); nothing is sent to the server until the customer confirms.
 */
export default function PaidPhotoChangeDialog({
  sessionId,
  open,
  onOpenChange,
  changesLeft,
  changesMax,
  onChanged,
}: PaidPhotoChangeDialogProps) {
  const changePhoto = useChangePhoto(sessionId);

  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [normalizedPhoto, setNormalizedPhoto] = useState<Blob | null>(null);
  const [photoState, setPhotoState] = useState<"idle" | "checking" | "ready" | "rejected">("idle");
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [photoWarning, setPhotoWarning] = useState<PhotoWarning | null>(null);
  const [cropModalOpen, setCropModalOpen] = useState(false);
  const [rawImageUrl, setRawImageUrl] = useState<string | null>(null);

  const isSending = changePhoto.isPending;

  const clearPhoto = () => {
    if (photoPreview) URL.revokeObjectURL(photoPreview);
    if (rawImageUrl) URL.revokeObjectURL(rawImageUrl);
    setPhotoPreview(null);
    setRawImageUrl(null);
    setNormalizedPhoto(null);
    setPhotoWarning(null);
    setPhotoError(null);
    setPhotoState("idle");
  };

  const onDrop = useCallback(
    async (acceptedFiles: File[], rejections: FileRejection[]) => {
      const file = acceptedFiles[0];
      const fileCount = acceptedFiles.length + rejections.length;
      if (!file || fileCount > 1) {
        if (fileCount) {
          setPhotoError(rejectedPhotoMessage(fileCount));
          if (!normalizedPhoto) setPhotoState("rejected");
        }
        return;
      }

      warmUpFaceDetector();

      if (photoPreview) URL.revokeObjectURL(photoPreview);
      setPhotoPreview(null);
      setNormalizedPhoto(null);
      setPhotoError(null);
      setPhotoState("checking");

      try {
        const baseBlob = await normalizePhoto(file);
        setRawImageUrl(URL.createObjectURL(baseBlob));
        setCropModalOpen(true);
        setPhotoState("idle");
      } catch (err) {
        console.error("Photo normalization failed:", err);
        setPhotoState("rejected");
        setPhotoError(
          err instanceof Error && err.message
            ? err.message
            : "We couldn't read that photo. Please try a different one.",
        );
      }
    },
    [photoPreview, normalizedPhoto],
  );

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: PHOTO_FILE_TYPES,
    maxFiles: 1,
    disabled: isSending,
  });

  const handleCropConfirm = (croppedBlob: Blob, warning?: PhotoWarning) => {
    setCropModalOpen(false);
    if (rawImageUrl) URL.revokeObjectURL(rawImageUrl);
    setRawImageUrl(null);
    setPhotoError(null);
    setPhotoPreview(URL.createObjectURL(croppedBlob));
    setNormalizedPhoto(croppedBlob);
    setPhotoWarning(warning ?? null);
    setPhotoState("ready");
  };

  const handleCropCancel = () => {
    setCropModalOpen(false);
    if (rawImageUrl) {
      URL.revokeObjectURL(rawImageUrl);
      setRawImageUrl(null);
    }
    setPhotoState("idle");
  };

  const handleConfirm = async () => {
    if (!normalizedPhoto || isSending) return;
    try {
      await changePhoto.mutateAsync(normalizedPhoto);
      toast.success("Your book is being made again from the new photo.");
      clearPhoto();
      onOpenChange(false);
      onChanged();
    } catch (error) {
      console.error("Photo change failed:", error);
      toast.error(
        getErrorCode(error) === "ERR_NETWORK"
          ? NO_CONNECTION_MESSAGE
          : getErrorMessage(error, "We could not change the photo. Please try again."),
      );
    }
  };

  const handleOpenChange = (next: boolean) => {
    if (isSending) return;
    if (!next) clearPhoto();
    onOpenChange(next);
  };

  return (
    <>
      {/* The crop window takes the screen while it is open, so this one steps aside instead of stacking. */}
      <Dialog open={open && !cropModalOpen} onOpenChange={handleOpenChange}>
        <DialogContent
          showCloseButton={!isSending}
          className="sm:max-w-md bg-white rounded-2xl p-6 max-h-[calc(100dvh-1rem)] overflow-y-auto"
        >
          <DialogHeader className="space-y-1">
            <DialogTitle className="text-xl font-bold text-neutral-900">
              Change the photo?
            </DialogTitle>
            <DialogDescription className="text-xs text-neutral-500 font-medium">
              {changesLeft} of {changesMax} photo changes left. This uses one.
            </DialogDescription>
          </DialogHeader>

          <p className={`${hankenGrotesk.className} text-sm text-neutral-600 leading-relaxed`}>
            Every page of your book, including the ones you see now, will be made again from the new photo, at no
            extra cost. The pages made from the old photo will be replaced, and the new ones take a few minutes.
            You can change the photo until you send the book to print.
          </p>

          <p className={`${hankenGrotesk.className} text-xs text-neutral-600`}>
            Choose one clear photo with the whole face visible and a closed mouth. Group photos are fine if your
            child&apos;s face is clear.
          </p>

          <div
            {...getRootProps()}
            className={`relative border-2 border-dashed rounded-xl p-3 text-center transition-colors ${
              isSending ? "cursor-not-allowed opacity-60" : "cursor-pointer"
            } ${isDragActive ? "border-[#914A8C] bg-[#914A8C]/5" : "border-[#914A8C]/50 hover:border-[#914A8C]"}`}
          >
            <input {...getInputProps()} />

            {photoPreview ? (
              <div className="relative w-24 h-24 mx-auto">
                <Image src={photoPreview} alt="Selected photo" fill unoptimized className="object-cover rounded-xl" />
                {!isSending && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      clearPhoto();
                    }}
                    aria-label="Remove photo"
                    className="absolute -top-2 -right-2 w-6 h-6 rounded-full bg-red-500 text-white flex items-center justify-center shadow cursor-pointer"
                  >
                    <X size={14} />
                  </button>
                )}
              </div>
            ) : (
              <>
                <CloudUpload className="w-8 h-8 mx-auto text-neutral-400 mb-1" />
                <p className="text-sm font-bold text-[#333]">Click or drag a photo here</p>
                <p className="text-[10px] text-neutral-500 mt-0.5">One photo • Max 30MB</p>
              </>
            )}
          </div>

          {photoState === "checking" && (
            <p className="flex items-center gap-2 text-xs text-neutral-600">
              <Loader2 size={14} className="animate-spin" />
              Checking the photo…
            </p>
          )}

          {photoState === "ready" && !photoWarning && (
            <p className="flex items-center gap-2 text-xs text-emerald-700 font-semibold">
              <Check size={14} />
              Looks good
            </p>
          )}

          {photoState === "ready" && photoWarning && (
            <p role="status" className="text-xs text-amber-800 font-semibold">
              {PHOTO_WARNING_ADDED[photoWarning]}
            </p>
          )}

          {photoError && (
            <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
              {photoError}
            </div>
          )}

          <DialogFooter className="gap-2 pt-3 border-t border-neutral-100">
            <button
              type="button"
              onClick={() => handleOpenChange(false)}
              disabled={isSending}
              className="rounded-xl border border-neutral-300 hover:bg-neutral-100 font-semibold h-10 px-5 text-sm cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleConfirm}
              disabled={!normalizedPhoto || isSending}
              className="rounded-xl bg-[#403A8B] hover:bg-[#4a449d] text-white font-semibold h-10 px-5 text-sm shadow-sm cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed inline-flex items-center justify-center gap-2"
            >
              {isSending && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
              Make my book again
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ImageCropModal
        open={cropModalOpen}
        imageSrc={rawImageUrl}
        onConfirm={handleCropConfirm}
        onCancel={handleCropCancel}
      />
    </>
  );
}
