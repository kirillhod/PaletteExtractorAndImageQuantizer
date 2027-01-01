// @ts-check
import { ERROR_CODES, appError } from '../errors.js';
import { buildMapper } from '../map.js';
import { BLUE_NOISE_64_B64 } from './blue-noise-mask.js';

let cachedMask = null;

/**
 * @returns {Uint8Array}
 */
export function blueNoiseMask64() {
  if (cachedMask) return cachedMask;
  if (typeof globalThis.atob !== 'function') {
    throw appError(ERROR_CODES.INTERNAL, 'atob is required to decode the blue-noise mask');
  }
  const binary = globalThis.atob(BLUE_NOISE_64_B64);
  if (binary.length !== 64 * 64) {
    throw appError(ERROR_CODES.INTERNAL, 'invalid blue-noise mask length');
  }
  const mask = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) mask[i] = binary.charCodeAt(i);
  cachedMask = mask;
  return mask;
}

/**
 * @param {import('../types.js').ImageDataLite} image
 * @param {import('../types.js').Palette} palette
 * @param {{
 *   space?: 'oklab'|'srgb',
 *   strength?: number,
 *   alphaThreshold?: number,
 *   transparentIndex?: number,
 *   mapper?: import('../map.js').Mapper,
 * }} [options]
 */
function blueNoiseState(image, palette, options) {
  const space = options.space ?? 'oklab';
  const strength = options.strength ?? 1;
  const alphaThreshold = options.alphaThreshold ?? 128;
  const transparentIndex = options.transparentIndex ?? -1;
  const mapper = options.mapper ?? buildMapper(palette, { space });
  const mask = blueNoiseMask64();
  const { data, width, height } = image;
  const indices = new Uint8Array(width * height);
  return {
    data,
    width,
    height,
    indices,
    mapper,
    mask,
    strength,
    alphaThreshold,
    transparentIndex,
  };
}

/**
 * @param {ReturnType<typeof blueNoiseState>} state
 * @param {number} y
 */
function blueNoiseRow(state, y) {
  const {
    data,
    width,
    indices,
    mapper,
    mask,
    strength,
    alphaThreshold,
    transparentIndex,
  } = state;
  for (let x = 0; x < width; x++) {
    const p = y * width + x;
    const i = p * 4;
    const alpha = data[i + 3];
    if (alpha === 0) {
      indices[p] = transparentIndex >= 0 ? transparentIndex : 0;
      continue;
    }
    if (alpha < alphaThreshold && transparentIndex >= 0) {
      indices[p] = transparentIndex;
      continue;
    }

    const candidates = mapper.candidatesRgb(data[i], data[i + 1], data[i + 2]);
    const threshold = mask[((y & 63) << 6) | (x & 63)] / 255;
    const probability = (candidates.probSecond / 255) * strength;
    indices[p] = threshold < probability ? candidates.second : candidates.first;
  }
}

export function ditherBlueNoise(image, palette, options = {}) {
  const state = blueNoiseState(image, palette, options);
  for (let y = 0; y < state.height; y++) blueNoiseRow(state, y);
  return {
    indices: state.indices,
    width: state.width,
    height: state.height,
    mapper: state.mapper,
  };
}

/**
 * @param {import('../types.js').ImageDataLite} image
 * @param {import('../types.js').Palette} palette
 * @param {{
 *   space?: 'oklab'|'srgb',
 *   strength?: number,
 *   alphaThreshold?: number,
 *   transparentIndex?: number,
 *   mapper?: import('../map.js').Mapper,
 *   checkpoint?: () => void|Promise<void>,
 * }} [options]
 */
export async function ditherBlueNoiseAsync(image, palette, options = {}) {
  const state = blueNoiseState(image, palette, options);
  const checkpoint = options.checkpoint;
  for (let y = 0; y < state.height; y++) {
    blueNoiseRow(state, y);
    if (checkpoint && (y + 1) % 64 === 0) await checkpoint();
  }
  return {
    indices: state.indices,
    width: state.width,
    height: state.height,
    mapper: state.mapper,
  };
}
