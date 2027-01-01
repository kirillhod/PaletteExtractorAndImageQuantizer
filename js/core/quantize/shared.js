// @ts-check
import { ERROR_CODES, appError } from '../errors.js';

/**
 * Shared helpers for the quantization modules.
 */

/**
 * Round and clamp an 8-bit channel value.
 * @param {number} value
 * @returns {number}
 */
export function clampByte(value) {
  const rounded = Math.round(value);
  return rounded < 0 ? 0 : rounded > 255 ? 255 : rounded;
}

/**
 * Validate a palette color limit.
 * @param {number} value
 * @returns {number}
 */
export function normalizeLimit(value) {
  if (!Number.isInteger(value) || value < 1 || value > 256) {
    throw appError(ERROR_CODES.INVALID_PARAMS, 'colors must be an integer in 1..256');
  }
  return value;
}

/**
 * Working-space coordinates of a histogram bin.
 * @param {{ oklab: { L:number,a:number,b:number }, r:number,g:number,b:number }} bin
 * @param {'oklab'|'srgb'} space
 * @returns {[number,number,number]}
 */
export function binCoords(bin, space) {
  return space === 'oklab'
    ? [bin.oklab.L, bin.oklab.a, bin.oklab.b]
    : [bin.r, bin.g, bin.b];
}
