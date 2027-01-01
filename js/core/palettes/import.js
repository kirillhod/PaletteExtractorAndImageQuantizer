// @ts-check
import { decodePng } from '../png/decode.js';
import { parseHexPalette } from '../formats/hex.js';
import { parseGplPalette } from '../formats/gpl.js';
import { parsePalPalette } from '../formats/pal.js';
import { parsePaletteJson } from '../formats/json.js';
import { parseAsePalette } from '../formats/ase.js';
import { ERROR_CODES, translatedError } from '../errors.js';

/** @typedef {import('../types.js').RGBA8} RGBA8 */

/**
 * @typedef {Object} ImportedPalette
 * @property {string} name
 * @property {RGBA8[]} colors
 * @property {(string|null)[]} names
 * @property {string} format
 */

/**
 * @param {{ name:string, text?:string, bytes?:Uint8Array }} input
 * @returns {Promise<ImportedPalette>}
 */
export async function parsePaletteFile(input) {
  const name = input.name || 'palette';
  const extension = name.toLowerCase().match(/\.([a-z0-9]+)$/)?.[1] ?? '';
  const text = input.text;

  if (extension === 'png') {
    if (!input.bytes) {
      throw translatedError(
        ERROR_CODES.DECODE_FAILED,
        'PNG palette file is missing bytes',
        'error.palettePngBytes',
      );
    }
    const decoded = await decodePng(input.bytes);
    const colors = colorsFromStrip(decoded);
    return importedPalette(name, colors, colors.map(() => null), 'png');
  }

  if (extension === 'ase') {
    if (!input.bytes) {
      throw translatedError(
        ERROR_CODES.DECODE_FAILED,
        'palette file is missing bytes',
        'error.paletteTextMissing',
      );
    }
    const parsed = parseAsePalette(input.bytes);
    return importedPalette(parsed.name || name, parsed.colors, parsed.names, 'ase');
  }

  if (text === undefined) {
    throw translatedError(
      ERROR_CODES.DECODE_FAILED,
      'palette file is missing text',
      'error.paletteTextMissing',
    );
  }

  if (extension === 'hex') {
    const parsed = parseHexPalette(text);
    return importedPalette(name, parsed.colors, parsed.names, 'hex');
  }
  if (extension === 'gpl') {
    const parsed = parseGplPalette(text);
    return importedPalette(name, parsed.colors, parsed.names, 'gpl');
  }
  if (extension === 'pal') {
    const parsed = parsePalPalette(text);
    return importedPalette(name, parsed.colors, parsed.names, 'pal');
  }
  if (extension === 'json') {
    const parsed = parsePaletteJson(text);
    return importedPalette(parsed.name || name, parsed.colors, parsed.names, 'json');
  }

  const format = extension || 'unknown';
  throw translatedError(
    ERROR_CODES.UNSUPPORTED_FORMAT,
    `unsupported palette format "${format}"; use .hex, .gpl, .pal, .ase, .json or a PNG strip`,
    'error.paletteFormatUnsupported',
    { format },
  );
}

/**
 * Validate an imported palette, then fold exact RGBA duplicates into their first
 * occurrence. The first occurrence keeps its name; duplicate names are not retained.
 * @param {string} name
 * @param {RGBA8[]} colors
 * @param {(string|null)[]} names
 * @param {string} format
 * @returns {ImportedPalette}
 */
function importedPalette(name, colors, names, format) {
  const validated = validateColors(colors);
  const sourceNames = Array.isArray(names) ? names : [];
  /** @type {Set<number>} */
  const seen = new Set();
  /** @type {RGBA8[]} */
  const uniqueColors = [];
  /** @type {(string|null)[]} */
  const uniqueNames = [];
  for (let index = 0; index < validated.length; index++) {
    const color = validated[index];
    const key = color.r * 16777216 + color.g * 65536 + color.b * 256 + color.a;
    if (seen.has(key)) continue;
    seen.add(key);
    uniqueColors.push(color);
    uniqueNames.push(sourceNames[index] ?? null);
  }
  return { name, colors: uniqueColors, names: uniqueNames, format };
}

/**
 * @param {{ width:number, height:number, data:Uint8ClampedArray }} decoded
 * @returns {RGBA8[]}
 */
function colorsFromStrip(decoded) {
  if (decoded.width !== 1 && decoded.height !== 1) {
    throw translatedError(
      ERROR_CODES.DECODE_FAILED,
      'palette PNG must be exactly 1 pixel tall or 1 pixel wide',
      'error.palettePngShape',
    );
  }
  const count = Math.max(decoded.width, decoded.height);
  if (count < 1 || count > 256) {
    throw translatedError(
      ERROR_CODES.PALETTE_TOO_LARGE,
      'palette PNG must contain 1..256 colors',
      'error.palettePngCount',
    );
  }

  /** @type {RGBA8[]} */
  const colors = [];
  for (let i = 0; i < count; i++) {
    const offset = i * 4;
    colors.push({
      r: decoded.data[offset],
      g: decoded.data[offset + 1],
      b: decoded.data[offset + 2],
      a: decoded.data[offset + 3],
    });
  }
  return validateColors(colors);
}

/**
 * @param {RGBA8[]} colors
 * @returns {RGBA8[]}
 */
function validateColors(colors) {
  if (!Array.isArray(colors) || colors.length < 1 || colors.length > 256) {
    throw translatedError(
      ERROR_CODES.PALETTE_TOO_LARGE,
      'palette must contain 1..256 colors',
      'error.paletteCount',
    );
  }
  for (const color of colors) {
    for (const channel of [color.r, color.g, color.b, color.a]) {
      if (!Number.isInteger(channel) || channel < 0 || channel > 255) {
        throw translatedError(
          ERROR_CODES.INVALID_PARAMS,
          'palette contains an invalid color channel',
          'error.paletteChannel',
        );
      }
    }
  }
  return colors;
}
