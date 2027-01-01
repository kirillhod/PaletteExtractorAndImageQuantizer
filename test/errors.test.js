// @ts-check
import test from 'node:test';
import assert from 'node:assert/strict';

import {
  ERROR_CODES,
  appError,
  errorPayload,
  translatedError,
} from '../js/core/errors.js';
import { parseHex } from '../js/core/color.js';
import { parseAsePalette } from '../js/core/formats/ase.js';
import { parseGplPalette } from '../js/core/formats/gpl.js';
import { parsePaletteJson } from '../js/core/formats/json.js';
import { createPalette, removePaletteEntry } from '../js/core/palette.js';
import { readChunks } from '../js/core/png/chunks.js';
import { localizeError } from '../js/ui/i18n.js';

test('every error code has a localized fallback message', () => {
  for (const code of Object.values(ERROR_CODES)) {
    const raw = `raw message for ${code}`;
    const text = localizeError(appError(code, raw));
    assert.ok(text.length > 0, code);
    assert.notEqual(text, raw, code);
  }
});

test('translated errors keep their message key and params', () => {
  const error = translatedError(
    ERROR_CODES.DECODE_FAILED,
    'invalid GPL color: line 3: 1 2',
    'error.gplColor',
    { line: 'line 3: 1 2' },
  );
  assert.equal(error.code, 'DECODE_FAILED');
  assert.equal(error.details.key, 'error.gplColor');
  assert.equal(localizeError(error), 'Invalid GPL color: line 3: 1 2');
});

test('error payloads preserve code, message, and details across the worker boundary', () => {
  const error = translatedError(
    ERROR_CODES.PALETTE_TOO_LARGE,
    'palette must contain 1..256 colors',
    'error.paletteCount',
  );
  const payload = errorPayload(error);
  assert.deepEqual(payload, {
    code: 'PALETTE_TOO_LARGE',
    message: 'palette must contain 1..256 colors',
    details: { key: 'error.paletteCount', params: {} },
  });
  assert.equal(localizeError(payload), 'The palette must contain 1 to 256 colors.');
  assert.equal(errorPayload(new Error('plain failure')).code, 'INTERNAL');
  assert.equal(errorPayload('string failure').message, 'string failure');
});

test('core parsers and palette edits throw coded, localized errors', () => {
  assert.throws(() => parseHex('#12'), (error) => {
    assert.equal(/** @type {any} */ (error).code, 'INVALID_PARAMS');
    assert.equal(localizeError(error), 'Invalid HEX color: #12');
    return true;
  });
  assert.throws(() => parseGplPalette('GIMP Palette\nName: bad\n12 34\n'), (error) => {
    assert.equal(/** @type {any} */ (error).code, 'DECODE_FAILED');
    assert.match(localizeError(error), /Invalid GPL color: line 3/);
    return true;
  });
  assert.throws(
    () => parsePaletteJson({ format: 'other', entries: [] }),
    (error) => {
      assert.equal(/** @type {any} */ (error).code, 'UNSUPPORTED_FORMAT');
      assert.match(localizeError(error), /Unsupported palette JSON format: other/);
      return true;
    },
  );
  assert.throws(() => parsePaletteJson('{'), (error) => {
    assert.equal(/** @type {any} */ (error).code, 'DECODE_FAILED');
    assert.equal(localizeError(error), 'Invalid palette JSON.');
    return true;
  });
  assert.throws(() => parseAsePalette(new Uint8Array([1, 2, 3])), (error) => {
    assert.equal(/** @type {any} */ (error).code, 'UNSUPPORTED_FORMAT');
    assert.equal(localizeError(error), 'Not a supported ASE palette.');
    return true;
  });
  assert.throws(() => readChunks(new Uint8Array(4)), (error) => {
    assert.equal(/** @type {any} */ (error).code, 'UNSUPPORTED_FORMAT');
    assert.equal(localizeError(error), 'Not a PNG: the file is too short.');
    return true;
  });
  const palette = createPalette([{ r: 1, g: 2, b: 3 }]);
  assert.throws(() => removePaletteEntry(palette, palette[0].id), (error) => {
    assert.equal(/** @type {any} */ (error).code, 'PALETTE_EMPTY');
    assert.equal(localizeError(error), 'The palette must keep at least one color.');
    return true;
  });
});
