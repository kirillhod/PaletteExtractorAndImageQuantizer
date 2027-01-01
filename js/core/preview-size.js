// @ts-check
import { ERROR_CODES, appError } from './errors.js';

/** Preview keeps the full image up to this many pixels (about 4 MP). */
export const PREVIEW_FULL_PIXELS = 4_194_304;

/**
 * @typedef {Object} PreviewSize
 * @property {number} width
 * @property {number} height
 * @property {boolean} scaled False when the preview is the full-resolution image.
 */

/**
 * Resolution of the mapping preview. Small images stay at full resolution; anything above
 * the pixel budget is scaled down by area to sit just under that budget, so the preview
 * keeps the source's aspect ratio and spends the whole allowance instead of capping one
 * edge. The original half of the canvas always draws the full-resolution image, and export
 * always re-reads the full image, so this only controls the mapping pass.
 *
 * @param {number} width
 * @param {number} height
 * @returns {PreviewSize}
 */
export function previewSize(width, height) {
  if (
    !Number.isFinite(width) ||
    !Number.isFinite(height) ||
    !Number.isInteger(width) ||
    !Number.isInteger(height) ||
    width < 1 ||
    height < 1
  ) {
    throw appError(ERROR_CODES.INVALID_PARAMS, 'previewSize needs positive integer dimensions');
  }
  if (width * height <= PREVIEW_FULL_PIXELS) {
    return { width, height, scaled: false };
  }
  const scale = Math.sqrt(PREVIEW_FULL_PIXELS / (width * height));
  let previewWidth = Math.max(1, Math.round(width * scale));
  let previewHeight = Math.max(1, Math.round(height * scale));
  // Rounding can land above the budget. Trim the longer edge directly so a 1×N or N×1
  // source (where one side cannot shrink below 1) still fits in one or two passes.
  while (previewWidth * previewHeight > PREVIEW_FULL_PIXELS) {
    if (previewWidth >= previewHeight) {
      if (previewWidth <= 1) break;
      previewWidth = Math.max(1, Math.floor(PREVIEW_FULL_PIXELS / previewHeight));
      previewHeight = Math.min(
        previewHeight,
        Math.max(1, Math.round((height * previewWidth) / width)),
      );
    } else {
      if (previewHeight <= 1) break;
      previewHeight = Math.max(1, Math.floor(PREVIEW_FULL_PIXELS / previewWidth));
      previewWidth = Math.min(
        previewWidth,
        Math.max(1, Math.round((width * previewHeight) / height)),
      );
    }
  }
  return { width: previewWidth, height: previewHeight, scaled: true };
}
