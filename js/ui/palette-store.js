// @ts-check
import { ERROR_CODES, appError, translatedError } from '../core/errors.js';
import {
  emptySavedPaletteRecord,
  parseSavedPaletteRecord,
  serializeSavedPaletteRecord,
  validateSavedPaletteRecord,
} from '../core/palettes/library.js';

export const SAVED_PALETTES_STORAGE_KEY = 'peiq.palettes';

/** @returns {Storage} */
function defaultStorage() {
  try {
    const storage = globalThis.localStorage;
    if (!storage) throw appError(ERROR_CODES.INTERNAL, 'missing localStorage');
    return storage;
  } catch {
    throw translatedError(
      ERROR_CODES.INTERNAL,
      'saved palette storage is unavailable',
      'error.savedStorageUnavailable',
    );
  }
}

/**
 * @param {unknown} error
 * @returns {boolean}
 */
function isQuotaError(error) {
  if (!error || typeof error !== 'object') return false;
  const value = /** @type {{ name?: unknown, code?: unknown }} */ (error);
  return (
    value.name === 'QuotaExceededError' ||
    value.name === 'NS_ERROR_DOM_QUOTA_REACHED' ||
    value.code === 22 ||
    value.code === 1014
  );
}

/**
 * Read the saved palette library. A missing key is an empty library; unreadable or
 * malformed data throws so the UI can report it instead of silently dropping records.
 *
 * @param {Storage} [storage]
 * @returns {import('../core/palettes/library.js').SavedPaletteRecord}
 */
export function loadSavedPaletteRecord(storage = defaultStorage()) {
  let text;
  try {
    text = storage.getItem(SAVED_PALETTES_STORAGE_KEY);
  } catch {
    throw translatedError(
      ERROR_CODES.INTERNAL,
      'saved palette storage is unavailable',
      'error.savedStorageUnavailable',
    );
  }
  if (text === null) return emptySavedPaletteRecord();
  return parseSavedPaletteRecord(text);
}

/**
 * @param {import('../core/palettes/library.js').SavedPaletteRecord} record
 * @param {Storage} [storage]
 */
export function saveSavedPaletteRecord(record, storage = defaultStorage()) {
  const normalized = validateSavedPaletteRecord(record);
  const text = serializeSavedPaletteRecord(normalized);
  try {
    storage.setItem(SAVED_PALETTES_STORAGE_KEY, text);
  } catch (error) {
    if (isQuotaError(error)) {
      throw translatedError(
        ERROR_CODES.INTERNAL,
        'saved palette storage is full',
        'error.savedStorageFull',
      );
    }
    throw translatedError(
      ERROR_CODES.INTERNAL,
      'saved palette storage is unavailable',
      'error.savedStorageUnavailable',
    );
  }
}

/**
 * @param {Storage} [storage]
 */
export function clearSavedPaletteRecord(storage = defaultStorage()) {
  try {
    storage.removeItem(SAVED_PALETTES_STORAGE_KEY);
  } catch {
    throw translatedError(
      ERROR_CODES.INTERNAL,
      'saved palette storage is unavailable',
      'error.savedStorageUnavailable',
    );
  }
}
