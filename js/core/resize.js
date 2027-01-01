// @ts-check
import { ERROR_CODES, appError } from './errors.js';
/** @typedef {import('./types.js').ImageDataLite} ImageDataLite */
/** @typedef {'area'|'nearest'} ResizeKernel */

/**
 * Derive the output size from one edited side. The other side keeps the source aspect
 * ratio, the result is rounded to whole pixels, and no side may exceed the source: the
 * resize is a downscale only, never an upscale or a crop.
 *
 * @param {{ width:number, height:number }} source
 * @param {'width'|'height'} side
 * @param {number} value A value of 0, NaN, or Infinity means "use the source size".
 * @returns {{ width:number, height:number }}
 */
export function resizeTarget(source, side, value) {
  const sourceWidth = Math.max(1, Math.round(Number(source.width)));
  const sourceHeight = Math.max(1, Math.round(Number(source.height)));
  const numeric = Number(value);
  const requested =
    Number.isFinite(numeric) && numeric > 0 ? Math.max(1, Math.round(numeric)) : 0;

  if (side === 'height') {
    const height = Math.min(sourceHeight, Math.max(1, requested || sourceHeight));
    const width = Math.min(
      sourceWidth,
      Math.max(1, Math.round((height * sourceWidth) / sourceHeight)),
    );
    return { width, height };
  }

  const width = Math.min(sourceWidth, Math.max(1, requested || sourceWidth));
  const height = Math.min(
    sourceHeight,
    Math.max(1, Math.round((width * sourceHeight) / sourceWidth)),
  );
  return { width, height };
}

/**
 * Resize an image with area averaging or nearest-neighbor sampling. Area averaging is
 * alpha-weighted so a downscale around transparent pixels does not darken the result;
 * nearest keeps the exact source pixel, which is the pixel-art option.
 *
 * @param {ImageDataLite} image
 * @param {{ width:number, height:number }} target
 * @param {ResizeKernel} kernel
 * @returns {ImageDataLite}
 */
function resizeState(image, target, kernel) {
  const width = Math.round(Number(target.width));
  const height = Math.round(Number(target.height));
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1) {
    throw appError(ERROR_CODES.INVALID_PARAMS, 'resize target must be a positive whole size');
  }
  if (width > image.width || height > image.height) {
    throw appError(ERROR_CODES.INVALID_PARAMS, 'resize must not upscale');
  }
  if (kernel !== 'area' && kernel !== 'nearest') {
    throw appError(ERROR_CODES.INVALID_PARAMS, `unknown resize kernel: ${kernel}`);
  }
  if (width === image.width && height === image.height) return null;
  return {
    image,
    width,
    height,
    nearest: kernel === 'nearest',
    data: new Uint8ClampedArray(width * height * 4),
    xScale: image.width / width,
    yScale: image.height / height,
  };
}

/**
 * @param {NonNullable<ReturnType<typeof resizeState>>} state
 * @param {number} y
 */
function resizeRow(state, y) {
  const { image, width, height, nearest, data, xScale, yScale } = state;
  if (nearest) {
    const sourceY = Math.min(
      image.height - 1,
      Math.floor(((y + 0.5) * image.height) / height),
    );
    for (let x = 0; x < width; x++) {
      const sourceX = Math.min(
        image.width - 1,
        Math.floor(((x + 0.5) * image.width) / width),
      );
      const from = (sourceY * image.width + sourceX) * 4;
      const to = (y * width + x) * 4;
      data[to] = image.data[from];
      data[to + 1] = image.data[from + 1];
      data[to + 2] = image.data[from + 2];
      data[to + 3] = image.data[from + 3];
    }
    return;
  }

  const yStart = y * yScale;
  const yEnd = (y + 1) * yScale;
  for (let x = 0; x < width; x++) {
    const xStart = x * xScale;
    const xEnd = (x + 1) * xScale;
    let alphaWeightedRed = 0;
    let alphaWeightedGreen = 0;
    let alphaWeightedBlue = 0;
    let alphaArea = 0;
    let area = 0;

    for (let sourceY = Math.floor(yStart); sourceY < Math.ceil(yEnd); sourceY++) {
      const overlapY = Math.min(yEnd, sourceY + 1) - Math.max(yStart, sourceY);
      if (overlapY <= 0) continue;
      for (let sourceX = Math.floor(xStart); sourceX < Math.ceil(xEnd); sourceX++) {
        const overlapX = Math.min(xEnd, sourceX + 1) - Math.max(xStart, sourceX);
        if (overlapX <= 0) continue;
        const weight = overlapX * overlapY;
        const from = (sourceY * image.width + sourceX) * 4;
        const alpha = image.data[from + 3];
        area += weight;
        alphaArea += weight * alpha;
        const alphaWeight = weight * alpha;
        alphaWeightedRed += image.data[from] * alphaWeight;
        alphaWeightedGreen += image.data[from + 1] * alphaWeight;
        alphaWeightedBlue += image.data[from + 2] * alphaWeight;
      }
    }

    const to = (y * width + x) * 4;
    if (alphaArea > 0) {
      data[to] = Math.round(alphaWeightedRed / alphaArea);
      data[to + 1] = Math.round(alphaWeightedGreen / alphaArea);
      data[to + 2] = Math.round(alphaWeightedBlue / alphaArea);
    }
    data[to + 3] = area > 0 ? Math.round(alphaArea / area) : 0;
  }
}

export function resizeImage(image, target, kernel) {
  const state = resizeState(image, target, kernel);
  if (!state) return image;
  for (let y = 0; y < state.height; y++) resizeRow(state, y);
  return { data: state.data, width: state.width, height: state.height };
}

/**
 * Cooperative async resize for the worker pipeline.
 * @param {ImageDataLite} image
 * @param {{ width:number, height:number }} target
 * @param {ResizeKernel} kernel
 * @param {() => void|Promise<void>} [checkpoint]
 * @returns {Promise<ImageDataLite>}
 */
export async function resizeImageAsync(image, target, kernel, checkpoint) {
  const state = resizeState(image, target, kernel);
  if (!state) return image;
  for (let y = 0; y < state.height; y++) {
    resizeRow(state, y);
    if (checkpoint && (y + 1) % 64 === 0) await checkpoint();
  }
  return { data: state.data, width: state.width, height: state.height };
}
