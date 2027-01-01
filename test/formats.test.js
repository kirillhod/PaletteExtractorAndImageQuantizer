// @ts-check
import test from 'node:test';
import assert from 'node:assert/strict';

import { createPalette } from '../js/core/palette.js';
import { formatAsePalette, parseAsePalette } from '../js/core/formats/ase.js';
import { formatHexPalette, parseHexPalette } from '../js/core/formats/hex.js';
import { formatGplPalette, parseGplPalette } from '../js/core/formats/gpl.js';
import { formatPaletteJson, parsePaletteJson } from '../js/core/formats/json.js';
import { formatPalPalette, parsePalPalette } from '../js/core/formats/pal.js';

const colors = [
  { r: 10, g: 20, b: 30, a: 255 },
  { r: 200, g: 100, b: 50, a: 255 },
  { r: 255, g: 255, b: 255, a: 255 },
];

test('HEX palette export round-trips colors', () => {
  const text = formatHexPalette(colors);
  const parsed = parseHexPalette(text);
  assert.deepEqual(parsed.colors, colors);
});

test('GPL palette export round-trips RGB colors', () => {
  const text = formatGplPalette(colors, 'Test', ['One', 'Two', 'Three']);
  const parsed = parseGplPalette(text);
  assert.deepEqual(
    parsed.colors.map((color) => [color.r, color.g, color.b]),
    colors.map((color) => [color.r, color.g, color.b]),
  );
  assert.deepEqual(parsed.names, ['One', 'Two', 'Three']);
});

test('native JSON export round-trips colors and includes a hash', async () => {
  const palette = createPalette(colors);
  const text = await formatPaletteJson(palette, {
    name: 'fixture',
    order: 'source',
    space: 'oklab',
  });
  const root = JSON.parse(text);
  assert.equal(root.format, 'peiq/palette');
  assert.equal(root.version, 1);
  assert.equal(root.meta.name, 'fixture');
  assert.match(root.hash, /^(sha256|fnv1a64):[0-9a-f]+$/);
  const parsed = parsePaletteJson(text);
  assert.deepEqual(parsed.colors, colors);
  assert.equal(parsed.name, 'fixture');
});

test('native JSON export preserves alpha when a color is semi-transparent', async () => {
  const alphaColors = [...colors.slice(0, 2), { r: 1, g: 2, b: 3, a: 128 }];
  const palette = createPalette(alphaColors);
  const text = await formatPaletteJson(palette, { name: 'alpha', order: 'source', space: 'oklab' });
  const parsed = parsePaletteJson(text);
  assert.deepEqual(parsed.colors, alphaColors);
});

test('palette parsers reject malformed lines and non-integer RGB channels', () => {
  assert.throws(
    () => parseGplPalette('GIMP Palette\nName: bad\n12 34\n'),
    /invalid GPL color/,
  );
  assert.throws(() => parseHexPalette('#ff0000\nnot-a-color\n'), /invalid hex color/);
  assert.throws(
    () => parsePaletteJson({ entries: [{ rgb: [1.5, 2, 3] }] }),
    /invalid RGB/,
  );
  assert.throws(
    () => parsePaletteJson({ entries: [{ rgb: ['1', 2, 3] }] }),
    /invalid RGB/,
  );
  assert.throws(
    () => parsePaletteJson({ entries: [{ rgb: [1, 2, 3], alpha: true }] }),
    /invalid RGB/,
  );
});

test('native JSON parsing rejects an invalid explicit alpha', () => {
  assert.throws(
    () => parsePaletteJson({ entries: [{ hex: '#010203', alpha: 1.5 }] }),
    /invalid RGB/,
  );
  assert.throws(
    () => parsePaletteJson({ entries: [{ hex: '#010203', alpha: 300 }] }),
    /invalid RGB/,
  );
});

test('HEX export preserves alpha when a color is semi-transparent', () => {
  const alphaColors = [...colors.slice(0, 2), { r: 1, g: 2, b: 3, a: 128 }];
  const text = formatHexPalette(alphaColors);
  const parsed = parseHexPalette(text);
  assert.deepEqual(parsed.colors, alphaColors);
});

test('JASC PAL export round-trips RGB colors', () => {
  const text = formatPalPalette(colors);
  assert.match(text, /^JASC-PAL\n0100\n3\n/);
  const parsed = parsePalPalette(text);
  assert.deepEqual(
    parsed.colors.map((color) => [color.r, color.g, color.b]),
    colors.map((color) => [color.r, color.g, color.b]),
  );
});

test('ASE export round-trips RGB colors, names, and the group', () => {
  const bytes = formatAsePalette(colors, 'Test palette', ['One', 'Two', 'Three']);
  assert.equal(new TextDecoder().decode(bytes.slice(0, 4)), 'ASEF');
  const parsed = parseAsePalette(bytes);
  assert.equal(parsed.name, 'Test palette');
  assert.deepEqual(parsed.names, ['One', 'Two', 'Three']);
  assert.deepEqual(parsed.colors, colors);
  // Group start, three colors, group end.
  assert.equal(new DataView(bytes.buffer).getUint32(8, false), 5);
});

test('ASE export recovers every 8-bit channel exactly', () => {
  const all = [];
  for (let value = 0; value < 256; value++) {
    all.push({ r: value, g: 255 - value, b: (value * 7) % 256, a: 255 });
  }
  const parsed = parseAsePalette(formatAsePalette(all));
  assert.deepEqual(parsed.colors, all);
});

test('ASE parsing rejects malformed or non-RGB files', () => {
  const bytes = formatAsePalette(colors);
  assert.throws(() => parseAsePalette(new Uint8Array([1, 2, 3])), /too short|ASE/);
  const wrongSignature = bytes.slice();
  wrongSignature[0] = 0;
  assert.throws(() => parseAsePalette(wrongSignature), /ASEF/);
  assert.throws(() => parseAsePalette(bytes.slice(0, bytes.length - 4)), /truncated/);

  // Replace the first color's "RGB " model tag with "LAB ".
  const lab = bytes.slice();
  let modelOffset = -1;
  for (let i = 20; i < lab.length - 3; i++) {
    if (lab[i] === 0x52 && lab[i + 1] === 0x47 && lab[i + 2] === 0x42 && lab[i + 3] === 0x20) {
      modelOffset = i;
      break;
    }
  }
  assert.ok(modelOffset > 0, 'RGB model tag found');
  lab[modelOffset] = 0x4c;
  lab[modelOffset + 1] = 0x41;
  lab[modelOffset + 2] = 0x42;
  assert.throws(() => parseAsePalette(lab), /not RGB/);
});
