// 🔴 heic2any is deliberately NOT imported at the top of this file.
//
// It reads `window` while its module body is evaluating, and "use client" does
// not mean "browser only" - Next still renders client components on the server
// to produce the initial HTML. A top-level import therefore crashes the server
// render of every route that reaches this module, and /comic/[comicId] returned
// a 500 on any direct visit or hard refresh.
//
// Loading it inside the conversion branch keeps it off the server entirely, and
// as a bonus this sizeable library now only downloads for the few users who
// actually pick a HEIC file, instead of everyone who opens a comic page.

const COMPRESSION_QUALITY = 0.9;
/** The largest file that is opened. Only a crop of it, a much smaller picture, is uploaded. */
const MAX_FILE_MB = 30;

/** The file types the photo pickers take. */
export const PHOTO_FILE_TYPES = {
  "image/jpeg": [".jpg", ".jpeg"],
  "image/png": [".png"],
  "image/webp": [".webp"],
  "image/heic": [".heic"],
  "image/heif": [".heif"],
};

const WRONG_TYPE_MESSAGE = "That file type cannot be used. Please choose a JPG, PNG, WebP or HEIC photo.";

/** What to tell the customer when the files they added were not taken: several at once, or one of a wrong type. */
export function rejectedPhotoMessage(fileCount: number): string {
  return fileCount > 1 ? "Please add one photo at a time." : WRONG_TYPE_MESSAGE;
}

/** Whether this browser can open the picture by itself. */
function canOpen(blob: Blob): Promise<boolean> {
  return new Promise((resolve) => {
    const img = new Image();
    const url = URL.createObjectURL(blob);
    const done = (opened: boolean) => {
      URL.revokeObjectURL(url);
      resolve(opened);
    };
    img.onload = () => done(true);
    img.onerror = () => done(false);
    img.src = url;
  });
}

/**
 * The picture to crop from, at its full size: the file itself, or a JPEG made from a HEIC file. The browser
 * turns it the right way up when it shows or draws it.
 */
export async function normalizePhoto(file: File): Promise<Blob> {
  const name = file.name.toLowerCase();
  const isHeic =
    file.type === "image/heic" ||
    file.type === "image/heif" ||
    name.endsWith(".heic") ||
    name.endsWith(".heif");
  const isKnown =
    isHeic ||
    Object.entries(PHOTO_FILE_TYPES).some(
      ([type, endings]) => file.type === type || endings.some((ending) => name.endsWith(ending)),
    );
  if (!isKnown) throw new Error(WRONG_TYPE_MESSAGE);
  if (file.size > MAX_FILE_MB * 1024 * 1024) {
    throw new Error(`That file is too large. Please choose a photo under ${MAX_FILE_MB} MB.`);
  }

  if (!isHeic) return file;

  try {
    const { default: heic2any } = await import("heic2any");

    const converted = await heic2any({
      blob: file,
      toType: "image/jpeg",
      quality: COMPRESSION_QUALITY,
    });
    // heic2any can return an array of blobs if it's an image sequence; grab the first one
    return Array.isArray(converted) ? converted[0] : converted;
  } catch (e) {
    // Some browsers open HEIC themselves, and some files named .heic are really JPEGs.
    if (await canOpen(file)) return file;
    console.error("HEIC conversion failed:", e);
    throw new Error(
      "We couldn't convert that HEIC photo. Please save it as a JPG (or take a screenshot of it) and try again.",
    );
  }
}
