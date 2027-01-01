// @ts-check
import { formatHex, parseHex } from './core/color.js';
import { cloneHistory, clonePalette } from './core/session-state.js';
import {
  createPalette,
  isDirectionalSort,
  sortDirection,
  sortFamily,
  sortOrderFor,
  sortPalette,
} from './core/palette.js';
import { pickedMarkersFromArray } from './core/picked-markers.js';
import { previewSize } from './core/preview-size.js';
import { resizeImageAsync, resizeTarget } from './core/resize.js';
import { URL_DEFAULTS } from './core/url-state.js';
import { APP_VERSION } from './core/version.js';
import { BUILTIN_PALETTES } from './core/palettes/builtin.js';
import { parsePaletteFile } from './core/palettes/import.js';
import {
  SAVED_PALETTE_VERSION,
  addSavedPalette,
  findSavedPaletteByColors,
  findSavedPaletteById,
  removeSavedPalette,
  samePaletteColors,
  savedPaletteColors,
  storedColor,
  storedColorsFromPalette,
  updateSavedPalette,
} from './core/palettes/library.js';
import { debounce } from './ui/dom.js';
import { createExportController } from './ui/export-controller.js';
import { createQualityPanel } from './ui/quality-panel.js';
import { createCanvasView } from './ui/canvas-view.js';
import { createPalettePicker } from './ui/palette-picker.js';
import { createStageView } from './ui/stage-view.js';
import { acceptedColorCount, initControls } from './ui/controls.js';
import { initDropzone } from './ui/dropzone.js';
import {
  clearDownloadLinks,
  refreshDownloadLinks,
  setExportEnabled,
} from './ui/export-view.js';
import {
  countLabel,
  formatN,
  initI18n,
  localizeDetail,
  localizeError,
  t,
} from './ui/i18n.js';
import { initLearn } from './ui/learn-view.js';
import { createPaletteEditor } from './ui/palette-editor.js';
import { createPalettePreview } from './ui/palette-preview.js';
import { initRail } from './ui/rail.js';
import { createSessionUrl } from './ui/session-url.js';
import { initShortcuts } from './ui/shortcuts.js';
import { refreshStatus, setStatus, setStatusMessage, toast, toastKey, getLastStatus } from './ui/status.js';
import { initTheme } from './ui/theme.js';
import { initTooltips } from './ui/tooltips.js';
import { clearSession } from './ui/session-store.js';
import { MAX_FILE_BYTES, MAX_PALETTE_COLORS, MAX_PIXELS } from './core/limits.js';
import { ERROR_CODES, translatedError } from './core/errors.js';
import {
  clearSavedPaletteRecord,
  loadSavedPaletteRecord,
  saveSavedPaletteRecord,
} from './ui/palette-store.js';

function yieldToMain() {
  if (typeof globalThis.scheduler?.yield === 'function') return globalThis.scheduler.yield();
  return new Promise((resolve) => setTimeout(resolve, 0));
}

const versionLabel = document.getElementById('app-version');
if (versionLabel) versionLabel.textContent = `· v${APP_VERSION}`;

const hero = document.getElementById('hero');
const workspace = document.getElementById('workspace');
const frame = /** @type {HTMLElement} */ (document.getElementById('canvas-frame'));
const canvas = /** @type {HTMLCanvasElement} */ (document.getElementById('view-canvas'));
const divider = /** @type {HTMLElement} */ (document.getElementById('divider'));
const sortSelect = /** @type {HTMLSelectElement|null} */ (document.getElementById('palette-sort'));
const sortDirectionButton = /** @type {HTMLButtonElement|null} */ (
  document.getElementById('palette-sort-direction')
);
const modeExtract = /** @type {HTMLButtonElement|null} */ (document.getElementById('mode-extract'));
const modeMap = /** @type {HTMLButtonElement|null} */ (document.getElementById('mode-map'));
const extractControls = document.getElementById('extract-controls');
const mapControls = document.getElementById('map-controls');
const paletteSelect = /** @type {HTMLSelectElement|null} */ (document.getElementById('palette-select'));
const paletteInput = /** @type {HTMLInputElement|null} */ (document.getElementById('palette-input'));
const importPalette = document.getElementById('import-palette');
const paletteChoose = /** @type {HTMLButtonElement|null} */ (
  document.getElementById('palette-choose')
);
const paletteCurrentSwatches = document.getElementById('palette-current-swatches');
const paletteCurrentName = document.getElementById('palette-current-name');
const paletteCurrentCount = document.getElementById('palette-current-count');
const paletteSave = /** @type {HTMLButtonElement|null} */ (document.getElementById('palette-save'));
const transparentIndex = /** @type {HTMLSelectElement|null} */ (document.getElementById('transparent-index'));
const alphaThreshold = /** @type {HTMLInputElement|null} */ (document.getElementById('alpha-threshold'));
const alphaThresholdValue = document.getElementById('alpha-threshold-value');
const resizeEnabled = /** @type {HTMLInputElement|null} */ (document.getElementById('resize-enabled'));
const resizeFields = document.getElementById('resize-fields');
const resizeWidth = /** @type {HTMLInputElement|null} */ (document.getElementById('resize-width'));
const resizeHeight = /** @type {HTMLInputElement|null} */ (document.getElementById('resize-height'));
const resizeKernel = /** @type {HTMLSelectElement|null} */ (document.getElementById('resize-kernel'));
const resizePaletteSource = /** @type {HTMLSelectElement|null} */ (
  document.getElementById('resize-palette-source')
);
const resizeMaxHint = document.getElementById('resize-max-hint');
const resizePaletteHint = document.getElementById('resize-palette-hint');
const railPreviewHint = document.getElementById('rail-preview-hint');
const ditherMethod = /** @type {HTMLSelectElement|null} */ (document.getElementById('dither-method'));
const ditherStrength = /** @type {HTMLInputElement|null} */ (document.getElementById('dither-strength'));
const ditherStrengthValue = document.getElementById('dither-strength-value');
const ditherSerpentine = /** @type {HTMLInputElement|null} */ (document.getElementById('dither-serpentine'));
const edgeStop = /** @type {HTMLInputElement|null} */ (document.getElementById('edge-stop'));
const edgeStopValue = document.getElementById('edge-stop-value');
const canvasEmpty = document.getElementById('canvas-empty');
const toggleOriginal = /** @type {HTMLButtonElement} */ (document.getElementById('toggle-original'));
const header = document.getElementById('header');
const paletteSaveDialog = /** @type {HTMLDialogElement|null} */ (
  document.getElementById('palette-save-dialog')
);
const paletteSaveForm = /** @type {HTMLFormElement|null} */ (
  document.getElementById('palette-save-form')
);
const paletteSaveName = /** @type {HTMLInputElement|null} */ (
  document.getElementById('palette-save-name')
);
const paletteSaveHint = document.getElementById('palette-save-hint');
const paletteSaveError = document.getElementById('palette-save-error');
const paletteSaveCancel = document.getElementById('palette-save-cancel');
const paletteSaveNew = /** @type {HTMLButtonElement|null} */ (
  document.getElementById('palette-save-new')
);
const paletteSaveUpdate = /** @type {HTMLButtonElement|null} */ (
  document.getElementById('palette-save-update')
);
const palettePickerDialog = /** @type {HTMLDialogElement|null} */ (
  document.getElementById('palette-picker-dialog')
);
const palettePickerTabs = document.getElementById('palette-picker-tabs');
const paletteTabBuiltin = /** @type {HTMLButtonElement|null} */ (
  document.getElementById('palette-tab-builtin')
);
const paletteTabSaved = /** @type {HTMLButtonElement|null} */ (
  document.getElementById('palette-tab-saved')
);
const palettePanelBuiltin = document.getElementById('palette-panel-builtin');
const palettePanelSaved = document.getElementById('palette-panel-saved');
const palettePickerBuiltin = document.getElementById('palette-picker-builtin');
const palettePickerSaved = document.getElementById('palette-picker-saved');
const palettePickerEmpty = document.getElementById('palette-picker-empty');
const palettePickerClear = /** @type {HTMLButtonElement|null} */ (
  document.getElementById('palette-picker-clear')
);
const palettePickerSave = /** @type {HTMLButtonElement|null} */ (
  document.getElementById('palette-picker-save')
);
const palettePickerLoad = document.getElementById('palette-picker-load');
const paletteDeleteDialog = /** @type {HTMLDialogElement|null} */ (
  document.getElementById('palette-delete-dialog')
);
const paletteDeleteTitle = document.getElementById('palette-delete-title');
const paletteDeleteText = document.getElementById('palette-delete-text');
const paletteDeleteConfirm = document.getElementById('palette-delete-confirm');
const settingsReset = /** @type {HTMLButtonElement|null} */ (
  document.getElementById('settings-reset')
);
const settingsResetDialog = /** @type {HTMLDialogElement|null} */ (
  document.getElementById('settings-reset-dialog')
);

initI18n();
const canvasView = createCanvasView({
  canvas,
  frame,
  divider,
  onRender: () => palettePicker?.renderMarkers(),
});
const theme = initTheme();
const rail = initRail();
const learn = initLearn();
createStageView({
  root: document.documentElement,
  maximize: /** @type {HTMLButtonElement|null} */ (
    document.getElementById('canvas-maximize')
  ),
  hide: /** @type {HTMLButtonElement|null} */ (document.getElementById('canvas-hide')),
  exit: /** @type {HTMLButtonElement|null} */ (document.getElementById('canvas-exit')),
});

const app = {
  name: 'image',
  width: 0,
  height: 0,
  /** @type {ImageData|null} */
  preview: null,
  /** @type {ImageData|null} */
  sourcePreview: null,
  /** @type {{ data: Uint8ClampedArray, width:number, height:number }|null} */
  reduced: null,
  /** @type {ImageBitmap|null} */
  originalBitmap: null,
  /** @type {any[]} */
  palette: [],
  paletteEdited: false,
  hasResult: false,
  previewRequestId: 0,
  previewBusy: false,
  exportRequestId: 0,
  exportBusy: false,
  outputWidth: 0,
  outputHeight: 0,
  workingSignature: '',
};

const resizeState = {
  /** @type {'width'|'height'} */
  side: 'width',
  value: 0,
};
let workingPending = '';

const palettePreview = createPalettePreview({
  getPalette: () => app.palette,
  // The drawer sits below the full-screen overlay; close it instead of leaving an
  // invisible open panel behind the preview.
  onOpen: () => learn.close(),
});

let nextRequestId = 1;
let worker = createWorker();
let sortOrder = 'source';
/** @type {'asc'|'desc'} */
let sortDirectionState = 'asc';
/** @type {'extract'|'map'} */
let mode = 'extract';
/** @type {ReturnType<typeof createPalettePicker>|null} */
let palettePicker = null;
/** @type {ReturnType<typeof createSessionUrl>|null} */
let sessionUrl = null;
const paletteState = {
  editMode: false,
  /** @type {number|null} */
  selectedId: null,
  history: { past: [], future: [], limit: 50 },
  /** @type {{u:number,v:number}|null} */
  pendingPoint: null,
  statusName: '',
  statusCount: 0,
  /** @type {{ kind:'imported'|'restored', name:string, count:number }|null} */
  customOption: null,
  /** @type {number|null} */
  pendingTransparentIndex: null,
  pendingTransparentRemap: false,
  /** @type {number|null} */
  transparentId: null,
};
const pickState = {
  active: false,
  /** @type {number|null} */
  pointerId: null,
  /** @type {Map<number, {u:number,v:number}>} */
  markers: new Map(),
  /** @type {{ id:number, before: any, moved:boolean }|null} */
  drag: null,
};
/** Settings and palette as they were before the current settings gesture. */
let settingsBaseline = null;
let settingsPushed = false;
/** @type {File|Blob|null} */
let lastFile = null;
let loadRequestId = 0;
const sessionState = {
  applyingUrlState: false,
  restoringSession: false,
  persistence: true,
  saveWarned: false,
  statusKey: '',
};
/** @type {{ r:number,g:number,b:number,a:number }[]} */
let fixedColors = [];
let fixedName = '';
/** @type {{ r:number,g:number,b:number,a:number }[]} */
let importedColors = [];
let importedName = '';
/** @type {import('./core/palettes/library.js').SavedPalette[]} */
let savedPalettes = [];
/** @type {{ kind:'clear' } | { kind:'remove', id:string, name:string } | null} */
let pendingPaletteDelete = null;
/** @type {'builtin'|'saved'} */
let palettePickerTab = 'builtin';

/**
 * The select shows one row per family; the adjacent button flips its direction.
 * `sortOrder` stays a full key so URLs, sessions, and export order keep working.
 * @param {boolean} [hasPalette]
 */
function renderSortControls(hasPalette = app.palette.length > 0) {
  const family = sortFamily(sortOrder);
  const direction = sortDirection(sortOrder);
  if (sortSelect) {
    sortSelect.value = family;
    sortSelect.disabled = !hasPalette;
  }
  if (!sortDirectionButton) return;
  const directional = isDirectionalSort(family);
  sortDirectionButton.disabled = !hasPalette || !directional;
  sortDirectionButton.dataset.direction = direction ?? 'asc';
  const labelKey = directional
    ? direction === 'desc'
      ? 'palette.sort.directionDesc'
      : 'palette.sort.directionAsc'
    : 'palette.sort.directionFixed';
  const label = t(labelKey);
  sortDirectionButton.setAttribute('aria-label', label);
  sortDirectionButton.setAttribute('title', label);
}

/** @param {string} order */
function setSortOrder(order) {
  const family = sortFamily(order || 'source');
  const normalized = sortOrderFor(
    family,
    sortDirection(order) ?? sortDirectionState,
  );
  sortOrder = normalized;
  const direction = sortDirection(normalized);
  if (direction) sortDirectionState = direction;
  renderSortControls();
}

const paletteEditor = createPaletteEditor({
  app,
  state: paletteState,
  pickState,
  getSortOrder: () => sortOrder,
  setSortOrder,
  renderSortControls,
  refreshPalettePreview: () => palettePreview.refresh(),
  getLastFile: () => lastFile,
  getSettings: () => readSettings(),
  applySettings: (settings) => applySettingsSnapshot(settings),
  onPaletteEdited: () => {
    settingsBaseline = null;
    if (mode === 'map') {
      fixedColors = app.palette.map((entry) => ({ ...entry.color }));
      updateCurrentPaletteDisplay();
    }
    updateResizeUi();
  },
  requestPreview: () => processPreview(),
  scheduleSessionSave: () => scheduleSessionSave(),
  syncUrlState: () => sessionUrl?.syncUrlState(),
  clearDownloadLinks,
  renderPickedMarkers: () => palettePicker?.renderMarkers(),
  stopPickMode: () => palettePicker?.stop(),
  startPickMode: () => palettePicker?.start(),
  cancelMarkerDrag: () => palettePicker?.cancelDrag(),
});

palettePicker = createPalettePicker({
  app,
  state: paletteState,
  pickState,
  canvasView,
  paletteEditor,
  host: document.getElementById('picked-markers'),
  requestPreview: () => processPreview(),
  scheduleProcess: () => scheduleProcess(),
});

sessionUrl = createSessionUrl({
  app,
  session: sessionState,
  paletteState,
  pickState,
  paletteEditor,
  getMode: () => mode,
  getSortOrder: () => sortOrder,
  setSortOrder,
  getLastFile: () => lastFile,
  setLastFile: (file) => {
    lastFile = file;
  },
  getLoadRequestId: () => loadRequestId,
  getFixedName: () => fixedName,
  getImportedName: () => importedName,
  getPaletteName: () => paletteEditor.getPaletteName(),
  getControlsParams: () => controls.getParams(),
  setControlsParams: (params) => controls.setParams(params),
  getResizeState: () => getResizeParams(),
  applyResizeState: (resize) => applyResizeState(resize),
  setMode: (next) => setMode(next),
  loadFile: (file, restore) => loadFile(file, restore),
  updateDitherLabels: () => updateDitherLabels(),
  updateDitherControls: () => updateDitherControls(),
  scheduleSessionSave: () => scheduleSessionSave(),
});

const qualityPanel = createQualityPanel({
  getWorker: () => worker,
  nextRequestId: () => nextRequestId++,
  getApp: () => app,
  getCanvasView: () => canvasView,
});

const exportController = createExportController({
  app,
  getWorker: () => worker,
  nextRequestId: () => nextRequestId++,
  getParams,
  getProcessParams,
  getColorSpace: () => controls.getParams().space,
  getSortOrder: () => sortOrder,
  decodeFullImage,
  refreshExportState: updateExportState,
  prepareForExport: () => {
    palettePicker?.cancelDrag();
    palettePicker?.stop();
    paletteEditor.updatePaletteEditor();
    updateExportState();
  },
});

function createWorker() {
  const instance = new Worker(new URL('./workers/pipeline.worker.js', import.meta.url), {
    type: 'module',
  });
  instance.addEventListener('message', onWorkerMessage);
  const fail = () => onWorkerFailure(instance);
  instance.addEventListener('error', fail);
  instance.addEventListener('messageerror', fail);
  return instance;
}

/** @param {Worker} failed */
function setPreviewBusy(busy) {
  app.previewBusy = busy;
  if (canvasEmpty) canvasEmpty.hidden = !busy;
  if (busy) frame.setAttribute('aria-busy', 'true');
  else frame.removeAttribute('aria-busy');
}

function onWorkerFailure(failed) {
  if (failed !== worker) return;
  const previous = worker;
  worker = createWorker();
  previous.terminate();
  toastKey('toast.workerFailed', {}, 'error');
  setStatusMessage('status.workerError');
  setPreviewBusy(false);
  exportController.finishExport();
  qualityPanel.reset({ disable: true });
  updateExportState();
}

function onWorkerMessage(event) {
  const message = /** @type {any} */ (event.data);
  if (!message) return;

  if (message.type === 'progress') {
    if (message.requestId === app.previewRequestId && !app.hasResult) {
      setStatusMessage(
        message.stage === 'extract' ? 'status.extractingPalette' : 'status.processing',
      );
    }
    if (message.requestId === app.exportRequestId && app.exportBusy) {
      const labels = {
        strip: 'status.progressStrip',
        index: 'status.progressIndex',
        encode: 'status.progressEncode',
      };
      if (labels[message.stage]) exportController.setExportProgress(labels[message.stage]);
    }
    return;
  }

  if (message.type === 'result') {
    if (message.requestId !== app.previewRequestId) return;
    setPreviewBusy(false);
    if (!app.paletteEdited) app.palette = message.palette;
    app.reduced = {
      data: new Uint8ClampedArray(message.preview.data),
      width: message.preview.width,
      height: message.preview.height,
    };
    app.hasResult = true;
    canvasView.setReduced(app.reduced);
    paletteEditor.renderCurrentPalette();
    updateExportState();
    // Map mode never extracts, so an "extract 0 ms" item would suggest otherwise.
    const statusItems = [
      ...sourceStatusItems(),
      { value: formatN(message.uniqueColors, 0), labelKey: 'status.unique' },
      { value: app.palette.length, labelKey: 'unit.colors', count: app.palette.length },
    ];
    if (mode === 'extract') {
      statusItems.push({
        valueKey: 'status.ms',
        params: { value: formatN(message.timings.extractMs, 0) },
        labelKey: 'status.extract',
      });
    }
    statusItems.push({
      valueKey: 'status.ms',
      params: { value: formatN(message.timings.mapMs, 0) },
      labelKey: 'status.map',
    });
    setStatus(statusItems);
    if (app.palette.length === 0) {
      // An indexed PNG needs at least one PLTE entry, so a fully transparent image has
      // nothing to export. Say why instead of leaving the disabled buttons unexplained.
      toastKey('toast.fullyTransparent', {}, 'error');
      setStatus([
        { valueKey: 'status.warning', labelKey: 'status.fullyTransparent' },
        ...sourceStatusItems(),
      ]);
    }
    if (paletteState.pendingTransparentRemap) {
      paletteState.pendingTransparentRemap = false;
      processPreview();
      return;
    }
    if (sessionState.restoringSession) {
      sessionState.restoringSession = false;
      scheduleSessionSave();
    }
    // Settings, palette, and mode changes all arrive as a new preview. Re-measure now
    // so an enabled error map keeps describing the current result instead of vanishing.
    qualityPanel.autoMeasure();
    return;
  }

  if (message.type === 'exported') {
    exportController.handleExported(message);
    return;
  }

  if (message.type === 'quality') {
    qualityPanel.handleMessage(message);
    return;
  }

  if (message.type === 'error') {
    if (
      message.requestId !== app.previewRequestId &&
      message.requestId !== app.exportRequestId &&
      !qualityPanel.matches(message.requestId)
    ) {
      return;
    }
    toast(
      localizeError({
        code: message.code,
        message: message.message || t('toast.processingFailed'),
        details: message.details,
      }),
      'error',
    );
    setStatusMessage('status.error');
    if (message.requestId === app.exportRequestId) {
      exportController.finishExport();
    } else if (qualityPanel.matches(message.requestId)) {
      qualityPanel.fail();
    } else {
      setPreviewBusy(false);
      if (sessionState.restoringSession) sessionState.restoringSession = false;
      updateExportState();
    }
  }
}

function updateExportState() {
  setExportEnabled(app.hasResult && app.palette.length > 0 && !app.exportBusy);
  updatePaletteSaveButton();
  paletteEditor.updatePaletteEditor();
  qualityPanel.updateAvailability();
}

function readDitherSettings() {
  return {
    method: ditherMethod?.value || 'none',
    strength: Number(ditherStrength?.value ?? 80) / 100,
    serpentine: ditherSerpentine?.checked ?? true,
    edgeStop: Number(edgeStop?.value ?? 50) / 100,
  };
}

/** Everything an undo step must restore besides the palette itself. */
function readSettings() {
  return {
    ...controls.getParams(),
    dither: readDitherSettings(),
    alphaThreshold: Number(alphaThreshold?.value ?? 128),
    resize: getResizeParams(),
  };
}

/** @param {any} next @param {any} previous */
function settingsEqual(next, previous) {
  if (!next || !previous) return false;
  const nextDither = next.dither ?? {};
  const previousDither = previous.dither ?? {};
  const nextResize = next.resize ?? {};
  const previousResize = previous.resize ?? {};
  return (
    next.method === previous.method &&
    next.colors === previous.colors &&
    next.space === previous.space &&
    next.alphaThreshold === previous.alphaThreshold &&
    nextDither.method === previousDither.method &&
    nextDither.strength === previousDither.strength &&
    nextDither.serpentine === previousDither.serpentine &&
    nextDither.edgeStop === previousDither.edgeStop &&
    Boolean(nextResize.enabled) === Boolean(previousResize.enabled) &&
    nextResize.side === previousResize.side &&
    Number(nextResize.value) === Number(previousResize.value) &&
    nextResize.kernel === previousResize.kernel &&
    nextResize.paletteSource === previousResize.paletteSource
  );
}

/**
 * @returns {{ enabled:boolean, side:'width'|'height', value:number, kernel:'area'|'nearest', paletteSource:'output'|'original' }}
 */
function getResizeParams() {
  return {
    enabled: Boolean(resizeEnabled?.checked),
    side: resizeState.side,
    value: resizeState.value,
    kernel: resizeKernel?.value === 'nearest' ? 'nearest' : 'area',
    paletteSource: resizePaletteSource?.value === 'original' ? 'original' : 'output',
  };
}

/**
 * @param {{ enabled?:boolean, side?:'width'|'height', value?:number, kernel?:'area'|'nearest', paletteSource?:'output'|'original' }} resize
 */
function applyResizeState(resize) {
  if (!resize || typeof resize !== 'object') return;
  if (resizeEnabled) resizeEnabled.checked = resize.enabled === true;
  resizeState.side = resize.side === 'height' ? 'height' : 'width';
  const value = Number(resize.value);
  resizeState.value = Number.isFinite(value) && value > 0 ? Math.round(value) : 0;
  if (resizeKernel) resizeKernel.value = resize.kernel === 'nearest' ? 'nearest' : 'area';
  if (resizePaletteSource) {
    resizePaletteSource.value = resize.paletteSource === 'original' ? 'original' : 'output';
  }
  updateResizeUi();
}

/**
 * Keep the two size fields derived from one anchor, show the current limit, and lock the
 * palette source while palette edits are in charge of the colors.
 */
function updateResizeUi() {
  const enabled = Boolean(resizeEnabled?.checked);
  const hasImage = app.width > 0 && app.height > 0;
  if (resizeFields) resizeFields.hidden = !enabled;
  if (resizeWidth) resizeWidth.disabled = !enabled || !hasImage;
  if (resizeHeight) resizeHeight.disabled = !enabled || !hasImage;
  if (resizeKernel) resizeKernel.disabled = !enabled;
  const locked = enabled && app.paletteEdited;
  if (resizePaletteSource) resizePaletteSource.disabled = !enabled || locked;
  if (resizePaletteHint) {
    resizePaletteHint.hidden = !locked;
    resizePaletteHint.textContent = locked ? t('resize.paletteLocked') : '';
  }

  let target = { width: app.width, height: app.height };
  if (hasImage) {
    const max = resizeState.side === 'height' ? app.height : app.width;
    if (resizeState.value > max) resizeState.value = max;
    target = resizeTarget(
      { width: app.width, height: app.height },
      resizeState.side,
      resizeState.value,
    );
  }
  if (resizeWidth) {
    resizeWidth.max = String(app.width || 1);
    resizeWidth.value = hasImage ? String(target.width) : '';
  }
  if (resizeHeight) {
    resizeHeight.max = String(app.height || 1);
    resizeHeight.value = hasImage ? String(target.height) : '';
  }
  if (resizeMaxHint) {
    resizeMaxHint.textContent =
      enabled && hasImage ? t('resize.maxHint', { width: app.width, height: app.height }) : '';
  }
  if (railPreviewHint) {
    railPreviewHint.textContent =
      enabled && hasImage
        ? t('rail.previewHintResized', { width: target.width, height: target.height })
        : t('rail.previewHint');
  }
}

function currentResizeSignature() {
  return [
    app.width,
    app.height,
    resizeEnabled?.checked ? 1 : 0,
    resizeState.side,
    resizeState.value,
    resizeKernel?.value === 'nearest' ? 'nearest' : 'area',
  ].join('|');
}

/**
 * Rebuild the working image from the preview-sized source. The full target size is kept
 * for export; only a target above the preview budget is scaled down for mapping and the
 * canvas, and the status line then names the preview size.
 *
 * @param {string} signature
 */
async function buildWorkingImage(signature) {
  if (!app.sourcePreview || !app.originalBitmap) {
    setPreviewBusy(false);
    return;
  }
  const enabled = Boolean(resizeEnabled?.checked);
  const fullTarget = enabled
    ? resizeTarget(
        { width: app.width, height: app.height },
        resizeState.side,
        resizeState.value,
      )
    : { width: app.width, height: app.height };
  let working = app.sourcePreview;
  if (enabled) {
    const preview = previewSize(fullTarget.width, fullTarget.height);
    working = await resizeImageAsync(
      app.sourcePreview,
      { width: preview.width, height: preview.height },
      resizeKernel?.value === 'nearest' ? 'nearest' : 'area',
      yieldToMain,
    );
  }
  if (currentResizeSignature() !== signature) return;

  app.preview = working;
  app.outputWidth = fullTarget.width;
  app.outputHeight = fullTarget.height;

  // Resize changes the working resolution, not the view: keep the user's zoom and pan
  // scaled to the new pixel grid. Loading a new file still fits from scratch.
  if (enabled) {
    canvasView.setOriginal(
      {
        width: working.width,
        height: working.height,
        data: working.data,
      },
      { preserveView: true },
    );
  } else {
    canvasView.setOriginal(
      {
        width: app.width,
        height: app.height,
        bitmap: app.originalBitmap,
      },
      { preserveView: true },
    );
  }

  app.workingSignature = signature;
  workingPending = '';
  updateResizeUi();
  renderOriginalLabels();
  processPreview();
}

/**
 * Restore controls from a history snapshot. Assigning values does not emit input
 * or change events, so no new history step is recorded.
 * @param {any} settings
 */
function applySettingsSnapshot(settings) {
  if (!settings || typeof settings !== 'object') return;
  settingsBaseline = null;
  settingsPushed = false;
  controls.setParams(settings);
  const dither = settings.dither ?? {};
  if (ditherMethod && typeof dither.method === 'string') ditherMethod.value = dither.method;
  if (ditherStrength && Number.isFinite(Number(dither.strength))) {
    ditherStrength.value = String(Math.round(Number(dither.strength) * 100));
  }
  if (ditherSerpentine && typeof dither.serpentine === 'boolean') {
    ditherSerpentine.checked = dither.serpentine;
  }
  if (edgeStop && Number.isFinite(Number(dither.edgeStop))) {
    edgeStop.value = String(Math.round(Number(dither.edgeStop) * 100));
  }
  if (alphaThreshold && Number.isFinite(Number(settings.alphaThreshold))) {
    alphaThreshold.value = String(Math.round(Number(settings.alphaThreshold)));
  }
  if (settings.resize) applyResizeState(settings.resize);
  updateDitherLabels();
  updateDitherControls();
  updateResizeUi();
}

/** The state just before a settings gesture, including the current palette edits. */
function captureSettingsBaseline() {
  if (!app.hasResult || app.exportBusy) return;
  settingsBaseline = paletteEditor.paletteSnapshot();
  settingsPushed = false;
}

function commitSettingsHistory() {
  if (!settingsBaseline || settingsPushed || !app.hasResult) return;
  const current = paletteEditor.paletteSnapshot();
  if (
    settingsEqual(settingsBaseline.settings, current.settings) &&
    settingsBaseline.transparentId === current.transparentId
  ) {
    return;
  }
  paletteEditor.pushPaletteHistory(settingsBaseline);
  settingsPushed = true;
}

function getParams() {
  const base = controls.getParams();
  return {
    mode,
    ...base,
    palette: mode === 'map' ? fixedColors : undefined,
    dither: readDitherSettings(),
    alphaThreshold: Number(alphaThreshold?.value ?? 128),
    transparentIndex: Number(transparentIndex?.value ?? -1),
    sortOrder,
    resize: getResizeParams(),
  };
}

function getProcessParams() {
  return {
    ...getParams(),
    ...(app.paletteEdited
      ? { paletteOverride: app.palette.map((entry) => ({ ...entry.color })) }
      : {}),
  };
}

function setMode(next, options = {}) {
  if (next !== 'extract' && next !== 'map') return;
  if (next === mode && !options.force) return;
  paletteEditor.resetPaletteEdits();
  settingsBaseline = null;
  settingsPushed = false;
  mode = next;
  modeExtract?.setAttribute('aria-selected', String(next === 'extract'));
  modeMap?.setAttribute('aria-selected', String(next === 'map'));
  if (extractControls) extractControls.hidden = next !== 'extract';
  if (mapControls) mapControls.hidden = next !== 'map';

  if (next === 'map') {
    // The select is the source of truth for the target palette, so a hash or a
    // restored session that lands in Map mode shows the palette it names, not the
    // built-in that happened to be selected at startup.
    if (!loadTargetPalette(paletteSelect?.value || 'pico-8') && fixedColors.length > 0) {
      app.palette = sortPalette(createPalette(fixedColors), sortOrder);
    }
  } else {
    app.palette = [];
  }
  paletteEditor.renderCurrentPalette();
  updateResizeUi();
  if (app.preview) processPreview();
  sessionUrl?.syncUrlState();
}

/**
 * @param {string} value
 * @returns {boolean}
 */
function loadTargetPalette(value) {
  paletteEditor.resetPaletteEdits();
  settingsBaseline = null;
  settingsPushed = false;
  /** @type {{ r:number,g:number,b:number,a:number }[]} */
  let colors = [];
  let name = '';

  if (value === 'imported') {
    colors = importedColors;
    name = importedName;
  } else if (value.startsWith('user-')) {
    const saved = findSavedPaletteById(savedPalettes, value);
    if (saved) {
      colors = savedPaletteColors(saved.colors);
      name = saved.name;
    }
  } else {
    const builtin =
      BUILTIN_PALETTES.find((palette) => palette.id === value) ?? BUILTIN_PALETTES[0];
    if (builtin) {
      colors = builtin.colors.map(parseHex);
      name = builtin.name;
    }
  }

  if (colors.length === 0) return false;
  fixedColors = colors;
  fixedName = name;
  paletteEditor.setPaletteStatus(name, colors.length);
  if (paletteSelect) paletteSelect.value = value;
  app.palette = sortPalette(createPalette(colors), sortOrder);
  paletteEditor.renderCurrentPalette();
  updateCurrentPaletteDisplay();
  return true;
}

/**
 * Rebuild the target palette selector from the built-ins and the saved library while
 * keeping a valid selection. The ephemeral imported/restored option is appended by the
 * palette editor when one exists.
 *
 * @param {string} [preferredValue]
 */
function renderPaletteOptions(preferredValue) {
  if (!paletteSelect) return;
  const current = preferredValue ?? paletteSelect.value;
  paletteSelect.replaceChildren();
  const builtinGroup = document.createElement('optgroup');
  builtinGroup.label = t('targetPalette.builtinGroup');
  for (const palette of BUILTIN_PALETTES) {
    const option = document.createElement('option');
    option.value = palette.id;
    option.textContent = `${palette.name} · ${palette.colors.length}`;
    builtinGroup.append(option);
  }
  paletteSelect.append(builtinGroup);
  if (savedPalettes.length > 0) {
    const savedGroup = document.createElement('optgroup');
    savedGroup.label = t('targetPalette.savedGroup');
    for (const palette of savedPalettes) {
      const option = document.createElement('option');
      option.value = palette.id;
      option.textContent = `${palette.name} · ${palette.colors.length}`;
      savedGroup.append(option);
    }
    paletteSelect.append(savedGroup);
  }
  paletteEditor.renderCustomPaletteOption();
  const hasCurrent = [...paletteSelect.options].some((option) => option.value === current);
  const fallback = BUILTIN_PALETTES[0]?.id ?? '';
  paletteSelect.value = hasCurrent ? current : fallback;
}

function populateBuiltinPalettes() {
  try {
    savedPalettes = loadSavedPaletteRecord().palettes;
  } catch (error) {
    savedPalettes = [];
    toastKey(
      'toast.paletteLibraryReadFailed',
      { detail: localizeError(error) },
      'error',
    );
  }
  renderPaletteOptions(BUILTIN_PALETTES[0]?.id ?? 'pico-8');
  const first = BUILTIN_PALETTES[0];
  if (first) {
    fixedColors = first.colors.map(parseHex);
    fixedName = first.name;
    if (paletteSelect) paletteSelect.value = first.id;
    paletteEditor.setPaletteStatus(first.name, first.colors.length);
  }
  updateCurrentPaletteDisplay();
}

function updatePaletteSaveButton() {
  if (paletteSave) {
    paletteSave.disabled = !app.hasResult || app.palette.length === 0 || app.exportBusy;
  }
  if (palettePickerSave) {
    palettePickerSave.disabled = !app.hasResult || app.palette.length === 0 || app.exportBusy;
  }
  if (settingsReset) settingsReset.disabled = !app.hasResult;
}

function openSettingsResetDialog() {
  if (!settingsResetDialog || settingsResetDialog.open || !app.hasResult) return;
  settingsResetDialog.returnValue = '';
  settingsResetDialog.showModal();
}

function resetSettingsToDefaults() {
  if (!app.hasResult) return;
  exportController.cancelExport();
  clearDownloadLinks();
  settingsBaseline = null;
  settingsPushed = false;
  applySettingsSnapshot({
    method: URL_DEFAULTS.method,
    colors: URL_DEFAULTS.colors,
    space: URL_DEFAULTS.space,
    dither: {
      method: URL_DEFAULTS.dither,
      strength: URL_DEFAULTS.strength / 100,
      serpentine: URL_DEFAULTS.serpentine,
      edgeStop: URL_DEFAULTS.edgeStop / 100,
    },
    alphaThreshold: URL_DEFAULTS.alphaThreshold,
    resize: {
      enabled: URL_DEFAULTS.resize,
      side: URL_DEFAULTS.resizeSide,
      value: URL_DEFAULTS.resizeValue,
      kernel: URL_DEFAULTS.resizeKernel,
      paletteSource: URL_DEFAULTS.resizePalette,
    },
  });
  if (transparentIndex) transparentIndex.value = String(URL_DEFAULTS.transparentIndex);
  paletteState.pendingTransparentIndex = null;
  paletteState.pendingTransparentRemap = false;
  paletteEditor.syncTransparentId();
  sortDirectionState = 'asc';
  setSortOrder(URL_DEFAULTS.sortOrder);
  paletteEditor.resetPaletteEdits();
  paletteState.customOption = null;
  importedColors = [];
  importedName = '';
  renderPaletteOptions(URL_DEFAULTS.palette);
  const initial =
    BUILTIN_PALETTES.find((palette) => palette.id === URL_DEFAULTS.palette) ??
    BUILTIN_PALETTES[0];
  if (initial) {
    fixedColors = initial.colors.map(parseHex);
    fixedName = initial.name;
    paletteEditor.setPaletteStatus(initial.name, initial.colors.length);
    updateCurrentPaletteDisplay();
  }
  setMode('extract', { force: true });
  updatePaletteSaveButton();
  updateDitherLabels();
  updateDitherControls();
  toastKey('toast.settingsReset', {}, 'success');
}

/** @param {import('./core/palettes/library.js').SavedPalette[]} next */
function persistSavedPalettes(next) {
  saveSavedPaletteRecord({ version: SAVED_PALETTE_VERSION, palettes: next });
  savedPalettes = next;
}

/** @returns {string[]} */
function currentStoredColors() {
  return storedColorsFromPalette(app.palette);
}

/** @returns {import('./core/palettes/library.js').SavedPalette|null} */
function currentSavedPalette() {
  // In Extract the working palette is the extracted one, not the Map target that
  // happens to remain selected in the hidden selector.
  if (mode !== 'map') return null;
  const value = paletteSelect?.value ?? '';
  if (!value.startsWith('user-')) return null;
  return findSavedPaletteById(savedPalettes, value);
}

/**
 * @param {import('./core/palettes/library.js').SavedPalette|null} selected
 * @param {import('./core/palettes/library.js').SavedPalette|null} duplicate
 * @returns {string}
 */
function defaultSavePaletteName(selected, duplicate) {
  if (selected) return selected.name;
  if (duplicate) return duplicate.name;
  if (mode === 'map' && fixedName) {
    return t('palette.defaultNameCopy', { name: fixedName }).slice(0, 60);
  }
  if (app.name && app.name !== 'image') {
    const stem = app.name.replace(/\.[^.]+$/, '') || app.name;
    return t('palette.defaultNameImage', { name: stem }).slice(0, 60);
  }
  return t('palette.defaultNameNew', { number: savedPalettes.length + 1 });
}

/** @param {string} message */
function showPaletteSaveError(message) {
  if (paletteSaveError) {
    paletteSaveError.textContent = message;
    paletteSaveError.hidden = false;
  }
  paletteSaveName?.focus();
}

function clearPaletteSaveError() {
  if (!paletteSaveError) return;
  paletteSaveError.textContent = '';
  paletteSaveError.hidden = true;
}

function closePaletteSaveDialog() {
  if (paletteSaveDialog?.open) paletteSaveDialog.close('close');
  clearPaletteSaveError();
}

function openPaletteSaveDialog() {
  if (!paletteSaveDialog || paletteSaveDialog.open) return;
  if (!app.hasResult || app.palette.length === 0) return;
  let colors;
  try {
    colors = currentStoredColors();
  } catch (error) {
    toast(localizeError(error), 'error');
    return;
  }
  const selected = currentSavedPalette();
  const duplicate = findSavedPaletteByColors(savedPalettes, colors);
  const dirty = Boolean(selected) && !samePaletteColors(colors, selected.colors);
  clearPaletteSaveError();
  if (paletteSaveName) {
    paletteSaveName.value = defaultSavePaletteName(selected, duplicate);
    paletteSaveName.disabled = false;
  }
  if (paletteSaveHint) {
    if (selected && !dirty) {
      paletteSaveHint.textContent = t('palette.saveHintAlready', { name: selected.name });
    } else if (selected && dirty) {
      paletteSaveHint.textContent = t('palette.saveHintDirty');
    } else if (duplicate) {
      paletteSaveHint.textContent = t('palette.saveHintAlready', { name: duplicate.name });
    } else {
      paletteSaveHint.textContent = t('palette.saveHintLocal');
    }
  }
  if (paletteSaveUpdate) {
    paletteSaveUpdate.hidden = !(selected && dirty);
    if (selected && dirty) {
      paletteSaveUpdate.textContent = t('palette.updateNamed', { name: selected.name });
    }
  }
  if (paletteSaveNew) {
    paletteSaveNew.disabled = Boolean(duplicate);
    paletteSaveNew.textContent = selected ? t('palette.saveNewAs') : t('palette.saveNew');
  }
  paletteSaveDialog.showModal();
  paletteSaveName?.focus();
  paletteSaveName?.select();
}

function saveNewPaletteFromDialog() {
  if (!paletteSaveDialog?.open || paletteSaveNew?.disabled) return;
  const name = paletteSaveName?.value ?? '';
  let result;
  try {
    const colors = currentStoredColors();
    result = addSavedPalette(savedPalettes, name, colors);
    if (result.changed) persistSavedPalettes(result.palettes);
  } catch (error) {
    showPaletteSaveError(localizeError(error));
    return;
  }
  const palette = result.palette;
  if (mode === 'map') {
    paletteState.customOption = null;
    renderPaletteOptions(palette.id);
    if (paletteSelect) paletteSelect.value = palette.id;
    fixedColors = app.palette.map((entry) => ({ ...entry.color }));
    fixedName = palette.name;
    paletteEditor.setPaletteStatus(palette.name, app.palette.length);
    updateCurrentPaletteDisplay();
  } else {
    renderPaletteOptions(paletteSelect?.value);
  }
  closePaletteSaveDialog();
  if (result.existing) {
    toastKey('toast.paletteAlreadySaved', { name: palette.name }, 'success');
  } else {
    toastKey(
      'toast.paletteSaved',
      {
        name: palette.name,
        countLabel: countLabel('count.colors', palette.colors.length),
      },
      'success',
    );
  }
  renderPalettePicker();
  sessionUrl?.syncUrlState();
}

function updateSavedPaletteFromDialog() {
  if (!paletteSaveDialog?.open) return;
  const selected = currentSavedPalette();
  if (!selected) return;
  const name = paletteSaveName?.value ?? '';
  let result;
  try {
    const colors = currentStoredColors();
    result = updateSavedPalette(savedPalettes, selected.id, name, colors);
    persistSavedPalettes(result.palettes);
  } catch (error) {
    showPaletteSaveError(localizeError(error));
    return;
  }
  const palette = result.palette;
  renderPaletteOptions(palette.id);
  if (paletteSelect) paletteSelect.value = palette.id;
  fixedColors = app.palette.map((entry) => ({ ...entry.color }));
  fixedName = palette.name;
  paletteEditor.setPaletteStatus(palette.name, app.palette.length);
  updateCurrentPaletteDisplay();
  closePaletteSaveDialog();
  toastKey(
    'toast.paletteUpdated',
    {
      name: palette.name,
      countLabel: countLabel('count.colors', palette.colors.length),
    },
    'success',
  );
  renderPalettePicker();
  sessionUrl?.syncUrlState();
}

/**
 * @param {HTMLElement} container
 * @param {{ r:number,g:number,b:number,a:number }[]} colors
 * @param {number} [limit]
 */
function appendPaletteSwatches(container, colors, limit = 8) {
  container.replaceChildren();
  const visible = colors.slice(0, limit);
  for (const color of visible) {
    const swatch = document.createElement('span');
    swatch.className = 'peiq-palette-swatch';
    swatch.style.setProperty('--swatch', formatHex(color));
    container.append(swatch);
  }
  if (colors.length > visible.length) {
    const more = document.createElement('span');
    more.className = 'peiq-palette-more';
    more.textContent = `+${colors.length - visible.length}`;
    container.append(more);
  }
}

function updateCurrentPaletteDisplay() {
  if (!paletteChoose) return;
  const colors = fixedColors.length > 0
    ? fixedColors
    : app.palette.map((entry) => ({ ...entry.color }));
  const name = fixedName || paletteEditor.getPaletteName() || t('palette.restoredSession');
  const countText = countLabel('count.colors', colors.length);
  if (paletteCurrentSwatches) appendPaletteSwatches(paletteCurrentSwatches, colors, 5);
  if (paletteCurrentName) paletteCurrentName.textContent = name;
  if (paletteCurrentCount) paletteCurrentCount.textContent = countText;
  paletteChoose.setAttribute('aria-label', t('targetPalette.chooseAria', {
    name,
    countLabel: countText,
  }));
}

/**
 * @param {string} value
 * @param {string} name
 * @param {{ r:number,g:number,b:number,a:number }[]} colors
 * @param {boolean} selected
 * @returns {HTMLButtonElement}
 */
function createPaletteOptionButton(value, name, colors, selected) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'peiq-palette-option';
  button.setAttribute('aria-pressed', String(selected));
  const head = document.createElement('span');
  head.className = 'peiq-palette-option__head';
  const nameNode = document.createElement('span');
  nameNode.className = 'peiq-palette-option__name';
  nameNode.textContent = name;
  const count = document.createElement('span');
  count.className = 'peiq-palette-option__count';
  count.textContent = countLabel('count.colors', colors.length);
  head.append(nameNode, count);
  const swatches = document.createElement('span');
  swatches.className = 'peiq-palette-swatches';
  swatches.setAttribute('aria-hidden', 'true');
  appendPaletteSwatches(swatches, colors, 32);
  button.append(head, swatches);
  button.addEventListener('click', () => chooseTargetPalette(value));
  return button;
}

/** @param {'builtin'|'saved'} tab */
function setPalettePickerTab(tab) {
  palettePickerTab = tab === 'saved' ? 'saved' : 'builtin';
  const savedActive = palettePickerTab === 'saved';
  paletteTabBuiltin?.setAttribute('aria-selected', String(!savedActive));
  paletteTabSaved?.setAttribute('aria-selected', String(savedActive));
  if (paletteTabBuiltin) paletteTabBuiltin.tabIndex = savedActive ? -1 : 0;
  if (paletteTabSaved) paletteTabSaved.tabIndex = savedActive ? 0 : -1;
  if (palettePanelBuiltin) palettePanelBuiltin.hidden = savedActive;
  if (palettePanelSaved) palettePanelSaved.hidden = !savedActive;
}

function renderPalettePicker() {
  const current = paletteSelect?.value ?? '';
  if (palettePickerBuiltin) {
    palettePickerBuiltin.replaceChildren();
    for (const palette of BUILTIN_PALETTES) {
      palettePickerBuiltin.append(
        createPaletteOptionButton(
          palette.id,
          palette.name,
          palette.colors.map(parseHex),
          current === palette.id,
        ),
      );
    }
  }
  if (palettePickerSaved) {
    palettePickerSaved.replaceChildren();
    for (const palette of savedPalettes) {
      const row = document.createElement('div');
      row.className = 'peiq-saved-row';
      const option = createPaletteOptionButton(
        palette.id,
        palette.name,
        savedPaletteColors(palette.colors),
        current === palette.id,
      );
      const remove = document.createElement('button');
      remove.type = 'button';
      remove.className = 'peiq-btn peiq-btn--small';
      remove.textContent = t('palette.remove');
      remove.setAttribute('aria-label', t('palette.removeSavedAria', { name: palette.name }));
      remove.addEventListener('click', () =>
        openPaletteDeleteDialog({ kind: 'remove', id: palette.id, name: palette.name }),
      );
      row.append(option, remove);
      palettePickerSaved.append(row);
    }
  }
  const hasSaved = savedPalettes.length > 0;
  if (palettePickerEmpty) palettePickerEmpty.hidden = hasSaved;
  if (palettePickerClear) palettePickerClear.disabled = !hasSaved;
  updatePaletteSaveButton();
}

function openPalettePicker() {
  if (!palettePickerDialog || palettePickerDialog.open) return;
  const current = paletteSelect?.value ?? '';
  palettePickerTab = current.startsWith('user-') ? 'saved' : 'builtin';
  setPalettePickerTab(palettePickerTab);
  renderPalettePicker();
  palettePickerDialog.showModal();
  (palettePickerTab === 'saved' ? paletteTabSaved : paletteTabBuiltin)?.focus();
}

/**
 * @param {string} value
 */
function applyTargetPaletteSelection(value) {
  if (!loadTargetPalette(value)) return;
  updateCurrentPaletteDisplay();
  if (mode === 'map' && app.preview) processPreview();
  sessionUrl?.syncUrlState();
}

/** @param {string} value */
function chooseTargetPalette(value) {
  if (palettePickerDialog?.open) palettePickerDialog.close('choose');
  applyTargetPaletteSelection(value);
}

/**
 * @param {{ kind:'clear' } | { kind:'remove', id:string, name:string }} target
 */
function openPaletteDeleteDialog(target) {
  if (!paletteDeleteDialog) return;
  pendingPaletteDelete = target;
  if (paletteDeleteDialog.open) return;
  if (target.kind === 'clear') {
    if (paletteDeleteTitle) paletteDeleteTitle.textContent = t('palette.clearAllTitle');
    if (paletteDeleteText) {
      paletteDeleteText.textContent = t('palette.clearAllText', {
        count: savedPalettes.length,
      });
    }
    if (paletteDeleteConfirm) paletteDeleteConfirm.textContent = t('palette.clearAllConfirm');
  } else {
    if (paletteDeleteTitle) paletteDeleteTitle.textContent = t('palette.removeSavedTitle');
    if (paletteDeleteText) {
      paletteDeleteText.textContent = t('palette.removeSavedText', { name: target.name });
    }
    if (paletteDeleteConfirm) paletteDeleteConfirm.textContent = t('palette.remove');
  }
  paletteDeleteDialog.returnValue = '';
  paletteDeleteDialog.showModal();
}

/** @param {string} [name] */
function makeCurrentEphemeralRestored(name) {
  const colors = app.palette.map((entry) => ({ ...entry.color }));
  const label = name || fixedName || t('palette.restoredSession');
  importedColors = colors;
  importedName = label;
  fixedColors = colors;
  fixedName = label;
  paletteEditor.setCustomPaletteOption('restored', label, colors.length);
  renderPaletteOptions('imported');
  if (paletteSelect) paletteSelect.value = 'imported';
  paletteEditor.setPaletteStatus(label, colors.length);
  updateCurrentPaletteDisplay();
}

function performPaletteDelete() {
  const target = pendingPaletteDelete;
  pendingPaletteDelete = null;
  if (!target) return;
  if (target.kind === 'clear') {
    if (savedPalettes.length === 0) return;
    const selectedWasSaved =
      mode === 'map' && Boolean(paletteSelect?.value.startsWith('user-'));
    const selectedName = selectedWasSaved
      ? currentSavedPalette()?.name ?? fixedName
      : '';
    try {
      clearSavedPaletteRecord();
    } catch (error) {
      toast(localizeError(error), 'error');
      return;
    }
    savedPalettes = [];
    if (selectedWasSaved) {
      makeCurrentEphemeralRestored(selectedName);
    } else {
      renderPaletteOptions(paletteSelect?.value);
    }
    toastKey('toast.savedPalettesCleared', {}, 'success');
    renderPalettePicker();
    sessionUrl?.syncUrlState();
    return;
  }
  const palette = findSavedPaletteById(savedPalettes, target.id);
  if (!palette) return;
  const next = removeSavedPalette(savedPalettes, target.id);
  try {
    persistSavedPalettes(next);
  } catch (error) {
    toast(localizeError(error), 'error');
    return;
  }
  const selectedWasSaved = mode === 'map' && paletteSelect?.value === target.id;
  if (selectedWasSaved) {
    makeCurrentEphemeralRestored(palette.name);
  } else {
    renderPaletteOptions(paletteSelect?.value);
  }
  toastKey('toast.paletteRemoved', { name: palette.name }, 'success');
  renderPalettePicker();
  sessionUrl?.syncUrlState();
}

/**
 * Restore the target palette selection from a session record. Saved palettes are local,
 * so a deleted record or an old imported session falls back to the session's colors as
 * an ephemeral restored option instead of dropping the palette.
 *
 * @param {any} restore
 */
function restorePaletteSelection(restore) {
  if (!paletteSelect || !restore?.paletteValue) return;
  paletteState.customOption = null;
  renderPaletteOptions(BUILTIN_PALETTES[0]?.id ?? 'pico-8');
  const requested = String(restore.paletteValue);
  const saved = requested.startsWith('user-')
    ? findSavedPaletteById(savedPalettes, requested)
    : null;
  const exists = [...paletteSelect.options].some((option) => option.value === requested);
  if (requested !== 'imported' && exists) {
    paletteSelect.value = requested;
    if (saved) {
      fixedName = saved.name;
    } else {
      const builtin = BUILTIN_PALETTES.find((palette) => palette.id === requested);
      if (builtin) fixedName = builtin.name;
    }
    updateCurrentPaletteDisplay();
    return;
  }
  const name = restore.paletteName || t('palette.restoredSession');
  importedColors = app.palette.map((entry) => ({ ...entry.color }));
  importedName = name;
  fixedName = name;
  paletteEditor.setCustomPaletteOption('restored', name, app.palette.length);
  renderPaletteOptions('imported');
  if (paletteSelect) paletteSelect.value = 'imported';
  updateCurrentPaletteDisplay();
}

async function processPreview() {
  if (!app.sourcePreview || !app.preview) return;
  setPreviewBusy(true);
  const signature = currentResizeSignature();
  if (signature !== app.workingSignature) {
    if (workingPending === signature) return;
    workingPending = signature;
    try {
      await buildWorkingImage(signature);
    } catch (error) {
      setPreviewBusy(false);
      toast(localizeError(error), 'error');
      setStatusMessage('toast.processingFailed');
    } finally {
      if (workingPending === signature) workingPending = '';
    }
    return;
  }

  qualityPanel.reset({ disable: true });
  if (mode === 'map' && fixedColors.length === 0) {
    if (!loadTargetPalette(paletteSelect?.value || 'pico-8')) {
      setPreviewBusy(false);
      return;
    }
  }
  exportController.cancelExport();
  clearDownloadLinks();
  if (app.previewRequestId) {
    worker.postMessage({ type: 'cancel', requestId: app.previewRequestId });
  }

  const id = nextRequestId++;
  app.previewRequestId = id;
  const copy = new Uint8ClampedArray(app.preview.data);
  const useOriginalPalette =
    Boolean(resizeEnabled?.checked) &&
    resizePaletteSource?.value === 'original' &&
    !app.paletteEdited &&
    Boolean(app.sourcePreview);
  const paletteCopy = useOriginalPalette && app.sourcePreview
    ? new Uint8ClampedArray(app.sourcePreview.data)
    : null;
  /** @type {ArrayBuffer[]} */
  const transfer = [copy.buffer];
  if (paletteCopy) transfer.push(paletteCopy.buffer);

  worker.postMessage(
    {
      type: 'process',
      requestId: id,
      image: {
        data: copy.buffer,
        width: app.preview.width,
        height: app.preview.height,
      },
      ...(paletteCopy && app.sourcePreview
        ? {
            paletteImage: {
              data: paletteCopy.buffer,
              width: app.sourcePreview.width,
              height: app.sourcePreview.height,
            },
          }
        : {}),
      // The main thread already produced the working image; the worker must not resize
      // it a second time.
      params: { ...getProcessParams(), resize: { enabled: false } },
    },
    transfer,
  );

  if (!app.hasResult) {
    setExportEnabled(false);
    setStatusMessage('status.processingPreview');
  }
}

/**
 * @param {File} file
 * @param {any} [restore]
 */
async function loadFile(file, restore = null) {
  const requestId = ++loadRequestId;
  try {
    if (!restore) sessionState.persistence = true;
    exportController.cancelExport();
    setStatusMessage('status.decoding');
    const bitmap = await decodeBitmap(file);
    // A newer load, including a user drop while the saved session is still decoding,
    // owns the UI. Never let a stale restore overwrite it.
    if (requestId !== loadRequestId) {
      bitmap.close?.();
      return;
    }
    const width = bitmap.width;
    const height = bitmap.height;
    let preview;

    try {
      if (width < 1 || height < 1) {
        throw translatedError(
          ERROR_CODES.DECODE_FAILED,
          t('error.invalidDimensions'),
          'error.invalidDimensions',
        );
      }
      if (width * height > MAX_PIXELS) {
        const mp = formatN((width * height) / 1_000_000);
        throw translatedError(
          ERROR_CODES.IMAGE_TOO_LARGE,
          t('error.imageTooLarge', { width, height, mp }),
          'error.imageTooLarge',
          { width, height, mp },
        );
      }

      const target = previewSize(width, height);
      // A full-resolution preview copies the source pixels exactly; a downscaled one is
      // smoothed so the mapping does not alias.
      preview = drawToImageData(bitmap, target.width, target.height, target.scaled);
    } catch (error) {
      bitmap.close?.();
      throw error;
    }
    // The original half of the canvas draws this decode at full resolution, so it stays
    // open for the whole session. Export still re-decodes the file for a fresh copy.
    app.originalBitmap?.close?.();
    app.originalBitmap = bitmap;

    app.name = file.name || 'image';
    app.width = width;
    app.height = height;
    app.sourcePreview = preview;
    app.preview = preview;
    app.outputWidth = width;
    app.outputHeight = height;
    app.workingSignature = '';
    workingPending = '';
    app.reduced = null;
    app.palette = [];
    app.hasResult = false;
    updatePaletteSaveButton();
    paletteEditor.resetPaletteEdits();
    settingsBaseline = null;
    settingsPushed = false;
    if (restore) {
      app.palette = clonePalette(Array.isArray(restore.palette) ? restore.palette : []);
      app.paletteEdited = Boolean(restore.paletteEdited) || mode === 'map';
      setSortOrder(restore.sortOrder || 'source');
      const history = cloneHistory(restore.history ?? { past: [], future: [] });
      paletteState.history.past = history.past;
      paletteState.history.future = history.future;
      paletteState.selectedId = restore.selectedId ?? null;
      paletteState.editMode = Boolean(restore.editing);
      pickState.markers = pickedMarkersFromArray(restore.markers);
      pickState.pendingPoint = null;
      paletteState.pendingTransparentIndex = null;
      paletteState.transparentId = restore.transparentId ?? null;
      if (mode === 'map') {
        fixedColors = app.palette.map((entry) => ({ ...entry.color }));
      }
      // Restore the palette identity together with the colors. Otherwise the next
      // session save would name the restored palette after the built-in selected at
      // startup, and switching back to a saved or imported option would reload the
      // wrong colors.
      restorePaletteSelection(restore);
      paletteEditor.setPaletteStatus(
        restore.paletteName || t('palette.restoredSession'),
        app.palette.length,
      );
    }
    lastFile = file;
    clearDownloadLinks();

    if (hero) hero.hidden = true;
    if (workspace) workspace.hidden = false;
    rail.setAvailable(true);
    updateResizeUi();
    canvasView.setOriginal({ width, height, bitmap });
    paletteEditor.renderCurrentPalette();
    setExportEnabled(false);
    if (canvasEmpty) {
      canvasEmpty.hidden = false;
      canvasEmpty.textContent = t('canvas.processing');
    }
    setStatus([
      { value: `${width}×${height}`, labelKey: 'status.source' },
      { value: file.name || t('status.file'), labelKey: 'status.file' },
    ]);
    qualityPanel.clearIntent();
    processPreview();
  } catch (error) {
    if (requestId !== loadRequestId) return;
    sessionState.restoringSession = false;
    if (restore) {
      sessionState.persistence = false;
      clearSession().catch(() => {
        setStatusMessage('status.savedSessionCouldNotClear');
      });
      toastKey('toast.sessionRestoreFailed', {}, 'error');
      setStatusMessage('status.sessionRestoreFailed');
      return;
    }
    toast(localizeError(error), 'error');
    setStatusMessage('status.couldNotReadImage');
  }
}

/**
 * @param {File} file
 * @returns {Promise<ImageBitmap>}
 */
async function decodeBitmap(file) {
  if (typeof createImageBitmap !== 'function') {
    throw translatedError(
      ERROR_CODES.DECODE_FAILED,
      t('error.createImageBitmapMissing'),
      'error.createImageBitmapMissing',
    );
  }
  let failure = null;
  try {
    return await createImageBitmap(file, { imageOrientation: 'from-image' });
  } catch (error) {
    failure = error;
  }
  try {
    return await createImageBitmap(file);
  } catch (error) {
    failure = error;
  }
  try {
    return await decodeViaImageElement(file);
  } catch (error) {
    failure = error;
  }
  const error = translatedError(ERROR_CODES.DECODE_FAILED, t('error.imageDecode'), 'error.imageDecode');
  if (failure !== null) error.cause = failure;
  throw error;
}

/**
 * Last-resort decoder for browsers that accept the blob in an <img> but fail in
 * createImageBitmap after IndexedDB restore.
 * @param {Blob} file
 * @returns {Promise<ImageBitmap>}
 */
async function decodeViaImageElement(file) {
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    if (image.naturalWidth < 1 || image.naturalHeight < 1) {
      throw translatedError(
        ERROR_CODES.DECODE_FAILED,
        t('error.invalidDimensions'),
        'error.invalidDimensions',
      );
    }
    return await createImageBitmap(image);
  } finally {
    URL.revokeObjectURL(url);
  }
}

/**
 * @param {ImageBitmap} bitmap
 * @param {number} width
 * @param {number} height
 * @param {boolean} smooth
 * @returns {ImageData}
 */
function drawToImageData(bitmap, width, height, smooth) {
  const buffer = document.createElement('canvas');
  buffer.width = width;
  buffer.height = height;
  const ctx = buffer.getContext('2d');
  if (!ctx) {
    throw translatedError(
      ERROR_CODES.INTERNAL,
      t('error.canvasUnavailable'),
      'error.canvasUnavailable',
    );
  }
  ctx.imageSmoothingEnabled = smooth;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(bitmap, 0, 0, width, height);
  return ctx.getImageData(0, 0, width, height);
}

/**
 * Decode the source at full resolution only when an export needs it. Keeping a
 * 16 MP RGBA copy for the whole session costs 64 MiB; the preview does not need it.
 * @returns {Promise<ImageData|null>}
 */
async function decodeFullImage() {
  if (!lastFile) return null;
  const bitmap = await decodeBitmap(lastFile);
  try {
    if (bitmap.width !== app.width || bitmap.height !== app.height) {
      throw translatedError(
        ERROR_CODES.DECODE_FAILED,
        t('error.imageDecode'),
        'error.imageDecode',
      );
    }
    return drawToImageData(bitmap, bitmap.width, bitmap.height, false);
  } finally {
    bitmap.close?.();
  }
}

function toggleOriginalState() {
  const next = toggleOriginal.getAttribute('aria-pressed') !== 'true';
  toggleOriginal.setAttribute('aria-pressed', String(next));
  renderOriginalLabels();
  canvasView.setShowOriginal(next);
}

function renderOriginalLabels() {
  const next = toggleOriginal.getAttribute('aria-pressed') === 'true';
  const resized = Boolean(resizeEnabled?.checked);
  const leftKey = resized ? 'toolbar.resized' : 'toolbar.original';
  const leftShortKey = resized ? 'toolbar.resizedShort' : 'toolbar.originalShort';
  const label = next ? t('toolbar.reduced') : t(leftKey);
  const shortLabelText = next ? t('toolbar.reducedShort') : t(leftShortKey);
  const longLabel = document.getElementById('toggle-original-label');
  const shortLabel = document.getElementById('toggle-original-short');
  if (longLabel) longLabel.textContent = label;
  if (shortLabel) shortLabel.textContent = shortLabelText;
}

/**
 * The source line always names the full image; the preview size is added only when the
 * mapping pass runs on a smaller copy, because that is the resolution the export does not
 * share.
 * @returns {{ value: string, labelKey: string }[]}
 */
function sourceStatusItems() {
  const items = [{ value: `${app.width}×${app.height}`, labelKey: 'status.source' }];
  if (resizeEnabled?.checked && app.outputWidth > 0) {
    items.push({
      value: `${app.outputWidth}×${app.outputHeight}`,
      labelKey: 'status.output',
    });
  }
  if (
    app.preview &&
    (app.preview.width !== app.outputWidth || app.preview.height !== app.outputHeight)
  ) {
    items.push({
      value: `${app.preview.width}×${app.preview.height}`,
      labelKey: 'status.preview',
    });
  }
  return items;
}

function refreshDynamicUi() {
  const lastStatus = getLastStatus();
  const validationDetail = exportController.getValidationDetail();
  if (
    lastStatus.kind === 'message' &&
    lastStatus.key === 'status.validatedReady' &&
    validationDetail
  ) {
    setStatusMessage('status.validatedReady', {
      detail: localizeDetail(validationDetail),
    });
  } else {
    refreshStatus();
  }
  refreshDownloadLinks();
  renderPaletteOptions(paletteSelect?.value);
  updatePaletteSaveButton();
  paletteEditor.renderCurrentPalette();
  paletteEditor.updatePaletteEditor();
  paletteEditor.renderPaletteStatus();
  paletteEditor.renderCustomPaletteOption();
  updateCurrentPaletteDisplay();
  if (palettePickerDialog?.open) renderPalettePicker();
  sessionUrl?.renderStatus();
  renderOriginalLabels();
  updateResizeUi();
  if (canvasEmpty) canvasEmpty.textContent = t('canvas.processing');
  paletteEditor.refreshHint();
  const progressKey = exportController.getProgressKey();
  if (progressKey) {
    const label = document.getElementById('export-progress-label');
    if (label) label.textContent = t(progressKey);
  }
  qualityPanel.refreshLabels();
}

const controls = initControls({
  onChange: () => {
    commitSettingsHistory();
    processPreview();
    sessionUrl?.syncUrlState();
  },
});

/**
 * @param {'width'|'height'} side
 * @param {boolean} commit
 */
function handleResizeInput(side, commit) {
  if (!app.width || !app.height) return;
  const input = side === 'width' ? resizeWidth : resizeHeight;
  const raw = Number(input?.value);
  const max = side === 'width' ? app.width : app.height;
  resizeState.side = side;
  if (commit) {
    resizeState.value =
      Number.isFinite(raw) && raw > 0 ? Math.min(max, Math.max(1, Math.round(raw))) : 0;
    updateResizeUi();
    commitSettingsHistory();
    scheduleProcess();
    sessionUrl?.syncUrlState();
    return;
  }
  // Leave partial typing alone; the derived side and the clamped value follow when the
  // field holds a usable number. Typing previews live, and the canvas remaps from the
  // last zoom/pan anchor, so an intermediate target cannot move the final view.
  if (!Number.isFinite(raw) || raw < 1) return;
  resizeState.value = Math.min(max, Math.max(1, Math.round(raw)));
  updateResizeUi();
  commitSettingsHistory();
  scheduleProcess();
  sessionUrl?.syncUrlState();
}

resizeEnabled?.addEventListener('change', () => {
  updateResizeUi();
  commitSettingsHistory();
  scheduleProcess();
  sessionUrl?.syncUrlState();
});
resizeKernel?.addEventListener('change', () => {
  commitSettingsHistory();
  scheduleProcess();
  sessionUrl?.syncUrlState();
});
resizePaletteSource?.addEventListener('change', () => {
  commitSettingsHistory();
  scheduleProcess();
  sessionUrl?.syncUrlState();
});
resizeWidth?.addEventListener('input', () => handleResizeInput('width', false));
resizeWidth?.addEventListener('change', () => handleResizeInput('width', true));
resizeHeight?.addEventListener('input', () => handleResizeInput('height', false));
resizeHeight?.addEventListener('change', () => handleResizeInput('height', true));

// Extractor settings replace the color set, so manual edits and their markers no
// longer describe it. History keeps the prior state and undo restores it.
for (const id of ['method', 'space']) {
  document
    .getElementById(id)
    ?.addEventListener('change', () => paletteEditor.clearEditsForExtraction());
}
for (const id of ['colors', 'colors-number']) {
  document.getElementById(id)?.addEventListener('input', (event) => {
    const target = /** @type {HTMLInputElement|null} */ (event.currentTarget);
    if (!target) return;
    // The number field ignores empty, partial, or out-of-range text until commit.
    if (acceptedColorCount(target.value) === null) return;
    paletteEditor.clearEditsForExtraction();
  });
}

// One history step per gesture: capture the pre-change state on interaction start,
// then commit it once the debounced control handler reports a real change.
for (const id of [
  'method',
  'colors',
  'colors-number',
  'space',
  'dither-method',
  'dither-strength',
  'dither-serpentine',
  'edge-stop',
  'alpha-threshold',
  'transparent-index',
  'resize-enabled',
  'resize-width',
  'resize-height',
  'resize-kernel',
  'resize-palette-source',
]) {
  const control = document.getElementById(id);
  if (!control) continue;
  control.addEventListener('pointerdown', captureSettingsBaseline);
  if (id === 'colors-number' || id === 'resize-width' || id === 'resize-height') {
    control.addEventListener('focusin', captureSettingsBaseline);
  } else {
    control.addEventListener('keydown', captureSettingsBaseline);
  }
}
initTooltips();

initDropzone({
  onFile: loadFile,
  onError: (message) => toast(message, 'error'),
  hasImage: () => app.hasResult,
});

initShortcuts({
  onFit: () => canvasView.fit(),
  onZoom100: () => canvasView.zoom100(),
  onToggleOriginal: toggleOriginalState,
  onToggleHelp: () => {
    // The preview covers the drawer, so toggling Help there would open it out of
    // sight. Leave the preview first and let Help take the screen.
    if (palettePreview.isOpen()) {
      palettePreview.close();
      if (!learn.isOpen()) learn.toggle();
      return;
    }
    learn.toggle();
  },
  onCycleTheme: () => theme.cycle(),
  onToggleErrorMap: qualityPanel.toggleMap,
});

document.getElementById('zoom-out')?.addEventListener('click', () => canvasView.zoomOut());
document.getElementById('fit-view')?.addEventListener('click', () => canvasView.fit());
document.getElementById('zoom-100')?.addEventListener('click', () => canvasView.zoom100());
document.getElementById('zoom-in')?.addEventListener('click', () => canvasView.zoomIn());
paletteEditor.bindEvents();
palettePicker?.bindEvents();

sortDirectionButton?.addEventListener('click', () => {
  const direction = sortDirection(sortOrder);
  if (!direction) return;
  // The flip is one deliberate change, same as picking a family: record a step so
  // Ctrl+Z returns to the previous arrangement and direction.
  const before = paletteEditor.paletteSnapshot();
  setSortOrder(
    sortOrderFor(sortFamily(sortOrder), direction === 'asc' ? 'desc' : 'asc'),
  );
  if (before.sortOrder !== sortOrder) paletteEditor.pushPaletteHistory(before);
  paletteEditor.renderCurrentPalette();
  clearDownloadLinks();
  processPreview();
  sessionUrl?.syncUrlState();
});

const scheduleProcess = debounce(processPreview, 150);
const syncUrlStateDebounced = debounce(() => sessionUrl?.syncUrlState(), 150);
const scheduleSessionSave = debounce(
  () => sessionUrl?.saveCurrentSession(),
  500,
);

populateBuiltinPalettes();
updateDitherLabels();
updateDitherControls();
paletteEditor.updatePaletteEditor();
renderSortControls();

sessionUrl?.bindEvents();

modeExtract?.addEventListener('click', () => setMode('extract'));
modeMap?.addEventListener('click', () => setMode('map'));

paletteSelect?.addEventListener('change', () => {
  applyTargetPaletteSelection(paletteSelect.value);
});

importPalette?.addEventListener('click', () => paletteInput?.click());
paletteInput?.addEventListener('change', async () => {
  const file = paletteInput.files?.[0] ?? null;
  paletteInput.value = '';
  if (!file) return;

  try {
    if (file.size > MAX_FILE_BYTES) {
      throw translatedError(
        ERROR_CODES.FILE_TOO_LARGE,
        t('error.paletteFileTooLarge'),
        'error.paletteFileTooLarge',
      );
    }
    const lowerName = file.name.toLowerCase();
    const isBinary = lowerName.endsWith('.png') || lowerName.endsWith('.ase');
    const bytes = isBinary ? new Uint8Array(await file.arrayBuffer()) : undefined;
    const text = isBinary ? undefined : await file.text();
    const parsed = await parsePaletteFile({ name: file.name, text, bytes });
    const name = parsed.name || file.name;
    importedColors = parsed.colors;
    importedName = name;
    const storedColors = parsed.colors.map((color) => storedColor(color));

    /** @type {import('./core/palettes/library.js').SavedPalette|null} */
    let saved = null;
    /** @type {boolean} */
    let existing = false;
    /** @type {unknown} */
    let saveError = null;
    try {
      const result = addSavedPalette(savedPalettes, name, storedColors);
      if (result.changed) persistSavedPalettes(result.palettes);
      saved = result.palette;
      existing = result.existing;
    } catch (error) {
      saveError = error;
    }

    if (saved) {
      paletteState.customOption = null;
      renderPaletteOptions(saved.id);
      if (paletteSelect) paletteSelect.value = saved.id;
      loadTargetPalette(saved.id);
      setMode('map', { force: true });
      toastKey(
        existing ? 'toast.paletteLoaded' : 'toast.paletteLoadedSaved',
        {
          name: saved.name,
          countLabel: countLabel('count.colors', saved.colors.length),
        },
        'success',
      );
      renderPalettePicker();
      return;
    }

    // Saving is unavailable or the name collides; keep the working palette ephemeral
    // so the import still works for this session and say why it was not stored.
    paletteEditor.setCustomPaletteOption('imported', name, parsed.colors.length);
    renderPaletteOptions('imported');
    if (paletteSelect) paletteSelect.value = 'imported';
    loadTargetPalette('imported');
    setMode('map', { force: true });
    toastKey(
      'toast.paletteLoadedUnsaved',
      {
        name,
        detail: localizeError(saveError),
      },
      'error',
    );
  } catch (error) {
    toast(localizeError(error), 'error');
  }
});

settingsReset?.addEventListener('click', openSettingsResetDialog);
settingsResetDialog?.addEventListener('close', () => {
  if (settingsResetDialog.returnValue === 'confirm') resetSettingsToDefaults();
});
paletteSave?.addEventListener('click', openPaletteSaveDialog);
paletteChoose?.addEventListener('click', openPalettePicker);
paletteTabBuiltin?.addEventListener('click', () => setPalettePickerTab('builtin'));
paletteTabSaved?.addEventListener('click', () => setPalettePickerTab('saved'));
palettePickerTabs?.addEventListener('keydown', (event) => {
  const key = event.key;
  if (key !== 'ArrowLeft' && key !== 'ArrowRight' && key !== 'Home' && key !== 'End') return;
  event.preventDefault();
  const next =
    key === 'Home'
      ? 'builtin'
      : key === 'End'
        ? 'saved'
        : key === 'ArrowLeft'
          ? palettePickerTab === 'saved'
            ? 'builtin'
            : 'saved'
          : palettePickerTab === 'builtin'
            ? 'saved'
            : 'builtin';
  setPalettePickerTab(next);
  (next === 'saved' ? paletteTabSaved : paletteTabBuiltin)?.focus();
});
paletteSaveCancel?.addEventListener('click', closePaletteSaveDialog);
paletteSaveNew?.addEventListener('click', saveNewPaletteFromDialog);
paletteSaveUpdate?.addEventListener('click', updateSavedPaletteFromDialog);
paletteSaveForm?.addEventListener('submit', (event) => {
  event.preventDefault();
  if (paletteSaveNew && !paletteSaveNew.disabled) saveNewPaletteFromDialog();
});
paletteSaveDialog?.addEventListener('close', clearPaletteSaveError);
paletteSaveName?.addEventListener('input', clearPaletteSaveError);
palettePickerClear?.addEventListener('click', () =>
  openPaletteDeleteDialog({ kind: 'clear' }),
);
palettePickerSave?.addEventListener('click', () => {
  if (!app.hasResult || app.palette.length === 0) return;
  if (palettePickerDialog?.open) palettePickerDialog.close('save');
  openPaletteSaveDialog();
});
palettePickerLoad?.addEventListener('click', () => {
  if (palettePickerDialog?.open) palettePickerDialog.close('load');
  paletteInput?.click();
});
paletteDeleteDialog?.addEventListener('close', () => {
  if (paletteDeleteDialog.returnValue === 'confirm') performPaletteDelete();
  pendingPaletteDelete = null;
});

ditherMethod?.addEventListener('change', () => {
  commitSettingsHistory();
  updateDitherControls();
  scheduleProcess();
  sessionUrl?.syncUrlState();
});
ditherStrength?.addEventListener('input', () => {
  commitSettingsHistory();
  updateDitherLabels();
  scheduleProcess();
  syncUrlStateDebounced();
});
ditherSerpentine?.addEventListener('change', () => {
  commitSettingsHistory();
  scheduleProcess();
  sessionUrl?.syncUrlState();
});
edgeStop?.addEventListener('input', () => {
  commitSettingsHistory();
  updateDitherLabels();
  scheduleProcess();
  syncUrlStateDebounced();
});
alphaThreshold?.addEventListener('input', () => {
  commitSettingsHistory();
  updateDitherLabels();
  scheduleProcess();
  syncUrlStateDebounced();
});
transparentIndex?.addEventListener('change', () => {
  paletteEditor.syncTransparentId();
  commitSettingsHistory();
  palettePicker?.renderMarkers();
  scheduleProcess();
  sessionUrl?.syncUrlState();
});

function updateDitherLabels() {
  if (ditherStrengthValue && ditherStrength) {
    ditherStrengthValue.textContent = `${ditherStrength.value}%`;
  }
  if (edgeStopValue && edgeStop) {
    edgeStopValue.textContent = `${edgeStop.value}%`;
  }
  if (alphaThresholdValue && alphaThreshold) {
    alphaThresholdValue.textContent = alphaThreshold.value;
  }
}

function updateDitherControls() {
  const method = ditherMethod?.value || 'none';
  const isErrorDiffusion =
    method === 'floyd-steinberg' ||
    method === 'atkinson' ||
    method === 'stucki' ||
    method === 'jarvis' ||
    method === 'burkes' ||
    method === 'sierra';
  const isNone = method === 'none';
  if (ditherStrength) ditherStrength.disabled = isNone;
  if (ditherSerpentine) ditherSerpentine.disabled = !isErrorDiffusion;
  if (edgeStop) edgeStop.disabled = !isErrorDiffusion;
}

toggleOriginal.addEventListener('click', toggleOriginalState);
document.getElementById('export-strip')?.addEventListener('click', exportController.exportStrip);
document.getElementById('export-reduced')?.addEventListener('click', exportController.exportReduced);
document.getElementById('export-indexed')?.addEventListener('click', exportController.exportIndexed);
document.getElementById('export-palette')?.addEventListener('click', exportController.exportPaletteFile);
document.getElementById('copy-hex')?.addEventListener('click', exportController.copyHex);

window.addEventListener(
  'scroll',
  () => {
    header?.classList.toggle('peiq-header--scrolled', window.scrollY > 0);
  },
  { passive: true },
);

window.addEventListener('hashchange', () => {
  settingsBaseline = null;
  settingsPushed = false;
});

window.addEventListener('beforeunload', () => {
  worker.terminate();
});

window.addEventListener('peiqq:localechange', refreshDynamicUi);
