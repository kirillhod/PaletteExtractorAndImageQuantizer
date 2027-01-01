// @ts-check
import { ERROR_CODES, appError, translatedError } from '../errors.js';

/** @typedef {import('../types.js').RGBA8} RGBA8 */

// Adobe Swatch Exchange 1.0. Blocks are big-endian: the file header is the four-byte
// "ASEF" signature, two uint16 version halves, and a uint32 block count. Each block is a
// uint16 type, a uint32 payload length in bytes, then the payload. RGB color blocks store
// a UTF-16BE name, the four-byte model tag, three floats, and a color type. ASE carries
// no alpha, so an export keeps RGB only; validation compares RGB.

const SIGNATURE = 0x41534546; // "ASEF"
const VERSION_MAJOR = 1;
const VERSION_MINOR = 0;
const BLOCK_COLOR = 0x0001;
const BLOCK_GROUP_START = 0xc001;
const BLOCK_GROUP_END = 0xc002;
const MODEL_RGB = 0x52474220; // "RGB "
const COLOR_TYPE_NORMAL = 2;

/** @param {string} name @returns {number} UTF-16 code units including the terminator */
function nameUnits(name) {
  return name.length + 1;
}

/** @param {DataView} view @param {number} offset @param {string} name @returns {number} */
function writeName(view, offset, name) {
  view.setUint16(offset, nameUnits(name), false);
  let cursor = offset + 2;
  for (let i = 0; i < name.length; i++) {
    view.setUint16(cursor, name.charCodeAt(i), false);
    cursor += 2;
  }
  view.setUint16(cursor, 0, false);
  return cursor + 2;
}

/**
 * @param {DataView} view
 * @param {number} offset
 * @returns {{ name:string, next:number }}
 */
function readName(view, offset) {
  if (offset + 2 > view.byteLength) {
    throw translatedError(ERROR_CODES.DECODE_FAILED, 'truncated ASE name length', 'error.aseMalformed');
  }
  const units = view.getUint16(offset, false);
  if (units < 1) {
    throw translatedError(ERROR_CODES.DECODE_FAILED, 'invalid ASE name length', 'error.aseMalformed');
  }
  const start = offset + 2;
  const end = start + units * 2;
  if (end > view.byteLength) {
    throw translatedError(ERROR_CODES.DECODE_FAILED, 'truncated ASE name', 'error.aseMalformed');
  }
  if (view.getUint16(end - 2, false) !== 0) {
    throw translatedError(
      ERROR_CODES.DECODE_FAILED,
      'ASE name is not terminated',
      'error.aseMalformed',
    );
  }
  let name = '';
  for (let cursor = start; cursor < end - 2; cursor += 2) {
    name += String.fromCharCode(view.getUint16(cursor, false));
  }
  return { name, next: end };
}

/**
 * Format an RGB palette as an Adobe Swatch Exchange 1.0 file.
 * @param {RGBA8[]} colors
 * @param {string} [name] Palette group name
 * @param {(string|null)[]} [names] Per-color names
 * @returns {Uint8Array}
 */
export function formatAsePalette(colors, name = 'Palette', names = []) {
  if (!Array.isArray(colors) || colors.length < 1 || colors.length > 256) {
    throw appError(ERROR_CODES.INVALID_PARAMS, 'ASE export needs 1-256 colors');
  }
  const blocks = colors.length + 2;
  let size = 12;
  for (let i = 0; i < colors.length; i++) {
    const entryName = names[i] || `Color ${i + 1}`;
    size += 6 + 2 + 2 * nameUnits(entryName) + 4 + 12 + 2;
  }
  size += 6 + 2 + 2 * nameUnits(name); // group start
  size += 6; // group end

  const bytes = new Uint8Array(size);
  const view = new DataView(bytes.buffer);
  view.setUint32(0, SIGNATURE, false);
  view.setUint16(4, VERSION_MAJOR, false);
  view.setUint16(6, VERSION_MINOR, false);
  view.setUint32(8, blocks, false);
  let offset = 12;

  const groupPayload = 2 + 2 * nameUnits(name);
  view.setUint16(offset, BLOCK_GROUP_START, false);
  view.setUint32(offset + 2, groupPayload, false);
  offset = writeName(view, offset + 6, name);

  for (let i = 0; i < colors.length; i++) {
    const color = colors[i];
    const entryName = names[i] || `Color ${i + 1}`;
    const payload = 2 + 2 * nameUnits(entryName) + 4 + 12 + 2;
    view.setUint16(offset, BLOCK_COLOR, false);
    view.setUint32(offset + 2, payload, false);
    offset += 6;
    offset = writeName(view, offset, entryName);
    view.setUint32(offset, MODEL_RGB, false);
    view.setFloat32(offset + 4, color.r / 255, false);
    view.setFloat32(offset + 8, color.g / 255, false);
    view.setFloat32(offset + 12, color.b / 255, false);
    view.setUint16(offset + 16, COLOR_TYPE_NORMAL, false);
    offset += 18;
  }

  view.setUint16(offset, BLOCK_GROUP_END, false);
  view.setUint32(offset + 2, 0, false);
  return bytes;
}

/**
 * Parse an Adobe Swatch Exchange 1.0 file. Only RGB color blocks are accepted; a file
 * that contains another model is rejected instead of guessed at.
 * @param {Uint8Array} bytes
 * @returns {{ colors: RGBA8[], names: (string|null)[], name: string }}
 */
export function parseAsePalette(bytes) {
  if (!(bytes instanceof Uint8Array) || bytes.byteLength < 12) {
    throw translatedError(
      ERROR_CODES.UNSUPPORTED_FORMAT,
      'not an ASE palette (file is too short)',
      'error.aseFormat',
    );
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (view.getUint32(0, false) !== SIGNATURE) {
    throw translatedError(
      ERROR_CODES.UNSUPPORTED_FORMAT,
      'not an ASE palette (missing ASEF signature)',
      'error.aseFormat',
    );
  }
  const major = view.getUint16(4, false);
  const minor = view.getUint16(6, false);
  if (major !== VERSION_MAJOR || minor !== VERSION_MINOR) {
    throw translatedError(
      ERROR_CODES.UNSUPPORTED_FORMAT,
      `unsupported ASE version: ${major}.${minor}`,
      'error.aseFormat',
    );
  }
  const blockCount = view.getUint32(8, false);
  let offset = 12;
  let paletteName = '';

  /** @type {RGBA8[]} */
  const colors = [];
  /** @type {(string|null)[]} */
  const names = [];

  for (let block = 0; block < blockCount; block++) {
    if (offset + 6 > view.byteLength) {
      throw translatedError(
        ERROR_CODES.DECODE_FAILED,
        `truncated ASE block ${block + 1}`,
        'error.aseMalformed',
      );
    }
    const type = view.getUint16(offset, false);
    const length = view.getUint32(offset + 2, false);
    const start = offset + 6;
    const end = start + length;
    if (end > view.byteLength) {
      throw translatedError(
        ERROR_CODES.DECODE_FAILED,
        `truncated ASE block ${block + 1}`,
        'error.aseMalformed',
      );
    }
    offset = end;

    if (type === BLOCK_GROUP_START) {
      if (length < 2) {
        throw translatedError(
          ERROR_CODES.DECODE_FAILED,
          'invalid ASE group block',
          'error.aseMalformed',
        );
      }
      const group = readName(view, start);
      if (!paletteName) paletteName = group.name;
    } else if (type === BLOCK_GROUP_END) {
      if (length !== 0) {
        throw translatedError(
          ERROR_CODES.DECODE_FAILED,
          'invalid ASE group end block',
          'error.aseMalformed',
        );
      }
    } else if (type === BLOCK_COLOR) {
      const named = readName(view, start);
      const modelOffset = named.next;
      if (modelOffset + 4 + 12 + 2 > end) {
        throw translatedError(
          ERROR_CODES.DECODE_FAILED,
          'truncated ASE color block',
          'error.aseMalformed',
        );
      }
      const model = view.getUint32(modelOffset, false);
      if (model !== MODEL_RGB) {
        throw translatedError(
          ERROR_CODES.UNSUPPORTED_FORMAT,
          'ASE color model is not RGB',
          'error.aseColor',
        );
      }
      const channels = [0, 1, 2].map((index) => view.getFloat32(modelOffset + 4 + index * 4, false));
      for (const channel of channels) {
        if (!Number.isFinite(channel) || channel < 0 || channel > 1) {
          throw translatedError(
            ERROR_CODES.DECODE_FAILED,
            'ASE RGB channel is outside 0..1',
            'error.aseColor',
          );
        }
      }
      colors.push({
        r: Math.round(channels[0] * 255),
        g: Math.round(channels[1] * 255),
        b: Math.round(channels[2] * 255),
        a: 255,
      });
      names.push(named.name || null);
    } else {
      throw translatedError(
        ERROR_CODES.UNSUPPORTED_FORMAT,
        `unsupported ASE block type 0x${type.toString(16)}`,
        'error.aseFormat',
      );
    }
  }

  if (colors.length < 1) {
    throw translatedError(
      ERROR_CODES.DECODE_FAILED,
      'ASE palette has no color entries',
      'error.aseEmpty',
    );
  }
  return { colors, names, name: paletteName };
}
