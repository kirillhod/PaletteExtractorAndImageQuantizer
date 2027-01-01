// @ts-check
import { AppError, ERROR_CODES, appError, translatedError } from '../errors.js';
import { adler32, crc32 } from './crc.js';
import { inflateZlibSync } from './inflate.js';

export const PNG_SIGNATURE = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);

/**
 * @param {Uint8Array[]} parts
 * @returns {Uint8Array}
 */
export function concatBytes(parts) {
  let length = 0;
  for (const part of parts) length += part.length;
  const out = new Uint8Array(length);
  let offset = 0;
  for (const part of parts) {
    out.set(part, offset);
    offset += part.length;
  }
  return out;
}

/**
 * @param {string} type four ASCII characters
 * @param {Uint8Array} data
 * @returns {Uint8Array}
 */
export function makeChunk(type, data) {
  if (type.length !== 4) {
    throw appError(ERROR_CODES.INVALID_PARAMS, 'PNG chunk type must be 4 ASCII characters');
  }
  const typeBytes = new TextEncoder().encode(type);
  const out = new Uint8Array(12 + data.length);
  const view = new DataView(out.buffer);
  view.setUint32(0, data.length);
  out.set(typeBytes, 4);
  out.set(data, 8);
  view.setUint32(8 + data.length, crc32(out, 4, 8 + data.length));
  return out;
}

/**
 * @param {Uint8Array} bytes
 * @returns {{ type: string, data: Uint8Array }[]}
 */
export function readChunks(bytes) {
  if (bytes.length < PNG_SIGNATURE.length) {
    throw translatedError(
      ERROR_CODES.UNSUPPORTED_FORMAT,
      'not a PNG: too short',
      'error.pngSignatureShort',
    );
  }
  for (let i = 0; i < PNG_SIGNATURE.length; i++) {
    if (bytes[i] !== PNG_SIGNATURE[i]) {
      throw translatedError(
        ERROR_CODES.UNSUPPORTED_FORMAT,
        'not a PNG: bad signature',
        'error.pngSignature',
      );
    }
  }

  const chunks = [];
  let offset = PNG_SIGNATURE.length;
  while (offset + 12 <= bytes.length) {
    const view = new DataView(bytes.buffer, bytes.byteOffset + offset, 8);
    const length = view.getUint32(0);
    if (offset + 12 + length > bytes.length) {
      throw translatedError(ERROR_CODES.DECODE_FAILED, 'truncated PNG chunk', 'error.pngTruncated');
    }
    const type = ascii(bytes, offset + 4, 4);
    const data = bytes.subarray(offset + 8, offset + 8 + length);
    const expected = crc32(bytes, offset + 4, offset + 8 + length);
    const stored = new DataView(
      bytes.buffer,
      bytes.byteOffset + offset + 8 + length,
      4,
    ).getUint32(0);
    if (stored !== expected) {
      throw translatedError(
        ERROR_CODES.DECODE_FAILED,
        `PNG CRC mismatch in ${type}`,
        'error.pngCrc',
        { type },
      );
    }
    chunks.push({ type, data });
    offset += 12 + length;
    if (type === 'IEND') break;
  }
  return chunks;
}

/**
 * @param {Uint8Array} bytes
 * @param {number} start
 * @param {number} length
 */
function ascii(bytes, start, length) {
  let out = '';
  for (let i = 0; i < length; i++) out += String.fromCharCode(bytes[start + i]);
  return out;
}

/**
 * zlib writer for PNG IDAT. The platform `CompressionStream('deflate')` produces a
 * real DEFLATE stream where it exists; stored blocks remain the fallback, and the
 * shorter of the two wins so a tiny strip never grows. Compression output is
 * implementation-defined (plan 12.3), so only same-browser byte equality is promised.
 *
 * @param {Uint8Array} bytes
 * @returns {Promise<Uint8Array>}
 */
export async function deflateZlib(bytes) {
  const stored = storedZlib(bytes);
  if (typeof CompressionStream !== 'function') return stored;
  try {
    const native = await compressWithStream(bytes);
    return native.length < stored.length ? native : stored;
  } catch {
    // A compressor that is present but cannot run must not fail the export: the
    // stored-block stream is valid and already validated by the decoder. The export
    // result still reports the file size, so the fallback is visible.
    return stored;
  }
}

/**
 * @param {Uint8Array} bytes
 * @returns {Promise<Uint8Array>}
 */
async function compressWithStream(bytes) {
  const stream = new CompressionStream('deflate');
  // Read and write concurrently: a writer that waits for the reader to drain would
  // deadlock if the whole input were written first.
  const [compressed] = await Promise.all([
    readAll(stream.readable),
    writeAll(stream.writable, bytes),
  ]);
  return compressed;
}

/**
 * @param {ReadableStream<Uint8Array>} readable
 * @returns {Promise<Uint8Array>}
 */
async function readAll(readable) {
  const reader = readable.getReader();
  /** @type {Uint8Array[]} */
  const parts = [];
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    if (value) parts.push(value);
  }
  return concatBytes(parts);
}

/**
 * @param {WritableStream<Uint8Array>} writable
 * @param {Uint8Array} bytes
 */
async function writeAll(writable, bytes) {
  const writer = writable.getWriter();
  await writer.write(bytes);
  await writer.close();
}

/**
 * Decode a zlib stream (stored, fixed Huffman, or dynamic Huffman).
 * @param {Uint8Array} bytes
 * @param {number} [maxOutput]
 * @param {(() => void|Promise<void>)|undefined} [checkpoint]
 * @returns {Promise<Uint8Array>}
 */
export async function inflateZlib(bytes, maxOutput = Infinity, checkpoint) {
  if (!checkpoint || typeof DecompressionStream !== 'function') {
    return inflateZlibSync(bytes, maxOutput);
  }
  return inflateWithStream(bytes, maxOutput, checkpoint);
}

/**
 * Native streaming inflate used by the worker so large IDAT payloads yield between
 * chunks and can be cancelled. The sync decoder remains the deterministic reference
 * and the fallback when the platform stream is unavailable.
 * @param {Uint8Array} bytes
 * @param {number} maxOutput
 * @param {() => void|Promise<void>} checkpoint
 */
async function inflateWithStream(bytes, maxOutput, checkpoint) {
  const stream = new DecompressionStream('deflate');
  const read = async () => {
    const reader = stream.readable.getReader();
    /** @type {Uint8Array[]} */
    const parts = [];
    let total = 0;
    try {
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        if (!value) continue;
        total += value.length;
        if (total > maxOutput) {
          await reader.cancel().catch(() => {});
          throw appError(ERROR_CODES.DECODE_FAILED, 'DEFLATE output exceeds limit');
        }
        parts.push(value);
        await checkpoint();
      }
    } catch (error) {
      await reader.cancel().catch(() => {});
      throw error;
    } finally {
      reader.releaseLock();
    }
    return parts;
  };
  const write = async () => {
    const writer = stream.writable.getWriter();
    try {
      await writer.write(bytes);
      await writer.close();
    } catch {
      // A reader cancellation or malformed stream makes the write side reject too;
      // the read promise carries the useful error.
    } finally {
      writer.releaseLock();
    }
  };
  try {
    const [parts] = await Promise.all([read(), write()]);
    return concatBytes(parts);
  } catch (error) {
    if (error instanceof AppError) throw error;
    const message = error instanceof Error ? error.message : String(error);
    throw appError(ERROR_CODES.DECODE_FAILED, message || 'invalid DEFLATE stream');
  }
}

/**
 * @param {Uint8Array} bytes
 * @returns {Uint8Array}
 */
export function storedZlib(bytes) {
  const blockSize = 65535;
  const blockCount = Math.max(1, Math.ceil(bytes.length / blockSize));
  const out = new Uint8Array(2 + blockCount * 5 + bytes.length + 4);
  out[0] = 0x78;
  out[1] = 0x01;
  let offset = 2;

  for (let block = 0; block < blockCount; block++) {
    const start = block * blockSize;
    const length = Math.min(blockSize, bytes.length - start);
    const final = block === blockCount - 1;
    out[offset++] = final ? 1 : 0;
    out[offset++] = length & 0xff;
    out[offset++] = (length >>> 8) & 0xff;
    out[offset++] = ~length & 0xff;
    out[offset++] = (~length >>> 8) & 0xff;
    out.set(bytes.subarray(start, start + length), offset);
    offset += length;
  }

  const checksum = adler32(bytes);
  out[offset++] = (checksum >>> 24) & 0xff;
  out[offset++] = (checksum >>> 16) & 0xff;
  out[offset++] = (checksum >>> 8) & 0xff;
  out[offset++] = checksum & 0xff;
  return out.subarray(0, offset);
}
