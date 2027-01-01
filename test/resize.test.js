// @ts-check
import test from 'node:test';
import assert from 'node:assert/strict';

import { resizeImage, resizeImageAsync, resizeTarget } from '../js/core/resize.js';

/** @param {number[]} values */
function image(width, height, values) {
  return { width, height, data: new Uint8ClampedArray(values) };
}

test('resizeTarget derives the other side and never upscales', () => {
  const source = { width: 100, height: 50 };
  assert.deepEqual(resizeTarget(source, 'width', 40), { width: 40, height: 20 });
  assert.deepEqual(resizeTarget(source, 'height', 20), { width: 40, height: 20 });
  assert.deepEqual(resizeTarget(source, 'width', 1000), { width: 100, height: 50 });
  assert.deepEqual(resizeTarget(source, 'height', 0), { width: 100, height: 50 });
  assert.deepEqual(resizeTarget(source, 'width', 0), { width: 100, height: 50 });
  assert.deepEqual(resizeTarget(source, 'width', 0.4), { width: 1, height: 1 });
  assert.deepEqual(resizeTarget({ width: 3, height: 7 }, 'width', 2), { width: 2, height: 5 });
});

test('async resize matches sync and yields every 64 rows', async () => {
  const source = {
    width: 12,
    height: 130,
    data: new Uint8ClampedArray(12 * 130 * 4).map((_, index) => (index * 7) & 255),
  };
  for (const kernel of /** @type {const} */ (['area', 'nearest'])) {
    let checkpoints = 0;
    const asyncResult = await resizeImageAsync(
      source,
      { width: 6, height: 65 },
      kernel,
      () => {
        checkpoints++;
      },
    );
    const syncResult = resizeImage(source, { width: 6, height: 65 }, kernel);
    assert.deepEqual([...asyncResult.data], [...syncResult.data], kernel);
    assert.equal(checkpoints, 1, `${kernel} yields after row 64`);
  }
});

test('area resize averages a 2x2 block exactly', () => {
  const source = image(2, 2, [
    255, 0, 0, 255,
    0, 255, 0, 255,
    0, 0, 255, 255,
    255, 255, 255, 255,
  ]);
  const result = resizeImage(source, { width: 1, height: 1 }, 'area');
  assert.deepEqual([...result.data], [128, 128, 128, 255]);
});

test('area resize weights fractional boxes', () => {
  const values = [];
  for (let y = 0; y < 3; y++) {
    for (let x = 0; x < 3; x++) values.push(x * 10, x * 10, x * 10, 255);
  }
  const result = resizeImage(image(3, 3, values), { width: 2, height: 2 }, 'area');
  assert.deepEqual(
    [result.data[0], result.data[4], result.data[8], result.data[12]],
    [3, 17, 3, 17],
  );
  assert.deepEqual([result.data[3], result.data[7], result.data[11], result.data[15]], [
    255, 255, 255, 255,
  ]);
});

test('area resize weights by alpha so transparent pixels do not darken the edge', () => {
  const source = image(2, 1, [255, 0, 0, 255, 0, 255, 0, 0]);
  const result = resizeImage(source, { width: 1, height: 1 }, 'area');
  assert.deepEqual([...result.data], [255, 0, 0, 128]);
});

test('nearest resize keeps exact source pixels', () => {
  const values = [];
  for (let y = 0; y < 3; y++) {
    for (let x = 0; x < 3; x++) values.push(x * 40, y * 40, 7, 255);
  }
  const result = resizeImage(image(3, 3, values), { width: 2, height: 2 }, 'nearest');
  assert.deepEqual([...result.data], [
    0, 0, 7, 255,
    80, 0, 7, 255,
    0, 80, 7, 255,
    80, 80, 7, 255,
  ]);
});

test('resize is deterministic and a same-size target is a no-op', () => {
  const source = image(4, 4, Array.from({ length: 64 }, (_, index) => index * 3));
  const first = resizeImage(source, { width: 2, height: 2 }, 'area');
  const second = resizeImage(source, { width: 2, height: 2 }, 'area');
  assert.deepEqual([...first.data], [...second.data]);
  assert.equal(resizeImage(source, { width: 4, height: 4 }, 'area'), source);
});

test('resize rejects an upscale and an unknown kernel', () => {
  const source = image(2, 2, new Array(16).fill(255));
  assert.throws(() => resizeImage(source, { width: 3, height: 2 }, 'area'), /upscale/);
  // @ts-expect-error -- unknown kernel is a boundary error
  assert.throws(() => resizeImage(source, { width: 1, height: 1 }, 'lanczos'), /kernel/);
  // @ts-expect-error -- unknown kernel fails even when the size is unchanged
  assert.throws(() => resizeImage(source, { width: 2, height: 2 }, 'lanczos'), /kernel/);
});
