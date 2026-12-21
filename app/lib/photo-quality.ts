/** Below this score the model is not sure it saw a face, so the photo is refused. Measured: clear photos 0.82 to 0.98, a doubtful one 0.52. */
export const SURE_FACE_MIN = 0.7;
/** Below this sharpness the face is out of focus and the photo is refused. Measured: sharp photos 787 and up, blurred ones 53 to 445. */
export const SHARP_FACE_MIN = 500;
/** From the refusal limit up to this the face is soft, and the customer is warned but may go on. */
export const SHARP_FACE_GOOD = 700;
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

export type FaceQuality = "unclear" | "blurry" | "soft" | "fine";

/** Whether a found face is good enough for a book, from how sure the model was and how sharp the face is. */
export function judgeFace(score: number, sharpness: number): FaceQuality {
  if (score < SURE_FACE_MIN) return "unclear";
  if (sharpness < SHARP_FACE_MIN) return "blurry";
  if (sharpness < SHARP_FACE_GOOD) return "soft";
  return "fine";
}
