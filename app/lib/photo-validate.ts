import { Detection, FaceDetector, FilesetResolver } from "@mediapipe/tasks-vision";

export type PhotoCheck = {
  passed: boolean;
  blockReason?: "no_face" | "multiple_faces";
  warnings: string[];
  /** Where the one face is, in the picture's own pixels, when the check passed. */
  face?: Box;
};

let faceDetector: FaceDetector | null = null;
// Shared by warmUpFaceDetector and checkPhoto, so the files are never loaded twice at once.
let faceDetectorLoading: Promise<FaceDetector> | null = null;

/** Below this score a detection is not treated as a face at all. */
const MIN_FACE_CONFIDENCE = 0.5;

// Runs on the CPU on purpose. One small still image takes a few milliseconds there, while the GPU path
// depends on the device's graphics driver, which can fail outright or answer wrongly on some phones.
async function createFaceDetector() {
  const vision = await FilesetResolver.forVisionTasks(
    "/mediapipe/wasm"
  );
  faceDetector = await FaceDetector.createFromOptions(vision, {
    baseOptions: {
      modelAssetPath: "/mediapipe/blaze_face_short_range.tflite",
      delegate: "CPU",
    },
    runningMode: "IMAGE",
    minDetectionConfidence: MIN_FACE_CONFIDENCE,
  });
  return faceDetector;
}

async function initializeFaceDetector() {
  if (faceDetector) return faceDetector;
  // A failed load is forgotten, so the next call tries again.
  faceDetectorLoading ??= createFaceDetector().finally(() => {
    faceDetectorLoading = null;
  });
  return faceDetectorLoading;
}

/**
 * Starts loading the face check (about 3.8 MB of files) in the background. Call it when the visitor picks a
 * photo: cropping takes several seconds, so the check is ready by the time they confirm. Never throws; a failed
 * load is retried by checkPhoto.
 */
export function warmUpFaceDetector(): void {
  initializeFaceDetector().catch(() => {});
}

/** A second detection narrower than this share of the main face is background, not another person in the photo. */
const MIN_SECOND_FACE_RATIO = 0.35;
/** Two boxes that share more than this much of the smaller one are the same face found twice. */
const SAME_FACE_OVERLAP = 0.5;

type Box = { originX: number; originY: number; width: number; height: number };

function sharedPart(a: Box, b: Box): number {
  const width = Math.min(a.originX + a.width, b.originX + b.width) - Math.max(a.originX, b.originX);
  const height = Math.min(a.originY + a.height, b.originY + b.height) - Math.max(a.originY, b.originY);
  if (width <= 0 || height <= 0) return 0;
  return (width * height) / Math.min(a.width * a.height, b.width * b.height);
}

type Face = { box: Box; keypoints: Detection["keypoints"]; score: number };

/** Keeps the faces that count, largest first: no background specks and no face listed twice. */
function distinctFaces(found: Face[]): Face[] {
  const faces: Face[] = [];
  for (const face of [...found].sort((a, b) => b.box.width * b.box.height - a.box.width * a.box.height)) {
    if (faces.length && face.box.width < faces[0].box.width * MIN_SECOND_FACE_RATIO) continue;
    if (faces.some((kept) => sharedPart(kept.box, face.box) > SAME_FACE_OVERLAP)) continue;
    faces.push(face);
  }
  return faces;
}

/** The faces that count in one picture. */
function countedFaces(detector: FaceDetector, image: HTMLImageElement | HTMLCanvasElement): Face[] {
  return distinctFaces(
    detector
      .detect(image)
      .detections.flatMap((d) =>
        d.boundingBox ? [{ box: d.boundingBox, keypoints: d.keypoints, score: d.categories[0]?.score ?? 0 }] : [],
      ),
  );
}

/**
 * The model can miss a face that fills most of the picture, which a zoomed-in crop often does. Looks again
 * with a plain margin around the photo, and gives the faces back with boxes in the photo's own coordinates.
 * A single face found this way counts only if its eyes, nose and mouth are inside the photo, so that a
 * half face is still refused.
 */
function facesWithMargin(detector: FaceDetector, image: HTMLImageElement): Face[] {
  const canvas = document.createElement("canvas");
  canvas.width = image.width * 2;
  canvas.height = image.height * 2;
  const ctx = canvas.getContext("2d");
  if (!ctx) return [];
  ctx.fillStyle = "#808080";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(image, image.width / 2, image.height / 2);

  const faces = countedFaces(detector, canvas);
  // Keypoints are fractions of the canvas, where the photo is the middle half. The first four are the
  // two eyes, the nose and the mouth.
  const inPhoto = (value: number) => value >= 0.25 && value <= 0.75;
  if (faces.length === 1 && !faces[0].keypoints.slice(0, 4).every((k) => inPhoto(k.x) && inPhoto(k.y))) {
    return [];
  }

  return faces.map(({ box, keypoints, score }) => ({
    box: {
      originX: box.originX - image.width / 2,
      originY: box.originY - image.height / 2,
      width: box.width,
      height: box.height,
    },
    keypoints,
    score,
  }));
}

/** A main face narrower than this share of the photo may be one of a group. */
const SMALL_FACE_RATIO = 0.2;
/** A face found in only a part of the photo counts from this score up. */
const SURE_FACE_SCORE = 0.8;

/**
 * The model shrinks the whole picture before looking, so it can see only one person in a group of small
 * faces. Looks again at overlapping parts (perSide by perSide, each this share of the photo), where each face
 * is larger, and adds what it is sure of to the faces already known. Keypoints of the added faces are not used.
 */
function facesInParts(
  detector: FaceDetector,
  image: HTMLImageElement,
  known: Face[],
  perSide: number,
  share: number,
): Face[] {
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(image.width * share);
  canvas.height = Math.round(image.height * share);
  const ctx = canvas.getContext("2d");
  if (!ctx) return known;

  const starts = (length: number, part: number) =>
    Array.from({ length: perSide }, (_, i) => Math.round(((length - part) * i) / (perSide - 1)));
  const found = [...known];
  for (const x of starts(image.width, canvas.width)) {
    for (const y of starts(image.height, canvas.height)) {
      ctx.drawImage(image, -x, -y);
      for (const { box, keypoints, score } of countedFaces(detector, canvas)) {
        // Parts of a picture also hold shapes that only resemble a face, which mostly score low.
        if (score < SURE_FACE_SCORE) continue;
        found.push({
          box: { originX: box.originX + x, originY: box.originY + y, width: box.width, height: box.height },
          keypoints,
          score,
        });
      }
    }
  }
  return distinctFaces(found);
}

export async function checkPhoto(blob: Blob): Promise<PhotoCheck> {
  // Create an image element to feed to MediaPipe
  const img = new Image();
  const url = URL.createObjectURL(blob);
  
  await new Promise((resolve, reject) => {
    img.onload = resolve;
    img.onerror = reject;
    img.src = url;
  });
  
  URL.revokeObjectURL(url);
  
  return checkImage(img);
}

/** The same check on a picture that is already loaded. */
export async function checkImage(img: HTMLImageElement): Promise<PhotoCheck> {
  // If an early warm-up load failed, try once more here, as this call did before the warm-up existed.
  const detector = await initializeFaceDetector().catch(() => initializeFaceDetector());

  let faces = countedFaces(detector, img);
  if (faces.length === 0) faces = facesWithMargin(detector, img);
  if (faces.length === 0 || (faces.length === 1 && faces[0].box.width < img.width * SMALL_FACE_RATIO)) {
    let found = facesInParts(detector, img, faces, 2, 0.6);
    if (found.length < 2) found = facesInParts(detector, img, found, 3, 0.4);
    if (found.length < 2) found = facesInParts(detector, img, found, 4, 0.3);
    // With no face on the whole photo, the parts can show that it is a group but cannot pass it.
    if (faces.length || found.length > 1) faces = found;
  }

  if (faces.length === 0) {
    return { passed: false, blockReason: "no_face", warnings: [] };
  }
  
  if (faces.length > 1) {
    return { passed: false, blockReason: "multiple_faces", warnings: [] };
  }
  
  const box = faces[0].box;
  const warnings: string[] = [];

  // Face size: the threshold is per-edge, NOT area (§5.2). A face 20% wide by 25%
  // tall is perfectly usable but only 5% of the image by area - comparing areas
  // against 0.15 warns on almost every normal photo.
  const widthRatio = box.width / img.width;
  const heightRatio = box.height / img.height;
  if (widthRatio < 0.15 || heightRatio < 0.15) {
    warnings.push("The face looks small. A closer photo usually works better.");
  }

  // Off-centre on either axis, not just horizontally.
  const centreX = (box.originX + box.width / 2) / img.width;
  const centreY = (box.originY + box.height / 2) / img.height;
  if (Math.abs(centreX - 0.5) > 0.25 || Math.abs(centreY - 0.5) > 0.25) {
    warnings.push("Try centring your child's face in the photo.");
  }

  return { passed: true, warnings, face: box };
}
