// @ts-check
import { buildHistogramAsync } from './histogram.js';
import { extractPaletteAsync } from './quantize/index.js';
import { createPalette, sortPalette } from './palette.js';
import {
  buildExactMapAsync,
  buildMapperAsync,
  indicesToRgba,
  indicesToRgbaAsync,
  mapPixelsAsync,
} from './map.js';
import { ditherPixelsAsync } from './dither/index.js';
import { resizeImageAsync, resizeTarget } from './resize.js';
import { encodeIndexedPng, encodeRgbaPng, encodeStripPng } from './png/encode.js';
import { decodePng } from './png/decode.js';
import { ERROR_CODES, appError, translatedError } from './errors.js';

/** @typedef {import('./types.js').ImageDataLite} ImageDataLite */
/** @typedef {import('./types.js').ExtractParams} ExtractParams */
/** @typedef {import('./types.js').Palette} Palette */
/** @typedef {import('./types.js').ExportFile} ExportFile */
/** @typedef {import('./dither/index.js').DitherParams} DitherParams */
/** @typedef {'area'|'nearest'} ResizeKernel */
/**
 * @typedef {Object} ResizeParams
 * @property {boolean} [enabled]
 * @property {'width'|'height'} [side]
 * @property {number} [value]
 * @property {ResizeKernel} [kernel]
 * @property {'output'|'original'} [paletteSource]
 */

/**
 * @typedef {ExtractParams & {
 *   mode?: 'extract'|'map',
 *   palette?: { r:number,g:number,b:number,a?:number }[],
 *   paletteOverride?: { r:number,g:number,b:number,a?:number }[],
 *   dither?: Partial<DitherParams>,
 *   alphaThreshold?: number,
 *   transparentIndex?: number,
 *   sortOrder?: string,
 *   resize?: ResizeParams,
 *   shouldCancel?: () => boolean,
 * }} PipelineParams
 */

/** @param {PipelineParams} params */
function assertActive(params) {
  if (params.shouldCancel?.()) throw appError(ERROR_CODES.CANCELLED, 'cancelled');
}

async function yieldToEventLoop() {
  if (typeof globalThis.scheduler?.yield === 'function') {
    await globalThis.scheduler.yield();
    return;
  }
  await new Promise((resolve) => setTimeout(resolve, 0));
}

/**
 * @param {PipelineParams} params
 * @returns {(() => Promise<void>)|undefined}
 */
function rowCheckpoint(params) {
  if (!params.shouldCancel) return undefined;
  return async () => {
    await yieldToEventLoop();
    assertActive(params);
  };
}

/**
 * @param {{ image: ImageDataLite, params: PipelineParams, paletteImage?: ImageDataLite }} job
 */
export async function runPreview(job) {
  const { image, params } = job;
  assertActive(params);
  const checkpoint = rowCheckpoint(params);
  const working = await applyResize(image, params.resize, checkpoint);
  const paletteImage = job.paletteImage ?? working;
  await yieldToEventLoop();
  assertActive(params);
  const t0 = now();
  const hist = await buildHistogramAsync(paletteImage, { checkpoint });
  const t1 = now();

  const override = params.paletteOverride?.length ? params.paletteOverride : null;
  const colors =
    override ??
    (params.mode === 'map'
      ? (params.palette ?? [])
      : await extractPaletteAsync(hist, params, checkpoint));
  const tExtractEnd = now();
  await yieldToEventLoop();
  assertActive(params);
  if (colors.length === 0) {
    return {
      palette: [],
      preview: {
        data: new Uint8ClampedArray(working.data.length),
        width: working.width,
        height: working.height,
      },
      uniqueColors: hist.occupied.length,
      timings: { histogramMs: Math.round(t1 - t0), extractMs: 0, mapMs: 0 },
    };
  }

  let palette = createPalette(colors);
  // Edited palettes arrive in their displayed order; otherwise sort here so the
  // preview mapper and transparent index use the same order as the UI and export.
  if (!override && params.sortOrder) {
    palette = sortPalette(palette, /** @type {any} */ (params.sortOrder));
  }
  const t2 = now();
  const mapper = await buildMapperAsync(palette, {
    space: params.space,
    checkpoint,
  });
  assertActive(params);
  const dither = params.dither ?? {};
  const alphaThreshold = params.alphaThreshold ?? 128;
  const transparentIndex = params.transparentIndex ?? -1;

  let preview;
  if ((dither.method ?? 'none') === 'none') {
    const mapped = await mapPixelsAsync(working, palette, {
      space: params.space,
      alphaThreshold,
      transparentIndex,
      mapper,
      checkpoint,
    });
    preview = { data: mapped.data, width: working.width, height: working.height };
  } else {
    const dithered = await ditherPixelsAsync(working, palette, {
      ...dither,
      space: params.space,
      alphaThreshold,
      transparentIndex,
      mapper,
      checkpoint,
    });
    // The index map carries no alpha. Reuse the source coverage so dithering does not
    // paint fully transparent pixels with palette[0] (a real color when no transparent
    // index is reserved) and does not flatten semi-transparent pixels.
    preview = await indicesToRgbaAsync(
      dithered.indices,
      working.width,
      working.height,
      palette,
      {
        transparentIndex,
        alphaSource: working.data,
        checkpoint,
      },
    );
  }
  assertActive(params);
  const t3 = now();

  return {
    palette,
    preview,
    uniqueColors: hist.occupied.length,
    timings: {
      histogramMs: Math.round(t1 - t0),
      // A palette override or Map mode skips extraction here, so t1..t2 only builds
      // the palette. The near-0 result means "skipped", not a faster extraction.
      extractMs: Math.round(tExtractEnd - t1),
      mapMs: Math.round(t3 - t2),
    },
  };
}

/**
 * @param {{ palette: Palette, name: string, orientation: 'Nx1'|'1xN', transparentIndex?: number, shouldCancel?: () => boolean }} job
 * @returns {Promise<{ files: ExportFile[] }>}
 */
export async function exportStrip(job) {
  const { palette, name, orientation } = job;
  if (job.shouldCancel?.()) throw appError(ERROR_CODES.CANCELLED, 'cancelled');
  if (palette.length === 0) {
    throw translatedError(
      ERROR_CODES.PALETTE_EMPTY,
      'palette must not be empty',
      'error.paletteEmpty',
    );
  }
  const transparentIndex = job.transparentIndex ?? -1;
  if (
    !Number.isInteger(transparentIndex) ||
    transparentIndex < -1 ||
    transparentIndex >= palette.length
  ) {
    throw appError(ERROR_CODES.INVALID_PARAMS, 'transparent index is out of range');
  }
  const colors = palette.map((entry, index) => ({
    ...entry.color,
    a: index === transparentIndex ? 0 : entry.color.a,
  }));
  const strip = await encodeStripPng(colors, { orientation });
  if (job.shouldCancel?.()) throw appError(ERROR_CODES.CANCELLED, 'cancelled');
  const decoded = await decodePng(strip);
  const validation = validateStrip(decoded, palette, orientation, transparentIndex);
  const base = baseName(name);
  const suffix = orientation === 'Nx1'
    ? `${palette.length}x1`
    : `1x${palette.length}`;

  return {
    files: [
      {
        name: `${base}-palette-${suffix}.png`,
        mime: 'image/png',
        data: toArrayBuffer(strip),
        validation,
      },
    ],
  };
}

/**
 * @param {{ image: ImageDataLite, params: PipelineParams, name: string, palette?: Palette }} job
 * @returns {Promise<{ files: ExportFile[], palette: Palette, timings: object }>}
 */
export async function exportReduced(job) {
  const { image, params, name } = job;
  assertActive(params);
  const checkpoint = rowCheckpoint(params);
  const working = await applyResize(image, params.resize, checkpoint);
  const override = job.palette?.length
    ? job.palette.map((entry) => ({ ...entry.color }))
    : params.paletteOverride;
  // RGBA output preserves the source alpha exactly. Do not let the indexed
  // transparent-index rule flatten semi-transparent pixels in this export.
  const result = await runPreview({
    image: working,
    params: {
      ...params,
      resize: undefined,
      ...(override?.length ? { paletteOverride: override } : {}),
      transparentIndex: -1,
    },
  });
  assertActive(params);
  if (result.palette.length === 0) {
    throw translatedError(
      ERROR_CODES.PALETTE_EMPTY,
      'palette must not be empty',
      'error.paletteEmpty',
    );
  }
  for (let y = 0; y < working.height; y++) {
    const start = y * working.width;
    for (let x = 0; x < working.width; x++) {
      const i = (start + x) * 4 + 3;
      result.preview.data[i] = working.data[i];
    }
    if (checkpoint && (y + 1) % 64 === 0) await checkpoint();
  }
  const png = await encodeRgbaPng(
    working.width,
    working.height,
    result.preview.data,
    { checkpoint },
  );
  assertActive(params);
  const decoded = await decodePng(png, { checkpoint });
  const validation = await validateReduced(decoded, result.preview, checkpoint);
  const warning = resizeWarning(image, working);
  const base = baseName(name);

  return {
    palette: result.palette,
    timings: result.timings,
    files: [
      {
        name: `${base}-${result.palette.length}c.png`,
        mime: 'image/png',
        data: toArrayBuffer(png),
        validation,
        ...(warning ? { warnings: [warning] } : {}),
      },
    ],
  };
}

/**
 * @param {{ image: ImageDataLite, palette: Palette, params: PipelineParams, name: string }} job
 * @returns {Promise<{ files: ExportFile[] }>}
 */
export async function exportIndexed(job) {
  const { palette, params, name } = job;
  assertActive(params);
  if (palette.length === 0) {
    throw translatedError(
      ERROR_CODES.PALETTE_EMPTY,
      'palette must not be empty',
      'error.paletteEmpty',
    );
  }
  const checkpoint = rowCheckpoint(params);
  const image = await applyResize(job.image, params.resize, checkpoint);
  const alphaThreshold = params.alphaThreshold ?? 128;
  let transparentIndex = params.transparentIndex ?? -1;
  if (
    !Number.isInteger(transparentIndex) ||
    transparentIndex < -1 ||
    transparentIndex >= palette.length
  ) {
    throw appError(ERROR_CODES.INVALID_PARAMS, 'transparent index is out of range');
  }

  const mapper = await buildMapperAsync(palette, {
    space: params.space,
    checkpoint,
  });
  let autoTransparent = null;
  if (transparentIndex < 0 && (await hasTransparency(image, alphaThreshold, checkpoint))) {
    // An indexed PNG stores transparency only through tRNS, so one palette slot must be
    // reserved. Pick the entry that costs the least: the lowest index no opaque pixel
    // uses, otherwise the least-used index (ties go to the lowest index). The export
    // result names the reserved entry instead of silently changing the image.
    const dither = params.dither ?? {};
    const usesExact =
      (dither.method ?? 'none') === 'none' || (dither.strength ?? 0.8) === 0;
    const exact =
      usesExact && palette.length > 1
        ? await buildExactMapAsync(image, palette, { space: params.space, checkpoint })
        : null;
    const chosen = await leastUsedIndex(
      image,
      alphaThreshold,
      mapper,
      exact,
      checkpoint,
    );
    transparentIndex = chosen.index;
    autoTransparent = {
      index: chosen.index,
      hex: palette[chosen.index].hex,
      count: chosen.count,
    };
  }
  const dithered = await ditherPixelsAsync(image, palette, {
    ...(params.dither ?? {}),
    space: params.space,
    alphaThreshold,
    transparentIndex,
    mapper,
    checkpoint,
  });
  if (autoTransparent) {
    // Dithering can move a pixel onto the reserved entry even when the nearest-color
    // count put it elsewhere, so the reported count describes the actual file.
    autoTransparent = {
      ...autoTransparent,
      count: await reservedPixelCount(
        image,
        dithered.indices,
        transparentIndex,
        alphaThreshold,
        checkpoint,
      ),
    };
  }
  assertActive(params);
  const png = await encodeIndexedPng({
    width: image.width,
    height: image.height,
    indices: dithered.indices,
    palette,
    transparentIndex,
    checkpoint,
  });
  assertActive(params);
  const decoded = await decodePng(png, { checkpoint });
  const expected = await indicesToRgbaAsync(
    dithered.indices,
    image.width,
    image.height,
    palette,
    { transparentIndex, checkpoint },
  );
  const validation = await validateIndexed(
    decoded,
    expected,
    palette.length,
    checkpoint,
  );
  const resizeNotice = resizeWarning(job.image, image);
  const base = baseName(name);
  const warnings = [
    ...(autoTransparent
      ? [{ key: 'export.autoTransparentIndex', params: autoTransparent }]
      : []),
    ...(resizeNotice ? [resizeNotice] : []),
  ];

  return {
    files: [
      {
        name: `${base}-${palette.length}c-indexed.png`,
        mime: 'image/png',
        data: toArrayBuffer(png),
        validation,
        ...(warnings.length > 0 ? { warnings } : {}),
      },
    ],
  };
}

/**
 * @param {{ width:number, height:number, data:Uint8ClampedArray }} decoded
 * @param {Palette} palette
 * @param {'Nx1'|'1xN'} orientation
 * @param {number} transparentIndex
 * @returns {{ ok:boolean, detail:string }}
 */
function validateStrip(decoded, palette, orientation, transparentIndex) {
  const expectedWidth = orientation === 'Nx1' ? palette.length : 1;
  const expectedHeight = orientation === 'Nx1' ? 1 : palette.length;
  if (decoded.width !== expectedWidth || decoded.height !== expectedHeight) {
    return { ok: false, detail: `decoded ${decoded.width}×${decoded.height}, expected ${expectedWidth}×${expectedHeight}` };
  }

  for (let i = 0; i < palette.length; i++) {
    const expected = palette[i].color;
    const expectedAlpha = i === transparentIndex ? 0 : expected.a;
    const offset = i * 4;
    if (
      decoded.data[offset] !== expected.r ||
      decoded.data[offset + 1] !== expected.g ||
      decoded.data[offset + 2] !== expected.b ||
      decoded.data[offset + 3] !== expectedAlpha
    ) {
      return { ok: false, detail: `pixel ${i} does not match palette` };
    }
  }
  return { ok: true, detail: `${palette.length} colors · ${expectedWidth}×${expectedHeight} · exact` };
}

/**
 * @param {{ width:number, height:number, data:Uint8ClampedArray }} decoded
 * @param {{ width:number, height:number, data:Uint8ClampedArray }} expected
 * @param {(() => Promise<void>)|undefined} [checkpoint]
 * @returns {Promise<{ ok:boolean, detail:string }>}
 */
async function validateReduced(decoded, expected, checkpoint) {
  if (decoded.width !== expected.width || decoded.height !== expected.height) {
    return {
      ok: false,
      detail: `decoded ${decoded.width}×${decoded.height}, expected ${expected.width}×${expected.height}`,
    };
  }
  for (let y = 0; y < expected.height; y++) {
    const rowStart = y * expected.width * 4;
    const rowEnd = rowStart + expected.width * 4;
    for (let i = rowStart; i < rowEnd; i += 4) {
      if (
        decoded.data[i] !== expected.data[i] ||
        decoded.data[i + 1] !== expected.data[i + 1] ||
        decoded.data[i + 2] !== expected.data[i + 2] ||
        decoded.data[i + 3] !== expected.data[i + 3]
      ) {
        return { ok: false, detail: `pixel ${i / 4} does not match the reduced output` };
      }
    }
    if (checkpoint && (y + 1) % 64 === 0) await checkpoint();
  }
  return { ok: true, detail: `${decoded.width}×${decoded.height} · palette compliant` };
}

/**
 * @param {{ width:number, height:number, data:Uint8ClampedArray }} decoded
 * @param {{ width:number, height:number, data:Uint8ClampedArray }} expected
 * @param {number} paletteSize
 * @param {(() => Promise<void>)|undefined} [checkpoint]
 * @returns {Promise<{ ok:boolean, detail:string }>}
 */
async function validateIndexed(decoded, expected, paletteSize, checkpoint) {
  if (decoded.width !== expected.width || decoded.height !== expected.height) {
    return { ok: false, detail: 'indexed PNG dimensions do not match' };
  }
  for (let y = 0; y < expected.height; y++) {
    const rowStart = y * expected.width * 4;
    const rowEnd = rowStart + expected.width * 4;
    for (let i = rowStart; i < rowEnd; i += 4) {
      if (decoded.data[i + 3] !== expected.data[i + 3]) {
        return { ok: false, detail: `pixel ${i / 4} alpha does not match the index map` };
      }
      // RGB under a fully transparent pixel is unspecified by the PNG contract; the
      // decoder may keep the palette color there. Alpha is the meaningful comparison.
      if (
        expected.data[i + 3] !== 0 &&
        (decoded.data[i] !== expected.data[i] ||
          decoded.data[i + 1] !== expected.data[i + 1] ||
          decoded.data[i + 2] !== expected.data[i + 2])
      ) {
        return { ok: false, detail: `pixel ${i / 4} does not match the index map` };
      }
    }
    if (checkpoint && (y + 1) % 64 === 0) await checkpoint();
  }
  const bitDepth = paletteSize <= 2 ? 1 : paletteSize <= 4 ? 2 : paletteSize <= 16 ? 4 : 8;
  return { ok: true, detail: `${paletteSize} colors · ${bitDepth}-bit indexed · exact` };
}

/**
 * @param {ImageDataLite} image
 * @param {ResizeParams} [resize]
 * @param {() => Promise<void>} [checkpoint]
 * @returns {Promise<ImageDataLite>}
 */
async function applyResize(image, resize, checkpoint) {
  if (!resize?.enabled) return image;
  const target = resizeTarget(
    image,
    resize.side === 'height' ? 'height' : 'width',
    resize.value ?? 0,
  );
  return resizeImageAsync(image, target, resize.kernel ?? 'area', checkpoint);
}

/**
 * @param {ImageDataLite} source
 * @param {ImageDataLite} output
 * @returns {{ key:string, params:Record<string, number> }|null}
 */
function resizeWarning(source, output) {
  if (source.width === output.width && source.height === output.height) return null;
  return {
    key: 'export.resizedOutput',
    params: {
      fromWidth: source.width,
      fromHeight: source.height,
      toWidth: output.width,
      toHeight: output.height,
    },
  };
}

/**
 * @param {ImageDataLite} image
 * @param {number} alphaThreshold
 * @param {() => Promise<void>} [checkpoint]
 */
async function hasTransparency(image, alphaThreshold, checkpoint) {
  const { data, width, height } = image;
  for (let y = 0; y < height; y++) {
    const rowStart = y * width * 4;
    const rowEnd = rowStart + width * 4;
    for (let i = rowStart + 3; i < rowEnd; i += 4) {
      if (data[i] < alphaThreshold) return true;
    }
    if (checkpoint && (y + 1) % 64 === 0) await checkpoint();
  }
  return false;
}

/**
 * Choose the palette entry to reserve for transparency. Counting only opaque pixels
 * keeps the choice independent of whatever RGB the transparent pixels happen to carry.
 * An unused index costs nothing; otherwise the smallest count loses the fewest pixels.
 *
 * @param {ImageDataLite} image
 * @param {number} alphaThreshold
 * @param {import('./map.js').Mapper} mapper
 * @param {{ map: Map<number, number> }|null} exact
 * @param {() => Promise<void>} [checkpoint]
 * @returns {Promise<{ index: number, count: number }>}
 */
async function leastUsedIndex(image, alphaThreshold, mapper, exact, checkpoint) {
  const counts = new Uint32Array(mapper.paletteCoords.length);
  const { data, width, height } = image;
  for (let y = 0; y < height; y++) {
    const rowStart = y * width * 4;
    const rowEnd = rowStart + width * 4;
    for (let i = rowStart; i < rowEnd; i += 4) {
      if (data[i + 3] < alphaThreshold) continue;
      const key = (data[i] << 16) | (data[i + 1] << 8) | data[i + 2];
      counts[exact?.map.get(key) ?? mapper.nearestRgb(data[i], data[i + 1], data[i + 2])]++;
    }
    if (checkpoint && (y + 1) % 64 === 0) await checkpoint();
  }
  let index = 0;
  for (let i = 1; i < counts.length; i++) {
    if (counts[i] < counts[index]) index = i;
  }
  return { index, count: counts[index] };
}

/**
 * Count opaque source pixels whose final index is the reserved one.
 *
 * @param {ImageDataLite} image
 * @param {Uint8Array} indices
 * @param {number} reservedIndex
 * @param {number} alphaThreshold
 * @param {() => Promise<void>} [checkpoint]
 * @returns {Promise<number>}
 */
async function reservedPixelCount(
  image,
  indices,
  reservedIndex,
  alphaThreshold,
  checkpoint,
) {
  let count = 0;
  const { data, width, height } = image;
  for (let y = 0; y < height; y++) {
    const rowStart = y * width;
    for (let p = rowStart; p < rowStart + width; p++) {
      const i = p * 4;
      if (data[i + 3] < alphaThreshold) continue;
      if (indices[p] === reservedIndex) count++;
    }
    if (checkpoint && (y + 1) % 64 === 0) await checkpoint();
  }
  return count;
}

/**
 * @param {string} name
 * @returns {string}
 */
export function baseName(name) {
  const base = String(name ?? '')
    .toLowerCase()
    .replace(/\.[a-z0-9]+$/i, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return base || 'image';
}

/**
 * @param {Uint8Array} bytes
 */
function toArrayBuffer(bytes) {
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
}

function now() {
  return globalThis.performance?.now?.() ?? Date.now();
}
