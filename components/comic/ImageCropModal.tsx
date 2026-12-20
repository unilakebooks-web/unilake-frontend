import { useCallback, useEffect, useRef, useState } from "react";
import Cropper, { Area, Point } from "react-easy-crop";
import { Loader2, ZoomIn, ZoomOut } from "lucide-react";
import { cropImage } from "@/app/lib/crop-image";
import { checkImage, PhotoCheck } from "@/app/lib/photo-validate";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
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
          still scaling up would be measured too small. On a phone held sideways the photo sits beside the
          text and buttons, so nothing has to be scrolled to. */}
      <DialogContent
        className="max-w-[calc(100%-1rem)] sm:max-w-xl p-0 gap-0 block max-h-[calc(100dvh-1rem)] overflow-y-auto rounded-2xl data-open:animate-none! [@media(orientation:landscape)_and_(max-height:540px)]:max-w-3xl"
        showCloseButton={false}
      >
        {/* Keyed by the photo, so each new one is checked and framed afresh. */}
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

/** Zooming in stops when the frame holds this few photo pixels, below which a face is no use. */
const SMALLEST_CROP_PX = 200;
/** Below this the customer is told the face may look soft. */
const SHARP_CROP_PX = 400;
const ZOOM_STEP = 1.25;

/** The face box reaches roughly from brows to chin, so the frame is this much wider to hold head and hair. */
const FRAME_PER_FACE = 2.2;
/** The frame is centred this share of the face height above the face, to make room for hair. */
const HAIR_LIFT = 0.1;

type Photo = { width: number; height: number };
type Face = NonNullable<PhotoCheck["face"]>;

/**
 * The starting frame as percentages of the photo: a square around the face, or the largest square in the
 * middle when no face was found.
 */
function startFrame(photo: Photo, face: Face | undefined): Area {
  const longSide = Math.max(photo.width, photo.height);
  const side = face
    ? Math.min(Math.max(Math.max(face.width, face.height) * FRAME_PER_FACE, SMALLEST_CROP_PX), longSide)
    : Math.min(photo.width, photo.height);
  const centreX = face ? face.originX + face.width / 2 : photo.width / 2;
  const centreY = face ? face.originY + face.height * (0.5 - HAIR_LIFT) : photo.height / 2;
  // Kept inside the photo where the photo is large enough, centred on it where it is not.
  const place = (centre: number, length: number) =>
    side >= length ? (length - side) / 2 : Math.min(Math.max(centre - side / 2, 0), length - side);
  return {
    x: (place(centreX, photo.width) / photo.width) * 100,
    y: (place(centreY, photo.height) / photo.height) * 100,
    width: (side / photo.width) * 100,
    height: (side / photo.height) * 100,
  };
}

const PRIMARY_BUTTON =
  "h-11 flex-1 px-5 rounded-xl bg-[#3F3C95] text-white font-medium hover:bg-[#3F3C95]/90 disabled:opacity-50 transition-colors outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#3F3C95] cursor-pointer";
const SECONDARY_BUTTON =
  "h-11 flex-1 px-5 rounded-xl border border-gray-300 text-gray-700 font-medium hover:bg-gray-50 disabled:opacity-50 transition-colors outline-none focus-visible:ring-2 focus-visible:ring-[#3F3C95] cursor-pointer";
const ZOOM_BUTTON =
  "inline-flex size-10 shrink-0 items-center justify-center rounded-full border border-gray-300 text-[#3F3C95] hover:bg-[#3F3C95]/10 disabled:opacity-40 outline-none focus-visible:ring-2 focus-visible:ring-[#3F3C95] cursor-pointer";

function CropEditor({
  imageSrc,
  onConfirm,
  onCancel,
}: {
  imageSrc: string;
  onConfirm: (blob: Blob) => void;
  onCancel: () => void;
}) {
  const [photo, setPhoto] = useState<Photo | null>(null);
  const [unreadable, setUnreadable] = useState(false);
  // undefined while the photo is being checked, null when the check could not run.
  const [check, setCheck] = useState<PhotoCheck | null | undefined>(undefined);
  const [crop, setCrop] = useState<Point>({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  // The part of the photo inside the frame, as percentages of the photo.
  const [area, setArea] = useState<Area | null>(null);
  const [isCropping, setIsCropping] = useState(false);
  // The side of the square the photo is shown in, in screen pixels.
  const [side, setSide] = useState(0);
  const titleRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    let stale = false;
    const image = new Image();
    image.onload = async () => {
      if (stale) return;
      setPhoto({ width: image.naturalWidth, height: image.naturalHeight });
      // Lets the dialog paint before the check, which keeps the page busy for a moment.
      await new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve)));
      // If the face check cannot run, the customer frames the photo by hand and the crop is checked.
      const result = await checkImage(image).catch(() => null);
      if (!stale) setCheck(result);
    };
    image.onerror = () => setUnreadable(true);
    image.src = imageSrc;
    return () => {
      stale = true;
    };
  }, [imageSrc]);

  const measure = useCallback((node: HTMLDivElement | null) => {
    if (!node) return;
    const observer = new ResizeObserver(() => setSide(node.clientWidth));
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  // Only a photo of one child is taken, so a photo of several people cannot be cropped down to one.
  const step = check === undefined ? "search" : check?.blockReason === "multiple_faces" ? "refused" : "crop";

  // Moves focus to the heading when the step changes, so it is read out and the keyboard is not left on a
  // button that has gone.
  const firstStep = useRef(true);
  useEffect(() => {
    if (firstStep.current) firstStep.current = false;
    else titleRef.current?.focus();
  }, [step]);

  // Zoom 1 shows the whole photo: its longer side fills the square.
  const longSide = photo ? Math.max(photo.width, photo.height) : 0;
  const maxZoom = Math.max(1, longSide / SMALLEST_CROP_PX);
  const clampZoom = (value: number) => Math.min(maxZoom, Math.max(1, value));

  // The frame in photo pixels.
  const pixels =
    photo && area
      ? {
          x: Math.round((area.x * photo.width) / 100),
          y: Math.round((area.y * photo.height) / 100),
          width: Math.round((area.width * photo.width) / 100),
          height: Math.round((area.height * photo.height) / 100),
        }
      : null;
  const lowResolution = !!pixels && Math.max(pixels.width, pixels.height) < SHARP_CROP_PX;

  const handleConfirm = async () => {
    if (!pixels) return;

    setIsCropping(true);
    try {
      const croppedBlob = await cropImage(imageSrc, pixels);
      onConfirm(croppedBlob);
    } catch (e) {
      console.error("Failed to crop image:", e);
    } finally {
      setIsCropping(false);
    }
  };

  const title =
    step === "refused" ? "One child only, please" : step === "crop" ? "Frame the face" : "Finding the face";
  const description = unreadable
    ? "We couldn't open that photo. Please try a different one."
    : step === "refused"
      ? "This photo has more than one person in it. Please choose a photo of your child on their own."
      : step === "crop"
        ? "Drag to move, pinch or use the slider to zoom. Keep the whole face and hair inside."
        : "This takes a few seconds the first time.";

  return (
    <div className="flex flex-col gap-3 p-4 sm:p-5 [@media(orientation:landscape)_and_(max-height:540px)]:grid [@media(orientation:landscape)_and_(max-height:540px)]:grid-cols-[auto_minmax(0,1fr)] [@media(orientation:landscape)_and_(max-height:540px)]:grid-rows-[auto_1fr] [@media(orientation:landscape)_and_(max-height:540px)]:gap-x-4">
      <div className="[@media(orientation:landscape)_and_(max-height:540px)]:col-start-2">
        <DialogTitle
          ref={titleRef}
          tabIndex={-1}
          className="text-xl sm:text-2xl leading-tight text-[#3F3C95] outline-none"
        >
          {title}
        </DialogTitle>
        <DialogDescription className="mt-1 text-gray-600" role="status">
          {description}
        </DialogDescription>
      </div>

      {/* A square that takes the dialog's width, made smaller on a short screen so the buttons stay visible. */}
      <div
        ref={measure}
        className="relative shrink-0 self-center aspect-square w-full max-w-[max(12rem,calc(100dvh-19rem))] overflow-hidden rounded-xl bg-[#F3F4F6] [@media(orientation:landscape)_and_(max-height:540px)]:col-start-1 [@media(orientation:landscape)_and_(max-height:540px)]:row-start-1 [@media(orientation:landscape)_and_(max-height:540px)]:row-span-2 [@media(orientation:landscape)_and_(max-height:540px)]:w-[calc(100dvh-3.5rem)] [@media(orientation:landscape)_and_(max-height:540px)]:max-w-[50vw]"
      >
        {photo && step !== "crop" && (
          // eslint-disable-next-line @next/next/no-img-element -- a local object URL
          <img src={imageSrc} alt="Your photo" className="absolute inset-0 size-full object-contain" />
        )}
        {step === "search" && !unreadable && (
          <div className="absolute inset-0 flex items-center justify-center bg-white/40">
            <Loader2 className="size-9 animate-spin text-[#3F3C95]" aria-hidden />
          </div>
        )}
        {photo && step === "crop" && side > 0 && (
          <Cropper
            image={imageSrc}
            crop={crop}
            zoom={zoom}
            minZoom={1}
            maxZoom={maxZoom}
            aspect={1}
            cropSize={{ width: side, height: side }}
            // The longer side fills the square, also for a photo smaller than the square.
            objectFit={photo.width >= photo.height ? "horizontal-cover" : "vertical-cover"}
            initialCroppedAreaPercentages={startFrame(photo, check?.face)}
            onCropChange={setCrop}
            onZoomChange={setZoom}
            onCropComplete={setArea}
            mediaProps={{ alt: "Your photo" }}
            cropperProps={{ role: "group", "aria-label": "Photo frame. Use the arrow keys to move the photo." }}
          />
        )}
      </div>

      <div className="flex min-w-0 flex-col justify-end gap-3 [@media(orientation:landscape)_and_(max-height:540px)]:col-start-2">
        {step === "crop" && (
          <>
            <div className="flex items-center gap-2">
              <button
                type="button"
                className={ZOOM_BUTTON}
                aria-label="Zoom out"
                disabled={zoom <= 1}
                onClick={() => setZoom(clampZoom(zoom / ZOOM_STEP))}
              >
                <ZoomOut size={18} aria-hidden />
              </button>
              {/* The slider moves by ratio, so its low end is not crowded into a few pixels. */}
              <input
                type="range"
                aria-label="Zoom"
                aria-valuetext={`${zoom.toFixed(1)} times`}
                min={0}
                max={Math.log(maxZoom)}
                step={0.01}
                value={Math.log(zoom)}
                onChange={(e) => setZoom(clampZoom(Math.exp(Number(e.target.value))))}
                className="min-w-0 flex-1 h-10 accent-[#3F3C95] cursor-pointer"
              />
              <button
                type="button"
                className={ZOOM_BUTTON}
                aria-label="Zoom in"
                disabled={zoom >= maxZoom}
                onClick={() => setZoom(clampZoom(zoom * ZOOM_STEP))}
              >
                <ZoomIn size={18} aria-hidden />
              </button>
            </div>
            {/* Always present, so a screen reader hears a note when it appears. */}
            <p role="status" className="text-sm text-amber-800 empty:hidden">
              {lowResolution
                ? "This is a very small part of the photo, so the face may look blurry in the book."
                : ""}
            </p>
          </>
        )}
        <div className="flex gap-3">
          <button type="button" onClick={onCancel} disabled={isCropping} className={SECONDARY_BUTTON}>
            Cancel
          </button>
          {step === "crop" && (
            <button type="button" onClick={handleConfirm} disabled={isCropping || !pixels} className={PRIMARY_BUTTON}>
              {isCropping ? "Cropping..." : "Use photo"}
            </button>
          )}
          {step === "refused" && (
            // Closing the dialog leaves the form ready for another photo.
            <button type="button" onClick={onCancel} className={PRIMARY_BUTTON}>
              Change photo
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
