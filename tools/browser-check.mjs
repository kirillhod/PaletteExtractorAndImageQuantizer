// @ts-check
/**
 * Zero-dependency browser smoke check.
 *
 * `npm test` runs this after the Node suite. It starts the static dev server on a free
 * port, launches headless Chrome or Edge, and exercises the surfaces `node --test`
 * cannot reach: canvas rendering, worker wiring, theme painting, keyboard focus order,
 * the stage overlay, and export compression. It is a smoke check, not a replacement for
 * the visual review in docs/agent/browser-check.md; it exists so the release checklist
 * is not the only thing standing between a regression and a green build.
 *
 * Usage:
 *   node tools/browser-check.mjs
 *   CHROME_PATH=/path/to/chrome node tools/browser-check.mjs
 *
 * Exit code 0 means every check passed. Failures print the assertion and leave the
 * browser/server cleanup to the finally block.
 */
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

import { encodeIndexedPng } from '../js/core/png/encode.js';
import { connect, findChrome, freePort } from './cdp.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const HOST = '127.0.0.1';
const STARTUP_TIMEOUT = 20000;
const CHECK_TIMEOUT = 30000;

/** @typedef {{ name: string, ok: boolean, detail?: string, error?: Error }} CheckResult */

/** @type {CheckResult[]} */
const results = [];
/** @type {string[]} */
const pageErrors = [];

/**
 * @param {string} name
 * @param {() => Promise<string|void>} run
 */
async function check(name, run) {
  try {
    const detail = await run();
    results.push({ name, ok: true, detail: detail || undefined });
    console.log(`ok - ${name}${detail ? ` (${detail})` : ''}`);
  } catch (error) {
    const failure = error instanceof Error ? error : new Error(String(error));
    results.push({ name, ok: false, error: failure });
    console.log(`not ok - ${name}: ${failure.message}`);
  }
}

/** @param {number} ms */
function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * @param {() => Promise<boolean>} predicate
 * @param {number} [timeout]
 * @param {string} [label]
 */
async function waitFor(predicate, timeout = STARTUP_TIMEOUT, label = 'condition') {
  const deadline = Date.now() + timeout;
  let lastError = null;
  for (;;) {
    try {
      if (await predicate()) return;
    } catch (error) {
      lastError = error;
    }
    if (Date.now() > deadline) {
      const suffix = lastError ? `; last error: ${lastError.message}` : '';
      throw new Error(`${label} timed out after ${timeout} ms${suffix}`);
    }
    await sleep(100);
  }
}

/** @typedef {Awaited<ReturnType<typeof connect>>} Session */

/**
 * @param {Session} session
 * @param {string} expression
 * @param {boolean} [userGesture]
 * @returns {Promise<any>}
 */
async function evaluate(session, expression, userGesture = false) {
  /** @type {ReturnType<typeof setTimeout>|undefined} */
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error('page evaluation timed out after 15000 ms')), 15000);
  });
  try {
    const result = await Promise.race([
      session.send('Runtime.evaluate', {
        expression,
        returnByValue: true,
        awaitPromise: true,
        userGesture,
      }),
      timeout,
    ]);
    if (result.exceptionDetails) {
      const text =
        result.exceptionDetails.exception?.description ??
        result.exceptionDetails.text ??
        'evaluation failed';
      throw new Error(text);
    }
    return result.result.value;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * @param {Session} session
 * @param {string} expression
 * @param {number} [timeout]
 * @param {string} [label]
 */
async function waitForExpression(session, expression, timeout = STARTUP_TIMEOUT, label = expression) {
  await waitFor(async () => Boolean(await evaluate(session, expression)), timeout, label);
}

/** @param {Session} session */
async function waitForFrames(session) {
  await evaluate(
    session,
    'new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve(true))))',
  );
}

/**
 * Run a page-side trigger, wait for the preview busy marker to appear and clear, then
 * wait for two animation frames so the canvas paints the settled result.
 * @param {Session} session
 * @param {string} trigger
 */
async function settlePreview(session, trigger) {
  await evaluate(
    session,
    `(async () => {
      const frame = document.getElementById('canvas-frame');
      ${trigger}
      const deadline = Date.now() + ${CHECK_TIMEOUT};
      let seenBusy = false;
      for (;;) {
        const busy = frame.getAttribute('aria-busy') === 'true';
        if (busy) seenBusy = true;
        if (seenBusy && !busy) {
          await new Promise((resolve) =>
            requestAnimationFrame(() => requestAnimationFrame(resolve)),
          );
          return true;
        }
        if (Date.now() > deadline) throw new Error('preview did not settle');
        await new Promise((resolve) => setTimeout(resolve, 20));
      }
    })()`,
    true,
  );
}

/**
 * @param {Session} session
 * @param {string} key
 * @param {number} keyCode
 */
async function pressKey(session, key, keyCode) {
  await session.send('Input.dispatchKeyEvent', {
    type: 'keyDown',
    key,
    code: key,
    windowsVirtualKeyCode: keyCode,
    nativeVirtualKeyCode: keyCode,
  });
  await session.send('Input.dispatchKeyEvent', {
    type: 'keyUp',
    key,
    code: key,
    windowsVirtualKeyCode: keyCode,
    nativeVirtualKeyCode: keyCode,
  });
  await sleep(80);
}

/** @returns {Promise<{width:number,height:number,indices:Uint8Array,palette:{color:{r:number,g:number,b:number,a:number}}[]}>} */
async function makeFixture() {
  const width = 96;
  const height = 64;
  const palette = Array.from({ length: 16 }, (_, index) => ({
    color: {
      r: 24 + index * 14,
      g: 240 - index * 13,
      b: (index * 37) % 256,
      a: 255,
    },
  }));
  const indices = new Uint8Array(width * height);
  // Flat 8x8 tiles: the image has large uniform runs for the compressor, and the
  // palette has enough entries to exercise packing without a binary fixture.
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      indices[y * width + x] = (Math.floor(x / 8) + Math.floor(y / 8) * 12) & 15;
    }
  }
  return { width, height, indices, palette };
}

/**
 * @param {number} viewportWidth
 * @param {number} viewportHeight
 * @param {boolean} full
 */
async function runViewport(viewportWidth, viewportHeight, full) {
  const chromePath = await findChrome();
  const port = await freePort();
  const debugPort = await freePort();
  const origin = `http://${HOST}:${port}`;
  const profile = await mkdtemp(path.join(os.tmpdir(), 'peiq-browser-'));
  /** @type {import('node:child_process').ChildProcess|null} */
  let server = null;
  /** @type {import('node:child_process').ChildProcess|null} */
  let browser = null;
  /** @type {Session|null} */
  let session = null;

  try {
    server = spawn(process.execPath, [path.join(ROOT, 'tools', 'dev-server.mjs'), String(port), `--host=${HOST}`], {
      cwd: ROOT,
      stdio: ['ignore', 'ignore', 'pipe'],
      windowsHide: true,
    });
    await waitFor(async () => {
      try {
        const response = await fetch(`${origin}/index.html`, { cache: 'no-store' });
        return response.ok;
      } catch {
        return false;
      }
    }, STARTUP_TIMEOUT, 'dev server');

    let browserLog = '';
    const extraFlags = (process.env.PEIQ_CHROME_FLAGS ?? '')
      .split(/\s+/)
      .filter(Boolean);
    browser = spawn(
      chromePath,
      [
        '--headless=new',
        `--remote-debugging-port=${debugPort}`,
        `--user-data-dir=${profile}`,
        '--no-first-run',
        '--no-default-browser-check',
        '--disable-gpu',
        '--disable-dev-shm-usage',
        '--hide-scrollbars',
        '--mute-audio',
        '--disable-background-networking',
        '--disable-sync',
        '--disable-extensions',
        '--lang=en-US',
        `--window-size=${viewportWidth},${viewportHeight}`,
        ...extraFlags,
        'about:blank',
      ],
      { stdio: ['ignore', 'ignore', 'pipe'], windowsHide: true },
    );
    browser.stderr?.on('data', (chunk) => {
      browserLog += String(chunk);
      if (browserLog.length > 8000) browserLog = browserLog.slice(-8000);
    });
    browser.on('exit', (code, signal) => {
      if (code !== 0 && code !== null) browserLog += `\nChrome exited with ${code} ${signal ?? ''}`;
    });

    await waitFor(async () => {
      try {
        const response = await fetch(`http://${HOST}:${debugPort}/json/list`, { cache: 'no-store' });
        if (!response.ok) return false;
        const targets = await response.json();
        return targets.some((target) => target.type === 'page');
      } catch {
        return false;
      }
    }, STARTUP_TIMEOUT, 'headless browser').catch((error) => {
      throw new Error(`${error.message}\n${browserLog.slice(-2000)}`);
    });

    const targets = await (
      await fetch(`http://${HOST}:${debugPort}/json/list`, { cache: 'no-store' })
    ).json();
    const target = targets.find((entry) => entry.type === 'page');
    if (!target) throw new Error('no page target');
    session = await connect(target.webSocketDebuggerUrl);

    session.on('Runtime.exceptionThrown', (params) => {
      pageErrors.push(
        params.exceptionDetails?.exception?.description ??
          params.exceptionDetails?.text ??
          'uncaught exception',
      );
    });
    session.on('Runtime.consoleAPICalled', (params) => {
      if (params.type !== 'error' && params.type !== 'assert') return;
      const text = (params.args ?? [])
        .map((arg) => arg.value ?? arg.description ?? arg.type ?? '')
        .join(' ');
      if (text) pageErrors.push(text);
    });
    session.on('Log.entryAdded', (params) => {
      if (params.entry?.level === 'error') pageErrors.push(params.entry.text ?? 'log error');
    });

    await session.send('Page.enable');
    await session.send('Runtime.enable');
    await session.send('Log.enable');
    await session.send('Emulation.setDeviceMetricsOverride', {
      width: viewportWidth,
      height: viewportHeight,
      deviceScaleFactor: 1,
      mobile: false,
    });
    await session.send('Emulation.setEmulatedMedia', {
      features: [{ name: 'prefers-color-scheme', value: 'dark' }],
    });
    await session.send('Storage.clearDataForOrigin', { origin, storageTypes: 'all' });

    /** @param {string} suffix */
    async function navigate(suffix = '') {
      await session.send('Page.navigate', { url: `${origin}/${suffix}` });
      await waitForExpression(
        session,
        "document.readyState === 'complete' && Boolean(document.getElementById('app-version')?.textContent.trim())",
        STARTUP_TIMEOUT,
        'app boot',
      );
      await sleep(150);
    }

    await navigate();

    const themeState = () =>
      evaluate(
        session,
        `(() => {
          const root = document.documentElement;
          const toggle = document.getElementById('theme-toggle');
          return {
            mode: root.getAttribute('data-theme-mode'),
            theme: root.getAttribute('data-theme'),
            toggle: toggle?.getAttribute('data-mode') ?? null,
            body: getComputedStyle(document.body).backgroundColor,
            panel: getComputedStyle(document.querySelector('.peiq-palette-panel')).backgroundColor,
            height: document.documentElement.scrollHeight,
            meta: document.querySelector('meta[name="theme-color"]')?.getAttribute('content') ?? null,
          };
        })()`,
      );

    await check(`theme painting and persistence at ${viewportWidth}px`, async () => {
      const auto = await themeState();
      assert.equal(auto.mode, 'auto', 'the first visit starts in auto mode');
      assert.equal(auto.theme, 'dark', 'auto follows the emulated dark system theme');
      assert.equal(auto.toggle, 'auto');

      await evaluate(session, "document.getElementById('theme-toggle').click()", true);
      await sleep(120);
      const light = await themeState();
      assert.equal(light.mode, 'light');
      assert.equal(light.theme, 'light');
      assert.equal(light.toggle, 'light');
      assert.notEqual(light.body, auto.body, 'the body background changes with the theme');
      assert.notEqual(light.panel, auto.panel, 'panel surfaces change with the theme');
      assert.equal(light.meta, '#f5f5f5', 'the theme-color meta follows the theme');
      assert.ok(Math.abs(light.height - auto.height) <= 1, 'theme switching does not shift layout');

      await navigate();
      const restored = await themeState();
      assert.equal(restored.mode, 'light', 'the light preference survives a reload');
      assert.equal(restored.theme, 'light');

      await evaluate(session, "document.getElementById('theme-toggle').click()", true);
      await sleep(120);
      const dark = await themeState();
      assert.equal(dark.mode, 'dark');
      assert.equal(dark.theme, 'dark');
      assert.equal(dark.body, auto.body, 'dark restores the original body color');

      await evaluate(session, "document.getElementById('theme-toggle').click()", true);
      await sleep(120);
      const backToAuto = await themeState();
      assert.equal(backToAuto.mode, 'auto');
      assert.equal(backToAuto.theme, 'dark', 'auto resolves through the system preference again');
      return 'auto -> light -> reload -> dark -> auto';
    });

    const fixture = await makeFixture();
    const fixturePng = await encodeIndexedPng({
      width: fixture.width,
      height: fixture.height,
      indices: fixture.indices,
      palette: fixture.palette,
    });
    const fixtureBase64 = Buffer.from(fixturePng).toString('base64');

    await check(`image load, worker result, and palette at ${viewportWidth}px`, async () => {
      await evaluate(
        session,
        `(async () => {
          const binary = Uint8Array.from(atob(${JSON.stringify(fixtureBase64)}), (c) => c.charCodeAt(0));
          const file = new File([binary], 'browser-check.png', { type: 'image/png' });
          const transfer = new DataTransfer();
          transfer.items.add(file);
          document.dispatchEvent(new DragEvent('drop', {
            bubbles: true,
            cancelable: true,
            dataTransfer: transfer,
          }));
          return true;
        })()`,
        true,
      );
      await waitForExpression(
        session,
        `(() => {
          const workspace = document.getElementById('workspace');
          return Boolean(
            workspace &&
              !workspace.hidden &&
              !document.getElementById('export-indexed').disabled &&
              document.querySelectorAll('#palette-strip .peiq-swatch').length >= 2,
          );
        })()`,
        CHECK_TIMEOUT,
        'worker result',
      );
      const state = await evaluate(
        session,
        `(() => ({
          width: ${fixture.width},
          height: ${fixture.height},
          palette: document.querySelectorAll('#palette-strip .peiq-swatch').length,
          exportEnabled: !document.getElementById('export-indexed').disabled,
          status: document.getElementById('statusbar')?.textContent?.trim() ?? '',
        }))()`,
      );
      assert.ok(state.palette >= 2, `expected a palette, got ${state.palette}`);
      assert.equal(state.exportEnabled, true, 'the export controls wait for the worker');
      assert.match(state.status, new RegExp(`${fixture.width}`), 'the status line names the source');
      const busy = await evaluate(
        session,
        `(async () => {
          const frame = document.getElementById('canvas-frame');
          const empty = document.getElementById('canvas-empty');
          const events = [];
          const observer = new MutationObserver(() => {
            events.push({
              busy: frame.getAttribute('aria-busy'),
              hidden: empty.hidden,
            });
          });
          observer.observe(frame, { attributes: true, attributeFilter: ['aria-busy'] });
          observer.observe(empty, { attributes: true, attributeFilter: ['hidden'] });
          const sort = document.getElementById('palette-sort');
          sort.value = 'hue';
          sort.dispatchEvent(new Event('change', { bubbles: true }));
          const start = Date.now();
          while (Date.now() - start < 5000) {
            const busySeen = events.some(
              (entry) => entry.busy === 'true' && entry.hidden === false,
            );
            if (busySeen && !frame.hasAttribute('aria-busy') && empty.hidden) break;
            await new Promise((resolve) => setTimeout(resolve, 20));
          }
          observer.disconnect();
          return {
            busySeen: events.some(
              (entry) => entry.busy === 'true' && entry.hidden === false,
            ),
            settled:
              !frame.hasAttribute('aria-busy') &&
              empty.hidden &&
              !document.getElementById('export-indexed').disabled,
          };
        })()`,
      );
      assert.equal(busy.busySeen, true, 'a running preview marks the stage busy and shows its overlay');
      assert.equal(busy.settled, true, 'the busy state clears when the result arrives');
      return `${state.palette} colors`;
    });

    await check('saved palette library stores, lists, and removes a palette', async () => {
      const saved = await evaluate(
        session,
        `(async () => {
          const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
          const saveButton = document.getElementById('palette-save');
          const saveDisabled = saveButton.disabled;
          saveButton.click();
          await sleep(50);
          const saveDialog = document.getElementById('palette-save-dialog');
          const saveOpen = saveDialog.open;
          const saveRect = saveDialog.getBoundingClientRect();
          const saveInViewport =
            saveRect.left >= 0 &&
            saveRect.top >= 0 &&
            saveRect.right <= window.innerWidth + 1 &&
            saveRect.bottom <= window.innerHeight + 1;
          const name = document.getElementById('palette-save-name');
            name.value = 'Browser palette';
            document.getElementById('palette-save-new').click();
            await sleep(80);
            const record = JSON.parse(localStorage.getItem('peiq.palettes') || 'null');
            const select = document.getElementById('palette-select');
            const savedGroup = [...select.querySelectorAll('optgroup')].find(
              (group) => group.label === 'My palettes',
            );
            const savedOption = savedGroup
              ? [...savedGroup.children].find((option) => option.textContent.startsWith('Browser palette'))
              : null;
            const toast = [...document.querySelectorAll('.peiq-toast--success')]
              .map((node) => node.textContent)
              .pop() ?? '';
            const selectionAfterSave = select.value;
            document.getElementById('palette-choose').click();
            await sleep(50);
            const picker = document.getElementById('palette-picker-dialog');
            const pickerOpen = picker.open;
            const pickerRect = picker.getBoundingClientRect();
            const pickerInViewport =
              pickerRect.left >= 0 &&
              pickerRect.top >= 0 &&
              pickerRect.right <= window.innerWidth + 1 &&
              pickerRect.bottom <= window.innerHeight + 1;
            const initialTab = document.getElementById('palette-tab-builtin').getAttribute('aria-selected');
            const builtinRows = document.querySelectorAll('#palette-picker-builtin .peiq-palette-option').length;
            document.getElementById('palette-tab-saved').click();
            await sleep(30);
            const savedTabState = {
              savedSelected: document.getElementById('palette-tab-saved').getAttribute('aria-selected'),
              builtinHidden: document.getElementById('palette-panel-builtin').hidden,
              savedHidden: document.getElementById('palette-panel-saved').hidden,
            };
            const rowsBefore = document.querySelectorAll('#palette-picker-saved .peiq-saved-row').length;
            const removeButton = document.querySelector('#palette-picker-saved .peiq-saved-row .peiq-btn');
            removeButton.click();
            await sleep(50);
            const deleteDialog = document.getElementById('palette-delete-dialog');
            const deleteOpen = deleteDialog.open;
            document.getElementById('palette-delete-confirm').click();
            await sleep(100);
            const rowsAfter = document.querySelectorAll('#palette-picker-saved .peiq-saved-row').length;
            const emptyHidden = document.getElementById('palette-picker-empty').hidden;
            document.getElementById('palette-picker-close').click();
            await sleep(50);
            const recordAfter = JSON.parse(localStorage.getItem('peiq.palettes') || 'null');
            return {
              saveDisabled,
              saveOpen,
              saveInViewport,
              record,
              savedOption: savedOption ? savedOption.textContent : null,
              savedGroup: Boolean(savedGroup),
              toast,
              selectionAfterSave,
              pickerOpen,
              pickerInViewport,
              initialTab,
              builtinRows,
              savedTabState,
              rowsBefore,
              deleteOpen,
              rowsAfter,
              emptyHidden,
              recordAfter,
              saveClosed: !saveDialog.open,
              pickerClosed: !picker.open,
            };
          })()`,
        );
        assert.equal(saved.saveDisabled, false, 'the save button enables with a palette');
        assert.equal(saved.saveOpen, true);
        assert.equal(saved.saveInViewport, true, 'the save dialog fits the viewport');
        assert.equal(saved.record?.version, 1);
        assert.equal(saved.record?.palettes?.length, 1);
        assert.equal(saved.record.palettes[0].name, 'Browser palette');
        assert.equal(saved.savedGroup, true);
        assert.match(saved.savedOption ?? '', /^Browser palette · \d+$/);
        assert.match(saved.toast, /Saved Browser palette/);
        assert.equal(saved.selectionAfterSave, 'pico-8', 'saving in Extract keeps the target');
        assert.equal(saved.pickerOpen, true);
        assert.equal(saved.pickerInViewport, true, 'the palette picker fits the viewport');
        assert.equal(saved.initialTab, 'true', 'Built-in tab starts selected');
        assert.equal(saved.builtinRows, 10, 'built-ins are a separate list');
        assert.equal(saved.savedTabState.savedSelected, 'true');
        assert.equal(saved.savedTabState.builtinHidden, true);
        assert.equal(saved.savedTabState.savedHidden, false);
        assert.equal(saved.rowsBefore, 1);
        assert.equal(saved.deleteOpen, true);
        assert.equal(saved.rowsAfter, 0);
        assert.equal(saved.emptyHidden, false);
        assert.equal(saved.recordAfter?.palettes?.length, 0);
        assert.equal(saved.saveClosed, true);
        assert.equal(saved.pickerClosed, true);
        return 'save -> picker -> remove -> empty';
      });

    await check('reset settings restores defaults and keeps image and saved palettes', async () => {
      const reset = await evaluate(
        session,
        `(async () => {
          const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
          document.getElementById('palette-save').click();
          await sleep(50);
          const name = document.getElementById('palette-save-name');
          name.value = 'Reset guard';
          name.dispatchEvent(new Event('input', { bubbles: true }));
          document.getElementById('palette-save-new').click();
          await sleep(80);
          const savedBefore = JSON.parse(localStorage.getItem('peiq.palettes') || 'null');
          const set = (id, value, type) => {
            const node = document.getElementById(id);
            node.value = value;
            node.dispatchEvent(new Event(type, { bubbles: true }));
          };
          set('method', 'popularity', 'change');
          set('colors', '8', 'input');
          set('colors', '8', 'change');
          set('space', 'srgb', 'change');
          set('dither-method', 'floyd-steinberg', 'change');
          set('alpha-threshold', '64', 'input');
          set('alpha-threshold', '64', 'change');
          set('palette-sort', 'hue', 'change');
          const resize = document.getElementById('resize-enabled');
          if (!resize.checked) resize.click();
          document.getElementById('mode-map').click();
          await sleep(200);
          document.getElementById('settings-reset').click();
          await sleep(50);
          const dialog = document.getElementById('settings-reset-dialog');
          const rect = dialog.getBoundingClientRect();
          const open = dialog.open;
          const active = document.activeElement?.id ?? '';
          const fits =
            rect.left >= 0 &&
            rect.top >= 0 &&
            rect.right <= window.innerWidth + 1 &&
            rect.bottom <= window.innerHeight + 1;
          document.getElementById('settings-reset-cancel').click();
          await sleep(50);
          const afterCancel = {
            closed: !dialog.open,
            method: document.getElementById('method').value,
            mapSelected: document.getElementById('mode-map').getAttribute('aria-selected'),
          };
          document.getElementById('settings-reset').click();
          await sleep(50);
          document.getElementById('settings-reset-confirm').click();
          const start = Date.now();
          while (Date.now() - start < 8000) {
            if (
              document.getElementById('mode-extract').getAttribute('aria-selected') === 'true' &&
              !document.getElementById('export-indexed').disabled &&
              document.querySelectorAll('#palette-strip .peiq-swatch').length >= 2
            ) {
              break;
            }
            await sleep(100);
          }
          await sleep(100);
          const savedAfter = JSON.parse(localStorage.getItem('peiq.palettes') || 'null');
          return {
            open,
            active,
            fits,
            afterCancel,
            method: document.getElementById('method').value,
            colors: document.getElementById('colors').value,
            space: document.getElementById('space').value,
            dither: document.getElementById('dither-method').value,
            alpha: document.getElementById('alpha-threshold').value,
            transparent: document.getElementById('transparent-index').value,
            sort: document.getElementById('palette-sort').value,
            resize: document.getElementById('resize-enabled').checked,
            modeExtract: document.getElementById('mode-extract').getAttribute('aria-selected'),
            modeMap: document.getElementById('mode-map').getAttribute('aria-selected'),
            palette: document.getElementById('palette-select')?.value ?? '',
            swatches: document.querySelectorAll('#palette-strip .peiq-swatch').length,
            exportEnabled: !document.getElementById('export-indexed').disabled,
            workspaceVisible: !document.getElementById('workspace').hidden,
            savedBefore: savedBefore?.palettes?.find((entry) => entry.name === 'Reset guard') ?? null,
            savedAfter: savedAfter?.palettes?.find((entry) => entry.name === 'Reset guard') ?? null,
            savedCountAfter: savedAfter?.palettes?.length ?? 0,
            hash: location.hash,
            resetDisabled: document.getElementById('settings-reset').disabled,
          };
        })()`,
      );
      assert.equal(reset.open, true);
      assert.equal(reset.active, 'settings-reset-cancel', 'Cancel is focused');
      assert.equal(reset.fits, true, 'the reset dialog fits the viewport');
      assert.equal(reset.afterCancel.closed, true);
      assert.equal(reset.afterCancel.method, 'popularity', 'cancel leaves settings alone');
      assert.equal(reset.afterCancel.mapSelected, 'true', 'cancel leaves the mode alone');
      assert.equal(reset.method, 'wu');
      assert.equal(reset.colors, '16');
      assert.equal(reset.space, 'oklab');
      assert.equal(reset.dither, 'none');
      assert.equal(reset.alpha, '128');
      assert.equal(reset.transparent, '-1');
      assert.equal(reset.sort, 'source');
      assert.equal(reset.resize, false);
      assert.equal(reset.modeExtract, 'true');
      assert.equal(reset.modeMap, 'false');
      assert.equal(reset.palette, 'pico-8');
      assert.ok(reset.swatches >= 2, 'the image is re-extracted');
      assert.equal(reset.exportEnabled, true);
      assert.equal(reset.workspaceVisible, true, 'the image stays loaded');
      assert.equal(reset.savedBefore?.name, 'Reset guard');
      assert.deepEqual(reset.savedAfter, reset.savedBefore, 'saved palettes stay');
      assert.ok(reset.savedCountAfter >= 1);
      assert.doesNotMatch(reset.hash, /popularity|dither=|rz=1|alpha=64|sort=hue/);
      assert.equal(reset.resetDisabled, false);
      return 'cancel keeps, confirm resets, image and saved palettes stay';
    });

    await check('palette picker selects built-in and saved palettes', async () => {
      const picked = await evaluate(
        session,
        `(async () => {
          const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
          const findOption = (rootId, name) =>
            [...document.querySelectorAll('#' + rootId + ' .peiq-palette-option')].find(
              (button) => button.querySelector('.peiq-palette-option__name')?.textContent === name,
            );
          const record = JSON.parse(localStorage.getItem('peiq.palettes') || 'null');
          if (!record || !Array.isArray(record.palettes) || record.palettes.length === 0) {
            document.getElementById('palette-save').click();
            await sleep(50);
            const saveName = document.getElementById('palette-save-name');
            saveName.value = 'Picker guard';
            saveName.dispatchEvent(new Event('input', { bubbles: true }));
            document.getElementById('palette-save-new').click();
            await sleep(80);
          }
          document.getElementById('mode-map').click();
          await sleep(200);
          const choose = document.getElementById('palette-choose');
          const initialName = document.getElementById('palette-current-name').textContent;
          choose.click();
          await sleep(50);
          const picker = document.getElementById('palette-picker-dialog');
          const optionCount = document.querySelectorAll('#palette-picker-builtin .peiq-palette-option').length;
          const gameboy = findOption('palette-picker-builtin', 'Game Boy DMG');
          gameboy.click();
          await sleep(250);
          const afterBuiltin = {
            value: document.getElementById('palette-select').value,
            name: document.getElementById('palette-current-name').textContent,
            count: document.getElementById('palette-current-count').textContent,
            closed: !picker.open,
            pressed: findOption('palette-picker-builtin', 'Game Boy DMG')?.getAttribute('aria-pressed') ?? null,
          };
          choose.click();
          await sleep(50);
          const pressedOnReopen = findOption('palette-picker-builtin', 'Game Boy DMG')?.getAttribute('aria-pressed') ?? null;
          const builtinTab = document.getElementById('palette-tab-builtin');
          builtinTab.focus();
          document.getElementById('palette-picker-tabs').dispatchEvent(
            new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true }),
          );
          await sleep(30);
          const afterArrow = {
            savedSelected: document.getElementById('palette-tab-saved').getAttribute('aria-selected'),
            savedHidden: document.getElementById('palette-panel-saved').hidden,
          };
          const saved = document.querySelector('#palette-picker-saved .peiq-palette-option');
          const savedName = saved?.querySelector('.peiq-palette-option__name')?.textContent ?? '';
          saved.click();
          await sleep(250);
          const afterSaved = {
            value: document.getElementById('palette-select').value,
            name: document.getElementById('palette-current-name').textContent,
            count: document.getElementById('palette-current-count').textContent,
            closed: !picker.open,
          };
          choose.click();
          await sleep(50);
          const savedDefaultOnReopen = document.getElementById('palette-tab-saved').getAttribute('aria-selected');
          document.getElementById('palette-tab-builtin').click();
          await sleep(30);
          const pico = findOption('palette-picker-builtin', 'PICO-8');
          pico.click();
          await sleep(200);
          document.getElementById('mode-extract').click();
          const start = Date.now();
          while (Date.now() - start < 8000) {
            if (
              !document.getElementById('export-indexed').disabled &&
              document.querySelectorAll('#palette-strip .peiq-swatch').length >= 2
            ) {
              break;
            }
            await sleep(100);
          }
          return {
            initialName,
            optionCount,
            afterBuiltin,
            pressedOnReopen,
            afterArrow,
            savedName,
            afterSaved,
            savedDefaultOnReopen,
            restoredValue: document.getElementById('palette-select').value,
            restoredName: document.getElementById('palette-current-name').textContent,
            extractMode: document.getElementById('mode-extract').getAttribute('aria-selected'),
          };
        })()`,
      );
      assert.equal(picked.initialName, 'PICO-8');
      assert.equal(picked.optionCount, 10, 'all built-ins are listed in the picker');
      assert.equal(picked.afterBuiltin.value, 'gameboy-dmg');
      assert.equal(picked.afterBuiltin.name, 'Game Boy DMG');
      assert.equal(picked.afterBuiltin.count, '4 colors');
      assert.equal(picked.afterBuiltin.closed, true, 'choosing closes the picker');
      assert.equal(picked.pressedOnReopen, 'true', 'the current palette is marked');
      assert.equal(picked.afterArrow.savedSelected, 'true', 'ArrowRight switches to My palettes');
      assert.equal(picked.afterArrow.savedHidden, false);
      assert.match(picked.afterSaved.value, /^user-/);
      assert.equal(picked.afterSaved.name, picked.savedName);
      assert.equal(picked.afterSaved.closed, true);
      assert.equal(picked.savedDefaultOnReopen, 'true', 'a saved current palette opens its tab');
      assert.equal(picked.restoredValue, 'pico-8');
      assert.equal(picked.restoredName, 'PICO-8');
      assert.equal(picked.extractMode, 'true');
      return `PICO-8 -> Game Boy DMG -> ${picked.savedName} -> PICO-8`;
    });

    await check('reset settings works while already in Extract mode', async () => {
      const result = await evaluate(
        session,
        `(async () => {
          const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
          const method = document.getElementById('method');
          const colors = document.getElementById('colors');
          method.value = 'popularity';
          method.dispatchEvent(new Event('change', { bubbles: true }));
          colors.value = '32';
          colors.dispatchEvent(new Event('input', { bubbles: true }));
          await sleep(450);
          document.getElementById('settings-reset').click();
          await sleep(50);
          document.getElementById('settings-reset-confirm').click();
          const start = Date.now();
          while (Date.now() - start < 8000) {
            if (
              method.value === 'wu' &&
              colors.value === '16' &&
              !document.getElementById('export-indexed').disabled
            ) {
              break;
            }
            await sleep(100);
          }
          await sleep(150);
          return {
            method: method.value,
            colors: colors.value,
            swatches: document.querySelectorAll('#palette-strip .peiq-swatch').length,
            exportEnabled: !document.getElementById('export-indexed').disabled,
            mode: document.getElementById('mode-extract').getAttribute('aria-selected'),
          };
        })()`,
      );
      assert.equal(result.method, 'wu');
      assert.equal(result.colors, '16');
      assert.ok(result.swatches >= 2, 'the image is re-extracted');
      assert.equal(result.exportEnabled, true);
      assert.equal(result.mode, 'true');
      return 'popularity/32 -> wu/16 with a fresh palette';
    });

    await check('clicking the active mode keeps palette edits and history', async () => {
      const result = await evaluate(
        session,
        `(async () => {
          const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
          const edit = document.getElementById('palette-edit');
          const active = document.getElementById('mode-extract');
          const waitUntil = async (predicate) => {
            const start = Date.now();
            while (Date.now() - start < 8000) {
              if (predicate()) return true;
              await sleep(50);
            }
            return false;
          };
          if (edit.getAttribute('aria-pressed') !== 'true') edit.click();
          document.querySelector('#palette-strip .peiq-swatch').click();
          await sleep(60);
          const hex = document.getElementById('palette-hex');
          const original = hex.value;
          hex.value = '#123456';
          hex.dispatchEvent(new Event('input', { bubbles: true }));
          document.getElementById('palette-apply').click();
          await waitUntil(() => !document.getElementById('export-indexed').disabled);
          await sleep(150);
          const edited = {
            hex: hex.value,
            undoDisabled: document.getElementById('palette-undo').disabled,
            editPressed: edit.getAttribute('aria-pressed'),
          };
          active.click();
          await sleep(80);
          const afterClick = {
            hex: hex.value,
            undoDisabled: document.getElementById('palette-undo').disabled,
            editPressed: edit.getAttribute('aria-pressed'),
            selected: document.querySelectorAll('#palette-strip .peiq-swatch.is-selected').length,
          };
          document.getElementById('palette-undo').click();
          await waitUntil(() => !document.getElementById('export-indexed').disabled);
          await sleep(120);
          const restored = hex.value;
          if (edit.getAttribute('aria-pressed') === 'true') edit.click();
          return { original, edited, afterClick, restored };
        })()`,
      );
      assert.match(result.original, /^#[0-9a-f]{6}$/);
      assert.equal(result.edited.hex, '#123456');
      assert.equal(result.edited.undoDisabled, false);
      assert.equal(result.afterClick.hex, '#123456', 'the edit survives clicking the active mode');
      assert.equal(result.afterClick.undoDisabled, false, 'undo history survives');
      assert.equal(result.afterClick.editPressed, 'true', 'edit mode survives');
      assert.equal(result.afterClick.selected, 1, 'selection survives');
      return `${result.original} -> #123456 -> undo`;
    });

    await check('transparent index follows its palette entry across sorting', async () => {
      const result = await evaluate(
        session,
        `(async () => {
          const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
          const select = document.getElementById('transparent-index');
          const sort = document.getElementById('palette-sort');
          const selectedHex = () => {
            const option = select.options[select.selectedIndex];
            return option ? option.textContent.split(' · ')[1] ?? '' : '';
          };
          select.value = '2';
          select.dispatchEvent(new Event('change', { bubbles: true }));
          await sleep(200);
          const before = selectedHex();
          sort.value = 'lightness';
          sort.dispatchEvent(new Event('change', { bubbles: true }));
          await sleep(200);
          const after = selectedHex();
          const afterPosition = select.value;
          sort.value = 'source';
          sort.dispatchEvent(new Event('change', { bubbles: true }));
          await sleep(200);
          const back = selectedHex();
          select.value = '-1';
          select.dispatchEvent(new Event('change', { bubbles: true }));
          await sleep(600);
          return { before, after, afterPosition, back };
        })()`,
      );
      assert.match(result.before, /^#[0-9a-f]{6}$/);
      assert.equal(result.after, result.before, 'the same color stays transparent');
      assert.equal(result.back, result.before, 'the choice survives sorting back');
      return `${result.before} kept through lightness sort`;
    });

    if (full) {
      await check('HEX copy button copies the selected entry', async () => {
        const result = await evaluate(
          session,
          `(async () => {
            const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
            const original = navigator.clipboard;
            const copied = [];
            try {
              Object.defineProperty(navigator, 'clipboard', {
                configurable: true,
                value: {
                  writeText: async (text) => {
                    copied.push(text);
                  },
                },
              });
            } catch (error) {
              return { error: String(error) };
            }
            document.getElementById('palette-edit').click();
            document.querySelector('#palette-strip .peiq-swatch').click();
            await sleep(80);
            const hex = document.getElementById('palette-hex').value;
            const button = document.getElementById('palette-copy-hex');
            const disabled = button.disabled;
            button.click();
            await sleep(120);
            const toast = [...document.querySelectorAll('.peiq-toast--success')]
              .map((node) => node.textContent)
              .pop() ?? '';
            document.getElementById('palette-edit').click();
            Object.defineProperty(navigator, 'clipboard', { configurable: true, value: original });
            return { hex, copied, disabled, toast };
          })()`,
        );
        assert.ok(!result.error, result.error);
        assert.equal(result.disabled, false, 'the button enables with a selected color');
        assert.match(result.hex, /^#[0-9a-f]{6}$/);
        assert.deepEqual(result.copied, [result.hex]);
        assert.match(result.toast, /Copied #/);
        return result.hex;
      });

      await check('preview captions copy HEX and RGB on click', async () => {
        const result = await evaluate(
          session,
          `(async () => {
            const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
            const original = navigator.clipboard;
            const copied = [];
            Object.defineProperty(navigator, 'clipboard', {
              configurable: true,
              value: {
                writeText: async (text) => {
                  copied.push(text);
                },
              },
            });
            document.getElementById('palette-preview-open').click();
            await sleep(180);
            document.querySelector('[data-mode="column"]').click();
            for (const id of ['palette-preview-hex', 'palette-preview-rgb']) {
              const box = document.getElementById(id);
              box.checked = true;
              box.dispatchEvent(new Event('change', { bubbles: true }));
            }
            await sleep(220);
            const labels = [...document.querySelectorAll('#palette-preview-strip .peiq-palette-preview__label')];
            const hexLabel = labels.find((node) => node.dataset.copyKind === 'hex');
            const rgbLabel = labels.find((node) => node.dataset.copyKind === 'rgb');
            const values = {
              labelCount: labels.length,
              hex: hexLabel?.dataset.copyValue ?? '',
              rgb: rgbLabel?.dataset.copyValue ?? '',
              hexAria: hexLabel?.getAttribute('aria-label') ?? '',
              rgbAria: rgbLabel?.getAttribute('aria-label') ?? '',
            };
            hexLabel?.click();
            await sleep(80);
            rgbLabel?.click();
            await sleep(120);
            document.getElementById('palette-preview-close').click();
            Object.defineProperty(navigator, 'clipboard', { configurable: true, value: original });
            return { ...values, copied };
          })()`,
        );
        assert.ok(result.labelCount >= 2, 'both captions render as buttons');
        assert.match(result.hex, /^#[0-9a-f]{6}$/);
        assert.match(result.rgb, /^\d+ \d+ \d+$/);
        assert.match(result.hexAria, /^Copy #/);
        assert.match(result.rgbAria, /^Copy RGB /);
        assert.deepEqual(result.copied, [result.hex, result.rgb]);
        return `${result.hex}, ${result.rgb}`;
      });
    }

    await check(`canvas paints a preview at ${viewportWidth}px`, async () => {
      const canvas = await evaluate(
        session,
        `(() => {
          const node = document.getElementById('view-canvas');
          const context = node.getContext('2d');
          const data = context.getImageData(0, 0, node.width, node.height).data;
          let opaque = 0;
          let samples = 0;
          const colors = new Set();
          const stepX = Math.max(1, Math.floor(node.width / 24));
          const stepY = Math.max(1, Math.floor(node.height / 16));
          for (let y = 0; y < node.height; y += stepY) {
            for (let x = 0; x < node.width; x += stepX) {
              const index = (y * node.width + x) * 4;
              samples++;
              if (data[index + 3] > 0) opaque++;
              colors.add(data[index] + ',' + data[index + 1] + ',' + data[index + 2] + ',' + data[index + 3]);
            }
          }
          return {
            width: node.width,
            height: node.height,
            samples,
            opaque,
            colors: colors.size,
            cssWidth: node.getBoundingClientRect().width,
          };
        })()`,
      );
      assert.ok(canvas.width > 0 && canvas.height > 0, 'the canvas has a backing store');
      assert.ok(canvas.cssWidth > 0, 'the canvas has a layout box');
      // The fitted image sits inside the frame, so transparent letterbox pixels are
      // expected; a blank or unpainted canvas has no opaque pixels at all.
      assert.ok(canvas.opaque > 0, 'the canvas is painted, not blank');
      assert.ok(canvas.colors > 2, `expected several colors, got ${canvas.colors}`);
      return `${canvas.width}x${canvas.height}, ${canvas.opaque}/${canvas.samples} opaque samples, ${canvas.colors} colors`;
    });

    if (full) {
      await check('indexed export is validated, decodable, and compressed', async () => {
        // The preview runs from the drop until the result lands, and a click during
        // that short window is intentionally ignored with a status message. Retry
        // until the export actually starts rather than depending on a fixed delay.
        const deadline = Date.now() + CHECK_TIMEOUT;
        for (;;) {
          const linkReady = await evaluate(
            session,
            "Boolean(document.querySelector('#download-result a[download$=\"-indexed.png\"]'))",
          );
          if (linkReady) break;
          const failure = await evaluate(
            session,
            "document.querySelector('.peiq-toast--error')?.textContent ?? ''",
          );
          if (failure) throw new Error(`indexed export failed: ${failure}`);
          const idle = await evaluate(
            session,
            "(() => { const button = document.getElementById('export-indexed'); return !button.disabled; })()",
          );
          if (idle) await evaluate(session, "document.getElementById('export-indexed').click()", true);
          if (Date.now() > deadline) {
            throw new Error(`indexed export timed out after ${CHECK_TIMEOUT} ms`);
          }
          await sleep(200);
        }
        const file = await evaluate(
          session,
          `(async () => {
            const link = document.querySelector('#download-result a[download$="-indexed.png"]');
            const bytes = new Uint8Array(await (await fetch(link.href)).arrayBuffer());
            const bitmap = await createImageBitmap(new Blob([bytes], { type: 'image/png' }));
            const result = {
              name: link.download,
              size: bytes.length,
              width: bitmap.width,
              height: bitmap.height,
              signature: [...bytes.subarray(0, 8)],
              busy: document.getElementById('download-result').hasAttribute('inert'),
            };
            bitmap.close();
            return result;
          })()`,
        );
        const rawBytes = (Math.ceil((fixture.width * 4) / 8) + 1) * fixture.height;
        assert.equal(file.name.endsWith('-indexed.png'), true);
        assert.deepEqual(file.signature, [137, 80, 78, 71, 13, 10, 26, 10]);
        assert.equal(file.width, fixture.width);
        assert.equal(file.height, fixture.height);
        assert.equal(file.busy, false, 'the validated block is active after the job');
        assert.ok(
          file.size < rawBytes,
          `expected ${file.size} bytes to stay below the ${rawBytes}-byte raw stream`,
        );
        return `${file.size} bytes, raw stream ${rawBytes}`;
      });
    }

    if (full) {
      await check('palette files export PAL and ASE with validated bytes', async () => {
        const results = {};
        for (const format of ['pal', 'ase']) {
          const deadline = Date.now() + CHECK_TIMEOUT;
          for (;;) {
            const ready = await evaluate(
              session,
              `Boolean(document.querySelector('#download-result a[download$="-palette.${format}"]'))`,
            );
            if (ready) break;
            const failure = await evaluate(
              session,
              "document.querySelector('.peiq-toast--error')?.textContent ?? ''",
            );
            if (failure) throw new Error(`${format} export failed: ${failure}`);
            await evaluate(
              session,
              `(() => {
                const select = document.getElementById('palette-format');
                select.value = '${format}';
                select.dispatchEvent(new Event('change', { bubbles: true }));
                document.getElementById('export-palette').click();
              })()`,
              true,
            );
            if (Date.now() > deadline) {
              throw new Error(`${format} export timed out after ${CHECK_TIMEOUT} ms`);
            }
            await sleep(150);
          }
          results[format] = await evaluate(
            session,
            `(async () => {
              const link = document.querySelector('#download-result a[download$="-palette.${format}"]');
              const bytes = new Uint8Array(await (await fetch(link.href)).arrayBuffer());
              const view = new DataView(bytes.buffer);
              return {
                name: link.download,
                size: bytes.length,
                text: new TextDecoder().decode(bytes),
                signature: [...bytes.subarray(0, 4)],
                blocks: view.getUint32(8, false),
                hasCopy: Boolean(link.parentElement.querySelector('button')),
              };
            })()`,
          );
        }
        assert.match(results.pal.text, /^JASC-PAL\n0100\n\d+\n/);
        assert.equal(results.pal.name.endsWith('-palette.pal'), true);
        assert.equal(results.pal.hasCopy, true);
        assert.deepEqual(results.ase.signature, [65, 83, 69, 70]);
        assert.equal(results.ase.name.endsWith('-palette.ase'), true);
        assert.ok(results.ase.blocks >= 3, `expected group and colors, got ${results.ase.blocks}`);
        assert.equal(results.ase.hasCopy, false, 'binary ASE saves only');
        return `${results.pal.size} PAL bytes, ${results.ase.size} ASE bytes`;
      });
    }

    await check(`resize typing previews live and keeps the view at ${viewportWidth}px`, async () => {
      // A touch keyboard types one digit at a time, often slower than the process
      // debounce. The preview must follow those digits, and the view must remap from the
      // last zoom/pan rather than from the intermediate working image: 4 px clamps the
      // display scale, and chaining from it would land the final target at fit.
      const coverage = () =>
        evaluate(
          session,
          `(() => {
            const node = document.getElementById('view-canvas');
            const context = node.getContext('2d');
            const row = context.getImageData(0, Math.floor(node.height / 2), node.width, 1).data;
            let opaque = 0;
            for (let x = 0; x < node.width; x++) {
              if (row[x * 4 + 3] > 0) opaque++;
            }
            return { width: node.width, opaque };
          })()`,
        );

      await evaluate(
        session,
        `(() => {
          const box = document.getElementById('resize-enabled');
          if (box.checked) box.click();
          document.getElementById('fit-view').click();
          const zoom = document.getElementById('zoom-in');
          for (let step = 0; step < 3; step++) zoom.click();
          return true;
        })()`,
        true,
      );
      await waitForFrames(session);
      const before = await coverage();
      assert.equal(before.opaque, before.width, 'the zoomed image covers the middle row');

      await settlePreview(
        session,
        "document.getElementById('resize-enabled').click();",
      );

      await settlePreview(
        session,
        `(() => {
          const width = document.getElementById('resize-width');
          width.value = '4';
          width.dispatchEvent(new Event('input', { bubbles: true }));
        })();`,
      );
      const midway = await coverage();
      assert.ok(
        midway.opaque < midway.width,
        'the intermediate digit rebuilds the working image and updates the preview',
      );

      await settlePreview(
        session,
        `(() => {
          const width = document.getElementById('resize-width');
          width.value = '48';
          width.dispatchEvent(new Event('input', { bubbles: true }));
          width.dispatchEvent(new Event('change', { bubbles: true }));
        })();`,
      );
      const after = await coverage();
      assert.equal(
        after.opaque,
        after.width,
        'the final target is remapped from the anchor, not the clamped intermediate',
      );

      const restored = await evaluate(
        session,
        `(() => {
          const box = document.getElementById('resize-enabled');
          if (box.checked) box.click();
          const width = document.getElementById('resize-width');
          width.value = '96';
          width.dispatchEvent(new Event('input', { bubbles: true }));
          width.dispatchEvent(new Event('change', { bubbles: true }));
          document.getElementById('fit-view').click();
          return document.getElementById('resize-height').value;
        })()`,
        true,
      );
      assert.equal(restored, '64', 'the source size is back for the checks that follow');
      await settlePreview(session, 'document.getElementById("fit-view").click();');
      return `${before.opaque}/${before.width} -> ${midway.opaque}/${midway.width} (live) -> ${after.opaque}/${after.width} opaque`;
    });

    if (full) {
      await check('forgetting the saved session keeps the loaded image exportable', async () => {
        const result = await evaluate(
          session,
          `(async () => {
            const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
            const previous = document.querySelector(
              '#download-result a[download$="-indexed.png"]',
            );
            const previousHref = previous?.href ?? '';
            document.getElementById('session-clear').click();
            await sleep(40);
            const dialog = document.getElementById('session-clear-dialog');
            const dialogOpen = dialog.open;
            document.getElementById('session-clear-confirm').click();
            const start = Date.now();
            while (Date.now() - start < 5000) {
              if (
                !dialog.open &&
                document.getElementById('session-status')?.textContent?.includes('cleared')
              ) {
                break;
              }
              await sleep(50);
            }
            const status = document.getElementById('session-status')?.textContent ?? '';
            document.getElementById('export-indexed').click();
            const deadline = Date.now() + 15000;
            let current = previous;
            while (Date.now() < deadline) {
              current = document.querySelector('#download-result a[download$="-indexed.png"]');
              if (current && current.href !== previousHref) break;
              await sleep(100);
            }
            return {
              dialogOpen,
              cleared: status.includes('cleared'),
              changed: Boolean(current && current.href !== previousHref),
              name: current?.download ?? '',
              error: document.querySelector('.peiq-toast--error')?.textContent ?? '',
            };
          })()`,
        );
        assert.equal(result.dialogOpen, true, 'forget asks for confirmation');
        assert.equal(result.cleared, true, 'the footer reports the cleared session');
        assert.equal(result.changed, true, 'the indexed export decodes the still-loaded file');
        assert.match(result.name, /-indexed\.png$/);
        assert.equal(result.error, '', 'no export error is reported');
        return 'confirm forget -> indexed export still succeeds';
      });
    }

    if (full) {
      await check('resized output exports at the target size and warns', async () => {
        await evaluate(
          session,
          "document.getElementById('resize-enabled').click()",
          true,
        );
        await evaluate(
          session,
          `(() => {
            const width = document.getElementById('resize-width');
            width.value = '48';
            width.dispatchEvent(new Event('input', { bubbles: true }));
            width.dispatchEvent(new Event('change', { bubbles: true }));
          })()`,
          true,
        );
        await waitForExpression(
          session,
          "document.getElementById('resize-height').value === '32'",
          STARTUP_TIMEOUT,
          'derived resize height',
        );
        await sleep(500);
        const deadline = Date.now() + CHECK_TIMEOUT;
        for (;;) {
          const ready = await evaluate(
            session,
            "Boolean(document.querySelector('#download-result a[download$=\"-indexed.png\"]'))",
          );
          if (ready) break;
          const idle = await evaluate(
            session,
            "(() => { const button = document.getElementById('export-indexed'); return !button.disabled && !button.closest('[aria-busy=\"true\"]'); })()",
          );
          if (idle) {
            await evaluate(
              session,
              "document.getElementById('export-indexed').click()",
              true,
            );
          }
          if (Date.now() > deadline) {
            throw new Error(`resized export timed out after ${CHECK_TIMEOUT} ms`);
          }
          await sleep(200);
        }
        const result = await evaluate(
          session,
          `(async () => {
            const link = document.querySelector('#download-result a[download$="-indexed.png"]');
            const bytes = new Uint8Array(await (await fetch(link.href)).arrayBuffer());
            const bitmap = await createImageBitmap(new Blob([bytes], { type: 'image/png' }));
            const warning = document.querySelector('#download-result .peiq-hint--warning');
            const out = {
              width: bitmap.width,
              height: bitmap.height,
              widthField: document.getElementById('resize-width').value,
              heightField: document.getElementById('resize-height').value,
              warning: warning?.textContent ?? '',
              status: document.getElementById('statusbar').innerText,
            };
            bitmap.close();
            return out;
          })()`,
        );
        assert.equal(result.width, 48);
        assert.equal(result.height, 32);
        assert.equal(result.widthField, '48');
        assert.equal(result.heightField, '32');
        assert.match(result.warning, /48/);
        assert.match(result.warning, /32/);
        return `48×32, warning "${result.warning.trim()}"`;
      });
    }

    if (full) {
      await check('keyboard focus order reaches every control with a visible ring', async () => {
        const positive = await evaluate(
          session,
          "[...document.querySelectorAll('[tabindex]')].filter((node) => Number(node.getAttribute('tabindex')) > 0).length",
        );
        assert.equal(positive, 0, 'no positive tabindex values');

        await evaluate(
          session,
          "document.getElementById('theme-toggle').focus(); document.activeElement?.blur(); document.getElementById('theme-toggle').focus();",
        );
        /** @type {{id:string, outline:string, visible:boolean, tag:string}[]} */
        const order = [];
        for (let index = 0; index < 14; index++) {
          await pressKey(session, 'Tab', 9);
          order.push(
            await evaluate(
              session,
              `(() => {
                const node = document.activeElement;
                const style = getComputedStyle(node);
                const rect = node.getBoundingClientRect();
                return {
                  id: node.id || '',
                  tag: node.tagName,
                  outline: style.outlineStyle,
                  shadow: style.boxShadow,
                  visible: rect.width > 0 && rect.height > 0 && rect.bottom > 0 && rect.top < innerHeight,
                };
              })()`,
            ),
          );
        }
        const invisible = order.filter((entry) => !entry.visible);
        assert.deepEqual(invisible, [], 'every focused control is visible');
        const ringless = order.filter(
          (entry) => entry.outline === 'none' && entry.shadow === 'none',
        );
        assert.deepEqual(ringless, [], 'every focused control shows a focus ring');
        return `${order.length} stops: ${order.slice(0, 5).map((entry) => entry.id || entry.tag).join(' -> ')}`;
      });

      await check('divider responds to the keyboard', async () => {
        const before = await evaluate(
          session,
          "(() => { const node = document.getElementById('divider'); node.focus(); return Number(node.getAttribute('aria-valuenow')); })()",
        );
        await pressKey(session, 'ArrowRight', 39);
        const after = await evaluate(
          session,
          "Number(document.getElementById('divider').getAttribute('aria-valuenow'))",
        );
        assert.equal(after, before + 1, `expected +1% step, was ${before} then ${after}`);
        return `${before}% -> ${after}%`;
      });
    }

    await check(`layout at ${viewportWidth}x${viewportHeight}`, async () => {
      const layout = await evaluate(
        session,
        `(() => {
          const frame = document.getElementById('canvas-frame').getBoundingClientRect();
          const palette = document.querySelectorAll('#palette-strip .peiq-swatch').length;
          return {
            overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
            frameWidth: frame.width,
            frameVisible: frame.width > 0 && frame.height > 0,
            palette,
            viewport: innerWidth,
          };
        })()`,
      );
      assert.ok(layout.overflow <= 0, `horizontal overflow is ${layout.overflow}px`);
      assert.equal(layout.frameVisible, true, 'the canvas frame is visible');
      assert.ok(layout.palette >= 2, 'the palette is visible');
      assert.ok(layout.frameWidth <= layout.viewport + 1, 'the frame stays inside the viewport');
    });

    if (viewportWidth <= 480) {
      await check('touch targets stay at least 44 px at 360 px', async () => {
        const small = await evaluate(
          session,
          `(() => {
            const selectors = ['#theme-toggle', '#help-toggle', '#canvas-maximize', '#canvas-hide', '#palette-edit'];
            return selectors.map((selector) => {
              const node = document.querySelector(selector);
              if (!node) return { selector, missing: true };
              const rect = node.getBoundingClientRect();
              return { selector, width: rect.width, height: rect.height };
            }).filter((entry) => !entry.missing && (entry.height < 44 || entry.width < 44));
          })()`,
        );
        assert.deepEqual(small, [], 'every sampled control is at least 44x44');
        return '5 controls at 44x44 or larger';
      });
    }

    await check('full screen and hidden canvas work, restore with Esc, and align the freed row', async () => {
        const normal = await evaluate(
          session,
          `(() => {
            const frame = document.getElementById('canvas-frame').getBoundingClientRect();
            return { x: frame.x, y: frame.y, width: frame.width, height: frame.height };
          })()`,
        );
        await evaluate(session, "document.getElementById('canvas-maximize').click()", true);
        await sleep(150);
        const max = await evaluate(
          session,
          `(() => {
            const frame = document.getElementById('canvas-frame').getBoundingClientRect();
            const exit = document.getElementById('canvas-exit');
            const rect = exit.getBoundingClientRect();
            return {
              stage: document.documentElement.dataset.stage,
              frame: { x: frame.x, y: frame.y, width: frame.width, height: frame.height },
              viewport: { width: innerWidth, height: innerHeight },
              active: document.activeElement?.id ?? '',
              exitVisible: rect.width > 0 && rect.height > 0,
              paletteHidden: getComputedStyle(document.querySelector('.peiq-palette-panel')).display === 'none',
            };
          })()`,
        );
        assert.equal(max.stage, 'max');
        assert.ok(Math.abs(max.frame.width - max.viewport.width) <= 1, 'the frame fills the width');
        assert.ok(Math.abs(max.frame.height - max.viewport.height) <= 1, 'the frame fills the height');
        assert.equal(max.exitVisible, true, 'the exit control is visible');
        assert.equal(max.active, 'canvas-exit', 'focus moves into the overlay');
        assert.equal(max.paletteHidden, true, 'the palette gives its space to the overlay');

        await pressKey(session, 'Escape', 27);
        const restored = await evaluate(
          session,
          `(() => {
            const frame = document.getElementById('canvas-frame').getBoundingClientRect();
            return {
              stage: document.documentElement.dataset.stage,
              active: document.activeElement?.id ?? '',
              frame: { x: frame.x, y: frame.y, width: frame.width, height: frame.height },
            };
          })()`,
        );
        assert.equal(restored.stage, 'normal');
        assert.equal(restored.active, 'canvas-maximize', 'focus returns to the opener');
        assert.ok(Math.abs(restored.frame.width - normal.width) <= 1, 'the frame returns to its slot');
        assert.ok(Math.abs(restored.frame.height - normal.height) <= 1);

        await evaluate(session, "document.getElementById('canvas-hide').click()", true);
        await sleep(150);
        const hidden = await evaluate(
          session,
          `(() => {
            const palette = document.querySelector('.peiq-palette-panel').getBoundingClientRect();
            const exportPanel = document.querySelector('.peiq-export-panel').getBoundingClientRect();
            const strip = document.getElementById('palette-strip');
            return {
              stage: document.documentElement.dataset.stage,
              frame: getComputedStyle(document.getElementById('canvas-frame')).display,
              palette: getComputedStyle(document.querySelector('.peiq-palette-panel')).display,
              paletteTop: palette.top,
              exportTop: exportPanel.top,
              stripMaxHeight: getComputedStyle(strip).maxHeight,
              stripClientHeight: strip.clientHeight,
              stripScrollHeight: strip.scrollHeight,
            };
          })()`,
        );
        assert.equal(hidden.stage, 'hidden');
        assert.equal(hidden.frame, 'none', 'hiding removes the canvas');
        assert.notEqual(hidden.palette, 'none', 'the palette keeps the freed row');
        if (viewportWidth >= 980) {
          assert.ok(
            Math.abs(hidden.paletteTop - hidden.exportTop) <= 1,
            `the palette starts on the export edge, delta ${hidden.paletteTop - hidden.exportTop}px`,
          );
          assert.equal(hidden.stripMaxHeight, 'none', 'the strip uses the freed height');
          assert.ok(
            hidden.stripClientHeight > 196,
            `the strip grows past the old 196 px cap, was ${hidden.stripClientHeight}px`,
          );
          const closed = await evaluate(
            session,
            `(() => {
              document.getElementById('rail-toggle').click();
              const palette = document.querySelector('.peiq-palette-panel').getBoundingClientRect();
              const exportPanel = document.querySelector('.peiq-export-panel').getBoundingClientRect();
              return {
                delta: palette.top - exportPanel.top,
                rail: document.documentElement.dataset.rail,
              };
            })()`,
          );
          assert.equal(closed.rail, 'closed');
          assert.ok(
            Math.abs(closed.delta) <= 1,
            `the palette stays on the export edge without the rail, delta ${closed.delta}px`,
          );
          await evaluate(session, "document.getElementById('rail-toggle').click()");
        }
        await pressKey(session, 'Escape', 27);
        assert.equal(
          await evaluate(session, 'document.documentElement.dataset.stage'),
          'normal',
        );

        await navigate();
        const afterReload = await evaluate(
          session,
          `(() => ({
            stage: document.documentElement.dataset.stage ?? '',
            stored: [...Object.keys(localStorage), ...Object.keys(sessionStorage)].filter((key) => /stage/i.test(key)),
          }))()`,
        );
        assert.ok(
          afterReload.stage === 'normal' || afterReload.stage === '',
          'a reload starts in the normal frame',
        );
        assert.deepEqual(afterReload.stored, [], 'the stage is never persisted');
        return 'max -> Esc, hidden -> Esc, reload normal';
      });

    if (full) {
      await check('a failed session restore clears the record and leaves the app usable', async () => {
        await evaluate(
          session,
          `(async () => {
            const openDatabase = () =>
              new Promise((resolve, reject) => {
                const request = indexedDB.open('peiq-session', 1);
                request.onupgradeneeded = () => {
                  if (!request.result.objectStoreNames.contains('session')) {
                    request.result.createObjectStore('session');
                  }
                };
                request.onsuccess = () => resolve(request.result);
                request.onerror = () => reject(request.error);
              });
            const db = await openDatabase();
            const record = {
              version: 2,
              image: {
                name: 'broken.png',
                type: 'image/png',
                size: 8,
                bytes: new TextEncoder().encode('not a png').buffer,
              },
              state: {
                settings: {
                  mode: 'extract',
                  method: 'popularity',
                  colors: 8,
                  space: 'srgb',
                  palette: 'pico-8',
                  dither: 'none',
                  strength: 80,
                  serpentine: true,
                  edgeStop: 50,
                  alphaThreshold: 128,
                  transparentIndex: -1,
                  sortOrder: 'source',
                  resize: false,
                  resizeSide: 'width',
                  resizeValue: 96,
                  resizeKernel: 'area',
                  resizePalette: 'output',
                },
                paletteValue: 'pico-8',
                paletteName: 'PICO-8',
                palette: [],
                paletteEdited: false,
                sortOrder: 'source',
                selectedId: null,
                transparentId: null,
                markers: [],
                editing: false,
                history: { past: [], future: [] },
              },
            };
            await new Promise((resolve, reject) => {
              const tx = db.transaction('session', 'readwrite');
              tx.objectStore('session').put(record, 'current');
              tx.oncomplete = resolve;
              tx.onerror = () => reject(tx.error);
              tx.onabort = () => reject(tx.error);
            });
            db.close();
            return true;
          })()`,
        );
        await navigate();
        await waitForExpression(
          session,
          "Boolean(document.querySelector('.peiq-toast--error')?.textContent.includes('restored'))",
          STARTUP_TIMEOUT,
          'restore failure toast',
        );
        const cleared = await evaluate(
          session,
          `(async () => {
            const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
            const read = () =>
              new Promise((resolve, reject) => {
                const request = indexedDB.open('peiq-session', 1);
                request.onupgradeneeded = () => {
                  if (!request.result.objectStoreNames.contains('session')) {
                    request.result.createObjectStore('session');
                  }
                };
                request.onsuccess = () => {
                  const db = request.result;
                  const tx = db.transaction('session', 'readonly');
                  const get = tx.objectStore('session').get('current');
                  get.onsuccess = () => {
                    db.close();
                    resolve(get.result ?? null);
                  };
                  get.onerror = () => reject(get.error);
                };
                request.onerror = () => reject(request.error);
              });
            const start = Date.now();
            while (Date.now() - start < 3000) {
              if ((await read()) === null) return true;
              await sleep(50);
            }
            return false;
          })()`,
        );
        assert.equal(cleared, true, 'the unusable saved record is removed');
        await evaluate(
          session,
          `(async () => {
            const binary = Uint8Array.from(atob(${JSON.stringify(fixtureBase64)}), (c) => c.charCodeAt(0));
            const file = new File([binary], 'browser-check.png', { type: 'image/png' });
            const transfer = new DataTransfer();
            transfer.items.add(file);
            document.dispatchEvent(new DragEvent('drop', {
              bubbles: true,
              cancelable: true,
              dataTransfer: transfer,
            }));
            return true;
          })()`,
          true,
        );
        await waitForExpression(
          session,
          `(() => {
            const workspace = document.getElementById('workspace');
            return Boolean(
              workspace &&
                !workspace.hidden &&
                !document.getElementById('export-indexed').disabled,
            );
          })()`,
          CHECK_TIMEOUT,
          'recovery after failed restore',
        );
        return 'failed restore -> record cleared -> new image loads';
      });
    }

    if (full) {
      await check('a legacy session read yields to a newer user drop', async () => {
        let delayScript = '';
        try {
          const added = await session.send('Page.addScriptToEvaluateOnNewDocument', {
          source: `(() => {
            const original = Blob.prototype.arrayBuffer;
            Blob.prototype.arrayBuffer = function () {
              if (this.size !== 7) return original.call(this);
              globalThis.__legacyReadStarted = true;
              return new Promise((resolve) =>
                setTimeout(async () => {
                  const bytes = await original.call(this);
                  globalThis.__legacyReadDone = true;
                  resolve(bytes);
                }, 1200),
              );
            };
          })();`,
        });
        delayScript = added.identifier;
        await evaluate(
          session,
          `(async () => {
            const openDatabase = () =>
              new Promise((resolve, reject) => {
                const request = indexedDB.open('peiq-session', 1);
                request.onupgradeneeded = () => {
                  if (!request.result.objectStoreNames.contains('session')) {
                    request.result.createObjectStore('session');
                  }
                };
                request.onsuccess = () => resolve(request.result);
                request.onerror = () => reject(request.error);
              });
            const db = await openDatabase();
            const record = {
              version: 1,
              image: {
                name: 'legacy.png',
                type: 'image/png',
                size: 7,
                blob: new Blob([new Uint8Array([1, 2, 3, 4, 5, 6, 7])], { type: 'image/png' }),
              },
              state: {
                settings: {
                  mode: 'extract',
                  method: 'popularity',
                  colors: 8,
                  space: 'srgb',
                  palette: 'pico-8',
                  dither: 'none',
                  strength: 80,
                  serpentine: true,
                  edgeStop: 50,
                  alphaThreshold: 128,
                  transparentIndex: -1,
                  sortOrder: 'source',
                  resize: false,
                  resizeSide: 'width',
                  resizeValue: 96,
                  resizeKernel: 'area',
                  resizePalette: 'output',
                },
                paletteValue: 'pico-8',
                paletteName: 'PICO-8',
                palette: [],
                paletteEdited: false,
                sortOrder: 'source',
                selectedId: null,
                transparentId: null,
                markers: [],
                editing: false,
                history: { past: [], future: [] },
              },
            };
            await new Promise((resolve, reject) => {
              const tx = db.transaction('session', 'readwrite');
              tx.objectStore('session').put(record, 'current');
              tx.oncomplete = resolve;
              tx.onerror = () => reject(tx.error);
              tx.onabort = () => reject(tx.error);
            });
            db.close();
            return true;
          })()`,
        );
          await navigate();
          await waitForExpression(
            session,
            'globalThis.__legacyReadStarted === true',
            STARTUP_TIMEOUT,
            'legacy blob read start',
          );
        await evaluate(
          session,
          `(async () => {
            const binary = Uint8Array.from(atob(${JSON.stringify(fixtureBase64)}), (c) => c.charCodeAt(0));
            const file = new File([binary], 'browser-check.png', { type: 'image/png' });
            const transfer = new DataTransfer();
            transfer.items.add(file);
            document.dispatchEvent(new DragEvent('drop', {
              bubbles: true,
              cancelable: true,
              dataTransfer: transfer,
            }));
            return true;
          })()`,
          true,
        );
        await waitForExpression(
          session,
          `Boolean(
            !document.getElementById('workspace').hidden &&
              !document.getElementById('export-indexed').disabled,
          )`,
          CHECK_TIMEOUT,
          'user drop during legacy restore',
        );
        await waitForExpression(
          session,
          'globalThis.__legacyReadDone === true',
          STARTUP_TIMEOUT,
          'legacy blob read completion',
        );
        await waitForFrames(session);
        const state = await evaluate(
          session,
          `(() => ({
            method: document.getElementById('method').value,
            colors: document.getElementById('colors').value,
            status: document.getElementById('statusbar').innerText,
            swatches: document.querySelectorAll('#palette-strip .peiq-swatch').length,
            error: document.querySelector('.peiq-toast--error')?.textContent ?? '',
            workspaceVisible: !document.getElementById('workspace').hidden,
          }))()`,
        );
        assert.equal(state.method, 'wu', 'the stale legacy settings are not applied');
        assert.equal(state.colors, '16');
        assert.match(
          state.status,
          /96×64/,
          `the user image stays loaded (${state.status})`,
        );
        assert.ok(state.swatches >= 2, 'the user image preview stays painted');
        assert.equal(state.workspaceVisible, true);
        assert.equal(state.error, '', 'no restore error replaces the user image');
        return 'legacy blob read -> user drop wins';
        } finally {
          if (delayScript) {
            await session.send('Page.removeScriptToEvaluateOnNewDocument', {
              identifier: delayScript,
            });
          }
        }
      });
    }

    await check(`no console errors at ${viewportWidth}px`, async () => {
      assert.deepEqual(pageErrors, []);
      return 'clean';
    });
  } finally {
    session?.close();
    if (browser) {
      if (browser.exitCode === null) {
        const exited = new Promise((resolve) => browser?.once('exit', resolve));
        if (process.platform === 'win32') {
          spawnSync('taskkill', ['/pid', String(browser.pid), '/T', '/F'], {
            stdio: 'ignore',
            windowsHide: true,
          });
        } else {
          browser.kill('SIGTERM');
        }
        await Promise.race([exited, sleep(3000)]);
      }
    }
    if (server) {
      if (process.platform === 'win32') {
        spawnSync('taskkill', ['/pid', String(server.pid), '/T', '/F'], {
          stdio: 'ignore',
          windowsHide: true,
        });
      } else {
        server.kill('SIGTERM');
      }
    }
    await rm(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 500 }).catch(() => {
      // Chrome can keep a lock on its profile for a moment after exit; the temp
      // directory is disposable and the OS cleans it on the next sweep.
    });
  }
}

async function main() {
  console.log('browser check: headless Chrome smoke suite');
  try {
    await runViewport(1280, 900, true);
    await runViewport(360, 800, false);
  } catch (error) {
    const failure = error instanceof Error ? error : new Error(String(error));
    results.push({ name: 'browser launch', ok: false, error: failure });
    console.log(`not ok - browser launch: ${failure.message}`);
  }

  const failed = results.filter((result) => !result.ok);
  const passed = results.length - failed.length;
  console.log(`browser check: ${passed} passed, ${failed.length} failed`);
  if (failed.length > 0) {
    for (const result of failed) {
      console.log(`\n${result.name}\n${result.error?.stack ?? result.error?.message ?? 'failed'}`);
    }
    process.exitCode = 1;
  }
}

await main();
