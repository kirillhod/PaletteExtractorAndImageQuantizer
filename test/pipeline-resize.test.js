// @ts-check
import test from 'node:test';
import assert from 'node:assert/strict';

import { runPreview, exportReduced, exportIndexed } from '../js/core/pipeline.js';
import { createPalette } from '../js/core/palette.js';
import { decodePng } from '../js/core/png/decode.js';
import { makeImage, quadrantsImage } from './helpers.js';

const params = /** @type {const} */ ({
  method: 'median-cut',
  colors: 4,
  space: 'oklab',
});

const resize = /** @type {const} */ ({
  enabled: true,
  side: 'width',
  value: 1,
  kernel: 'area',
  paletteSource: 'output',
});

test('runPreview extracts from the resized image by default', async () => {
  const image = makeImage(2, 2, (x, y) => {
    if (x === 0 && y === 0) return { r: 255, g: 0, b: 0 };
    if (x === 1 && y === 0) return { r: 0, g: 255, b: 0 };
    if (x === 0 && y === 1) return { r: 0, g: 0, b: 255 };
    return { r: 255, g: 255, b: 255 };
  });
  const result = await runPreview({
    image,
    params: { ...params, colors: 2, resize },
  });
  assert.equal(result.preview.width, 1);
  assert.equal(result.preview.height, 1);
  assert.equal(result.palette.length, 1);
  assert.equal(result.palette[0].hex, '#808080');
});

test('runPreview can extract from the original while mapping the resized image', async () => {
  const image = makeImage(2, 2, (x, y) => {
    if (x === 0 && y === 0) return { r: 255, g: 0, b: 0 };
    if (x === 1 && y === 0) return { r: 0, g: 255, b: 0 };
    if (x === 0 && y === 1) return { r: 0, g: 0, b: 255 };
    return { r: 255, g: 255, b: 255 };
  });
  const result = await runPreview({
    image,
    paletteImage: image,
    params: { ...params, resize: { ...resize, value: 1 } },
  });
  assert.equal(result.preview.width, 1);
  assert.equal(result.preview.height, 1);
  assert.equal(result.palette.length, 4);
  assert.deepEqual(
    new Set(result.palette.map((entry) => entry.hex)),
    new Set(['#ff0000', '#00ff00', '#0000ff', '#ffffff']),
  );
});

test('Map mode resizes the pixels without extracting', async () => {
  const image = quadrantsImage(8);
  const result = await runPreview({
    image,
    params: {
      ...params,
      mode: 'map',
      palette: [{ r: 255, g: 0, b: 0 }, { r: 0, g: 0, b: 255 }],
      resize: { ...resize, value: 4 },
    },
  });
  assert.equal(result.preview.width, 4);
  assert.equal(result.preview.height, 4);
  assert.deepEqual(result.palette.map((entry) => entry.hex), ['#ff0000', '#0000ff']);
});

test('indexed export resizes, validates, and warns about the new size', async () => {
  const image = quadrantsImage(8);
  const palette = createPalette([
    { r: 255, g: 0, b: 0 },
    { r: 0, g: 0, b: 255 },
  ]);
  const result = await exportIndexed({
    image,
    palette,
    params: { ...params, resize: { ...resize, value: 4 } },
    name: 'quadrants',
  });
  const file = result.files[0];
  assert.equal(file.validation.ok, true);
  assert.equal(file.warnings?.[0]?.key, 'export.resizedOutput');
  assert.deepEqual(file.warnings?.[0]?.params, {
    fromWidth: 8,
    fromHeight: 8,
    toWidth: 4,
    toHeight: 4,
  });
  const decoded = await decodePng(new Uint8Array(file.data));
  assert.equal(decoded.width, 4);
  assert.equal(decoded.height, 4);
});

test('reduced export uses the supplied palette at the target size', async () => {
  const image = quadrantsImage(8);
  const palette = createPalette([
    { r: 255, g: 0, b: 0 },
    { r: 0, g: 0, b: 255 },
  ]);
  const result = await exportReduced({
    image,
    palette,
    params: { ...params, resize: { ...resize, value: 4 } },
    name: 'quadrants',
  });
  const file = result.files[0];
  assert.equal(file.validation.ok, true);
  assert.equal(file.warnings?.[0]?.key, 'export.resizedOutput');
  const decoded = await decodePng(new Uint8Array(file.data));
  assert.equal(decoded.width, 4);
  assert.equal(decoded.height, 4);
  assert.deepEqual(result.palette.map((entry) => entry.hex), ['#ff0000', '#0000ff']);
});

test('a resize request larger than the source clamps without a warning', async () => {
  const image = quadrantsImage(8);
  const palette = createPalette([{ r: 255, g: 0, b: 0 }]);
  const result = await exportIndexed({
    image,
    palette,
    params: { ...params, resize: { ...resize, value: 100 } },
    name: 'quadrants',
  });
  assert.equal(result.files[0].warnings, undefined);
  const decoded = await decodePng(new Uint8Array(result.files[0].data));
  assert.equal(decoded.width, 8);
  assert.equal(decoded.height, 8);
});
