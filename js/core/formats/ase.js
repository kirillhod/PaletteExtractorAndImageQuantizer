// @ts-check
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
  if (offset + 2 > view.byteLength) throw new Error('truncated ASE name length');
  const units = view.getUint16(offset, false);
  if (units < 1) throw new Error('invalid ASE name length');
  const start = offset + 2;
  const end = start + units * 2;
  if (end > view.byteLength) throw new Error('truncated ASE name');
  if (view.getUint16(end - 2, false) !== 0) throw new Error('ASE name is not terminated');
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
    throw new Error('ASE export needs 1-256 colors');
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
    throw new Error('not an ASE palette (file is too short)');
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (view.getUint32(0, false) !== SIGNATURE) {
    throw new Error('not an ASE palette (missing ASEF signature)');
  }
  const major = view.getUint16(4, false);
  const minor = view.getUint16(6, false);
  if (major !== VERSION_MAJOR || minor !== VERSION_MINOR) {
    throw new Error(`unsupported ASE version: ${major}.${minor}`);
  }
  const blockCount = view.getUint32(8, false);
  let offset = 12;
  let paletteName = '';

  /** @type {RGBA8[]} */
  const colors = [];
  /** @type {(string|null)[]} */
  const names = [];

  for (let block = 0; block < blockCount; block++) {
    if (offset + 6 > view.byteLength) throw new Error(`truncated ASE block ${block + 1}`);
    const type = view.getUint16(offset, false);
    const length = view.getUint32(offset + 2, false);
    const start = offset + 6;
    const end = start + length;
    if (end > view.byteLength) throw new Error(`truncated ASE block ${block + 1}`);
    offset = end;

    if (type === BLOCK_GROUP_START) {
      if (length < 2) throw new Error('invalid ASE group block');
      const group = readName(view, start);
      if (!paletteName) paletteName = group.name;
    } else if (type === BLOCK_GROUP_END) {
      if (length !== 0) throw new Error('invalid ASE group end block');
    } else if (type === BLOCK_COLOR) {
      const named = readName(view, start);
      const modelOffset = named.next;
      if (modelOffset + 4 + 12 + 2 > end) throw new Error('truncated ASE color block');
      const model = view.getUint32(modelOffset, false);
      if (model !== MODEL_RGB) throw new Error('ASE color model is not RGB');
      const channels = [0, 1, 2].map((index) => view.getFloat32(modelOffset + 4 + index * 4, false));
      for (const channel of channels) {
        if (!Number.isFinite(channel) || channel < 0 || channel > 1) {
          throw new Error('ASE RGB channel is outside 0..1');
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
      throw new Error(`unsupported ASE block type 0x${type.toString(16)}`);
    }
  }

  if (colors.length < 1) throw new Error('ASE palette has no color entries');
  return { colors, names, name: paletteName };
}
