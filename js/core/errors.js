// @ts-check
/**
 * Shared error codes and structured payload helpers. Core and worker code throw
 * `AppError` values so the UI can localize by code/details instead of matching English
 * message strings (docs/spec/architecture.md §4.6).
 */
export const ERROR_CODES = Object.freeze({
  DECODE_FAILED: 'DECODE_FAILED',
  UNSUPPORTED_FORMAT: 'UNSUPPORTED_FORMAT',
  IMAGE_TOO_LARGE: 'IMAGE_TOO_LARGE',
  FILE_TOO_LARGE: 'FILE_TOO_LARGE',
  INVALID_PARAMS: 'INVALID_PARAMS',
  PALETTE_EMPTY: 'PALETTE_EMPTY',
  PALETTE_TOO_LARGE: 'PALETTE_TOO_LARGE',
  EXPORT_FAILED: 'EXPORT_FAILED',
  CANCELLED: 'CANCELLED',
  INTERNAL: 'INTERNAL',
});

/** @param {unknown} value */
export function isErrorCode(value) {
  return typeof value === 'string' && Object.prototype.hasOwnProperty.call(ERROR_CODES, value);
}

export class AppError extends Error {
  /**
   * @param {string} code
   * @param {string} message
   * @param {Record<string, unknown>} [details]
   */
  constructor(code, message, details = {}) {
    super(message);
    this.name = 'AppError';
    this.code = isErrorCode(code) ? code : ERROR_CODES.INTERNAL;
    this.details = details && typeof details === 'object' ? details : {};
  }
}

/**
 * @param {string} code
 * @param {string} message
 * @param {Record<string, unknown>} [details]
 */
export function appError(code, message, details = {}) {
  return new AppError(code, message, details);
}

/**
 * Build an error with a localized message key and parameters.
 * @param {string} code
 * @param {string} message
 * @param {string} key
 * @param {Record<string, unknown>} [params]
 */
export function translatedError(code, message, key, params = {}) {
  return new AppError(code, message, { key, params });
}

/**
 * Serialize any thrown value into the worker error message payload.
 * @param {unknown} error
 * @param {string} [fallbackCode]
 * @returns {{ code: string, message: string, details?: Record<string, unknown> }}
 */
export function errorPayload(error, fallbackCode = ERROR_CODES.INTERNAL) {
  if (error && typeof error === 'object') {
    const candidate = /** @type {{ code?: unknown, message?: unknown, details?: unknown }} */ (
      error
    );
    const code = isErrorCode(candidate.code)
      ? /** @type {string} */ (candidate.code)
      : isErrorCode(fallbackCode)
        ? fallbackCode
        : ERROR_CODES.INTERNAL;
    const message =
      typeof candidate.message === 'string' && candidate.message
        ? candidate.message
        : String(error);
    const details =
      candidate.details && typeof candidate.details === 'object' && !Array.isArray(candidate.details)
        ? /** @type {Record<string, unknown>} */ (candidate.details)
        : undefined;
    return details ? { code, message, details } : { code, message };
  }
  return { code: isErrorCode(fallbackCode) ? fallbackCode : ERROR_CODES.INTERNAL, message: String(error) };
}
