// Run: npx tsx app/lib/crop-frame.check.mts (exits non-zero on failure). The frontend has no test runner.
import assert from "node:assert/strict";
import { HAIR_ROOM, cropKeepingHead, headCut, headRegion, startFrame, startView } from "./crop-frame";

const face = (originX: number, originY: number, size: number) => ({ originX, originY, width: size, height: size });
const near = (a: number, b: number, eps = 1e-6) => assert.ok(Math.abs(a - b) <= eps, `${a} is not ${b}`);
/** Where the cropper puts the frame for a view: the frame's top left corner and side in photo pixels. */
function frameOf(photo: { width: number; height: number }, view: { crop: { x: number; y: number }; zoom: number }, side: number) {
  const scale = Math.max(side / photo.width, side / photo.height) * view.zoom;
  return {
    x: photo.width / 2 + (-side / 2 - view.crop.x) / scale,
    y: photo.height / 2 + (-side / 2 - view.crop.y) / scale,
    width: side / scale,
    height: side / scale,
  };
}
const maxZoomOf = (photo: { width: number; height: number }, f: ReturnType<typeof face>) => {
  const head = headRegion(f);
  return Math.max(1, Math.min(photo.width, photo.height) / Math.max(head.width, head.height));
};

// The hair allowance is at least what children's big hair needs
assert.ok(HAIR_ROOM >= 1);

// A baby in a landscape photo with little room above the head: the frame holds the whole head and hair that is in the photo
{
  const photo = { width: 3000, height: 2002 };
  const f = face(1297, 538, 737);
  const frame = startFrame(photo, f);
  near(frame.width, 737 * 2.6);
  assert.equal(frame.width, frame.height);
  assert.ok(frame.x >= 0 && frame.y >= 0 && frame.x + frame.width <= photo.width && frame.y + frame.height <= photo.height);
  assert.equal(headCut(f, frame, photo).share, 0);
  // The frame is not tighter than the head and hair: the zoom is under the limit
  const view = startView(photo, f, 444);
  assert.ok(view.zoom >= 1 && view.zoom <= maxZoomOf(photo, f) + 1e-9, `zoom ${view.zoom}`);
  near(view.zoom, 2002 / (737 * 2.6));
  // The view puts the frame where startFrame says, whatever the size of the square it is shown in
  for (const side of [323, 444, 600]) {
    const shown = frameOf(photo, startView(photo, f, side), side);
    near(shown.x, frame.x, 1e-6);
    near(shown.y, frame.y, 1e-6);
    near(shown.width, frame.width, 1e-6);
  }
}

// A portrait phone photo
{
  const photo = { width: 1700, height: 2800 };
  const f = face(619, 558, 715);
  const frame = startFrame(photo, f);
  // 2.6 face widths is wider than the photo, so the frame is the photo's width and the picture is not zoomed
  near(frame.width, 1700);
  near(startView(photo, f, 323).zoom, 1);
  assert.equal(headCut(f, frame, photo).share, 0);
}

// The crown is above the top of the photo: the frame sits at the top and nothing that is in the photo is cut
{
  const photo = { width: 1254, height: 760 };
  const f = face(394, 405, 525);
  const frame = startFrame(photo, f);
  near(frame.y, 0);
  near(frame.width, 760);
  near(startView(photo, f, 323).zoom, 1);
}

// A face that fills most of a portrait photo is inside the frame, not off to one side
{
  const photo = { width: 1000, height: 1500 };
  const f = face(120, 700, 760);
  const frame = startFrame(photo, f);
  assert.ok(f.originX >= frame.x && f.originX + f.width <= frame.x + frame.width);
  assert.ok(f.originY >= frame.y && f.originY + f.height <= frame.y + frame.height);
}

// No face: the largest square in the middle, not zoomed
{
  const photo = { width: 4000, height: 3000 };
  const frame = startFrame(photo, undefined);
  assert.deepEqual(frame, { x: 500, y: 0, width: 3000, height: 3000 });
  near(startView(photo, undefined, 400).zoom, 1);
  assert.deepEqual(startView(photo, undefined, 400).crop, { x: -0, y: -0 });
}

// A tiny photo: the frame is the whole photo
{
  const photo = { width: 326, height: 326 };
  const frame = startFrame(photo, face(112, 98, 126));
  assert.deepEqual(frame, { x: 0, y: 0, width: 326, height: 326 });
}

// Head and hair cut by the frame: reported by share and side; nothing when the frame cannot hold it
{
  const photo = { width: 2000, height: 2000 };
  const f = face(800, 800, 400);
  const head = headRegion(f);
  const holds = { x: head.x - 50, y: head.y - 50, width: 1000, height: 1000 };
  assert.equal(headCut(f, holds, photo).share, 0);
  const lowered = { ...holds, y: head.y + 100 };
  const cut = headCut(f, lowered, photo);
  assert.equal(cut.side, "top");
  near(cut.share, 100 / head.height);
  const small = { x: head.x, y: head.y, width: 300, height: 300 };
  assert.equal(headCut(f, small, photo).share, 0);
}

// Zooming in moves the picture the least that keeps the head and hair
{
  const photo = { width: 2000, height: 2000 };
  const f = face(800, 800, 300);
  const side = 400;
  const moved = cropKeepingHead({ x: 0, y: 0 }, 1.5, f, photo, side);
  const frame = frameOf(photo, { crop: moved, zoom: 1.5 }, side);
  assert.equal(headCut(f, frame, photo).share, 0);
  // Already holding it: left alone
  assert.deepEqual(cropKeepingHead(moved, 1.5, f, photo, side), moved);
  // Too small to hold it at all: left alone
  assert.deepEqual(cropKeepingHead({ x: 7, y: 9 }, 20, f, photo, side), { x: 7, y: 9 });
}

// Many faces and photos: the frame is a square inside the photo, never tighter than the head and hair, and holds
// the head and hair that is in the photo whenever it is large enough to
let seed = 12345;
const rand = () => ((seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296);
for (let i = 0; i < 20000; i++) {
  const photo = { width: 300 + Math.round(rand() * 5000), height: 300 + Math.round(rand() * 5000) };
  const size = 40 + rand() * Math.min(photo.width, photo.height) * 0.9;
  const f = face(rand() * (photo.width - size), rand() * (photo.height - size), size);
  const frame = startFrame(photo, f);
  const shortSide = Math.min(photo.width, photo.height);
  const head = headRegion(f);
  assert.ok(frame.width <= shortSide + 1e-6 && frame.width >= Math.min(Math.max(head.width, head.height), shortSide) - 1e-6);
  assert.ok(frame.x >= -1e-6 && frame.y >= -1e-6 && frame.x + frame.width <= photo.width + 1e-6 && frame.y + frame.height <= photo.height + 1e-6);
  const view = startView(photo, f, 300);
  assert.ok(view.zoom >= 1 - 1e-9 && view.zoom <= maxZoomOf(photo, f) + 1e-9, `zoom ${view.zoom}`);
  const shown = frameOf(photo, view, 300);
  near((view.area.x * photo.width) / 100, frame.x, 1e-6);
  near((view.area.width * photo.width) / 100, frame.width, 1e-6);
  near(shown.x, frame.x, 1e-6);
  near(shown.y, frame.y, 1e-6);
  const inside = {
    left: Math.max(head.x, 0),
    top: Math.max(head.y, 0),
    right: Math.min(head.x + head.width, photo.width),
    bottom: Math.min(head.y + head.height, photo.height),
  };
  if (inside.right - inside.left <= frame.width) assert.ok(frame.x <= inside.left + 1e-6 && frame.x + frame.width >= inside.right - 1e-6);
  if (inside.bottom - inside.top <= frame.height) assert.ok(frame.y <= inside.top + 1e-6 && frame.y + frame.height >= inside.bottom - 1e-6);
  // At the least the face is held, which is all that can be asked when the hair does not fit
  if (size <= frame.width) {
    assert.ok(f.originX >= frame.x - 1e-6 && f.originX + f.width <= frame.x + frame.width + 1e-6);
    assert.ok(f.originY >= frame.y - 1e-6 && f.originY + f.height <= frame.y + frame.height + 1e-6);
  }
  if (inside.right - inside.left <= frame.width && inside.bottom - inside.top <= frame.height) assert.equal(headCut(f, frame, photo).share, 0);
}

console.log("crop-frame checks passed");
