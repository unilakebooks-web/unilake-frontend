import { useCallback, useEffect, useRef, useState } from "react";
import Cropper, { Area, Point } from "react-easy-crop";
import { Loader2, ZoomIn, ZoomOut } from "lucide-react";
import { cropImage, MAX_SAVED_SIDE } from "@/app/lib/crop-image";
import { FaceBox, FoundFace, eyesLookClosed, findFaces } from "@/app/lib/photo-validate";
import { judgeFace } from "@/app/lib/photo-quality";
import { Photo, Rect, cropKeepingHead, headCut, headRegion, startView } from "@/app/lib/crop-frame";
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

/** With no face to go by, zooming in stops when the frame holds this few photo pixels. */
const SMALLEST_CROP_PX = 200;
/** A head and hair that is cut by the frame for more than this share of its height cannot be saved; less than that is accepted. */
const HEAD_CUT_REFUSED = 0.1;
/**
 * How wide the face must be in the saved picture, in pixels, or it is refused. Real photos with faces 104 to
 * 126 px wide made good books, so the refusal stops just under them.
 */
const SMALLEST_FACE_PX = 100;
/** A larger photo is searched and shown as a copy of this size; the picture saved is still cut from the original. */
const WORKING_SIDE = 2560;
const ZOOM_STEP = 1.25;
/** The eye check waits for the browser to be idle, but never longer than this; where idle time cannot be told, it waits this long. */
const EYE_CHECK_WAIT_MS = 1500;

/**
 * The photo at its original size, the copy shown on screen, and the faces in original pixels (null when the
 * face check could not run).
 */
async function readPhoto(image: HTMLImageElement) {
  const scale = Math.min(1, WORKING_SIDE / Math.max(image.naturalWidth, image.naturalHeight));
  let copy: HTMLImageElement | HTMLCanvasElement = image;
  let shownUrl: string | null = null;
  if (scale < 1) {
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(image.naturalWidth * scale);
    canvas.height = Math.round(image.naturalHeight * scale);
    canvas.getContext("2d")?.drawImage(image, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.9));
    if (blob) {
      copy = canvas;
      shownUrl = URL.createObjectURL(blob);
    }
  }

  const toOriginal = image.naturalWidth / (copy === image ? image.naturalWidth : copy.width);
  const faces = await findFaces(copy).then(
    (found) =>
      found.map((face) => ({
        ...face,
        originX: face.originX * toOriginal,
        originY: face.originY * toOriginal,
        width: face.width * toOriginal,
        height: face.height * toOriginal,
      })),
    () => null,
  );
  // Frees the copy's memory at once, which phones are short of.
  if (copy !== image) copy.width = copy.height = 0;
  return { shownUrl, faces };
}

/** Whether all of the face that is in the photo is inside the frame, give or take a tenth of its width. */
function isWhollyFramed(face: FaceBox, frame: Rect, photo: Photo) {
  const slack = face.width * 0.1;
  return (
    Math.max(face.originX, 0) >= frame.x - slack &&
    Math.max(face.originY, 0) >= frame.y - slack &&
    Math.min(face.originX + face.width, photo.width) <= frame.x + frame.width + slack &&
    Math.min(face.originY + face.height, photo.height) <= frame.y + frame.height + slack
  );
}

/** Whether any of the face is inside the frame. */
function isInFrame(face: FaceBox, frame: Rect) {
  return (
    face.originX < frame.x + frame.width &&
    face.originX + face.width > frame.x &&
    face.originY < frame.y + frame.height &&
    face.originY + face.height > frame.y
  );
}

const LINK_BUTTON =
  "self-center text-sm font-medium text-[#3F3C95] underline outline-none focus-visible:ring-2 focus-visible:ring-[#3F3C95] cursor-pointer";

/** A square around one face, for the small picture of it that can be tapped. */
function faceThumbnail(photo: Photo, face: FaceBox) {
  const side = Math.max(face.width, face.height) * 1.5;
  return {
    width: `${(photo.width / side) * 100}%`,
    height: `${(photo.height / side) * 100}%`,
    left: `${((side / 2 - (face.originX + face.width / 2)) / side) * 100}%`,
    top: `${((side / 2 - (face.originY + face.height / 2)) / side) * 100}%`,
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
  const [faces, setFaces] = useState<FoundFace[] | null | undefined>(undefined);
  // The child's face: its place in the list, -1 for "none of these", null before the customer has said.
  const [chosen, setChosen] = useState<number | null>(null);
  // The face whose eyes look closed, once the eye check has said so.
  const [closedEyesFace, setClosedEyesFace] = useState<FoundFace | null>(null);
  const [shownUrl, setShownUrl] = useState(imageSrc);
  const [crop, setCrop] = useState<Point>({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  // The part of the photo inside the frame, as percentages of the photo.
  const [area, setArea] = useState<Area | null>(null);
  const [isCropping, setIsCropping] = useState(false);
  const [cropFailed, setCropFailed] = useState(false);
  // The side of the square the photo is shown in, in screen pixels.
  const [side, setSide] = useState(0);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const originalRef = useRef<HTMLImageElement | null>(null);
  // Whether the cropper has the photo's right size, and whether the first view has been set since.
  const [photoSized, setPhotoSized] = useState(false);
  const viewSetRef = useRef(false);
  const pinchingRef = useRef(false);
  // The wheel reports a new position and then the new zoom, so the position waits for the zoom to be known.
  const wheelingRef = useRef(false);
  const wheelCropRef = useRef<Point | null>(null);

  useEffect(() => {
    let stale = false;
    let copyUrl: string | null = null;
    const image = new Image();
    image.onload = async () => {
      if (stale) return;
      originalRef.current = image;
      setPhoto({ width: image.naturalWidth, height: image.naturalHeight });
      // Lets the dialog paint before the check, which keeps the page busy for a moment.
      await new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve)));
      // If the face check cannot run, the customer frames the photo by hand.
      const read = await readPhoto(image).catch(() => ({ shownUrl: null, faces: null }));
      copyUrl = read.shownUrl;
      if (stale) {
        if (copyUrl) URL.revokeObjectURL(copyUrl);
        return;
      }
      if (copyUrl) setShownUrl(copyUrl);
      setFaces(read.faces);
    };
    image.onerror = () => setUnreadable(true);
    image.src = imageSrc;
    return () => {
      stale = true;
      if (copyUrl) URL.revokeObjectURL(copyUrl);
    };
  }, [imageSrc]);

  const measure = useCallback((node: HTMLDivElement | null) => {
    if (!node) return;
    const observer = new ResizeObserver(() => setSide(node.clientWidth));
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  const severalFaces = !!faces && faces.length > 1;
  const step = faces === undefined ? "search" : severalFaces && chosen === null ? "choose" : "crop";
  // The child's face, if it is known: the one chosen among several, or the only one unless the customer said
  // it is not their child. With none, the customer frames by hand.
  const face = chosen === -1 ? undefined : faces?.[severalFaces ? (chosen ?? -1) : 0];

  // Closed eyes only bring a warning, so the eye check runs in the background on the child's face, and the photo
  // can be used before it answers. It starts once the browser is idle, so that setting it up never holds up a quick
  // tap on "Use photo". A face that is refused anyway is not checked.
  useEffect(() => {
    const image = originalRef.current;
    if (!face || !image || judgeFace(face.score, face.sharpness) !== "fine") return;
    let stale = false;
    const check = () => {
      eyesLookClosed(image, face).then((closed) => {
        if (!stale && closed) setClosedEyesFace(face);
      });
    };
    const whenIdle = typeof window.requestIdleCallback === "function";
    const waiting = whenIdle
      ? window.requestIdleCallback(check, { timeout: EYE_CHECK_WAIT_MS })
      : window.setTimeout(check, EYE_CHECK_WAIT_MS);
    return () => {
      stale = true;
      if (whenIdle) window.cancelIdleCallback(waiting);
      else window.clearTimeout(waiting);
    };
  }, [face]);

  useEffect(() => {
    if (!photoSized || viewSetRef.current || !photo || side <= 0) return;
    viewSetRef.current = true;
    const view = startView(photo, face, side);
    setCrop(view.crop);
    setZoom(view.zoom);
    // The cropper reports the frame only after a drag or a zoom, not when the position is set from here.
    setArea(view.area);
  }, [photoSized, photo, side, face]);

  // Moves focus to the heading when the step changes, so it is read out and the keyboard is not left on a
  // button that has gone.
  const firstStep = useRef(true);
  useEffect(() => {
    if (firstStep.current) firstStep.current = false;
    else titleRef.current?.focus();
  }, [step]);

  // Zoom 1 shows the largest square of the photo, so the saved picture is always square.
  const shortSide = photo ? Math.min(photo.width, photo.height) : 0;
  const head = face && headRegion(face);
  const tightest = head ? Math.max(head.width, head.height) : SMALLEST_CROP_PX;
  const maxZoom = Math.max(1, shortSide / tightest);
  // The position is in screen pixels of the zoomed photo, so it grows with the zoom to keep the middle of
  // the frame where it is.
  const zoomTo = (value: number) => {
    const next = Math.min(maxZoom, Math.max(1, value));
    setCrop((at) => {
      const moved = { x: (at.x * next) / zoom, y: (at.y * next) / zoom };
      // Zooming in never leaves the head and hair behind.
      return face && photo && side > 0 && next > zoom ? cropKeepingHead(moved, next, face, photo, side) : moved;
    });
    setZoom(next);
  };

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

  // A picture is never saved with the child's face outside it.
  const childOutside = !!face && !!photo && !!pixels && !isWhollyFramed(face, pixels, photo);
  // A face bigger than the short side of the photo cannot be framed whole, whatever the customer does.
  const faceFillsPhoto = childOutside && !!face && Math.max(face.width, face.height) > shortSide;
  const savedFaceWidth =
    face && pixels && !childOutside
      ? face.width * Math.min(1, MAX_SAVED_SIDE / Math.max(pixels.width, pixels.height))
      : null;
  const cut = face && photo && pixels && !childOutside ? headCut(face, pixels, photo) : null;
  const headCutOff = !!cut && cut.share > HEAD_CUT_REFUSED;
  const faceTooSmall = savedFaceWidth !== null && savedFaceWidth < SMALLEST_FACE_PX;
  // These two are about the photo itself, so they hold wherever the frame is.
  const quality = face ? judgeFace(face.score, face.sharpness) : "fine";
  const faceUnclear = quality === "unclear";
  const faceBlurry = quality === "blurry";
  const photoRefused = faceTooSmall || faceUnclear || faceBlurry;
  // After "not my child", a face we marked that is still in the frame gets blurred.
  const markedInFrame = chosen === -1 && !!pixels && !!faces?.some((f) => isInFrame(f, pixels));
  const eyesClosed = !!face && closedEyesFace === face;

  let note = "";
  if (cropFailed) {
    note = "We couldn't save that picture. Please try again, or choose a different photo.";
  } else if (faceFillsPhoto) {
    note = "The face is too close up to fit in the frame. Please choose a photo taken a little further back.";
  } else if (childOutside) {
    note = severalFaces
      ? "Your child's face is outside the frame. Move the frame back over it, or choose a different face."
      : "The face we found is outside the frame. Move the frame back over it, or tap \"This is not my child\".";
  } else if (markedInFrame) {
    note =
      "A face we marked is in the frame, so it will be blurred in the saved picture. If that is your child, go back and pick it.";
  } else if (faceUnclear) {
    note = "We could not clearly see a face in this photo. Please choose a clearer photo of your child, taken in good light and facing the camera.";
  } else if (face && faceTooSmall) {
    note =
      face.width >= SMALLEST_FACE_PX
        ? "The face is too small in this frame. Zoom in closer on the face."
        : faceBlurry
          ? "This photo is too small or too low quality to make a good book. Please choose a larger, clearer photo of your child."
          : "This face is too small in the photo to make a good book. Please use a photo taken closer to your child.";
  } else if (faceBlurry) {
    note = "The face in this photo is out of focus. Please choose a sharper photo of your child.";
  } else if (cut && headCutOff) {
    note =
      cut.side === "top"
        ? "The top of the head is cut off. Move the photo down or zoom out."
        : "Part of the head is cut off. Move the photo or zoom out.";
  } else if (eyesClosed) {
    note = "Your child's eyes look closed in this photo. A photo with open eyes gives the best result, but you can still use this one.";
  }

  const chooseFace = (index: number | null) => {
    setChosen(index);
    setCrop({ x: 0, y: 0 });
    setZoom(1);
    setArea(null);
    setCropFailed(false);
    setPhotoSized(false);
    viewSetRef.current = false;
  };

  const handleConfirm = async () => {
    if (!pixels || childOutside || !originalRef.current) return;

    setIsCropping(true);
    setCropFailed(false);
    try {
      // Only the child's face may stay readable: the book takes the largest face it can see.
      const others = faces?.filter((f) => f !== face) ?? [];
      const croppedBlob = await cropImage(originalRef.current, pixels, others, face);
      onConfirm(croppedBlob);
    } catch (e) {
      console.error("Failed to crop image:", e);
      setCropFailed(true);
    } finally {
      setIsCropping(false);
    }
  };

  const title = unreadable
    ? "Photo not opened"
    : step === "choose"
      ? "Which one is your child?"
      : step === "crop"
        ? "Frame the face"
        : "Finding the face";
  let description = "This takes a few seconds the first time.";
  if (unreadable) {
    description = "We couldn't open that photo. The file may be damaged. Please try a different one.";
  } else if (step === "choose") {
    description = "Tap your child's face, on the photo or in the row below it.";
  } else if (step === "crop") {
    const how = "Drag to move, pinch or use the slider to zoom. Keep the whole face and hair inside.";
    const byHand = `Keep other people out of the frame. ${how}`;
    if (faces === null) {
      description = `The automatic face check could not load, so please frame your child's face yourself. ${byHand}`;
    } else if (faces?.length === 0) {
      description = `We couldn't find a face automatically, so please frame your child's face yourself. ${byHand}`;
    } else if (!face) {
      description = `Please frame your child's face yourself. ${byHand}`;
    } else {
      description = severalFaces ? `${how} Other faces will be blurred.` : how;
    }
  }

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
        className="relative shrink-0 self-center aspect-square w-full max-w-[max(12rem,calc(100dvh-22rem))] overflow-hidden rounded-xl bg-[#F3F4F6] [@media(orientation:landscape)_and_(max-height:540px)]:col-start-1 [@media(orientation:landscape)_and_(max-height:540px)]:row-start-1 [@media(orientation:landscape)_and_(max-height:540px)]:row-span-2 [@media(orientation:landscape)_and_(max-height:540px)]:w-[calc(100dvh-3.5rem)] [@media(orientation:landscape)_and_(max-height:540px)]:max-w-[50vw]"
      >
        {photo && step !== "crop" && (
          // Shaped like the photo, so that the boxes can be placed on it in percentages.
          <div
            className="absolute inset-0 m-auto"
            style={{
              width: `${Math.min(1, photo.width / photo.height) * 100}%`,
              height: `${Math.min(1, photo.height / photo.width) * 100}%`,
            }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element -- a local object URL */}
            <img src={shownUrl} alt="Your photo" className="size-full" />
            {step === "choose" &&
              faces?.map((f, i) => (
                <button
                  key={i}
                  type="button"
                  aria-label={`Face ${i + 1} of ${faces.length} on the photo`}
                  onClick={() => chooseFace(i)}
                  className="absolute min-h-6 min-w-6 -translate-x-1/2 -translate-y-1/2 rounded-md border-2 border-white outline-2 outline-[#3F3C95] hover:bg-[#3F3C95]/25 focus-visible:outline-4 focus-visible:outline-[#C8942A] cursor-pointer"
                  style={{
                    left: `${((f.originX + f.width / 2) / photo.width) * 100}%`,
                    top: `${((f.originY + f.height / 2) / photo.height) * 100}%`,
                    width: `${(f.width / photo.width) * 100}%`,
                    height: `${(f.height / photo.height) * 100}%`,
                  }}
                >
                  <span className="absolute -top-2 -left-2 flex size-4 items-center justify-center rounded-full bg-[#3F3C95] text-[10px] font-bold text-white">
                    {i + 1}
                  </span>
                </button>
              ))}
          </div>
        )}
        {step === "search" && !unreadable && (
          <div className="absolute inset-0 flex items-center justify-center bg-white/40">
            <Loader2 className="size-9 animate-spin text-[#3F3C95]" aria-hidden />
          </div>
        )}
        {photo && step === "crop" && side > 0 && (
          <Cropper
            // Framed afresh when the customer changes whose face it is.
            key={chosen ?? "found"}
            image={shownUrl}
            crop={crop}
            zoom={zoom}
            minZoom={1}
            maxZoom={maxZoom}
            aspect={1}
            cropSize={{ width: side, height: side }}
            // The photo covers the square, so the frame is always a square inside the photo.
            objectFit="cover"
            // The cropper first sizes a tall or wide photo wrongly, and zooms in too far and moves the picture by that.
            // The first view is set here once it has the photo's right size.
            setMediaSize={(size) => setPhotoSized(Math.min(size.width, size.height) >= side - 1)}
            // A pinch zooms about the middle of the frame, like the slider; moving is left to one finger.
            onTouchRequest={(e) => {
              pinchingRef.current = e.touches.length === 2;
              return true;
            }}
            onWheelRequest={() => {
              pinchingRef.current = false;
              wheelingRef.current = true;
              return true;
            }}
            onInteractionStart={({ source }) => {
              if (source !== "touch") pinchingRef.current = false;
              if (source !== "wheel") wheelingRef.current = false;
            }}
            onCropChange={(next) => {
              if (wheelingRef.current) wheelCropRef.current = next;
              else if (!pinchingRef.current) setCrop(next);
            }}
            onZoomChange={(next) => {
              if (pinchingRef.current) return zoomTo(next);
              if (wheelingRef.current) {
                // Zooming in with the wheel keeps the head and hair too.
                const at = wheelCropRef.current;
                wheelingRef.current = false;
                wheelCropRef.current = null;
                if (at) {
                  setCrop(face && photo && next > zoom ? cropKeepingHead(at, next, face, photo, side) : at);
                }
              }
              setZoom(next);
            }}
            onCropComplete={setArea}
            mediaProps={{ alt: "Your photo" }}
            cropperProps={{ role: "group", "aria-label": "Photo frame. Use the arrow keys to move the photo." }}
          />
        )}
      </div>

      <div className="flex min-w-0 flex-col justify-end gap-3 [@media(orientation:landscape)_and_(max-height:540px)]:col-start-2">
        {step === "choose" && photo && faces && (
          <>
            {/* Large enough to tap, however small the faces are on the photo. */}
            <div className="flex max-h-40 flex-wrap justify-center gap-2 overflow-y-auto p-1">
              {faces.map((f, i) => (
                <button
                  key={i}
                  type="button"
                  aria-label={`Choose face ${i + 1} of ${faces.length}`}
                  onClick={() => chooseFace(i)}
                  className="relative size-16 shrink-0 overflow-hidden rounded-lg border border-gray-300 bg-[#F3F4F6] outline-none hover:border-[#3F3C95] focus-visible:ring-2 focus-visible:ring-[#3F3C95] cursor-pointer"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element -- a local object URL */}
                  <img src={shownUrl} alt="" className="absolute max-w-none" style={faceThumbnail(photo, f)} />
                  <span className="absolute bottom-0 left-0 rounded-tr-md bg-[#3F3C95] px-1.5 text-xs font-bold text-white">
                    {i + 1}
                  </span>
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => chooseFace(-1)}
              className={LINK_BUTTON}
            >
              My child is not marked
            </button>
          </>
        )}
        {step === "crop" && (
          <>
            <div className="flex items-center gap-2">
              <button
                type="button"
                className={ZOOM_BUTTON}
                aria-label="Zoom out"
                disabled={zoom <= 1}
                onClick={() => zoomTo(zoom / ZOOM_STEP)}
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
                onChange={(e) => zoomTo(Math.exp(Number(e.target.value)))}
                className="min-w-0 flex-1 h-10 accent-[#3F3C95] cursor-pointer"
              />
              <button
                type="button"
                className={ZOOM_BUTTON}
                aria-label="Zoom in"
                disabled={zoom >= maxZoom}
                onClick={() => zoomTo(zoom * ZOOM_STEP)}
              >
                <ZoomIn size={18} aria-hidden />
              </button>
            </div>
            {/* Always present, so a screen reader hears a note when it appears. */}
            <p
              role="status"
              className={`min-h-10 text-sm ${
                photoRefused || headCutOff || childOutside || cropFailed ? "text-red-600" : "text-amber-800"
              }`}
            >
              {note}
            </p>
            {severalFaces && (
              <button type="button" onClick={() => chooseFace(null)} className={LINK_BUTTON}>
                {chosen === -1 ? "Go back and pick a marked face" : "Choose a different face"}
              </button>
            )}
            {/* The only face found may be a parent's, not the child's. */}
            {faces?.length === 1 && (
              <button type="button" onClick={() => chooseFace(chosen === -1 ? null : -1)} className={LINK_BUTTON}>
                {chosen === -1 ? "Go back to the marked face" : "This is not my child"}
              </button>
            )}
          </>
        )}
        <div className="flex gap-3">
          <button type="button" onClick={onCancel} disabled={isCropping} className={SECONDARY_BUTTON}>
            {unreadable || photoRefused || faceFillsPhoto ? "Change photo" : "Cancel"}
          </button>
          {step === "crop" && (
            <button
              type="button"
              onClick={handleConfirm}
              disabled={isCropping || !pixels || childOutside || headCutOff || photoRefused}
              className={PRIMARY_BUTTON}
            >
              {isCropping ? "Cropping..." : "Use photo"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
