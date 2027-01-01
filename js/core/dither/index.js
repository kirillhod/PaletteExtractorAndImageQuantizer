// @ts-check
import { buildMapper, buildMapperAsync, mapIndices, mapIndicesAsync } from '../map.js';
import { ditherErrorDiffusion, ditherErrorDiffusionAsync } from './error-diffusion.js';
import { ditherOrdered, ditherOrderedAsync } from './ordered.js';
import { ditherBlueNoise, ditherBlueNoiseAsync } from './blue-noise.js';

export const DITHER_METHODS = /** @type {const} */ ([
  'none',
  'floyd-steinberg',
  'atkinson',
  'stucki',
  'jarvis',
  'burkes',
  'sierra',
  'bayer2',
  'bayer4',
  'bayer8',
  'blue-noise',
]);

/**
 * @typedef {Object} DitherParams
 * @property {'none'|'floyd-steinberg'|'atkinson'|'stucki'|'jarvis'|'burkes'|'sierra'|'bayer2'|'bayer4'|'bayer8'|'blue-noise'} method
 * @property {number} strength
 * @property {boolean} serpentine
 * @property {number} edgeStop
 * @property {number} alphaThreshold
 * @property {number} transparentIndex
 */

/**
 * @param {import('../types.js').ImageDataLite} image
 * @param {import('../types.js').Palette} palette
 * @param {Partial<DitherParams> & { space?: 'oklab'|'srgb', mapper?: import('../map.js').Mapper }} [options]
 */
export function ditherPixels(image, palette, options = {}) {
  const space = options.space ?? 'oklab';
  const method = options.method ?? 'none';
  const mapper = options.mapper ?? buildMapper(palette, { space });
  const common = {
    space,
    strength: options.strength ?? 0.8,
    serpentine: options.serpentine ?? true,
    edgeStop: options.edgeStop ?? 0.5,
    alphaThreshold: options.alphaThreshold ?? 128,
    transparentIndex: options.transparentIndex ?? -1,
    mapper,
  };

  if (method === 'none' || common.strength === 0) {
    // At 0% every method is the plain mapping, including the exact map for small
    // unique-color images, so selecting a method does not change the result.
    return mapIndices(image, palette, common);
  }
  if (method === 'bayer2' || method === 'bayer4' || method === 'bayer8') {
    return ditherOrdered(image, palette, { ...common, method });
  }
  if (method === 'blue-noise') {
    return ditherBlueNoise(image, palette, common);
  }
  return ditherErrorDiffusion(image, palette, { ...common, method });
}

/**
 * Cooperative async dithering used by the worker so large previews yield and cancel
 * between row chunks.
 * @param {import('../types.js').ImageDataLite} image
 * @param {import('../types.js').Palette} palette
 * @param {Partial<DitherParams> & { space?: 'oklab'|'srgb', mapper?: import('../map.js').Mapper, checkpoint?: () => void|Promise<void> }} [options]
 */
export async function ditherPixelsAsync(image, palette, options = {}) {
  const space = options.space ?? 'oklab';
  const method = options.method ?? 'none';
  const checkpoint = options.checkpoint;
  const mapper =
    options.mapper ?? (await buildMapperAsync(palette, { space, checkpoint }));
  const common = {
    space,
    strength: options.strength ?? 0.8,
    serpentine: options.serpentine ?? true,
    edgeStop: options.edgeStop ?? 0.5,
    alphaThreshold: options.alphaThreshold ?? 128,
    transparentIndex: options.transparentIndex ?? -1,
    mapper,
    checkpoint,
  };

  if (method === 'none' || common.strength === 0) {
    return mapIndicesAsync(image, palette, common);
  }
  if (method === 'bayer2' || method === 'bayer4' || method === 'bayer8') {
    return ditherOrderedAsync(image, palette, { ...common, method });
  }
  if (method === 'blue-noise') {
    return ditherBlueNoiseAsync(image, palette, common);
  }
  return ditherErrorDiffusionAsync(image, palette, { ...common, method });
}
