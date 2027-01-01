// @ts-check
import { CHECKPOINT_ROWS, runAsync, runSync } from '../cooperative.js';
import { histogramBinsSteps } from '../histogram.js';
import { normalizeLimit } from './shared.js';

/** @typedef {import('../types.js').Histogram} Histogram */

/**
 * @param {Histogram} hist
 * @param {{ colors: number }} params
 * @returns {Generator<unknown, { r:number, g:number, b:number, weight:number }[], unknown>}
 */
function* extractPopularitySteps(hist, params) {
  const limit = normalizeLimit(params.colors);
  const bins = yield* histogramBinsSteps(hist);
  bins.sort((a, b) => b.weight - a.weight || a.bin - b.bin);

  /** @type {{ r:number, g:number, b:number, weight:number }[]} */
  const out = [];
  const seen = new Set();
  let processed = 0;
  for (const bin of bins) {
    const key = (bin.r << 16) | (bin.g << 8) | bin.b;
    if (seen.has(key)) {
      if (++processed % CHECKPOINT_ROWS === 0) yield;
      continue;
    }
    seen.add(key);
    out.push({ r: bin.r, g: bin.g, b: bin.b, weight: bin.weight });
    if (out.length >= limit) break;
    if (++processed % CHECKPOINT_ROWS === 0) yield;
  }
  return out;
}

/**
 * Keep the most frequent occupied bins, deduplicated by exact RGB.
 * @param {Histogram} hist
 * @param {{ colors: number }} params
 */
export function extractPopularity(hist, params) {
  return runSync(extractPopularitySteps(hist, params));
}

/**
 * @param {Histogram} hist
 * @param {{ colors: number }} params
 * @param {(() => void|Promise<void>)|undefined} checkpoint
 */
export async function extractPopularityAsync(hist, params, checkpoint) {
  return runAsync(extractPopularitySteps(hist, params), checkpoint);
}

