import { Detection, FaceDetector, FaceLandmarker, FilesetResolver } from "@mediapipe/tasks-vision";
import { blinkScoresLookClosed, faceNearestMiddle, greyLevels, laplacianVariance, SHARPNESS_SIDE } from "./photo-quality";

/** A face found in a picture, in that picture's own pixels. */
export type FaceBox = { originX: number; originY: number; width: number; height: number };

/** A face with how sure the model was (0 to 1) and how sharp the face is (see photo-quality). */
export type FoundFace = FaceBox & { score: number; sharpness: number };

let faceDetector: FaceDetector | null = null;
// Shared by warmUpFaceDetector and findFaces, so the files are never loaded twice at once.
let faceDetectorLoading: Promise<FaceDetector> | null = null;

/** Below this score a detection is not treated as a face at all. */
const MIN_FACE_CONFIDENCE = 0.5;
/** A face check that has not loaded after this long is given up on, and the customer frames by hand. */
const LOAD_TIME_LIMIT_MS = 20000;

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
 * load is retried by findFaces.
 */
export function warmUpFaceDetector(): void {
  initializeFaceDetector().catch(() => {});
}

/** A second detection narrower than this share of the main face is background, not another person in the photo. */
const MIN_SECOND_FACE_RATIO = 0.2;
/** Two boxes that share more than this much of the smaller one are the same face found twice. */
const SAME_FACE_OVERLAP = 0.5;

function sharedPart(a: FaceBox, b: FaceBox): number {
  const width = Math.min(a.originX + a.width, b.originX + b.width) - Math.max(a.originX, b.originX);
  const height = Math.min(a.originY + a.height, b.originY + b.height) - Math.max(a.originY, b.originY);
  if (width <= 0 || height <= 0) return 0;
  return (width * height) / Math.min(a.width * a.height, b.width * b.height);
}

type Face = { box: FaceBox; keypoints: Detection["keypoints"]; score: number };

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
 * half face is not framed as one.
 */
function facesWithMargin(detector: FaceDetector, image: HTMLImageElement | HTMLCanvasElement): Face[] {
  // A small copy is enough for the model and, at twice the size, is easy on a phone's memory.
  const scale = Math.min(1, MARGIN_PHOTO_SIDE / Math.max(image.width, image.height));
  const width = Math.round(image.width * scale);
  const height = Math.round(image.height * scale);
  const canvas = document.createElement("canvas");
  canvas.width = width * 2;
  canvas.height = height * 2;
  const ctx = canvas.getContext("2d");
  if (!ctx) return [];
  ctx.fillStyle = "#808080";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(image, width / 2, height / 2, width, height);

  const faces = countedFaces(detector, canvas);
  // Keypoints are fractions of the canvas, where the photo is the middle half. The first four are the
  // two eyes, the nose and the mouth.
  const inPhoto = (value: number) => value >= 0.25 && value <= 0.75;
  if (faces.length === 1 && !faces[0].keypoints.slice(0, 4).every((k) => inPhoto(k.x) && inPhoto(k.y))) {
    return [];
  }

  return faces.map(({ box, keypoints, score }) => ({
    box: {
      originX: (box.originX - width / 2) / scale,
      originY: (box.originY - height / 2) / scale,
      width: box.width / scale,
      height: box.height / scale,
    },
    keypoints,
    score,
  }));
}

/** A face found in only a part of the photo counts from this score up. */
const SURE_FACE_SCORE = 0.8;
/** The longer side of the copy that is searched with a margin around it. */
const MARGIN_PHOTO_SIDE = 1024;
/** The overlapping parts that are searched: so many per side, each this share of the photo. */
const PARTS = [
  { perSide: 2, share: 0.6 },
  { perSide: 3, share: 0.4 },
  { perSide: 4, share: 0.3 },
  { perSide: 5, share: 0.25 },
];

/**
 * The model shrinks the whole picture before looking, so it can see only one person in a group of small
 * faces. Looks again at overlapping parts (perSide by perSide, each this share of the photo), where each face
 * is larger, and adds what it is sure of to the faces already known. Keypoints of the added faces are not used.
 */
function facesInParts(
  detector: FaceDetector,
  image: HTMLImageElement | HTMLCanvasElement,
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

function loadWithinTimeLimit(): Promise<FaceDetector> {
  let timer: ReturnType<typeof setTimeout>;
  const tooSlow = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error("The face check took too long to load")), LOAD_TIME_LIMIT_MS);
  });
  // If an early warm-up load failed, try once more here.
  const loading = initializeFaceDetector().catch(() => initializeFaceDetector());
  return Promise.race([loading, tooSlow]).finally(() => clearTimeout(timer));
}

/** How sharp the face is, judged on the face box alone. Zero when the box has no pixels inside the picture. */
function faceSharpness(image: HTMLImageElement | HTMLCanvasElement, box: FaceBox): number {
  const x = Math.max(0, Math.round(box.originX));
  const y = Math.max(0, Math.round(box.originY));
  const width = Math.min(Math.round(box.width), image.width - x);
  const height = Math.min(Math.round(box.height), image.height - y);
  if (width < 4 || height < 4) return 0;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = SHARPNESS_SIDE;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return 0;
  ctx.drawImage(image, x, y, width, height, 0, 0, SHARPNESS_SIDE, SHARPNESS_SIDE);
  return laplacianVariance(greyLevels(ctx.getImageData(0, 0, SHARPNESS_SIDE, SHARPNESS_SIDE).data), SHARPNESS_SIDE);
}

/**
 * Every face in a picture, from left to right. The whole picture and overlapping parts of it are always both
 * searched, so that the small faces of a group are found too. Throws when the face check cannot run.
 */
export async function findFaces(image: HTMLImageElement | HTMLCanvasElement): Promise<FoundFace[]> {
  const detector = await loadWithinTimeLimit();

  const whole = countedFaces(detector, image);
  let faces = whole;
  for (const { perSide, share } of PARTS) faces = facesInParts(detector, image, faces, perSide, share);
  // The margin is for one face that fills the picture. With several faces already known it is not used, as it
  // can then report one large box over a group, which would hide the faces inside it.
  if (whole.length === 0 && faces.length < 2) faces = distinctFaces([...facesWithMargin(detector, image), ...faces]);

  return faces
    .map((face) => ({ ...face.box, score: face.score, sharpness: faceSharpness(image, face.box) }))
    .sort((a, b) => a.originX - b.originX);
}

let faceLandmarker: FaceLandmarker | null = null;
// Shared by every eye check, so the files are never loaded twice at once.
let faceLandmarkerLoading: Promise<FaceLandmarker> | null = null;

/** An eye check that has not loaded after this long is skipped, and the photo goes ahead without it. */
const EYE_CHECK_LOAD_TIME_LIMIT_MS = 20000;
/** The face is looked at in a square of this many pixels a side, which is more than the model needs. */
const EYE_CHECK_SIDE = 512;

// Runs on the CPU, for the same reason as the face check.
// Started only after the face check has answered: MediaPipe's loader shares one global (ModuleFactory), so two loads at once clash.
async function createFaceLandmarker() {
  const vision = await FilesetResolver.forVisionTasks(
    "/mediapipe/wasm"
  );
  faceLandmarker = await FaceLandmarker.createFromOptions(vision, {
    baseOptions: {
      modelAssetPath: "/mediapipe/face_landmarker.task",
      delegate: "CPU",
    },
    runningMode: "IMAGE",
    // A few, so that when part of someone else is near the child, the child's own face can still be picked.
    numFaces: 3,
    outputFaceBlendshapes: true,
  });
  return faceLandmarker;
}

async function initializeFaceLandmarker() {
  if (faceLandmarker) return faceLandmarker;
  // A failed load is forgotten, so the next call tries again.
  faceLandmarkerLoading ??= createFaceLandmarker().finally(() => {
    faceLandmarkerLoading = null;
  });
  return faceLandmarkerLoading;
}

/**
 * Whether the eyes of one face look closed. A square around that face is looked at; part of someone else can be in
 * it too, so the face whose middle is nearest the middle of the square is taken as this one. It loads its own files
 * (about 3.8 MB) the first time, so it is called only once the child's face is known, never on page load. Never throws: closed eyes only bring a warning, so whenever the check
 * cannot tell (it loads too slowly or not at all, or finds no face) it says the eyes are open.
 */
export async function eyesLookClosed(image: HTMLImageElement | HTMLCanvasElement, face: FaceBox): Promise<boolean> {
  const canvas = document.createElement("canvas");
  try {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const tooSlow = new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new Error("The eye check took too long to load")), EYE_CHECK_LOAD_TIME_LIMIT_MS);
    });
    const landmarker = await Promise.race([initializeFaceLandmarker(), tooSlow]).finally(() => clearTimeout(timer));

    // A square twice the size of the face, around its middle, so the model finds the whole face. The part of the
    // square outside the photo is left plain grey, and only the part inside it is drawn.
    const side = Math.max(face.width, face.height) * 2;
    const left = face.originX + face.width / 2 - side / 2;
    const top = face.originY + face.height / 2 - side / 2;
    const x = Math.max(0, left);
    const y = Math.max(0, top);
    const width = Math.min(image.width, left + side) - x;
    const height = Math.min(image.height, top + side) - y;
    if (width <= 0 || height <= 0) return false;
    canvas.width = canvas.height = EYE_CHECK_SIDE;
    const ctx = canvas.getContext("2d");
    if (!ctx) return false;
    const scale = EYE_CHECK_SIDE / side;
    ctx.fillStyle = "#808080";
    ctx.fillRect(0, 0, EYE_CHECK_SIDE, EYE_CHECK_SIDE);
    ctx.drawImage(image, x, y, width, height, (x - left) * scale, (y - top) * scale, width * scale, height * scale);

    const found = landmarker.detect(canvas);
    const scores = found.faceBlendshapes[faceNearestMiddle(found.faceLandmarks)]?.categories ?? [];
    const blink = (name: string) => scores.find((c) => c.categoryName === name)?.score ?? 0;
    return blinkScoresLookClosed(blink("eyeBlinkLeft"), blink("eyeBlinkRight"));
  } catch {
    return false;
  } finally {
    // Frees the copy's memory at once, which phones are short of.
    canvas.width = canvas.height = 0;
  }
}
