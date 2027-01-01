// @ts-check
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

import { parseHex } from '../js/core/color.js';
import { BUILTIN_PALETTES } from '../js/core/palettes/builtin.js';
import { parsePaletteFile } from '../js/core/palettes/import.js';
import { encodeRgbaPng, encodeStripPng } from '../js/core/png/encode.js';
import { formatAsePalette } from '../js/core/formats/ase.js';

test('built-in palettes have the documented counts and valid hex values', () => {
  const expected = new Map([
    ['pico-8', 16],
    ['gameboy-dmg', 4],
    ['c64', 16],
    ['zx-spectrum', 15],
    ['ega', 16],
    ['nes', 54],
    ['cga', 16],
    ['apple-ii', 16],
    ['msx', 16],
    ['teletext', 8],
  ]);
  assert.equal(BUILTIN_PALETTES.length, expected.size);
  for (const palette of BUILTIN_PALETTES) {
    assert.equal(palette.colors.length, expected.get(palette.id), palette.id);
    for (const hex of palette.colors) parseHex(hex);
  }
});

test('built-in palettes match Appendix C in order and value', () => {
  const appendix = fs.readFileSync(
    new URL('../docs/spec/appendix.md', import.meta.url),
    'utf8',
  );
  const section = appendix.split('## Appendix C')[1]?.split('## Appendix D')[0] ?? '';
  const blocks = [...section.matchAll(/```\n([^`]+)\n```/g)].map((match) =>
    match[1].trim().split(/\s+/),
  );
  assert.equal(blocks.length, BUILTIN_PALETTES.length, 'Appendix C block count');
  BUILTIN_PALETTES.forEach((palette, index) => {
    assert.deepEqual(blocks[index], palette.colors, palette.id);
  });
});

test('parses .hex palettes with comments and names', async () => {
  const text = ['; comment', '#ff0000 red', '#00ff00 green', '0000ff blue'].join('\n');
  const parsed = await parsePaletteFile({ name: 'test.hex', text });
  assert.deepEqual(parsed.colors.map((color) => [color.r, color.g, color.b]), [
    [255, 0, 0],
    [0, 255, 0],
    [0, 0, 255],
  ]);
  assert.equal(parsed.format, 'hex');
});

test('parses GIMP .gpl palettes', async () => {
  const text = ['GIMP Palette', 'Name: test', 'Columns: 2', '#', '255 0 0\tRed', '0 0 255\tBlue', ''].join('\n');
  const parsed = await parsePaletteFile({ name: 'test.gpl', text });
  assert.deepEqual(parsed.colors.map((color) => color.r), [255, 0]);
  assert.deepEqual(parsed.names, ['Red', 'Blue']);
});

test('parses JASC .pal palettes', async () => {
  const text = ['JASC-PAL', '0100', '2', '255 0 0', '0 255 0', ''].join('\n');
  const parsed = await parsePaletteFile({ name: 'test.pal', text });
  assert.equal(parsed.colors.length, 2);
  assert.deepEqual(parsed.colors[1], { r: 0, g: 255, b: 0, a: 255 });
});

test('parses native palette JSON', async () => {
  const text = JSON.stringify({
    format: 'peiq/palette',
    version: 1,
    meta: { name: 'json test' },
    order: 'source',
    space: 'oklab',
    entries: [
      { id: 1, index: 0, hex: '#ff0000', rgb: [255, 0, 0], alpha: 255 },
      { id: 2, index: 1, hex: '#0000ff', rgb: [0, 0, 255], alpha: 255 },
    ],
  });
  const parsed = await parsePaletteFile({ name: 'test.json', text });
  assert.equal(parsed.name, 'json test');
  assert.equal(parsed.colors.length, 2);
});

test('import folds exact duplicates and keeps the first occurrence and name', async () => {
  const hex = await parsePaletteFile({
    name: 'dupes.hex',
    text: ['#ff0000 red', '#00ff00 green', '#ff0000 later red'].join('\n'),
  });
  assert.deepEqual(hex.colors, [
    { r: 255, g: 0, b: 0, a: 255 },
    { r: 0, g: 255, b: 0, a: 255 },
  ]);
  assert.deepEqual(hex.names, ['red', 'green']);

  const png = await encodeStripPng([
    { r: 10, g: 20, b: 30 },
    { r: 40, g: 50, b: 60 },
    { r: 10, g: 20, b: 30 },
  ]);
  const strip = await parsePaletteFile({ name: 'dupes.png', bytes: png });
  assert.deepEqual(strip.colors, [
    { r: 10, g: 20, b: 30, a: 255 },
    { r: 40, g: 50, b: 60, a: 255 },
  ]);
  assert.deepEqual(strip.names, [null, null]);
});

test('import keeps colors that differ only by alpha', async () => {
  const text = JSON.stringify({
    format: 'peiq/palette',
    version: 1,
    entries: [
      { hex: '#ff0000', alpha: 255, name: 'Opaque' },
      { hex: '#ff0000', alpha: 128, name: 'Half' },
      { hex: '#ff0000', alpha: 255, name: 'Duplicate' },
    ],
  });
  const parsed = await parsePaletteFile({ name: 'alpha.json', text });
  assert.deepEqual(parsed.colors, [
    { r: 255, g: 0, b: 0, a: 255 },
    { r: 255, g: 0, b: 0, a: 128 },
  ]);
  assert.deepEqual(parsed.names, ['Opaque', 'Half']);
});

test('imports a horizontal PNG palette strip', async () => {
  const png = await encodeStripPng([
    { r: 10, g: 20, b: 30 },
    { r: 40, g: 50, b: 60 },
  ]);
  const parsed = await parsePaletteFile({ name: 'strip.png', bytes: png });
  assert.deepEqual(parsed.colors, [
    { r: 10, g: 20, b: 30, a: 255 },
    { r: 40, g: 50, b: 60, a: 255 },
  ]);
});

test('imports a vertical PNG palette strip', async () => {
  const png = await encodeStripPng(
    [
      { r: 1, g: 2, b: 3 },
      { r: 4, g: 5, b: 6 },
    ],
    { orientation: '1xN' },
  );
  const parsed = await parsePaletteFile({ name: 'strip.png', bytes: png });
  assert.deepEqual(parsed.colors.map((color) => color.r), [1, 4]);
});

test('imports an Adobe .ase palette with its group and color names', async () => {
  const bytes = formatAsePalette(
    [
      { r: 10, g: 20, b: 30, a: 255 },
      { r: 40, g: 50, b: 60, a: 255 },
    ],
    'ASE test',
    ['Deep', 'Slate'],
  );
  const parsed = await parsePaletteFile({ name: 'swatches.ase', bytes });
  assert.equal(parsed.name, 'ASE test');
  assert.equal(parsed.format, 'ase');
  assert.deepEqual(parsed.colors, [
    { r: 10, g: 20, b: 30, a: 255 },
    { r: 40, g: 50, b: 60, a: 255 },
  ]);
  assert.deepEqual(parsed.names, ['Deep', 'Slate']);
  await assert.rejects(
    () => parsePaletteFile({ name: 'swatches.ase' }),
    /missing bytes/,
  );
});

test('rejects non-strip PNGs and unsupported formats', async () => {
  const png = await encodeStripPng([{ r: 1, g: 2, b: 3 }]);
  const square = await encodeRgbaPng(2, 2, new Uint8ClampedArray(16).fill(255));
  await assert.rejects(
    () => parsePaletteFile({ name: 'not-a-strip.png', bytes: square }),
    /exactly 1 pixel/,
  );
  await assert.rejects(
    () => parsePaletteFile({ name: 'bad.png', bytes: new Uint8Array([1, 2, 3]) }),
    /not a PNG/,
  );
  await assert.rejects(
    () => parsePaletteFile({ name: 'palette.txt', text: 'x' }),
    /unsupported palette format/,
  );
  assert.ok(png.length > 0);
});
