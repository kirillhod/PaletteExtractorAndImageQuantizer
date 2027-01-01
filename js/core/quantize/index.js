// @ts-check
import { ERROR_CODES, appError } from '../errors.js';
import { extractMedianCut, extractMedianCutAsync } from './median-cut.js';
import { extractPopularity, extractPopularityAsync } from './popularity.js';
import { extractWu, extractWuAsync } from './wu.js';
import { extractOctree, extractOctreeAsync } from './octree.js';
import { extractKMeans, extractKMeansAsync } from './kmeans.js';
import { refinePalette, refinePaletteAsync } from './refine.js';

/** @typedef {import('../types.js').Histogram} Histogram */
/** @typedef {import('../types.js').ExtractParams} ExtractParams */

/**
 * @param {ExtractParams} params
 */
function extractOptions(params) {
  const colors = params.colors;
  if (!Number.isInteger(colors) || colors < 1 || colors > 256) {
    throw appError(ERROR_CODES.INVALID_PARAMS, 'colors must be an integer in 1..256');
  }
  return { colors, space: params.space === 'srgb' ? 'srgb' : 'oklab' };
}

/**
 * @param {ExtractParams} params
 * @param {{ length: number }} palette
 */
function shouldRefine(params, palette) {
  const refineAllowed = params.method !== 'popularity' && params.method !== 'octree';
  const refineDefault = params.method === 'median-cut' || params.method === 'wu';
  return refineAllowed && (params.refine ?? refineDefault) && palette.length > 1;
}

/**
 * @param {Histogram} hist
 * @param {ExtractParams} params
 * @returns {{ r:number, g:number, b:number, weight:number }[]}
 */
export function extractPalette(hist, params) {
  const { colors, space } = extractOptions(params);

  let palette;
  switch (params.method) {
    case 'popularity':
      palette = extractPopularity(hist, { colors });
      break;
    case 'median-cut':
      palette = extractMedianCut(hist, { colors, space });
      break;
    case 'wu':
      palette = extractWu(hist, { colors, space });
      break;
    case 'octree':
      palette = extractOctree(hist, { colors });
      break;
    case 'kmeans':
      palette = extractKMeans(hist, {
        colors,
        space,
        seed: params.seed ?? 0,
        maxIters: params.maxIters ?? 20,
      });
      break;
    default:
      throw appError(ERROR_CODES.INVALID_PARAMS, `unsupported extraction method: ${String(params.method)}`);
  }

  if (shouldRefine(params, palette)) {
    palette = refinePalette(hist, palette, { space, passes: 2 });
  }
  return palette;
}

/**
 * Cooperative async extraction for the worker pipeline.
 * @param {Histogram} hist
 * @param {ExtractParams} params
 * @param {(() => void|Promise<void>)|undefined} checkpoint
 * @returns {Promise<{ r:number, g:number, b:number, weight:number }[]>}
 */
export async function extractPaletteAsync(hist, params, checkpoint) {
  const { colors, space } = extractOptions(params);

  let palette;
  switch (params.method) {
    case 'popularity':
      palette = await extractPopularityAsync(hist, { colors }, checkpoint);
      break;
    case 'median-cut':
      palette = await extractMedianCutAsync(hist, { colors, space }, checkpoint);
      break;
    case 'wu':
      palette = await extractWuAsync(hist, { colors, space }, checkpoint);
      break;
    case 'octree':
      palette = await extractOctreeAsync(hist, { colors }, checkpoint);
      break;
    case 'kmeans':
      palette = await extractKMeansAsync(
        hist,
        {
          colors,
          space,
          seed: params.seed ?? 0,
          maxIters: params.maxIters ?? 20,
        },
        checkpoint,
      );
      break;
    default:
      throw appError(ERROR_CODES.INVALID_PARAMS, `unsupported extraction method: ${String(params.method)}`);
  }

  if (shouldRefine(params, palette)) {
    palette = await refinePaletteAsync(hist, palette, { space, passes: 2 }, checkpoint);
  }
  return palette;
}
