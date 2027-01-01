// @ts-check
import { deltaE00, rgb8ToLab } from '../js/core/color.js';
import { buildHistogram } from '../js/core/histogram.js';
import { extractPalette } from '../js/core/quantize/index.js';

/** @typedef {{ r:number, g:number, b:number, a?:number }} TestColor */
/** @typedef {import('../js/core/types.js').PaletteEntry} PaletteEntry */

/**
 * CIEDE2000 distance between two palette entries.
 * @param {PaletteEntry} a
 * @param {PaletteEntry} b
 */
export function paletteDistance(a, b) {
  return deltaE00(
    rgb8ToLab(a.color.r, a.color.g, a.color.b),
    rgb8ToLab(b.color.r, b.color.g, b.color.b),
  );
}

/**
 * Sum of adjacent CIEDE2000 distances in an ordered palette.
 * @param {import('../js/core/types.js').Palette} ordered
 */
export function adjacentPaletteCost(ordered) {
  let sum = 0;
  for (let index = 0; index + 1 < ordered.length; index++) {
    sum += paletteDistance(ordered[index], ordered[index + 1]);
  }
  return sum;
}

/**
 * @param {number} width
 * @param {number} height
 * @param {(x:number, y:number) => TestColor} pixel
 * @returns {{ data: Uint8ClampedArray, width:number, height:number }}
 */
export function makeImage(width, height, pixel) {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const color = pixel(x, y);
      const i = (y * width + x) * 4;
      data[i] = color.r;
      data[i + 1] = color.g;
      data[i + 2] = color.b;
      data[i + 3] = color.a ?? 255;
    }
  }
  return { data, width, height };
}

/**
 * @param {number} width
 * @param {number} height
 * @param {TestColor} color
 */
export function solidImage(width, height, color) {
  return makeImage(width, height, () => color);
}

/**
 * Run extraction against a generated test image.
 * @param {{ data: Uint8ClampedArray, width: number, height: number }} image
 * @param {any} params
 */
export function extractImagePalette(image, params) {
  return extractPalette(buildHistogram(image), params);
}

/**
 * Four equal quadrants: red, green, blue, white.
 * @param {number} [size]
 */
export function quadrantsImage(size = 16) {
  return makeImage(size, size, (x, y) => {
    const left = x < size / 2;
    const top = y < size / 2;
    if (top && left) return { r: 255, g: 0, b: 0 };
    if (top && !left) return { r: 0, g: 255, b: 0 };
    if (!top && left) return { r: 0, g: 0, b: 255 };
    return { r: 255, g: 255, b: 255 };
  });
}
