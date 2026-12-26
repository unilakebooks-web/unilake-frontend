import type { Area, Point } from "react-easy-crop";
import type { FaceBox } from "./photo-validate";
import { MAX_SAVED_SIDE } from "./crop-image";

/** Head and hair reach this many face heights above the face box (a child's hair about 0.8, big curls and a baby's tuft up to 1), and this share of the face width to each side. */
export const HAIR_ROOM = 1;
export const HEAD_SIDE_ROOM = 0.15;
/** The face box reaches roughly from brows to chin, so the frame is this much wider to hold head and hair. */
export const FRAME_PER_FACE = 2.6;
/** The frame is centred this share of the face height above the face: on the middle of the head and hair, so zooming in keeps both. */
export const HAIR_LIFT = HAIR_ROOM / 2;
/** The face box ends about at the chin, so the starting frame also keeps this share of the face height below it where it can. */
export const CHIN_ROOM = 0.25;
/**
 * The starting frame is zoomed in at most this much, so the photo shows nearly whole: at most about an eighth of its
 * short side is left out, and none of the face. A close-up is not zoomed at all.
 */
export const START_ZOOM_MAX = 1.15;
/** Below this width in the saved picture a face may look soft in the book. */
export const GOOD_FACE_PX = 160;

export type Photo = { width: number; height: number };
export type Rect = { x: number; y: number; width: number; height: number };

/** The head and hair, as the face box widened to the sides and raised for hair. */
export function headRegion(face: FaceBox): Rect {
  return {
    x: face.originX - face.width * HEAD_SIDE_ROOM,
    y: face.originY - face.height * HAIR_ROOM,
    width: face.width * (1 + 2 * HEAD_SIDE_ROOM),
    height: face.height * (1 + HAIR_ROOM),
  };
}

/** The part of the head and hair that is inside the photo, as left, top, right and bottom. */
function headInPhoto(face: FaceBox, photo: Photo) {
  const head = headRegion(face);
  return {
    left: Math.max(head.x, 0),
    top: Math.max(head.y, 0),
    right: Math.min(head.x + head.width, photo.width),
    bottom: Math.min(head.y + head.height, photo.height),
  };
}

/**
 * The starting frame in photo pixels: a square around the face, or the largest square in the middle when no
 * face was found. It is never smaller than the head and hair, which the zoom limit would not allow either, and
 * where the photo is large enough it holds all of the head and hair that is in the photo, and some room under the chin.
 * It is zoomed in no more than START_ZOOM_MAX, unless the photo is so large and the face so small that the saved
 * picture would shrink the face below GOOD_FACE_PX: then it is zoomed in only as far as keeps the face that wide.
 */
export function startFrame(photo: Photo, face: FaceBox | undefined): Rect {
  const shortSide = Math.min(photo.width, photo.height);
  const head = face && headRegion(face);
  const wanted = face ? Math.max(face.width, face.height) * FRAME_PER_FACE : shortSide;
  const slight = face ? Math.min(shortSide / START_ZOOM_MAX, MAX_SAVED_SIDE * Math.max(1, face.width / GOOD_FACE_PX)) : shortSide;
  const side = Math.min(Math.max(wanted, slight, head ? Math.max(head.width, head.height) : 0), shortSide);
  const centreX = face ? face.originX + face.width / 2 : photo.width / 2;
  const centreY = face ? face.originY + face.height * (0.5 - HAIR_LIFT) : photo.height / 2;
  // Kept inside the photo where the photo is large enough, centred on it where it is not.
  const place = (centre: number, length: number) =>
    side >= length ? (length - side) / 2 : Math.min(Math.max(centre - side / 2, 0), length - side);
  // Moved the least that holds the head and hair that is in the photo, or at least the face when the frame is
  // too small for the hair.
  const hold = (start: number, length: number, head: number[], faceRange: number[]) => {
    const [from, to] = head[1] - head[0] <= side ? head : faceRange;
    if (to - from > side) return start;
    return Math.min(Math.max(Math.min(Math.max(start, to - side), from), 0), length - side);
  };
  const x = place(centreX, photo.width);
  const y = place(centreY, photo.height);
  if (!face) return { x, y, width: side, height: side };
  const inside = headInPhoto(face, photo);
  const faceLeft = Math.max(face.originX, 0);
  const faceTop = Math.max(face.originY, 0);
  // Below the head and hair, or the face, as much of the room under the chin as still fits in the frame (less a
  // pixel, so that rounding never makes the range longer than the frame).
  const chin = Math.min(face.originY + face.height * (1 + CHIN_ROOM), photo.height);
  const underChin = ([from, to]: number[]) => [from, Math.max(to, Math.min(chin, from + side - 1))];
  return {
    x: side >= photo.width ? x : hold(x, photo.width, [inside.left, inside.right], [faceLeft, Math.min(face.originX + face.width, photo.width)]),
    y: side >= photo.height ? y : hold(y, photo.height, underChin([inside.top, inside.bottom]), underChin([faceTop, Math.min(face.originY + face.height, photo.height)])),
    width: side,
    height: side,
  };
}

/**
 * How the photo is first shown, for a frame that is a square of `side` screen pixels and a photo that covers it
 * at zoom 1: the zoom, the position of the picture in screen pixels (how far its middle is from the middle of the
 * frame), and the part of the photo in the frame as percentages of the photo.
 */
export function startView(photo: Photo, face: FaceBox | undefined, side: number): { crop: Point; zoom: number; area: Area } {
  const frame = startFrame(photo, face);
  const zoom = Math.min(photo.width, photo.height) / frame.width;
  const scale = side / frame.width;
  return {
    crop: {
      x: -(frame.x + frame.width / 2 - photo.width / 2) * scale,
      y: -(frame.y + frame.height / 2 - photo.height / 2) * scale,
    },
    zoom,
    area: {
      x: (frame.x / photo.width) * 100,
      y: (frame.y / photo.height) * 100,
      width: (frame.width / photo.width) * 100,
      height: (frame.height / photo.height) * 100,
    },
  };
}

/**
 * How much of the head and hair that is inside the photo is outside the frame: the share of its height, and
 * which side. Zero when the frame is too small to hold it at all, as the customer can do nothing about that.
 */
export function headCut(face: FaceBox, frame: Rect, photo: Photo) {
  const { left, top, right, bottom } = headInPhoto(face, photo);
  if (right - left > frame.width || bottom - top > frame.height) return { share: 0, side: "top" };
  const sides = [
    { side: "top", out: frame.y - top },
    { side: "bottom", out: bottom - (frame.y + frame.height) },
    { side: "left", out: frame.x - left },
    { side: "right", out: right - (frame.x + frame.width) },
  ];
  const worst = sides.reduce((a, b) => (b.out > a.out ? b : a));
  return { share: Math.max(0, worst.out) / (bottom - top), side: worst.side };
}

/**
 * Moves the picture, where it is shown in a square of `side` screen pixels at this zoom, the least that is
 * needed for the frame to hold all of the head and hair that is in the photo. Left as it is when the frame is
 * too small to hold it.
 */
export function cropKeepingHead(crop: Point, zoom: number, face: FaceBox, photo: Photo, side: number): Point {
  const { left, top, right, bottom } = headInPhoto(face, photo);
  const scale = Math.max(side / photo.width, side / photo.height) * zoom;
  const frame = side / scale;
  // A pixel of give, as the largest zoom leaves the frame exactly as large as the head and hair.
  if (right - left > frame + 1 || bottom - top > frame + 1) return crop;
  // The frame's top left corner in photo pixels, from the position of the picture.
  const place = (offset: number, length: number, from: number, to: number) => {
    const start = length / 2 + (-side / 2 - offset) / scale;
    const kept = Math.min(Math.max(Math.min(Math.max(start, to - frame), from), 0), length - frame);
    return -side / 2 - (kept - length / 2) * scale;
  };
  return {
    x: place(crop.x, photo.width, left, right),
    y: place(crop.y, photo.height, top, bottom),
  };
}
