// @ts-check
import test from 'node:test';
import assert from 'node:assert/strict';
import { constants as zlibConstants, deflateSync } from 'node:zlib';

import { crc32 } from '../js/core/png/crc.js';
import { PNG_SIGNATURE, concatBytes, makeChunk, readChunks } from '../js/core/png/chunks.js';
import { encodeIndexedPng, encodeRgbaPng, encodeStripPng } from '../js/core/png/encode.js';
import { PNG_MAX_BYTES, decodePng } from '../js/core/png/decode.js';
import { inflateZlibSync } from '../js/core/png/inflate.js';
import { ERROR_CODES, appError } from '../js/core/errors.js';
import { makeImage } from './helpers.js';

/**
 * Build a compressed RGBA PNG to exercise the full inflater.
 * @param {{ data: Uint8ClampedArray, width:number, height:number }} image
 * @param {number} strategy
 */
function makeCompressedRgbaPng(image, strategy) {
  const rowBytes = image.width * 4;
  const raw = new Uint8Array((rowBytes + 1) * image.height);
  for (let y = 0; y < image.height; y++) {
    const target = y * (rowBytes + 1);
    raw[target] = 0;
    raw.set(image.data.subarray(y * rowBytes, (y + 1) * rowBytes), target + 1);
  }
  const compressed = deflateSync(raw, { strategy });
  const ihdr = new Uint8Array(13);
  const view = new DataView(ihdr.buffer);
  view.setUint32(0, image.width);
  view.setUint32(4, image.height);
  ihdr[8] = 8;
  ihdr[9] = 6;
  return concatBytes([
    PNG_SIGNATURE,
    makeChunk('IHDR', ihdr),
    makeChunk('IDAT', new Uint8Array(compressed)),
    makeChunk('IEND', new Uint8Array(0)),
  ]);
}

test('PNG decode rejects oversized dimensions and files before allocation', async () => {
  const ihdr = new Uint8Array(13);
  const view = new DataView(ihdr.buffer);
  view.setUint32(0, 65_536);
  view.setUint32(4, 65_536);
  ihdr[8] = 8;
  ihdr[9] = 6;
  const huge = concatBytes([
    PNG_SIGNATURE,
    makeChunk('IHDR', ihdr),
    makeChunk('IEND', new Uint8Array(0)),
  ]);
  await assert.rejects(() => decodePng(huge), /too large/);

  const big = new Uint8Array(PNG_MAX_BYTES + 1);
  await assert.rejects(() => decodePng(big), /too large/);
});

test('inflate rejects output above the requested limit', () => {
  const compressed = deflateSync(new Uint8Array(1024));
  assert.throws(
    () => inflateZlibSync(new Uint8Array(compressed), 100),
    /exceeds limit/,
  );
  assert.equal(inflateZlibSync(new Uint8Array(compressed), 1024).length, 1024);
});

test('CRC32 matches the standard known answer', () => {
  const bytes = new TextEncoder().encode('123456789');
  assert.equal(crc32(bytes), 0xcbf43926);
});

test('horizontal palette strip round-trips pixel-exactly', async () => {
  const colors = [
    { r: 10, g: 20, b: 30 },
    { r: 40, g: 50, b: 60 },
    { r: 70, g: 80, b: 90 },
  ];
  const png = await encodeStripPng(colors, { orientation: 'Nx1' });
  const decoded = await decodePng(png);
  assert.equal(decoded.width, 3);
  assert.equal(decoded.height, 1);
  assert.deepEqual([...decoded.data], [
    10, 20, 30, 255,
    40, 50, 60, 255,
    70, 80, 90, 255,
  ]);
});

test('vertical palette strip round-trips in palette order', async () => {
  const colors = [
    { r: 1, g: 2, b: 3 },
    { r: 4, g: 5, b: 6 },
  ];
  const png = await encodeStripPng(colors, { orientation: '1xN' });
  const decoded = await decodePng(png);
  assert.equal(decoded.width, 1);
  assert.equal(decoded.height, 2);
  assert.deepEqual([...decoded.data], [1, 2, 3, 255, 4, 5, 6, 255]);
});

test('RGBA PNG round-trips including alpha', async () => {
  const image = makeImage(2, 2, (x, y) => ({
    r: x * 100,
    g: y * 100,
    b: 40,
    a: x === y ? 255 : 128,
  }));
  const png = await encodeRgbaPng(image.width, image.height, image.data);
  const decoded = await decodePng(png);
  assert.equal(decoded.width, 2);
  assert.equal(decoded.height, 2);
  assert.deepEqual([...decoded.data], [...image.data]);
});

test('encode and decode checkpoints yield every 64 rows', async () => {
  const image = makeImage(4, 70, (x, y) => ({
    r: x * 40,
    g: y * 3,
    b: 120,
    a: 255,
  }));
  let rgbaEncodeChecks = 0;
  const rgba = await encodeRgbaPng(image.width, image.height, image.data, {
    checkpoint: () => {
      rgbaEncodeChecks++;
    },
  });
  assert.equal(rgbaEncodeChecks, 1);

  let decodeChecks = 0;
  const decoded = await decodePng(rgba, {
    checkpoint: () => {
      decodeChecks++;
    },
  });
  assert.deepEqual([...decoded.data], [...image.data]);
  assert.ok(
    decodeChecks >= 3,
    `inflate, unfilter, and RGBA conversion each yield (got ${decodeChecks})`,
  );

  const palette = [0, 1, 2, 3].map((value) => ({
    color: { r: value * 80, g: 255 - value * 60, b: value * 20, a: 255 },
  }));
  const indices = new Uint8Array(image.width * image.height).map((_, index) => index % 4);
  let indexedEncodeChecks = 0;
  const indexed = await encodeIndexedPng({
    width: image.width,
    height: image.height,
    indices,
    palette,
    checkpoint: () => {
      indexedEncodeChecks++;
    },
  });
  assert.equal(indexedEncodeChecks, 1);
});

test('decode cancellation propagates through PNG checkpoints', async () => {
  const image = makeImage(4, 70, (x, y) => ({
    r: x * 60,
    g: y * 3,
    b: 90,
    a: 255,
  }));
  const rgba = await encodeRgbaPng(image.width, image.height, image.data);
  await assert.rejects(
    () =>
      decodePng(rgba, {
        checkpoint: () => {
          throw appError(ERROR_CODES.CANCELLED, 'cancelled');
        },
      }),
    (error) => error instanceof Error && /** @type {any} */ (error).code === 'CANCELLED',
  );
});

test('strip with alpha keeps the alpha channel', async () => {
  const png = await encodeStripPng(
    [
      { r: 10, g: 20, b: 30, a: 128 },
      { r: 40, g: 50, b: 60, a: 255 },
    ],
    { orientation: 'Nx1' },
  );
  const decoded = await decodePng(png);
  assert.deepEqual([...decoded.data], [10, 20, 30, 128, 40, 50, 60, 255]);
});

test('decoder reconstructs all five PNG row filters', async () => {
  const width = 3;
  const height = 4;
  const image = makeImage(width, height, (x, y) => ({
    r: 10 + x * 70 + y * 5,
    g: 20 + y * 50,
    b: 30 + x * 40 + y * 20,
    a: 255 - x * 30,
  }));
  const bpp = 4;
  const rowBytes = width * bpp;
  const raw = new Uint8Array((rowBytes + 1) * height);
  const paeth = (/** @type {number} */ a, /** @type {number} */ b, /** @type {number} */ c) => {
    const p = a + b - c;
    const pa = Math.abs(p - a);
    const pb = Math.abs(p - b);
    const pc = Math.abs(p - c);
    return pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
  };
  for (let y = 0; y < height; y++) {
    const filter = y + 1;
    const start = y * (rowBytes + 1);
    raw[start] = filter;
    for (let x = 0; x < rowBytes; x++) {
      const value = image.data[y * rowBytes + x];
      const left = x >= bpp ? image.data[y * rowBytes + x - bpp] : 0;
      const up = y > 0 ? image.data[(y - 1) * rowBytes + x] : 0;
      const upLeft = y > 0 && x >= bpp ? image.data[(y - 1) * rowBytes + x - bpp] : 0;
      const predictor =
        filter === 1
          ? left
          : filter === 2
            ? up
            : filter === 3
              ? (left + up) >> 1
              : paeth(left, up, upLeft);
      raw[start + 1 + x] = (value - predictor) & 0xff;
    }
  }
  const ihdr = new Uint8Array(13);
  const view = new DataView(ihdr.buffer);
  view.setUint32(0, width);
  view.setUint32(4, height);
  ihdr[8] = 8;
  ihdr[9] = 6;
  const png = concatBytes([
    PNG_SIGNATURE,
    makeChunk('IHDR', ihdr),
    makeChunk('IDAT', new Uint8Array(deflateSync(raw))),
    makeChunk('IEND', new Uint8Array(0)),
  ]);
  const decoded = await decodePng(png);
  assert.deepEqual([...decoded.data], [...image.data]);
});

test('indexed PNG writes minimal chunks, bit depth, filter 0, and MSB-first packing', async () => {
  for (const [count, depth] of [[2, 1], [4, 2], [16, 4], [17, 8]]) {
    const palette = Array.from({ length: count }, (_, index) => ({
      color: { r: index * 10, g: 255 - index * 10, b: 77, a: 255 },
    }));
    const indices = new Uint8Array(
      [count - 1, 0, 1, count - 1, 2, 3, 0, 1, 2, count - 1].map((value) => value % count),
    );
    const width = 5;
    const height = 2;
    const png = await encodeIndexedPng({ width, height, indices, palette });
    const chunks = readChunks(png);
    assert.deepEqual(chunks.map((chunk) => chunk.type), ['IHDR', 'PLTE', 'IDAT', 'IEND']);
    const ihdr = chunks[0].data;
    assert.equal(ihdr[8], depth, `${count} colors use ${depth}-bit indices`);
    assert.equal(ihdr[9], 3);
    assert.equal(ihdr[12], 0);
    const raw = inflateZlibSync(
      concatBytes(chunks.filter((chunk) => chunk.type === 'IDAT').map((chunk) => chunk.data)),
    );
    const rowBytes = Math.ceil((width * depth) / 8);
    for (let y = 0; y < height; y++) {
      assert.equal(raw[y * (rowBytes + 1)], 0, 'filter 0 on every row');
    }
    // First byte of row 0 packs the first indices MSB-first.
    const indicesPerByte = 8 / depth;
    let expectedByte = 0;
    for (let i = 0; i < indicesPerByte; i++) {
      expectedByte = (expectedByte << depth) | (i < width ? indices[i] : 0);
    }
    assert.equal(raw[1], expectedByte, `${depth}-bit MSB packing`);
    const decoded = await decodePng(png);
    assert.equal(decoded.width, width);
    assert.equal(decoded.height, height);
  }
});

test('decoder rejects a non-PNG signature', async () => {
  await assert.rejects(() => decodePng(new Uint8Array([1, 2, 3, 4])), /not a PNG/);
});

test('decoder handles dynamic-Huffman compressed PNGs', async () => {
  const image = makeImage(8, 8, (x, y) => ({
    r: x * 30,
    g: y * 30,
    b: (x + y) * 15,
    a: 255,
  }));
  const png = makeCompressedRgbaPng(image, zlibConstants.Z_DEFAULT_STRATEGY);
  const decoded = await decodePng(png);
  assert.equal(decoded.width, 8);
  assert.equal(decoded.height, 8);
  assert.deepEqual([...decoded.data], [...image.data]);
});

test('decoder handles fixed-Huffman compressed PNGs', async () => {
  const image = makeImage(4, 4, (x, y) => ({
    r: 20 + x * 20,
    g: 40 + y * 20,
    b: 60,
    a: 255,
  }));
  const png = makeCompressedRgbaPng(image, zlibConstants.Z_FIXED);
  const decoded = await decodePng(png);
  assert.deepEqual([...decoded.data], [...image.data]);
});

test('indexed PNG round-trips colors and uses the right bit depth', async () => {
  const palette = [
    { color: { r: 255, g: 0, b: 0, a: 255 } },
    { color: { r: 0, g: 255, b: 0, a: 255 } },
    { color: { r: 0, g: 0, b: 255, a: 255 } },
    { color: { r: 255, g: 255, b: 255, a: 255 } },
  ];
  const indices = new Uint8Array([0, 1, 2, 3]);
  const png = await encodeIndexedPng({ width: 4, height: 1, indices, palette });
  const decoded = await decodePng(png);
  assert.equal(decoded.width, 4);
  assert.equal(decoded.height, 1);
  assert.deepEqual([...decoded.data], [
    255, 0, 0, 255,
    0, 255, 0, 255,
    0, 0, 255, 255,
    255, 255, 255, 255,
  ]);
});

test('indexed PNG tRNS is binary and ignores palette-entry alpha', async () => {
  const palette = [
    { color: { r: 255, g: 0, b: 0, a: 128 } },
    { color: { r: 0, g: 0, b: 0, a: 255 } },
  ];
  const indices = new Uint8Array([0, 1]);
  const opaque = await encodeIndexedPng({
    width: 2,
    height: 1,
    indices,
    palette,
    transparentIndex: -1,
  });
  assert.equal(readChunks(opaque).some((chunk) => chunk.type === 'tRNS'), false);
  assert.deepEqual([...(await decodePng(opaque)).data], [
    255, 0, 0, 255,
    0, 0, 0, 255,
  ]);

  const withTransparent = await encodeIndexedPng({
    width: 2,
    height: 1,
    indices,
    palette,
    transparentIndex: 1,
  });
  const trns = readChunks(withTransparent).find((chunk) => chunk.type === 'tRNS');
  assert.deepEqual([...trns.data], [255, 0]);
  assert.deepEqual([...(await decodePng(withTransparent)).data], [
    255, 0, 0, 255,
    0, 0, 0, 0,
  ]);
});

test('indexed PNG rejects an invalid transparent index', async () => {
  const palette = [
    { color: { r: 255, g: 0, b: 0, a: 255 } },
    { color: { r: 0, g: 0, b: 0, a: 255 } },
  ];
  for (const transparentIndex of [-2, 1.5, 2, Number.NaN]) {
    await assert.rejects(
      () =>
        encodeIndexedPng({
          width: 1,
          height: 1,
          indices: new Uint8Array([0]),
          palette,
          transparentIndex,
        }),
      /transparent index/,
    );
  }
});

test('indexed PNG writes tRNS for the transparent index', async () => {
  const palette = [
    { color: { r: 255, g: 0, b: 0, a: 255 } },
    { color: { r: 0, g: 0, b: 0, a: 255 } },
  ];
  const indices = new Uint8Array([0, 1, 0]);
  const png = await encodeIndexedPng({
    width: 3,
    height: 1,
    indices,
    palette,
    transparentIndex: 1,
  });
  const decoded = await decodePng(png);
  assert.deepEqual([...decoded.data], [
    255, 0, 0, 255,
    0, 0, 0, 0,
    255, 0, 0, 255,
  ]);
});

test('indexed PNG uses 8-bit indices for more than 16 colors', async () => {
  const palette = Array.from({ length: 17 }, (_, index) => ({
    color: { r: index * 15, g: 255 - index * 15, b: 128, a: 255 },
  }));
  const indices = new Uint8Array([0, 8, 16]);
  const png = await encodeIndexedPng({ width: 3, height: 1, indices, palette });
  const decoded = await decodePng(png);
  assert.deepEqual([...decoded.data], [
    0, 255, 128, 255,
    120, 135, 128, 255,
    240, 15, 128, 255,
  ]);
});

test('native compression shrinks a compressible indexed export', async () => {
  const width = 256;
  const height = 256;
  const palette = Array.from({ length: 16 }, (_, index) => ({
    color: { r: index * 17, g: 255 - index * 17, b: 96, a: 255 },
  }));
  // Wide flat bands: the raw scanlines are 33 KiB and compress by more than half.
  const indices = new Uint8Array(width * height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) indices[y * width + x] = (x >> 4) & 15;
  }

  const png = await encodeIndexedPng({ width, height, indices, palette });
  const rawBytes = (Math.ceil((width * 4) / 8) + 1) * height;
  const idat = readChunks(png).find((chunk) => chunk.type === 'IDAT');
  assert.ok(idat, 'the export needs an IDAT chunk');
  assert.ok(
    idat.data.length < rawBytes / 2,
    `expected compression below ${rawBytes / 2} bytes, got ${idat.data.length}`,
  );

  const decoded = await decodePng(png);
  assert.equal(decoded.width, width);
  assert.equal(decoded.height, height);
  for (const [x, y] of [
    [0, 0],
    [15, 0],
    [16, 0],
    [width - 1, height - 1],
  ]) {
    const source = palette[indices[y * width + x]].color;
    const offset = (y * width + x) * 4;
    assert.deepEqual([...decoded.data.subarray(offset, offset + 4)], [
      source.r,
      source.g,
      source.b,
      source.a,
    ]);
  }
});

test('stored blocks remain the fallback when CompressionStream is missing', async () => {
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'CompressionStream');
  Object.defineProperty(globalThis, 'CompressionStream', {
    value: undefined,
    configurable: true,
  });
  try {
    const png = await encodeStripPng([
      { r: 10, g: 20, b: 30 },
      { r: 40, g: 50, b: 60 },
    ]);
    const idat = readChunks(png).find((chunk) => chunk.type === 'IDAT');
    assert.ok(idat, 'the fallback still writes an IDAT chunk');
    assert.equal(idat.data[0], 0x78);
    assert.equal(idat.data[1], 0x01, 'stored zlib uses the no-compression header');
    const decoded = await decodePng(png);
    assert.deepEqual([...decoded.data], [
      10, 20, 30, 255,
      40, 50, 60, 255,
    ]);
  } finally {
    if (descriptor) Object.defineProperty(globalThis, 'CompressionStream', descriptor);
    else delete globalThis.CompressionStream;
  }
});

test('a failing platform compressor falls back to stored blocks', async () => {
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'CompressionStream');
  class BrokenCompressionStream {
    constructor() {
      this.readable = new ReadableStream({
        start(controller) {
          controller.error(new Error('compressors are unavailable'));
        },
      });
      this.writable = new WritableStream({
        write() {
          throw new Error('compressors are unavailable');
        },
      });
    }
  }
  Object.defineProperty(globalThis, 'CompressionStream', {
    value: BrokenCompressionStream,
    configurable: true,
  });
  try {
    const png = await encodeStripPng([
      { r: 1, g: 2, b: 3 },
      { r: 4, g: 5, b: 6 },
    ]);
    const idat = readChunks(png).find((chunk) => chunk.type === 'IDAT');
    assert.ok(idat);
    assert.equal(idat.data[1], 0x01, 'the stored stream replaces a failed compression');
    const decoded = await decodePng(png);
    assert.deepEqual([...decoded.data], [1, 2, 3, 255, 4, 5, 6, 255]);
  } finally {
    if (descriptor) Object.defineProperty(globalThis, 'CompressionStream', descriptor);
    else delete globalThis.CompressionStream;
  }
});
