// @ts-check
import { MESSAGES } from '../content/messages.js';
import { ERROR_CODES } from '../core/errors.js';
import {
  DEFAULT_LOCALE,
  formatMessage,
  formatNumber,
  formatPlural,
  nextLocaleMode,
  normalizeLocaleMode,
  resolveLocale,
} from '../core/i18n.js';

const STORAGE_KEY = 'peiq.locale';
const EVENT_NAME = 'peiqq:localechange';

/** @type {import('../core/i18n.js').LocaleMode} */
let mode = 'auto';
/** @type {import('../core/i18n.js').Locale} */
let locale = DEFAULT_LOCALE;
let initialized = false;

/**
 * @returns {import('../core/i18n.js').LocaleMode}
 */
function readMode() {
  try {
    return normalizeLocaleMode(window.localStorage.getItem(STORAGE_KEY));
  } catch {
    return 'auto';
  }
}

/**
 * @returns {readonly string[]}
 */
function browserLanguages() {
  if (Array.isArray(navigator.languages) && navigator.languages.length > 0) {
    return navigator.languages;
  }
  return navigator.language ? [navigator.language] : [];
}

/**
 * @param {string} key
 * @param {Record<string, unknown>} [params]
 * @returns {string}
 */
export function t(key, params = {}) {
  return formatMessage(MESSAGES, locale, key, params);
}

/**
 * @param {string} baseKey
 * @param {number} count
 * @param {Record<string, unknown>} [params]
 * @returns {string}
 */
export function tp(baseKey, count, params = {}) {
  return formatPlural(MESSAGES, locale, baseKey, count, params);
}

/**
 * @param {number} value
 * @param {number} [maximumFractionDigits]
 * @returns {string}
 */
export function formatN(value, maximumFractionDigits = 1) {
  return formatNumber(locale, value, maximumFractionDigits);
}

/**
 * @param {string} baseKey
 * @param {number} count
 * @returns {string}
 */
export function countLabel(baseKey, count) {
  return tp(baseKey, count, { count });
}

/**
 * Apply translations to annotations in the static HTML.
 * @param {ParentNode} [root]
 */
export function translateStatic(root = document) {
  for (const node of root.querySelectorAll('[data-i18n]')) {
    const key = node.getAttribute('data-i18n');
    if (key) node.textContent = t(key);
  }
  for (const node of root.querySelectorAll('[data-i18n-aria-label]')) {
    const key = node.getAttribute('data-i18n-aria-label');
    if (key) node.setAttribute('aria-label', t(key));
  }
  for (const node of root.querySelectorAll('[data-i18n-title]')) {
    const key = node.getAttribute('data-i18n-title');
    if (key) node.setAttribute('title', t(key));
  }
  for (const node of root.querySelectorAll('[data-i18n-content]')) {
    const key = node.getAttribute('data-i18n-content');
    if (key) node.setAttribute('content', t(key));
  }
  for (const node of root.querySelectorAll('[data-i18n-placeholder]')) {
    const key = node.getAttribute('data-i18n-placeholder');
    if (key) node.setAttribute('placeholder', t(key));
  }
  for (const node of root.querySelectorAll('[data-i18n-tooltip]')) {
    const key = node.getAttribute('data-i18n-tooltip');
    if (!key) continue;
    const text = t(key);
    node.setAttribute('data-tooltip', text);
    if (!node.hasAttribute('data-i18n-aria-label')) {
      node.setAttribute('aria-label', text);
    }
  }
}

/**
 * @param {import('../core/i18n.js').LocaleMode} next
 * @param {{ persist?: boolean, announce?: boolean }} [options]
 */
export function setLocaleMode(next, options = {}) {
  const { persist = true, announce = true } = options;
  mode = normalizeLocaleMode(next);
  locale = resolveLocale(mode, browserLanguages());
  const root = document.documentElement;
  root.lang = locale;
  root.setAttribute('data-locale', locale);
  root.setAttribute('data-locale-mode', mode);

  if (persist) {
    try {
      window.localStorage.setItem(STORAGE_KEY, mode);
    } catch {
      // The selected language still applies for this page.
    }
  }

  translateStatic(document);
  updateLocaleToggle();

  if (announce) {
    const live = document.getElementById('live-region');
    if (live) {
      live.textContent = t('locale.announce', {
        language: t(`locale.language.${locale}`),
      });
    }
  }

  window.dispatchEvent(new CustomEvent(EVENT_NAME, { detail: { locale, mode } }));
}

function updateLocaleToggle() {
  const button = /** @type {HTMLButtonElement|null} */ (
    document.getElementById('locale-toggle')
  );
  if (!button) return;
  const language = t(`locale.language.${locale}`);
  button.dataset.mode = mode;
  button.textContent = t(`locale.short.${mode}`);
  button.setAttribute('aria-label', t(`locale.label.${mode}`, { language }));
  button.setAttribute('title', t(`locale.label.${mode}`, { language }));
}

export function cycleLocale() {
  setLocaleMode(nextLocaleMode(mode));
}

/**
 * Resolve the stored preference and auto-detected language before the first render.
 */
export function initI18n() {
  if (initialized) return;
  initialized = true;
  mode = readMode();
  locale = resolveLocale(mode, browserLanguages());

  const button = /** @type {HTMLButtonElement|null} */ (
    document.getElementById('locale-toggle')
  );
  button?.addEventListener('click', cycleLocale);

  window.addEventListener('languagechange', () => {
    if (mode === 'auto') setLocaleMode('auto', { persist: false });
  });

  setLocaleMode(mode, { persist: false, announce: false });
}

const CODE_ERROR_KEYS = {
  [ERROR_CODES.DECODE_FAILED]: 'error.code.DECODE_FAILED',
  [ERROR_CODES.UNSUPPORTED_FORMAT]: 'error.code.UNSUPPORTED_FORMAT',
  [ERROR_CODES.IMAGE_TOO_LARGE]: 'error.code.IMAGE_TOO_LARGE',
  [ERROR_CODES.FILE_TOO_LARGE]: 'error.code.FILE_TOO_LARGE',
  [ERROR_CODES.INVALID_PARAMS]: 'error.code.INVALID_PARAMS',
  [ERROR_CODES.PALETTE_EMPTY]: 'error.code.PALETTE_EMPTY',
  [ERROR_CODES.PALETTE_TOO_LARGE]: 'error.code.PALETTE_TOO_LARGE',
  [ERROR_CODES.EXPORT_FAILED]: 'error.code.EXPORT_FAILED',
  [ERROR_CODES.CANCELLED]: 'error.code.CANCELLED',
  [ERROR_CODES.INTERNAL]: 'error.code.INTERNAL',
};

/**
 * Map structured core and import errors to localized text by code/details. Unknown
 * errors keep their original message so diagnostics are not lost.
 * @param {unknown} error
 * @returns {string}
 */
export function localizeError(error) {
  /** @type {{ code?: unknown, message?: unknown, details?: unknown }} */
  const candidate =
    error && typeof error === 'object'
      ? /** @type {{ code?: unknown, message?: unknown, details?: unknown }} */ (error)
      : { message: error };
  const message =
    typeof candidate.message === 'string'
      ? candidate.message.trim()
      : candidate.message === undefined || candidate.message === null
        ? ''
        : String(candidate.message).trim();
  const details =
    candidate.details && typeof candidate.details === 'object'
      ? /** @type {{ key?: unknown, params?: unknown }} */ (candidate.details)
      : null;
  if (details && typeof details.key === 'string') {
    const params =
      details.params && typeof details.params === 'object'
        ? /** @type {Record<string, unknown>} */ (details.params)
        : {};
    return t(details.key, params);
  }
  if (typeof candidate.code === 'string' && candidate.code in CODE_ERROR_KEYS) {
    return t(CODE_ERROR_KEYS[candidate.code]);
  }
  if (!message) return t('error.unknown');
  return message;
}

/**
 * Localize validation summaries produced by the core pipeline and palette export.
 * Unknown details stay in their original form.
 * @param {string|undefined|null} detail
 * @returns {string}
 */
export function localizeDetail(detail) {
  const text = typeof detail === 'string' ? detail : '';
  if (!text) return t('status.unknownValidationError');
  if (text === 'decoded image is empty') return t('validation.emptyDecoded');
  if (text === 'indexed PNG dimensions do not match') {
    return t('validation.indexedDimensions');
  }

  let match = /^(\d+) colors · (\d+)×(\d+) · exact$/.exec(text);
  if (match) {
    return `${tp('count.colors', Number(match[1]))} · ${match[2]}×${match[3]} · ${t(
      'validation.exact',
    )}`;
  }

  match = /^(\d+) colors · (\d+)-bit indexed · exact$/.exec(text);
  if (match) {
    return `${tp('count.colors', Number(match[1]))} · ${t('validation.indexed', {
      bits: match[2],
    })} · ${t('validation.exact')}`;
  }

  match = /^(\d+)×(\d+) · palette compliant$/.exec(text);
  if (match) {
    return `${match[1]}×${match[2]} · ${t('validation.paletteCompliant')}`;
  }

  match = /^pixel (\d+) does not match palette$/.exec(text);
  if (match) return t('validation.pixelNotMatchPalette', { index: match[1] });

  match = /^pixel (\d+) is outside the palette$/.exec(text);
  if (match) return t('validation.pixelOutsidePalette', { index: match[1] });

  match = /^pixel (\d+) alpha does not match the index map$/.exec(text);
  if (match) return t('validation.pixelAlphaMismatch', { index: match[1] });

  match = /^pixel (\d+) does not match the index map$/.exec(text);
  if (match) return t('validation.pixelIndexMismatch', { index: match[1] });

  match = /^pixel (\d+) does not match the reduced output$/.exec(text);
  if (match) return t('validation.pixelReducedMismatch', { index: match[1] });

  match = /^decoded (\d+)×(\d+), expected (\d+)×(\d+)$/.exec(text);
  if (match) {
    return t('validation.decodedSize', {
      width: match[1],
      height: match[2],
      expectedWidth: match[3],
      expectedHeight: match[4],
    });
  }

  match = /^(\d+) colors · \.([a-z0-9]+) · RGB exact(; alpha not stored by GPL)?$/.exec(
    text,
  );
  if (match) {
    const colors = tp('count.colors', Number(match[1]));
    return (
      t('validation.paletteColorsRoundTrip', {
        countLabel: colors,
        format: match[2],
      }) + (match[3] ? t('validation.paletteAlphaNote') : '')
    );
  }

  match = /^read (\d+) colors, expected (\d+)$/.exec(text);
  if (match) {
    return t('validation.paletteCountMismatch', {
      read: match[1],
      expected: match[2],
    });
  }

  match = /^color (\d+) does not round-trip$/.exec(text);
  if (match) return t('validation.paletteColorMismatch', { index: match[1] });

  return text;
}


