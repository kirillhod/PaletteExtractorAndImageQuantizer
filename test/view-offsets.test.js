// @ts-check
import test from 'node:test';
import assert from 'node:assert/strict';

import { mapViewToImage, recenterOffsets } from '../js/core/view-offsets.js';

test('widening the frame shifts the image by half the delta', () => {
  assert.deepEqual(
    recenterOffsets(
      { offsetX: 16, offsetY: 67 },
      { width: 1182, height: 603 },
      { width: 814, height: 603 },
    ),
    { offsetX: 200, offsetY: 67 },
  );
});

test('shrinking and height changes compensate on both axes', () => {
  assert.deepEqual(
    recenterOffsets(
      { offsetX: 200, offsetY: 40 },
      { width: 814, height: 500 },
      { width: 1182, height: 603 },
    ),
    { offsetX: 16, offsetY: -11.5 },
  );
});

test('an unchanged frame keeps the offsets exact', () => {
  const offsets = { offsetX: -12.5, offsetY: 3.25 };
  assert.deepEqual(
    recenterOffsets(offsets, { width: 800, height: 600 }, { width: 800, height: 600 }),
    offsets,
  );
});

test('a half-resolution working image doubles the scale and keeps the frame', () => {
  // 800x600 fitted at 1:1 in a 1000x700 frame; the 400x300 swap should cover the same
  // on-screen box, so the scale doubles and the offsets stay put.
  assert.deepEqual(
    mapViewToImage(
      { scale: 1, offsetX: 100, offsetY: 50 },
      { width: 800, height: 600 },
      { width: 400, height: 300 },
      { width: 1000, height: 700 },
      { width: 1000, height: 700 },
    ),
    { scale: 2, offsetX: 100, offsetY: 50 },
  );
});

test('a zoomed and panned view keeps the same image point centered', () => {
  // The frame center shows the source point (350, 225) before the swap.
  assert.deepEqual(
    mapViewToImage(
      { scale: 2, offsetX: -200, offsetY: -100 },
      { width: 800, height: 600 },
      { width: 200, height: 150 },
      { width: 1000, height: 700 },
      { width: 1000, height: 700 },
    ),
    { scale: 8, offsetX: -200, offsetY: -100 },
  );
});

test('a frame size change is honored when the image swaps resolution', () => {
  const next = mapViewToImage(
    { scale: 2, offsetX: -200, offsetY: -100 },
    { width: 800, height: 600 },
    { width: 400, height: 300 },
    { width: 800, height: 600 },
    { width: 1000, height: 700 },
  );
  // Same source point under the new center: u = 0.4375, v = 0.375.
  assert.equal(next.scale, 4);
  assert.equal(next.offsetX, -300);
  assert.equal(next.offsetY, -150);
});

test('the remapped scale stays inside the zoom limits', () => {
  const next = mapViewToImage(
    { scale: 40, offsetX: 0, offsetY: 0 },
    { width: 800, height: 600 },
    { width: 400, height: 300 },
    { width: 1000, height: 700 },
    { width: 1000, height: 700 },
  );
  assert.equal(next.scale, 64);
  // The offset uses the clamped scale, so the center point stays put.
  assert.equal(next.offsetX, 500 - (500 / (40 * 800)) * 400 * 64);
  assert.equal(next.offsetY, 350 - (350 / (40 * 600)) * 300 * 64);
});

test('remapping from a fixed anchor survives a clamped intermediate target', () => {
  // Typing a size can pass through 1 px, where the display scale clamps at 64. The next
  // swap must start from the anchored view again, not from the clamped intermediate, or
  // the final view lands somewhere else.
  const anchor = { scale: 2, offsetX: -200, offsetY: -100 };
  const anchorImage = { width: 800, height: 600 };
  const frame = { width: 1000, height: 700 };
  const tiny = mapViewToImage(anchor, anchorImage, { width: 1, height: 1 }, frame, frame);
  assert.equal(tiny.scale, 64);
  assert.deepEqual(
    mapViewToImage(anchor, anchorImage, { width: 400, height: 300 }, frame, frame),
    { scale: 4, offsetX: -200, offsetY: -100 },
  );
});

test('invalid dimensions leave the view untouched', () => {
  const view = { scale: 2, offsetX: 5, offsetY: 6 };
  assert.deepEqual(
    mapViewToImage(view, { width: 0, height: 600 }, { width: 400, height: 300 }, { width: 1, height: 1 }, { width: 1, height: 1 }),
    view,
  );
  assert.deepEqual(
    mapViewToImage(view, { width: 800, height: 600 }, { width: 400, height: 300 }, { width: 0, height: 1 }, { width: 1, height: 1 }),
    view,
  );
});
