// @ts-check
import { CHECKPOINT_ROWS, runAsync, runSync } from './cooperative.js';
import { ERROR_CODES, appError, translatedError } from './errors.js';
import { oklabDistanceSq, rgb8ToOklab } from './color.js';

/** @typedef {import('./types.js').Palette} Palette */
/** @typedef {import('./types.js').ImageDataLite} ImageDataLite */

/**
 * @typedef {Object} Mapper
 * @property {Uint8Array} nearest
 * @property {Uint8Array} second
 * @property {Uint8Array} probSecond 0..255 (sqrt(d1)/(sqrt(d1)+sqrt(d2)))
 * @property {number} bits
 * @property {'oklab'|'srgb'} space
 * @property {number} size
 * @property {{ L:number, a:number, b:number }[]} paletteCoords
 * @property {(r:number,g:number,b:number) => number} nearestRgb
 * @property {(r:number,g:number,b:number) => { first:number, second:number, probSecond:number }} candidatesRgb
 */

/**
 * Build a nearest/second-nearest lookup table over an sRGB 2^bits grid. Distances are
 * computed in the selected working space, so the lookup stays O(1) and the grid error
 * stays small (6 bits = 4 sRGB levels per channel).
 *
 * @param {Palette} palette
 * @param {{ space?: 'oklab'|'srgb', bits?: number }} [options]
 * @returns {Mapper}
 */
function* buildMapperSteps(palette, options) {
  if (palette.length === 0) {
    throw translatedError(
      ERROR_CODES.PALETTE_EMPTY,
      'palette must not be empty',
      'error.paletteEmpty',
    );
  }
  const space = options.space ?? 'oklab';
  const bits = options.bits ?? 6;
  if (!Number.isInteger(bits) || bits < 1 || bits > 8) {
    throw appError(ERROR_CODES.INVALID_PARAMS, 'bits must be an integer in 1..8');
  }

  const size = 1 << (bits * 3);
  const nearest = new Uint8Array(size);
  const second = new Uint8Array(size);
  const probSecond = new Uint8Array(size);
  const paletteCoords = palette.map((entry) => coordsOf(entry.color, space));
  const shift = 8 - bits;
  const step = 1 << shift;
  const mask = (1 << bits) - 1;

  let index = 0;
  let rows = 0;
  for (let r = 0; r < 256; r += step) {
    for (let g = 0; g < 256; g += step) {
      for (let b = 0; b < 256; b += step) {
        const center = {
          r: Math.min(255, r + (step >> 1)),
          g: Math.min(255, g + (step >> 1)),
          b: Math.min(255, b + (step >> 1)),
          a: 255,
        };
        const q = coordsOf(center, space);
        let best = 0;
        let secondBest = 0;
        let d1 = Infinity;
        let d2 = Infinity;

        for (let i = 0; i < paletteCoords.length; i++) {
          const distance = oklabDistanceSq(q, paletteCoords[i]);
          if (distance < d1) {
            d2 = d1;
            secondBest = best;
            d1 = distance;
            best = i;
          } else if (distance < d2) {
            d2 = distance;
            secondBest = i;
          }
        }

        nearest[index] = best;
        second[index] = secondBest;
        // d1 and d2 are squared distances. The second color's share is linear in the
        // Euclidean distances; dividing squared distances over-weights the nearest color
        // and pulls flat tones toward the palette endpoints.
        const dist1 = Math.sqrt(d1);
        const dist2 = Math.sqrt(d2);
        probSecond[index] = Number.isFinite(d2) && dist1 + dist2 > 0
          ? Math.round((dist1 / (dist1 + dist2)) * 255)
          : 0;
        index++;
      }
      rows++;
      if (rows % CHECKPOINT_ROWS === 0) yield;
    }
  }

  /**
   * @param {number} r
   * @param {number} g
   * @param {number} b
   */
  function lutIndex(r, g, b) {
    return (
      ((r >> shift) & mask) * (1 << (bits * 2)) +
      ((g >> shift) & mask) * (1 << bits) +
      ((b >> shift) & mask)
    );
  }

  return {
    nearest,
    second,
    probSecond,
    bits,
    space,
    size,
    paletteCoords,
    nearestRgb(r, g, b) {
      return nearest[lutIndex(r, g, b)];
    },
    candidatesRgb(r, g, b) {
      const at = lutIndex(r, g, b);
      return { first: nearest[at], second: second[at], probSecond: probSecond[at] };
    },
  };
}

export function buildMapper(palette, options = {}) {
  return runSync(buildMapperSteps(palette, options));
}

/**
 * @param {Palette} palette
 * @param {{ space?: 'oklab'|'srgb', bits?: number, checkpoint?: () => void|Promise<void> }} [options]
 * @returns {Promise<Mapper>}
 */
export async function buildMapperAsync(palette, options = {}) {
  return runAsync(buildMapperSteps(palette, options), options.checkpoint);
}

/**
 * Compatibility wrapper for callers that only need the LUT.
 * @param {Palette} palette
 * @param {{ space?: 'oklab'|'srgb', bits?: number }} [options]
 */
export function buildNearestLut(palette, options = {}) {
  return buildMapper(palette, options);
}

/**
 * Build an exact map for small unique-color images (pixel art). Returns null when the
 * image exceeds the unique-color cap; callers then use the LUT.
 *
 * @param {ImageDataLite} image
 * @param {Palette} palette
 * @param {{ space?: 'oklab'|'srgb', maxUnique?: number }} [options]
 * @returns {{ map: Map<number, number>, uniqueCount: number } | null}
 */
function* buildExactMapSteps(image, palette, options) {
  const space = options.space ?? 'oklab';
  const maxUnique = options.maxUnique ?? 65_536;
  const unique = new Map();
  const { data, width } = image;

  let pixels = 0;
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] !== 0) {
      const key = (data[i] << 16) | (data[i + 1] << 8) | data[i + 2];
      if (!unique.has(key)) {
        unique.set(key, true);
        if (unique.size > maxUnique) return null;
      }
    }
    pixels++;
    if (width > 0 && pixels % (width * CHECKPOINT_ROWS) === 0) yield;
  }

  const paletteCoords = palette.map((entry) => coordsOf(entry.color, space));
  const map = new Map();
  let processed = 0;
  for (const key of unique.keys()) {
    const r = (key >> 16) & 0xff;
    const g = (key >> 8) & 0xff;
    const b = key & 0xff;
    const point = coordsOf({ r, g, b, a: 255 }, space);
    let best = 0;
    let bestDistance = Infinity;
    for (let i = 0; i < paletteCoords.length; i++) {
      const distance = oklabDistanceSq(point, paletteCoords[i]);
      if (distance < bestDistance) {
        bestDistance = distance;
        best = i;
      }
    }
    map.set(key, best);
    processed++;
    if (processed % CHECKPOINT_ROWS === 0) yield;
  }

  return { map, uniqueCount: unique.size };
}

export function buildExactMap(image, palette, options = {}) {
  return runSync(buildExactMapSteps(image, palette, options));
}

/**
 * @param {ImageDataLite} image
 * @param {Palette} palette
 * @param {{ space?: 'oklab'|'srgb', maxUnique?: number, checkpoint?: () => void|Promise<void> }} [options]
 * @returns {Promise<{ map: Map<number, number>, uniqueCount: number } | null>}
 */
export async function buildExactMapAsync(image, palette, options = {}) {
  return runAsync(buildExactMapSteps(image, palette, options), options.checkpoint);
}

/**
 * @param {ImageDataLite} image
 * @param {Palette} palette
 * @param {{ space?: 'oklab'|'srgb', alphaThreshold?: number, transparentIndex?: number, mapper?: Mapper, exact?: boolean }} options
 */
function mappingContext(image, palette, options) {
  const space = options.space ?? 'oklab';
  const mapper = options.mapper ?? buildMapper(palette, { space });
  const transparentIndex = options.transparentIndex ?? -1;
  const alphaThreshold = options.alphaThreshold ?? 128;
  const exact = options.exact === false || palette.length <= 1
    ? null
    : buildExactMap(image, palette, { space });
  const { data, width, height } = image;
  if (data.length !== width * height * 4) {
    throw appError(ERROR_CODES.INVALID_PARAMS, 'image.data length must be width * height * 4');
  }
  return {
    data,
    width,
    height,
    mapper,
    transparentIndex,
    alphaThreshold,
    exact,
    colors: palette.map((entry) => entry.color),
  };
}

/**
 * @param {ImageDataLite} image
 * @param {Palette} palette
 * @param {{ space?: 'oklab'|'srgb', alphaThreshold?: number, transparentIndex?: number, mapper?: Mapper, exact?: boolean, checkpoint?: () => void|Promise<void> }} options
 */
async function mappingContextAsync(image, palette, options) {
  const space = options.space ?? 'oklab';
  const checkpoint = options.checkpoint;
  const mapper =
    options.mapper ?? (await buildMapperAsync(palette, { space, checkpoint }));
  const transparentIndex = options.transparentIndex ?? -1;
  const alphaThreshold = options.alphaThreshold ?? 128;
  const exact =
    options.exact === false || palette.length <= 1
      ? null
      : await buildExactMapAsync(image, palette, { space, checkpoint });
  const { data, width, height } = image;
  if (data.length !== width * height * 4) {
    throw appError(ERROR_CODES.INVALID_PARAMS, 'image.data length must be width * height * 4');
  }
  return {
    data,
    width,
    height,
    mapper,
    transparentIndex,
    alphaThreshold,
    exact,
    colors: palette.map((entry) => entry.color),
  };
}

/**
 * @param {ReturnType<typeof mappingContext>} context
 * @param {Uint8ClampedArray} out
 * @param {number} y
 */
function mapPixelsRow(context, out, y) {
  const { data, width, mapper, transparentIndex, alphaThreshold, exact, colors } = context;
  const start = y * width;
  for (let p = start; p < start + width; p++) {
    const i = p * 4;
    const alpha = data[i + 3];
    if (alpha === 0) {
      out[i + 3] = 0;
      continue;
    }
    if (alpha < alphaThreshold && transparentIndex >= 0) {
      continue;
    }

    const key = (data[i] << 16) | (data[i + 1] << 8) | data[i + 2];
    const index = exact?.map.get(key) ?? mapper.nearestRgb(data[i], data[i + 1], data[i + 2]);
    if (transparentIndex >= 0 && index === transparentIndex) {
      // The reserved index is transparent in the indexed output via tRNS; the
      // preview must show the same result, including opaque source pixels that map
      // to that palette entry.
      continue;
    }
    const color = colors[index];
    out[i] = color.r;
    out[i + 1] = color.g;
    out[i + 2] = color.b;
    out[i + 3] = alpha;
  }
}

/**
 * @param {ReturnType<typeof mappingContext>} context
 * @param {Uint8Array} indices
 * @param {number} y
 */
function mapIndicesRow(context, indices, y) {
  const { data, width, mapper, transparentIndex, alphaThreshold, exact } = context;
  const start = y * width;
  for (let p = start; p < start + width; p++) {
    const i = p * 4;
    const alpha = data[i + 3];
    if (alpha < alphaThreshold && transparentIndex >= 0) {
      indices[p] = transparentIndex;
      continue;
    }
    const key = (data[i] << 16) | (data[i + 1] << 8) | data[i + 2];
    indices[p] = exact?.map.get(key) ?? mapper.nearestRgb(data[i], data[i + 1], data[i + 2]);
  }
}

/**
 * @param {ImageDataLite} image
 * @param {Palette} palette
 * @param {{ space?: 'oklab'|'srgb', alphaThreshold?: number, transparentIndex?: number, mapper?: Mapper, exact?: boolean }} [options]
 * @returns {{ data: Uint8ClampedArray, width: number, height: number, mapper: Mapper }}
 */
export function mapPixels(image, palette, options = {}) {
  const context = mappingContext(image, palette, options);
  const out = new Uint8ClampedArray(context.data.length);
  for (let y = 0; y < context.height; y++) mapPixelsRow(context, out, y);
  return { data: out, width: context.width, height: context.height, mapper: context.mapper };
}

/**
 * Cooperative async mapping used by the worker so large previews can yield and cancel.
 * @param {ImageDataLite} image
 * @param {Palette} palette
 * @param {{ space?: 'oklab'|'srgb', alphaThreshold?: number, transparentIndex?: number, mapper?: Mapper, exact?: boolean, checkpoint?: () => void|Promise<void> }} [options]
 * @returns {Promise<{ data: Uint8ClampedArray, width: number, height: number, mapper: Mapper }>}
 */
export async function mapPixelsAsync(image, palette, options = {}) {
  const context = await mappingContextAsync(image, palette, options);
  const out = new Uint8ClampedArray(context.data.length);
  const checkpoint = options.checkpoint;
  for (let y = 0; y < context.height; y++) {
    mapPixelsRow(context, out, y);
    if (checkpoint && (y + 1) % CHECKPOINT_ROWS === 0) await checkpoint();
  }
  return { data: out, width: context.width, height: context.height, mapper: context.mapper };
}

/**
 * Map every pixel to a palette index, applying the alpha threshold and reserved index.
 * @param {ImageDataLite} image
 * @param {Palette} palette
 * @param {{ space?: 'oklab'|'srgb', alphaThreshold?: number, transparentIndex?: number, mapper?: Mapper, exact?: boolean }} [options]
 * @returns {{ indices: Uint8Array, width:number, height:number, mapper: Mapper }}
 */
export function mapIndices(image, palette, options = {}) {
  const context = mappingContext(image, palette, options);
  const indices = new Uint8Array(context.width * context.height);
  for (let y = 0; y < context.height; y++) mapIndicesRow(context, indices, y);
  return { indices, width: context.width, height: context.height, mapper: context.mapper };
}

/**
 * Cooperative async index mapping used by the worker so large previews can yield.
 * @param {ImageDataLite} image
 * @param {Palette} palette
 * @param {{ space?: 'oklab'|'srgb', alphaThreshold?: number, transparentIndex?: number, mapper?: Mapper, exact?: boolean, checkpoint?: () => void|Promise<void> }} [options]
 * @returns {Promise<{ indices: Uint8Array, width:number, height:number, mapper: Mapper }>}
 */
export async function mapIndicesAsync(image, palette, options = {}) {
  const context = await mappingContextAsync(image, palette, options);
  const indices = new Uint8Array(context.width * context.height);
  const checkpoint = options.checkpoint;
  for (let y = 0; y < context.height; y++) {
    mapIndicesRow(context, indices, y);
    if (checkpoint && (y + 1) % CHECKPOINT_ROWS === 0) await checkpoint();
  }
  return { indices, width: context.width, height: context.height, mapper: context.mapper };
}

/**
 * Convert an index map to RGBA. The reserved index is always fully transparent.
 *
 * With `alphaSource` (the source RGBA buffer) the result is a preview: each pixel keeps
 * its source coverage, so fully transparent pixels stay invisible and semi-transparent
 * pixels keep their alpha. Without it every non-reserved pixel is opaque, which is the
 * binary `tRNS` expectation used to validate an indexed export.
 *
 * @param {Uint8Array} indices
 * @param {number} width
 * @param {number} height
 * @param {Palette} palette
 * @param {{ transparentIndex?: number, alphaSource?: Uint8ClampedArray }} [options]
 */
function* indicesToRgbaSteps(indices, width, height, palette, options) {
  const transparentIndex = options.transparentIndex ?? -1;
  const alphaSource = options.alphaSource ?? null;
  if (indices.length !== width * height) {
    throw appError(ERROR_CODES.INVALID_PARAMS, 'index map length must equal width * height');
  }
  if (alphaSource && alphaSource.length !== indices.length * 4) {
    throw appError(ERROR_CODES.INVALID_PARAMS, 'alphaSource length must equal width * height * 4');
  }
  const out = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    const start = y * width;
    for (let p = start; p < start + width; p++) {
      const index = indices[p];
      const offset = p * 4;
      if (index >= palette.length) {
        throw appError(ERROR_CODES.INVALID_PARAMS, `palette index ${index} is outside the palette`);
      }
      if (index === transparentIndex && transparentIndex >= 0) continue;
      const color = palette[index].color;
      out[offset] = color.r;
      out[offset + 1] = color.g;
      out[offset + 2] = color.b;
      out[offset + 3] = alphaSource ? alphaSource[offset + 3] : 255;
    }
    if ((y + 1) % CHECKPOINT_ROWS === 0) yield;
  }
  return { data: out, width, height };
}

export function indicesToRgba(indices, width, height, palette, options = {}) {
  return runSync(indicesToRgbaSteps(indices, width, height, palette, options));
}

/**
 * @param {Uint8Array} indices
 * @param {number} width
 * @param {number} height
 * @param {Palette} palette
 * @param {{ transparentIndex?: number, alphaSource?: Uint8ClampedArray, checkpoint?: () => void|Promise<void> }} [options]
 * @returns {Promise<{ data: Uint8ClampedArray, width: number, height: number }>}
 */
export async function indicesToRgbaAsync(indices, width, height, palette, options = {}) {
  return runAsync(
    indicesToRgbaSteps(indices, width, height, palette, options),
    options.checkpoint,
  );
}

/**
 * @param {{ r:number,g:number,b:number,a:number }} color
 * @param {'oklab'|'srgb'} space
 * @returns {{ L:number, a:number, b:number }}
 */
export function coordsOf(color, space) {
  if (space === 'oklab') return rgb8ToOklab(color.r, color.g, color.b);
  return { L: color.r, a: color.g, b: color.b };
}
