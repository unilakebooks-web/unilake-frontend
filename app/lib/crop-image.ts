import type { FaceBox } from "./photo-validate";

/** The longer side of the saved picture is never more than this. */
export const MAX_SAVED_SIDE = 1600;
/** A blurred face is rebuilt from this many pixels across, too few to be read as a face. */
const BLUR_PX = 7;
/** A blurred patch is this much larger than the face box, to take in the forehead and chin. */
const BLUR_SPREAD = 1.4;
/** The sharp patch around the kept face, and what it leaves alone around another face, per face box. */
const KEEP_SPREAD = 1.15;

type Rect = { x: number; y: number; width: number; height: number };

/**
 * Cuts a region out of a loaded picture into a new JPEG, no larger than MAX_SAVED_SIDE. The faces in
 * `blurred` are made unreadable; the face in `keep` stays sharp even where one of them reaches into it.
 * All positions are in the picture's own pixels.
 */
export async function cropImage(
  image: HTMLImageElement,
  pixelCrop: Rect,
  blurred: FaceBox[] = [],
  keep?: FaceBox,
): Promise<Blob> {
  const scale = Math.min(1, MAX_SAVED_SIDE / Math.max(pixelCrop.width, pixelCrop.height));
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");

  if (!ctx) {
    throw new Error("No 2d context");
  }

  // Set canvas size to the cropped area
  canvas.width = Math.round(pixelCrop.width * scale);
  canvas.height = Math.round(pixelCrop.height * scale);

  const drawCrop = () =>
    ctx.drawImage(
      image,
      pixelCrop.x,
      pixelCrop.y,
      pixelCrop.width,
      pixelCrop.height,
      0,
      0,
      canvas.width,
      canvas.height
    );
  // Adds an oval around a face to the current path.
  const oval = (face: FaceBox, spread: number) => {
    ctx.ellipse(
      (face.originX + face.width / 2 - pixelCrop.x) * scale,
      (face.originY + face.height / 2 - pixelCrop.y) * scale,
      (face.width / 2) * spread * scale,
      (face.height / 2) * spread * scale,
      0,
      0,
      Math.PI * 2,
    );
  };

  drawCrop();

  // Shrinking a patch to a few pixels and stretching it back works on every browser, unlike canvas filters.
  const tiny = document.createElement("canvas");
  tiny.width = tiny.height = BLUR_PX;
  const tinyCtx = tiny.getContext("2d");
  if (!tinyCtx) throw new Error("No 2d context");

  for (const face of blurred) {
    const width = face.width * BLUR_SPREAD;
    const height = face.height * BLUR_SPREAD;
    const x = face.originX + face.width / 2 - width / 2;
    const y = face.originY + face.height / 2 - height / 2;
    tinyCtx.clearRect(0, 0, BLUR_PX, BLUR_PX);
    tinyCtx.drawImage(image, x, y, width, height, 0, 0, BLUR_PX, BLUR_PX);
    ctx.save();
    ctx.beginPath();
    oval(face, BLUR_SPREAD);
    ctx.clip();
    ctx.drawImage(tiny, (x - pixelCrop.x) * scale, (y - pixelCrop.y) * scale, width * scale, height * scale);
    ctx.restore();
  }

  // Draws the sharp picture back inside an oval around the kept face, leaving out the faces in `around`.
  const sharpen = (face: FaceBox, spread: number, around: FaceBox[]) => {
    ctx.save();
    ctx.beginPath();
    oval(face, spread);
    ctx.clip();
    for (const other of around) {
      ctx.beginPath();
      ctx.rect(0, 0, canvas.width, canvas.height);
      oval(other, KEEP_SPREAD);
      ctx.clip("evenodd");
    }
    drawCrop();
    ctx.restore();
  };

  if (keep && blurred.length) {
    // The margin around the kept face stops short of a neighbour; the face itself is always sharp.
    sharpen(keep, KEEP_SPREAD, blurred);
    sharpen(keep, 1, []);
  }

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (!blob) {
        reject(new Error("Canvas is empty"));
        return;
      }
      resolve(blob);
    }, "image/jpeg", 0.92);
  });
}
