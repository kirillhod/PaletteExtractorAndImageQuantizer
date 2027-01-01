// @ts-check
import { CHECKPOINT_ROWS, runAsync, runSync } from './cooperative.js';
import { ERROR_CODES, appError } from './errors.js';
import { rgb8ToOklab } from './color.js';
import { clampByte } from './quantize/shared.js';

/** @typedef {import('./types.js').Histogram} Histogram */
/** @typedef {import('./types.js').HistogramBin} HistogramBin */
/** @typedef {import('./types.js').ImageDataLite} ImageDataLite */

const BIN_COUNT = 1 << 15;

/**
 * @param {ImageDataLite} image
 * @param {{ bits?: 5 }} options
 * @returns {Generator<unknown, Histogram, unknown>}
 */
function* buildHistogramSteps(image, options) {
  const bits = options.bits ?? 5;
  if (bits !== 5) throw appError(ERROR_CODES.INVALID_PARAMS, 'only 5-bit histograms are supported');
  const { data, width, height } = image;
  if (!(data instanceof Uint8ClampedArray) && !(data instanceof Uint8Array)) {
    throw appError(ERROR_CODES.INVALID_PARAMS, 'image.data must be a Uint8ClampedArray or Uint8Array');
  }
  if (data.length !== width * height * 4) {
    throw appError(ERROR_CODES.INVALID_PARAMS, 'image.data length must be width * height * 4');
  }

  const weight = new Float64Array(BIN_COUNT);
  const sumR = new Float64Array(BIN_COUNT);
  const sumG = new Float64Array(BIN_COUNT);
  const sumB = new Float64Array(BIN_COUNT);
  let opaquePixels = 0;

  for (let y = 0; y < height; y++) {
    const rowStart = y * width * 4;
    const rowEnd = rowStart + width * 4;
    for (let i = rowStart; i < rowEnd; i += 4) {
      const alpha = data[i + 3];
      if (alpha === 0) continue;
      const w = alpha / 255;
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      const bin = ((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3);
      weight[bin] += w;
      sumR[bin] += r * w;
      sumG[bin] += g * w;
      sumB[bin] += b * w;
      opaquePixels++;
    }
    if ((y + 1) % CHECKPOINT_ROWS === 0) yield;
  }

  const occupied = [];
  for (let i = 0; i < BIN_COUNT; i++) {
    if (weight[i] > 0) occupied.push(i);
  }

  return {
    bits,
    width,
    height,
    weight,
    sumR,
    sumG,
    sumB,
    occupied,
    opaquePixels,
    pixelCount: width * height,
  };
}

/**
 * Build a 5-bit-per-channel, alpha-weighted histogram.
 * @param {ImageDataLite} image
 * @param {{ bits?: 5 }} [options]
 * @returns {Histogram}
 */
export function buildHistogram(image, options = {}) {
  return runSync(buildHistogramSteps(image, options));
}

/**
 * @param {ImageDataLite} image
 * @param {{ bits?: 5, checkpoint?: () => void|Promise<void> }} [options]
 * @returns {Promise<Histogram>}
 */
export async function buildHistogramAsync(image, options = {}) {
  return runAsync(buildHistogramSteps(image, options), options.checkpoint);
}

/**
 * @param {Histogram} hist
 * @returns {Generator<unknown, HistogramBin[], unknown>}
 */
export function* histogramBinsSteps(hist) {
  /** @type {HistogramBin[]} */
  const bins = new Array(hist.occupied.length);
  for (let i = 0; i < hist.occupied.length; i++) {
    const bin = hist.occupied[i];
    const weight = hist.weight[bin];
    const r = clampByte(hist.sumR[bin] / weight);
    const g = clampByte(hist.sumG[bin] / weight);
    const b = clampByte(hist.sumB[bin] / weight);
    bins[i] = {
      bin,
      r,
      g,
      b,
      weight,
      oklab: rgb8ToOklab(r, g, b),
    };
    if ((i + 1) % CHECKPOINT_ROWS === 0) yield;
  }
  return bins;
}

/**
 * Materialize occupied bins with weighted mean colors and Oklab coordinates.
 * @param {Histogram} hist
 * @returns {HistogramBin[]}
 */
export function histogramBins(hist) {
  return runSync(histogramBinsSteps(hist));
}

/**
 * @param {Histogram} hist
 * @param {(() => void|Promise<void>)|undefined} checkpoint
 * @returns {Promise<HistogramBin[]>}
 */
export async function histogramBinsAsync(hist, checkpoint) {
  return runAsync(histogramBinsSteps(hist), checkpoint);
}

