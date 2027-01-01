// @ts-check
import { debounce } from './dom.js';

const MIN_COLORS = 2;
const MAX_COLORS = 256;

/**
 * Normalize the extractor select value. Unknown values fall back to Wu, the default.
 * @param {string|undefined} value
 * @returns {'popularity'|'median-cut'|'wu'|'octree'|'kmeans'}
 */
export function normalizeMethod(value) {
  if (
    value === 'popularity' ||
    value === 'median-cut' ||
    value === 'octree' ||
    value === 'kmeans'
  ) {
    return value;
  }
  return 'wu';
}

/**
 * @param {number} value
 * @returns {number}
 */
function clampColorCount(value) {
  if (!Number.isFinite(value)) return 16;
  return Math.min(MAX_COLORS, Math.max(MIN_COLORS, Math.round(value)));
}

/**
 * Parse a typed color-count value while the field is still being edited.
 * Returns null for partial or out-of-range text that must not change the count yet.
 * @param {string} text
 * @returns {number|null}
 */
export function acceptedColorCount(text) {
  const value = Number(text);
  if (!Number.isFinite(value) || value < MIN_COLORS || value > MAX_COLORS) return null;
  return Math.round(value);
}

/**
 * @param {{ onChange:(params:{ method:'popularity'|'median-cut'|'wu'|'octree'|'kmeans', colors:number, space:'oklab'|'srgb' }) => void }} handlers
 */
export function initControls(handlers) {
  const method = /** @type {HTMLSelectElement|null} */ (document.getElementById('method'));
  const colors = /** @type {HTMLInputElement|null} */ (document.getElementById('colors'));
  const colorsNumber = /** @type {HTMLInputElement|null} */ (
    document.getElementById('colors-number')
  );
  const space = /** @type {HTMLSelectElement|null} */ (document.getElementById('space'));

  function getParams() {
    const value = Number(colors?.value ?? 16);
    return {
      method: normalizeMethod(method?.value),
      colors: clampColorCount(value),
      space: space?.value === 'srgb' ? 'srgb' : 'oklab',
    };
  }

  /** @param {{ method?:string, colors?:number, space?:string }} params */
  function setParams(params) {
    if (method) method.value = normalizeMethod(params.method);
    const next = clampColorCount(Number(params.colors));
    if (colors) colors.value = String(next);
    if (colorsNumber) colorsNumber.value = String(next);
    if (space) space.value = params.space === 'srgb' ? 'srgb' : 'oklab';
  }

  const emit = debounce(() => handlers.onChange(getParams()), 150);

  function syncFromRange() {
    if (colorsNumber && colors) colorsNumber.value = colors.value;
    emit();
  }

  function handleNumberInput() {
    if (!colorsNumber || !colors) return;
    // Leave partial or out-of-range typing alone; clamp when the field commits.
    const next = acceptedColorCount(colorsNumber.value);
    if (next === null) return;
    colors.value = String(next);
    emit();
  }

  function handleNumberCommit() {
    if (!colorsNumber || !colors) return;
    const text = colorsNumber.value.trim();
    const value = text === '' ? 16 : clampColorCount(Number(text));
    colorsNumber.value = String(value);
    colors.value = String(value);
    emit();
  }

  if (colorsNumber && colors) colorsNumber.value = colors.value;
  method?.addEventListener('change', emit);
  colors?.addEventListener('input', syncFromRange);
  colors?.addEventListener('change', syncFromRange);
  colorsNumber?.addEventListener('input', handleNumberInput);
  colorsNumber?.addEventListener('change', handleNumberCommit);
  space?.addEventListener('change', emit);

  return { getParams, setParams };
}
