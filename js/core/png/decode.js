// @ts-check
import { ERROR_CODES, appError, translatedError } from '../errors.js';
import { concatBytes, inflateZlib, readChunks } from './chunks.js';
import { MAX_FILE_BYTES, MAX_PIXELS } from '../limits.js';

export const PNG_MAX_BYTES = MAX_FILE_BYTES;
export const PNG_MAX_PIXELS = MAX_PIXELS;

/**
 * Decode a non-interlaced 8-bit PNG (grayscale, RGB, indexed, RGBA).
 * Indexed PNGs support bit depths 1/2/4/8. 16-bit and interlaced files are rejected.
 *
 * @param {Uint8Array} bytes
 * @param {{ checkpoint?: () => void|Promise<void> }} [options]
 * @returns {Promise<{ width:number, height:number, data:Uint8ClampedArray }>}
 */
export async function decodePng(bytes, options = {}) {
  const checkpoint = options.checkpoint;
  if (bytes.length > PNG_MAX_BYTES) {
    throw translatedError(ERROR_CODES.FILE_TOO_LARGE, 'PNG file is too large', 'error.fileTooLarge');
  }
  const chunks = readChunks(bytes);
  const ihdr = chunks.find((chunk) => chunk.type === 'IHDR');
  if (!ihdr || ihdr.data.length !== 13) {
    throw translatedError(ERROR_CODES.DECODE_FAILED, 'PNG is missing a valid IHDR', 'error.pngIhdr');
  }

  const header = new DataView(ihdr.data.buffer, ihdr.data.byteOffset, 13);
  const width = header.getUint32(0);
  const height = header.getUint32(4);
  const bitDepth = ihdr.data[8];
  const colorType = ihdr.data[9];
  const compression = ihdr.data[10];
  const filterMethod = ihdr.data[11];
  const interlace = ihdr.data[12];

  if (width < 1 || height < 1) {
    throw translatedError(
      ERROR_CODES.DECODE_FAILED,
      'PNG has invalid dimensions',
      'error.pngDimensions',
    );
  }
  if (width > Math.floor(PNG_MAX_PIXELS / height)) {
    throw appError(ERROR_CODES.IMAGE_TOO_LARGE, 'PNG image is too large');
  }
  if (compression !== 0 || filterMethod !== 0) {
    throw appError(ERROR_CODES.UNSUPPORTED_FORMAT, 'unsupported PNG compression/filter');
  }
  if (interlace !== 0) {
    throw translatedError(
      ERROR_CODES.UNSUPPORTED_FORMAT,
      'interlaced PNG is not supported',
      'error.pngInterlaced',
    );
  }
  if (bitDepth === 16) {
    throw translatedError(
      ERROR_CODES.UNSUPPORTED_FORMAT,
      '16-bit PNG is not supported',
      'error.png16Bit',
    );
  }
  if (colorType !== 0 && colorType !== 2 && colorType !== 3 && colorType !== 6) {
    throw appError(
      ERROR_CODES.UNSUPPORTED_FORMAT,
      `unsupported PNG color type ${colorType}`,
    );
  }
  if ((colorType === 0 || colorType === 2 || colorType === 6) && bitDepth !== 8) {
    throw appError(
      ERROR_CODES.UNSUPPORTED_FORMAT,
      `unsupported PNG bit depth ${bitDepth} for color type ${colorType}`,
    );
  }
  if (colorType === 3 && ![1, 2, 4, 8].includes(bitDepth)) {
    throw appError(
      ERROR_CODES.UNSUPPORTED_FORMAT,
      `unsupported indexed PNG bit depth ${bitDepth}`,
    );
  }

  const bitsPerPixel =
    colorType === 0 ? bitDepth : colorType === 2 ? bitDepth * 3 : colorType === 3 ? bitDepth : bitDepth * 4;
  const bpp = Math.max(1, Math.ceil(bitsPerPixel / 8));
  const rowBytes = Math.ceil((width * bitsPerPixel) / 8);
  const expected = (rowBytes + 1) * height;

  const idatParts = chunks.filter((chunk) => chunk.type === 'IDAT').map((chunk) => chunk.data);
  if (idatParts.length === 0) {
    throw translatedError(ERROR_CODES.DECODE_FAILED, 'PNG has no IDAT data', 'error.pngIdat');
  }
  const raw = await inflateZlib(concatBytes(idatParts), expected, checkpoint);
  if (raw.length !== expected) {
    throw appError(
      ERROR_CODES.DECODE_FAILED,
      `unexpected PNG data length: ${raw.length}, expected ${expected}`,
    );
  }

  const pixels = await unfilter(raw, width, height, rowBytes, bpp, checkpoint);
  const data = await toRgba(
    pixels,
    width,
    height,
    rowBytes,
    colorType,
    bitDepth,
    chunks,
    checkpoint,
  );

  return { width, height, data };
}

/**
 * @param {Uint8Array} raw
 * @param {number} width
 * @param {number} height
 * @param {number} rowBytes
 * @param {number} bpp
 * @param {(() => void|Promise<void>)|undefined} checkpoint
 * @returns {Promise<Uint8Array>}
 */
async function unfilter(raw, width, height, rowBytes, bpp, checkpoint) {
  const out = new Uint8Array(rowBytes * height);
  for (let y = 0; y < height; y++) {
    const src = y * (rowBytes + 1);
    const filter = raw[src];
    const dst = y * rowBytes;
    for (let x = 0; x < rowBytes; x++) {
      const value = raw[src + 1 + x];
      const a = x >= bpp ? out[dst + x - bpp] : 0;
      const b = y > 0 ? out[dst - rowBytes + x] : 0;
      const c = x >= bpp && y > 0 ? out[dst - rowBytes + x - bpp] : 0;
      let decoded;
      switch (filter) {
        case 0:
          decoded = value;
          break;
        case 1:
          decoded = value + a;
          break;
        case 2:
          decoded = value + b;
          break;
        case 3:
          decoded = value + ((a + b) >> 1);
          break;
        case 4:
          decoded = value + paeth(a, b, c);
          break;
        default:
          throw appError(ERROR_CODES.DECODE_FAILED, `unsupported PNG filter ${filter}`);
      }
      out[dst + x] = decoded & 0xff;
    }
    if (checkpoint && (y + 1) % 64 === 0) await checkpoint();
  }
  return out;
}

/**
 * @param {number} a
 * @param {number} b
 * @param {number} c
 */
function paeth(a, b, c) {
  const p = a + b - c;
  const pa = Math.abs(p - a);
  const pb = Math.abs(p - b);
  const pc = Math.abs(p - c);
  if (pa <= pb && pa <= pc) return a;
  if (pb <= pc) return b;
  return c;
}

/**
 * @param {Uint8Array} pixels
 * @param {number} width
 * @param {number} height
 * @param {number} rowBytes
 * @param {number} colorType
 * @param {number} bitDepth
 * @param {{ type:string, data:Uint8Array }[]} chunks
 * @param {(() => void|Promise<void>)|undefined} checkpoint
 * @returns {Promise<Uint8ClampedArray>}
 */
async function toRgba(pixels, width, height, rowBytes, colorType, bitDepth, chunks, checkpoint) {
  const rgba = new Uint8ClampedArray(width * height * 4);
  const paletteChunk = chunks.find((chunk) => chunk.type === 'PLTE');
  const trnsChunk = chunks.find((chunk) => chunk.type === 'tRNS');

  if (colorType === 6) {
    for (let y = 0; y < height; y++) {
      const src = y * rowBytes;
      const dst = y * width * 4;
      rgba.set(pixels.subarray(src, src + width * 4), dst);
      if (checkpoint && (y + 1) % 64 === 0) await checkpoint();
    }
    return rgba;
  }

  if (colorType === 2) {
    for (let y = 0; y < height; y++) {
      const src = y * rowBytes;
      const dst = y * width * 4;
      for (let x = 0; x < width; x++) {
        rgba[dst + x * 4] = pixels[src + x * 3];
        rgba[dst + x * 4 + 1] = pixels[src + x * 3 + 1];
        rgba[dst + x * 4 + 2] = pixels[src + x * 3 + 2];
        rgba[dst + x * 4 + 3] = 255;
      }
      if (checkpoint && (y + 1) % 64 === 0) await checkpoint();
    }
    return rgba;
  }

  if (colorType === 0) {
    for (let y = 0; y < height; y++) {
      const src = y * rowBytes;
      const dst = y * width * 4;
      for (let x = 0; x < width; x++) {
        const value = pixels[src + x];
        rgba[dst + x * 4] = value;
        rgba[dst + x * 4 + 1] = value;
        rgba[dst + x * 4 + 2] = value;
        rgba[dst + x * 4 + 3] = 255;
      }
      if (checkpoint && (y + 1) % 64 === 0) await checkpoint();
    }
    return rgba;
  }

  if (!paletteChunk) {
    throw translatedError(
      ERROR_CODES.DECODE_FAILED,
      'indexed PNG is missing PLTE',
      'error.pngPlte',
    );
  }
  const palette = paletteChunk.data;
  const trns = trnsChunk?.data;
  const maxIndex = 1 << bitDepth;

  for (let y = 0; y < height; y++) {
    const src = y * rowBytes;
    const dst = y * width * 4;
    for (let x = 0; x < width; x++) {
      let index;
      if (bitDepth === 8) {
        index = pixels[src + x];
      } else {
        const bitOffset = x * bitDepth;
        const byte = pixels[src + (bitOffset >> 3)];
        const shift = 8 - bitDepth - (bitOffset & 7);
        index = (byte >> shift) & (maxIndex - 1);
      }
      const p = index * 3;
      if (p + 2 >= palette.length) {
        throw translatedError(
          ERROR_CODES.DECODE_FAILED,
          'PNG palette index out of range',
          'error.pngIndex',
        );
      }
      rgba[dst + x * 4] = palette[p];
      rgba[dst + x * 4 + 1] = palette[p + 1];
      rgba[dst + x * 4 + 2] = palette[p + 2];
      rgba[dst + x * 4 + 3] = trns && index < trns.length ? trns[index] : 255;
    }
    if (checkpoint && (y + 1) % 64 === 0) await checkpoint();
  }
  return rgba;
}
