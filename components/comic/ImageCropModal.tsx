import { useState } from "react";
import Cropper, { Area, MediaSize, Point } from "react-easy-crop";
import { ZoomIn, ZoomOut } from "lucide-react";
import { cropImage } from "@/app/lib/crop-image";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";

interface ImageCropModalProps {
  open: boolean;
  imageSrc: string | null;
  onConfirm: (blob: Blob) => void;
  onCancel: () => void;
}

export default function ImageCropModal({
  open,
  imageSrc,
  onConfirm,
  onCancel,
}: ImageCropModalProps) {
  return (
    <Dialog open={open} onOpenChange={(isOpen) => !isOpen && onCancel()}>
      {/* No zoom-in animation: the crop area measures itself when the photo loads, and a dialog that is
          still scaling up would be measured too small. */}
      <DialogContent
        className="sm:max-w-xl p-0 gap-0 flex flex-col max-h-[calc(100dvh-1rem)] overflow-y-auto data-open:animate-none!"
        showCloseButton={false}
      >
        {/* Keyed by the photo, so each new one starts centred and not zoomed. */}
        {imageSrc && (
          <CropEditor
            key={imageSrc}
            imageSrc={imageSrc}
            onConfirm={onConfirm}
            onCancel={onCancel}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

/** The smallest square, in photo pixels, that zooming in aims to keep. */
const SMALLEST_CROP_PX = 300;

function CropEditor({
  imageSrc,
  onConfirm,
  onCancel,
}: {
  imageSrc: string;
  onConfirm: (blob: Blob) => void;
  onCancel: () => void;
}) {
  const [crop, setCrop] = useState<Point>({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [maxZoom, setMaxZoom] = useState(2);
  // The part of the photo inside the frame, in the photo's own pixels.
  const [area, setArea] = useState<Area | null>(null);
  const [isCropping, setIsCropping] = useState(false);

  // A small photo can still be zoomed 2x, a large one at most 4x.
  const onMediaLoaded = ({ naturalWidth, naturalHeight }: MediaSize) => {
    const shortSide = Math.min(naturalWidth, naturalHeight);
    setMaxZoom(Math.min(4, Math.max(2, shortSide / SMALLEST_CROP_PX)));
  };

  const handleConfirm = async () => {
    if (!area) return;

    setIsCropping(true);
    try {
      const croppedBlob = await cropImage(imageSrc, area);
      onConfirm(croppedBlob);
    } catch (e) {
      console.error("Failed to crop image:", e);
    } finally {
      setIsCropping(false);
    }
  };

  return (
    <>
      <DialogHeader className="p-4 sm:p-6 pb-3 sm:pb-4">
        <DialogTitle className="text-xl sm:text-2xl text-[#3F3C95]">Crop Your Photo</DialogTitle>
        <p className="text-sm text-gray-500 mt-1">
          Drag the photo to move it and use the slider to zoom. Keep the whole face inside the square.
        </p>
      </DialogHeader>

      {/* A square that takes the dialog's width, made smaller on a short screen so the buttons stay visible. */}
      <div className="relative shrink-0 self-center aspect-square w-[calc(100%-2rem)] sm:w-[calc(100%-3rem)] max-w-[max(12rem,calc(100dvh-18rem))] overflow-hidden rounded-xl bg-[#F3F4F6]">
        <Cropper
          image={imageSrc}
          crop={crop}
          zoom={zoom}
          maxZoom={maxZoom}
          aspect={1}
          objectFit="cover"
          onCropChange={setCrop}
          onZoomChange={setZoom}
          onCropComplete={(_, areaPixels) => setArea(areaPixels)}
          onMediaLoaded={onMediaLoaded}
          mediaProps={{ alt: "Your photo" }}
        />
      </div>

      <div className="flex items-center gap-3 px-4 sm:px-6 pt-4">
        <ZoomOut size={18} className="shrink-0 text-gray-500" aria-hidden />
        <input
          type="range"
          aria-label="Zoom"
          min={1}
          max={maxZoom}
          step={0.01}
          value={zoom}
          onChange={(e) => setZoom(Number(e.target.value))}
          className="w-full h-6 accent-[#3F3C95] cursor-pointer"
        />
        <ZoomIn size={18} className="shrink-0 text-gray-500" aria-hidden />
      </div>

      <div className="p-4 sm:p-6 flex flex-col gap-4">
        <DialogFooter className="flex-row justify-end gap-3 sm:gap-3 p-0 border-t-0 bg-transparent mx-0 mb-0">
          <button
            onClick={onCancel}
            disabled={isCropping}
            className="px-5 py-2.5 rounded-xl border border-gray-300 text-gray-700 font-medium hover:bg-gray-50 disabled:opacity-50 transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={handleConfirm}
            disabled={isCropping || !area}
            className="px-5 py-2.5 rounded-xl bg-[#3F3C95] text-white font-medium hover:bg-[#3F3C95]/90 disabled:opacity-50 transition-colors flex items-center justify-center min-w-[140px]"
          >
            {isCropping ? "Cropping..." : "Crop & Continue"}
          </button>
        </DialogFooter>
      </div>
    </>
  );
}
