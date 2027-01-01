// @ts-check
import { formatHex, formatHexAlpha, parseHex } from '../color.js';
import { ERROR_CODES, translatedError } from '../errors.js';
import { BUILTIN_PALETTES } from './builtin.js';

export const SAVED_PALETTE_VERSION = 1;
export const SAVED_PALETTE_LIMIT = 64;
export const SAVED_PALETTE_NAME_MAX = 60;

/**
 * @typedef {{ id:string, name:string, colors:string[] }} SavedPalette
 * @typedef {{ version:number, palettes:SavedPalette[] }} SavedPaletteRecord
 * @typedef {{ r:number, g:number, b:number, a:number }} RGBA8
 */

/** @returns {SavedPaletteRecord} */
export function emptySavedPaletteRecord() {
  return { version: SAVED_PALETTE_VERSION, palettes: [] };
}

/**
 * Serialize one palette color for local storage. Alpha is kept when it is not opaque,
 * so a PNG palette strip imported with transparency keeps its values.
 *
 * @param {RGBA8} color
 * @returns {string}
 */
export function storedColor(color) {
  return (color.a ?? 255) === 255 ? formatHex(color) : formatHexAlpha(color);
}

/**
 * Snapshot a live palette as stored color strings, in the current order.
 *
 * @param {{ color: RGBA8 }[]} entries
 * @returns {string[]}
 */
export function storedColorsFromPalette(entries) {
  if (!Array.isArray(entries)) throw translatedError(
      ERROR_CODES.PALETTE_TOO_LARGE,
      'palette must contain 1..256 colors',
      'error.paletteCount',
    );
  return parseStoredColors(entries.map((entry) => storedColor(entry.color)));
}

/**
 * Validate and normalize stored color strings.
 *
 * @param {unknown} colors
 * @returns {string[]}
 */
export function parseStoredColors(colors) {
  if (!Array.isArray(colors) || colors.length < 1 || colors.length > 256) {
    throw translatedError(
      ERROR_CODES.PALETTE_TOO_LARGE,
      'palette must contain 1..256 colors',
      'error.paletteCount',
    );
  }
  return colors.map((value) => {
    if (typeof value !== 'string') {
      throw translatedError(
        ERROR_CODES.DECODE_FAILED,
        'saved palette contains an invalid color',
        'error.savedColorInvalid',
      );
    }
    const color = parseHex(value);
    return storedColor(color);
  });
}

/**
 * Convert stored colors to the RGBA values the rest of the app uses.
 *
 * @param {string[]} colors
 * @returns {RGBA8[]}
 */
export function savedPaletteColors(colors) {
  return parseStoredColors(colors).map((value) => parseHex(value));
}

/**
 * Order-independent identity of a color set. Exact duplicates collapse; order and
 * sorting are presentation state, not palette identity.
 *
 * @param {string[]} colors
 * @returns {string}
 */
export function paletteColorKey(colors) {
  const values = parseStoredColors(colors).map((value) => formatHexAlpha(parseHex(value)));
  values.sort();
  return [...new Set(values)].join(',');
}

/**
 * @param {string[]} a
 * @param {string[]} b
 * @returns {boolean}
 */
export function samePaletteColors(a, b) {
  return paletteColorKey(a) === paletteColorKey(b);
}

/**
 * Stable deterministic key for a color set. FNV-1a is enough for local ids; collisions
 * are resolved by the caller before a record is stored.
 *
 * @param {string[]} colors
 * @returns {string}
 */
export function savedPaletteId(colors) {
  const key = paletteColorKey(colors);
  let hash = 0x811c9dc5;
  for (let index = 0; index < key.length; index++) {
    hash ^= key.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193);
  }
  return `user-${(hash >>> 0).toString(16).padStart(8, '0')}`;
}

/**
 * @param {string[]} colors
 * @param {SavedPalette[]} palettes
 * @returns {string}
 */
function uniqueSavedPaletteId(colors, palettes) {
  const key = paletteColorKey(colors);
  const base = savedPaletteId(colors);
  let candidate = base;
  let suffix = 2;
  while (
    palettes.some(
      (palette) =>
        palette.id === candidate && paletteColorKey(palette.colors) !== key,
    )
  ) {
    candidate = `${base}-${suffix++}`;
  }
  return candidate;
}

/**
 * Trim and validate a saved palette name. Names are unique and cannot shadow a built-in
 * palette, so the target selector never shows two identical labels.
 *
 * @param {unknown} name
 * @param {SavedPalette[]} palettes
 * @param {{ ignoreId?: string }} [options]
 * @returns {string}
 */
export function validateSavedPaletteName(name, palettes, options = {}) {
  const normalized = String(name ?? '').trim();
  if (!normalized) {
    throw translatedError(
      ERROR_CODES.INVALID_PARAMS,
      'saved palette name is empty',
      'error.savedNameEmpty',
    );
  }
  if (normalized.length > SAVED_PALETTE_NAME_MAX) {
    throw translatedError(
      ERROR_CODES.INVALID_PARAMS,
      'saved palette name is too long',
      'error.savedNameLong',
    );
  }
  const lower = normalized.toLowerCase();
  if (BUILTIN_PALETTES.some((palette) => palette.name.toLowerCase() === lower)) {
    throw translatedError(
      ERROR_CODES.INVALID_PARAMS,
      'saved palette name matches a built-in palette',
      'error.savedNameBuiltin',
    );
  }
  if (
    palettes.some(
      (palette) =>
        palette.id !== options.ignoreId && palette.name.toLowerCase() === lower,
    )
  ) {
    throw translatedError(
      ERROR_CODES.INVALID_PARAMS,
      'saved palette name already exists',
      'error.savedNameDuplicate',
    );
  }
  return normalized;
}

/**
 * @param {SavedPalette[]} palettes
 * @param {string[]} colors
 * @returns {SavedPalette|null}
 */
export function findSavedPaletteByColors(palettes, colors) {
  const key = paletteColorKey(colors);
  return palettes.find((palette) => paletteColorKey(palette.colors) === key) ?? null;
}

/**
 * @param {SavedPalette[]} palettes
 * @param {string} id
 * @returns {SavedPalette|null}
 */
export function findSavedPaletteById(palettes, id) {
  return palettes.find((palette) => palette.id === id) ?? null;
}

/**
 * Add a saved palette. Identical color sets reuse the existing record and report
 * `existing`; the caller can select it without writing storage again.
 *
 * @param {SavedPalette[]} palettes
 * @param {string} name
 * @param {string[]} colors
 * @returns {{ palettes:SavedPalette[], palette:SavedPalette, existing:boolean, changed:boolean }}
 */
export function addSavedPalette(palettes, name, colors) {
  const normalizedColors = parseStoredColors(colors);
  const existing = findSavedPaletteByColors(palettes, normalizedColors);
  if (existing) {
    return { palettes, palette: existing, existing: true, changed: false };
  }
  const validName = validateSavedPaletteName(name, palettes);
  if (palettes.length >= SAVED_PALETTE_LIMIT) {
    throw translatedError(
      ERROR_CODES.INVALID_PARAMS,
      'saved palette limit reached',
      'error.savedLimit',
    );
  }
  const palette = {
    id: uniqueSavedPaletteId(normalizedColors, palettes),
    name: validName,
    colors: normalizedColors,
  };
  return {
    palettes: [...palettes, palette],
    palette,
    existing: false,
    changed: true,
  };
}

/**
 * Update an existing saved palette in place, preserving its id.
 *
 * @param {SavedPalette[]} palettes
 * @param {string} id
 * @param {string} name
 * @param {string[]} colors
 * @returns {{ palettes:SavedPalette[], palette:SavedPalette }}
 */
export function updateSavedPalette(palettes, id, name, colors) {
  const index = palettes.findIndex((palette) => palette.id === id);
  if (index < 0) throw translatedError(
      ERROR_CODES.INVALID_PARAMS,
      'saved palette not found',
      'error.savedMissing',
    );
  const normalizedColors = parseStoredColors(colors);
  const key = paletteColorKey(normalizedColors);
  if (
    palettes.some(
      (palette, position) =>
        position !== index && paletteColorKey(palette.colors) === key,
    )
  ) {
    throw translatedError(
      ERROR_CODES.INVALID_PARAMS,
      'saved palette colors already exist',
      'error.savedColorsExist',
    );
  }
  const validName = validateSavedPaletteName(name, palettes, { ignoreId: id });
  const palette = { id, name: validName, colors: normalizedColors };
  const next = palettes.map((entry, position) => (position === index ? palette : entry));
  return { palettes: next, palette };
}

/**
 * @param {SavedPalette[]} palettes
 * @param {string} id
 * @returns {SavedPalette[]}
 */
export function removeSavedPalette(palettes, id) {
  if (!palettes.some((palette) => palette.id === id)) {
    throw translatedError(
      ERROR_CODES.INVALID_PARAMS,
      'saved palette not found',
      'error.savedMissing',
    );
  }
  return palettes.filter((palette) => palette.id !== id);
}

/**
 * Validate a parsed library record. Strict validation keeps malformed storage from
 * reaching the selector; the UI reports the error instead of dropping entries silently.
 *
 * @param {unknown} value
 * @returns {SavedPaletteRecord}
 */
export function validateSavedPaletteRecord(value) {
  if (
    !value ||
    typeof value !== 'object' ||
    (/** @type {any} */ (value).version !== SAVED_PALETTE_VERSION) ||
    !Array.isArray(/** @type {any} */ (value).palettes) ||
    /** @type {any} */ (value).palettes.length > SAVED_PALETTE_LIMIT
  ) {
    throw translatedError(
        ERROR_CODES.DECODE_FAILED,
        'saved palette data is invalid',
        'error.savedInvalid',
      );
  }
  /** @type {SavedPalette[]} */
  const palettes = [];
  /** @type {Set<string>} */
  const ids = new Set();
  /** @type {Set<string>} */
  const keys = new Set();
  for (const raw of /** @type {any} */ (value).palettes) {
    if (!raw || typeof raw !== 'object') {
      throw translatedError(
        ERROR_CODES.DECODE_FAILED,
        'saved palette data is invalid',
        'error.savedInvalid',
      );
    }
    if (typeof raw.id !== 'string' || !/^user-[a-z0-9-]+$/.test(raw.id)) {
      throw translatedError(
        ERROR_CODES.DECODE_FAILED,
        'saved palette data is invalid',
        'error.savedInvalid',
      );
    }
    let name;
    let colors;
    try {
      name = validateSavedPaletteName(raw.name, palettes);
      colors = parseStoredColors(raw.colors);
    } catch {
      throw translatedError(
        ERROR_CODES.DECODE_FAILED,
        'saved palette data is invalid',
        'error.savedInvalid',
      );
    }
    const key = paletteColorKey(colors);
    if (ids.has(raw.id) || keys.has(key)) {
      throw translatedError(
        ERROR_CODES.DECODE_FAILED,
        'saved palette data is invalid',
        'error.savedInvalid',
      );
    }
    ids.add(raw.id);
    keys.add(key);
    palettes.push({ id: raw.id, name, colors });
  }
  return { version: SAVED_PALETTE_VERSION, palettes };
}

/**
 * Parse the JSON text stored in localStorage.
 *
 * @param {string} text
 * @returns {SavedPaletteRecord}
 */
export function parseSavedPaletteRecord(text) {
  try {
    return validateSavedPaletteRecord(JSON.parse(text));
  } catch (error) {
    if (error instanceof Error && error.message === 'saved palette data is invalid') {
      throw error;
    }
    throw translatedError(
        ERROR_CODES.DECODE_FAILED,
        'saved palette data is invalid',
        'error.savedInvalid',
      );
  }
}

/**
 * @param {SavedPaletteRecord} record
 * @returns {string}
 */
export function serializeSavedPaletteRecord(record) {
  return JSON.stringify({
    version: SAVED_PALETTE_VERSION,
    palettes: record.palettes.map((palette) => ({
      id: palette.id,
      name: palette.name,
      colors: palette.colors,
    })),
  });
}
