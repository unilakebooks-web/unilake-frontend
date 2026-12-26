/** Below this score the model is not sure it saw a face, so the photo is refused. Measured: clear photos 0.82 to 0.98, a doubtful one 0.52. */
export const SURE_FACE_MIN = 0.7;
/** Below this sharpness the face is out of focus and the photo is refused. Measured: sharp photos 787 and up, blurred ones 53 to 445. */
export const SHARP_FACE_MIN = 500;
/** The face is judged as a picture of this many pixels a side, so a large face and a small one are comparable. */
export const SHARPNESS_SIDE = 64;

/** Grey levels from a picture's red, green, blue and alpha values. */
export function greyLevels(rgba: ArrayLike<number>): Float32Array {
  const grey = new Float32Array(rgba.length / 4);
  for (let i = 0; i < grey.length; i++) {
    grey[i] = 0.299 * rgba[i * 4] + 0.587 * rgba[i * 4 + 1] + 0.114 * rgba[i * 4 + 2];
  }
  return grey;
}

/** How sharp a square picture is: the variance of its Laplacian over every pixel that is not on the edge. A blurry picture scores low. */
export function laplacianVariance(grey: ArrayLike<number>, side: number): number {
  let sum = 0;
  let sumOfSquares = 0;
  let count = 0;
  for (let y = 1; y < side - 1; y++) {
    for (let x = 1; x < side - 1; x++) {
      const value =
        grey[(y - 1) * side + x] +
        grey[(y + 1) * side + x] +
        grey[y * side + x - 1] +
        grey[y * side + x + 1] -
        4 * grey[y * side + x];
      sum += value;
      sumOfSquares += value * value;
      count++;
    }
  }
  return sumOfSquares / count - (sum / count) ** 2;
}

export type FaceQuality = "unclear" | "blurry" | "fine";

/** Whether a found face is good enough for a book, from how sure the model was and how sharp the face is. */
export function judgeFace(score: number, sharpness: number): FaceQuality {
  if (score < SURE_FACE_MIN) return "unclear";
  if (sharpness < SHARP_FACE_MIN) return "blurry";
  return "fine";
}

/**
 * From this blink score up, on both eyes, the eyes are taken as closed and the customer is warned. Measured on real
 * photos: with open eyes the higher score was 0.01 to 0.29, big smiles included (one strong squinting smile reached
 * 0.46, in a photo refused as unclear before this check). With closed eyes the lower score was 0.36 to 0.70: about
 * 0.5 for a face looking at the camera, and lowest for a face turned to the side or looking down. So a face looking
 * at the camera with closed eyes is caught, open eyes keep a wide margin, and a turned face with closed eyes may get
 * no warning, which is the safe way to be wrong.
 */
export const CLOSED_EYES_MIN = 0.45;

/** Whether both eyes look closed, from the model's blink score for each eye (0 is open, 1 is closed). */
export function blinkScoresLookClosed(leftBlink: number, rightBlink: number): boolean {
  return leftBlink >= CLOSED_EYES_MIN && rightBlink >= CLOSED_EYES_MIN;
}

/**
 * Which of the faces found in a square picture is nearest its middle, from each face's points as fractions of the
 * picture. The middle of a face is the middle of the box around its points. -1 when there is no face.
 */
export function faceNearestMiddle(faces: { x: number; y: number }[][]): number {
  let nearest = -1;
  let nearestDistance = Infinity;
  faces.forEach((points, i) => {
    if (!points.length) return;
    const xs = points.map((p) => p.x);
    const ys = points.map((p) => p.y);
    const distance = Math.hypot(
      (Math.min(...xs) + Math.max(...xs)) / 2 - 0.5,
      (Math.min(...ys) + Math.max(...ys)) / 2 - 0.5,
    );
    if (distance < nearestDistance) {
      nearest = i;
      nearestDistance = distance;
    }
  });
  return nearest;
}
