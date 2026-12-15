// @ts-check
import test from 'node:test';
import assert from 'node:assert/strict';

import {
  SAVED_PALETTE_LIMIT,
  SAVED_PALETTE_NAME_MAX,
  SAVED_PALETTE_VERSION,
  addSavedPalette,
  emptySavedPaletteRecord,
  findSavedPaletteByColors,
  findSavedPaletteById,
  paletteColorKey,
  parseSavedPaletteRecord,
  parseStoredColors,
  removeSavedPalette,
  samePaletteColors,
  savedPaletteColors,
  savedPaletteId,
  serializeSavedPaletteRecord,
  storedColor,
  storedColorsFromPalette,
  updateSavedPalette,
  validateSavedPaletteName,
  validateSavedPaletteRecord,
} from '../js/core/palettes/library.js';
import {
  SAVED_PALETTES_STORAGE_KEY,
  clearSavedPaletteRecord,
  loadSavedPaletteRecord,
  saveSavedPaletteRecord,
} from '../js/ui/palette-store.js';

test('stored colors preserve alpha and palette order', () => {
  const entries = [
    { color: { r: 255, g: 0, b: 16, a: 255 } },
    { color: { r: 0, g: 128, b: 255, a: 64 } },
  ];
  assert.deepEqual(storedColorsFromPalette(entries), ['#ff0010', '#0080ff40']);
  assert.equal(storedColor({ r: 1, g: 2, b: 3, a: 255 }), '#010203');
  assert.equal(storedColor({ r: 1, g: 2, b: 3, a: 128 }), '#01020380');
  assert.deepEqual(savedPaletteColors(['#ff0010', '#0080ff40']), [
    { r: 255, g: 0, b: 16, a: 255 },
    { r: 0, g: 128, b: 255, a: 64 },
  ]);
});

test('stored colors validate count, channels, and types', () => {
  assert.throws(() => parseStoredColors([]), /1\.\.256/);
  assert.throws(() => parseStoredColors(new Array(257).fill('#000000')), /1\.\.256/);
  assert.throws(() => parseStoredColors([123]), /invalid color/);
  assert.throws(() => parseStoredColors(['#xyzxyz']), /invalid hex color/);
});

test('palette identity ignores order, duplicates, and short hex case', () => {
  const a = ['#ff0000', '#00ff00', '#0000ff'];
  const b = ['#0000FF', '#FF0000', '#00FF00', '#ff0000'];
  assert.equal(paletteColorKey(a), paletteColorKey(b));
  assert.equal(samePaletteColors(a, b), true);
  assert.notEqual(paletteColorKey(a), paletteColorKey(['#ff0000', '#00ff00']));
  assert.match(savedPaletteId(a), /^user-[0-9a-f]{8}$/);
  assert.equal(savedPaletteId(a), savedPaletteId(b));
});

test('saved palette names are trimmed, unique, and cannot shadow built-ins', () => {
  const palettes = [
    { id: 'user-1', name: 'My set', colors: ['#ff0000'] },
    { id: 'user-2', name: 'Other', colors: ['#00ff00'] },
  ];
  assert.equal(validateSavedPaletteName('  New set  ', palettes), 'New set');
  assert.throws(() => validateSavedPaletteName('   ', palettes), /name is empty/);
  assert.throws(
    () => validateSavedPaletteName('x'.repeat(SAVED_PALETTE_NAME_MAX + 1), palettes),
    /too long/,
  );
  assert.throws(() => validateSavedPaletteName('pico-8', palettes), /built-in/);
  assert.throws(() => validateSavedPaletteName('my SET', palettes), /already exists/);
  assert.equal(
    validateSavedPaletteName('my SET', palettes, { ignoreId: 'user-1' }),
    'my SET',
  );
});

test('adding a palette deduplicates by color set and preserves stored order', () => {
  const first = addSavedPalette([], 'Green set', ['#00ff00', '#000000']);
  assert.equal(first.existing, false);
  assert.equal(first.changed, true);
  assert.equal(first.palette.name, 'Green set');
  assert.deepEqual(first.palette.colors, ['#00ff00', '#000000']);
  assert.equal(first.palettes.length, 1);

  const duplicate = addSavedPalette(first.palettes, 'Another name', ['#000000', '#00ff00']);
  assert.equal(duplicate.existing, true);
  assert.equal(duplicate.changed, false);
  assert.equal(duplicate.palette.id, first.palette.id);
  assert.equal(duplicate.palettes, first.palettes);
  assert.equal(findSavedPaletteByColors(first.palettes, ['#00ff00', '#000000'])?.id, first.palette.id);
});

test('adding respects the saved palette limit', () => {
  /** @type {import('../js/core/palettes/library.js').SavedPalette[]} */
  const palettes = [];
  for (let index = 0; index < SAVED_PALETTE_LIMIT; index++) {
    palettes.push({
      id: `user-${index.toString(16).padStart(8, '0')}`,
      name: `Set ${index}`,
      colors: [`#${index.toString(16).padStart(6, '0')}`],
    });
  }
  assert.throws(
    () => addSavedPalette(palettes, 'Overflow', ['#ff00ff']),
    /limit reached/,
  );
  // Reusing an existing set still succeeds at the limit because it writes nothing.
  const existing = addSavedPalette(palettes, 'Overflow', [palettes[0].colors[0]]);
  assert.equal(existing.existing, true);
});

test('updating a saved palette keeps its id and rejects conflicts', () => {
  const first = addSavedPalette([], 'One', ['#ff0000']);
  const second = addSavedPalette(first.palettes, 'Two', ['#00ff00']);
  const updated = updateSavedPalette(second.palettes, first.palette.id, 'Renamed', [
    '#ff0000',
    '#0000ff',
  ]);
  assert.equal(updated.palette.id, first.palette.id);
  assert.equal(updated.palette.name, 'Renamed');
  assert.deepEqual(updated.palette.colors, ['#ff0000', '#0000ff']);
  assert.equal(findSavedPaletteById(updated.palettes, first.palette.id)?.name, 'Renamed');
  assert.throws(
    () => updateSavedPalette(updated.palettes, first.palette.id, 'Renamed', ['#00ff00']),
    /colors already exist/,
  );
  assert.throws(
    () => updateSavedPalette(updated.palettes, first.palette.id, 'Two', ['#ff0000']),
    /already exists/,
  );
  assert.throws(
    () => updateSavedPalette(updated.palettes, 'user-missing', 'Name', ['#ff0000']),
    /not found/,
  );
});

test('removing a saved palette changes the list and rejects unknown ids', () => {
  const first = addSavedPalette([], 'One', ['#ff0000']);
  const second = addSavedPalette(first.palettes, 'Two', ['#00ff00']);
  const next = removeSavedPalette(second.palettes, first.palette.id);
  assert.equal(next.length, 1);
  assert.equal(next[0].id, second.palette.id);
  assert.throws(() => removeSavedPalette(next, first.palette.id), /not found/);
});

test('library records round-trip and reject malformed storage', () => {
  const first = addSavedPalette([], 'One', ['#ff0000', '#00ff0080']);
  const record = { version: SAVED_PALETTE_VERSION, palettes: first.palettes };
  assert.deepEqual(validateSavedPaletteRecord(record), record);
  assert.deepEqual(parseSavedPaletteRecord(serializeSavedPaletteRecord(record)), record);
  assert.deepEqual(emptySavedPaletteRecord(), { version: SAVED_PALETTE_VERSION, palettes: [] });
  assert.throws(() => parseSavedPaletteRecord('{'), /data is invalid/);
  assert.throws(() => validateSavedPaletteRecord({ version: 2, palettes: [] }), /invalid/);
  assert.throws(
    () =>
      validateSavedPaletteRecord({
        version: 1,
        palettes: [{ id: 'not-user', name: 'Bad', colors: ['#ff0000'] }],
      }),
    /invalid/,
  );
  assert.throws(
    () =>
      validateSavedPaletteRecord({
        version: 1,
        palettes: [
          { id: 'user-a', name: 'Same', colors: ['#ff0000'] },
          { id: 'user-b', name: 'same', colors: ['#00ff00'] },
        ],
      }),
    /invalid/,
  );
  assert.throws(
    () =>
      validateSavedPaletteRecord({
        version: 1,
        palettes: [
          { id: 'user-a', name: 'One', colors: ['#ff0000'] },
          { id: 'user-b', name: 'Two', colors: ['#ff0000'] },
        ],
      }),
    /invalid/,
  );
});

/** @returns {Storage} */
function fakeStorage() {
  const values = new Map();
  return /** @type {any} */ ({
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => {
      values.set(key, String(value));
    },
    removeItem: (key) => {
      values.delete(key);
    },
  });
}

test('palette storage reads, writes, clears, and reports failures', () => {
  const storage = fakeStorage();
  assert.deepEqual(loadSavedPaletteRecord(storage), emptySavedPaletteRecord());
  const first = addSavedPalette([], 'One', ['#ff0000']);
  saveSavedPaletteRecord({ version: 1, palettes: first.palettes }, storage);
  assert.deepEqual(loadSavedPaletteRecord(storage).palettes, first.palettes);
  clearSavedPaletteRecord(storage);
  assert.equal(storage.getItem(SAVED_PALETTES_STORAGE_KEY), null);

  storage.setItem(SAVED_PALETTES_STORAGE_KEY, 'not json');
  assert.throws(() => loadSavedPaletteRecord(storage), /data is invalid/);

  const full = /** @type {any} */ ({
    getItem: () => null,
    setItem: () => {
      const error = new Error('full');
      error.name = 'QuotaExceededError';
      throw error;
    },
    removeItem: () => {},
  });
  assert.throws(
    () => saveSavedPaletteRecord({ version: 1, palettes: first.palettes }, full),
    /storage is full/,
  );

  const broken = /** @type {any} */ ({
    getItem: () => {
      throw new Error('blocked');
    },
    setItem: () => {},
    removeItem: () => {},
  });
  assert.throws(() => loadSavedPaletteRecord(broken), /storage is unavailable/);
});
