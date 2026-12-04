// @ts-check
/**
 * Capture the two README screenshots from a clean browser session.
 *
 * Usage:
 *   node tools/capture-scenes.mjs --source <hydrangea.png> [--out <dir>]
 *
 * The source is the 779x465 hydrangea image used by the README scenes. It is not part
 * of the repository; pass the owner-supplied file explicitly. The tool starts its own
 * static server and headless Chrome with a throwaway profile, so an existing session or
 * dev server cannot change the captured state. The output defaults to
 * `assets/screenshots`; use a temporary directory while reviewing a visual change.
 */
import { execFileSync, spawn } from 'node:child_process';
import { createServer } from 'node:net';
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const scenes = {
  workspace: path.join(repoRoot, 'tools', 'scenes', 'workspace.js'),
  map: path.join(repoRoot, 'tools', 'scenes', 'map.js'),
};

/**
 * @param {number} ms
 */
function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * @param {string} text
 */
function usage(text = '') {
  if (text) console.error(text);
  console.error(
    'Usage: node tools/capture-scenes.mjs --source <hydrangea.png> [--out <dir>]',
  );
  process.exit(1);
}

/**
 * @returns {Promise<number>}
 */
function freePort() {
  return new Promise((resolve, reject) => {
    const probe = createServer();
    probe.once('error', reject);
    probe.listen(0, '127.0.0.1', () => {
      const address = probe.address();
      if (!address || typeof address === 'string') {
        probe.close();
        reject(new Error('could not reserve a port'));
        return;
      }
      const port = address.port;
      probe.close(() => resolve(port));
    });
  });
}

/**
 * @param {string} url
 * @param {number} timeoutMs
 */
async function waitForUrl(url, timeoutMs) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const response = await fetch(url);
      if (response.ok) return;
    } catch {
      // The server or browser is still starting.
    }
    await delay(150);
  }
  throw new Error(`timed out waiting for ${url}`);
}

/** @returns {string} */
function findChrome() {
  const configured = process.env.CHROME_PATH;
  if (configured) {
    if (!existsSync(configured)) {
      throw new Error(`CHROME_PATH points at a missing file: ${configured}`);
    }
    return configured;
  }

  /** @type {string[]} */
  const absolute = [];
  if (process.platform === 'win32') {
    const programFiles = process.env.PROGRAMFILES ?? 'C:\\Program Files';
    const programFilesX86 = process.env['PROGRAMFILES(X86)'] ?? 'C:\\Program Files (x86)';
    const localAppData = process.env.LOCALAPPDATA ?? '';
    absolute.push(
      path.join(programFiles, 'Google', 'Chrome', 'Application', 'chrome.exe'),
      path.join(programFilesX86, 'Google', 'Chrome', 'Application', 'chrome.exe'),
      path.join(localAppData, 'Google', 'Chrome', 'Application', 'chrome.exe'),
      path.join(programFiles, 'Microsoft', 'Edge', 'Application', 'msedge.exe'),
      path.join(programFilesX86, 'Microsoft', 'Edge', 'Application', 'msedge.exe'),
    );
  } else if (process.platform === 'darwin') {
    absolute.push(
      '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
      '/Applications/Chromium.app/Contents/MacOS/Chromium',
      '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
    );
  } else {
    absolute.push(
      '/usr/bin/google-chrome',
      '/usr/bin/google-chrome-stable',
      '/usr/bin/chromium',
      '/usr/bin/chromium-browser',
      '/snap/bin/chromium',
      '/opt/google/chrome/chrome',
      '/usr/bin/microsoft-edge',
    );
  }
  for (const file of absolute) {
    if (existsSync(file)) return file;
  }

  const names =
    process.platform === 'win32'
      ? ['chrome.exe', 'msedge.exe']
      : ['google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser', 'microsoft-edge'];
  for (const directory of (process.env.PATH ?? '').split(path.delimiter)) {
    if (!directory) continue;
    for (const name of names) {
      const file = path.join(directory, name);
      if (existsSync(file)) return file;
    }
  }
  throw new Error('Chrome or Edge was not found. Install one or set CHROME_PATH.');
}

/**
 * @param {import('node:child_process').ChildProcess|null} child
 */
function stopProcess(child) {
  if (!child || child.exitCode !== null) return;
  if (process.platform === 'win32') {
    try {
      execFileSync('taskkill', ['/PID', String(child.pid), '/T', '/F'], { stdio: 'ignore' });
    } catch {
      // The process may have exited between the check and the kill.
    }
    return;
  }
  try {
    child.kill('SIGTERM');
  } catch {
    // The process may have exited between the check and the kill.
  }
}

/**
 * @param {string[]} args
 * @returns {string}
 */
function cdp(args) {
  try {
    return execFileSync(process.execPath, [path.join(repoRoot, 'tools', 'cdp.mjs'), ...args], {
      cwd: repoRoot,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    });
  } catch (error) {
    const detail =
      error && typeof error === 'object' && 'stderr' in error
        ? String(error.stderr || '')
        : '';
    throw new Error(`cdp ${args[0]} failed${detail ? `: ${detail.trim()}` : ''}`);
  }
}

async function main() {
  /** @type {string} */
  let source = '';
  /** @type {string} */
  let out = 'assets/screenshots';
  const args = process.argv.slice(2);
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === '--source') {
      source = args[++i] ?? '';
    } else if (arg.startsWith('--source=')) {
      source = arg.slice('--source='.length);
    } else if (arg === '--out') {
      out = args[++i] ?? '';
    } else if (arg.startsWith('--out=')) {
      out = arg.slice('--out='.length);
    } else if (arg === '--help' || arg === '-h') {
      usage();
    } else {
      usage(`unknown argument: ${arg}`);
    }
  }
  if (!source || !out) usage('missing --source or --out');
  source = path.resolve(source);
  if (!existsSync(source)) usage(`source not found: ${source}`);
  if (path.extname(source).toLowerCase() !== '.png') {
    usage('source must be a PNG file');
  }
  const outDir = path.isAbsolute(out) ? out : path.join(repoRoot, out);

  const tmpSource = path.join(repoRoot, 'tmp', 'capture-source.png');
  const profile = mkdtempSync(path.join(tmpdir(), 'peiq-capture-'));
  const navFile = path.join(tmpdir(), `peiq-capture-nav-${process.pid}.json`);
  /** @type {import('node:child_process').ChildProcess|null} */
  let server = null;
  /** @type {import('node:child_process').ChildProcess|null} */
  let chrome = null;

  try {
    mkdirSync(path.dirname(tmpSource), { recursive: true });
    copyFileSync(source, tmpSource);
    mkdirSync(outDir, { recursive: true });

    const serverPort = await freePort();
    const origin = `http://127.0.0.1:${serverPort}`;
    server = spawn(
      process.execPath,
      [
        path.join(repoRoot, 'tools', 'dev-server.mjs'),
        String(serverPort),
        '--host=127.0.0.1',
      ],
      { cwd: repoRoot, stdio: 'ignore', windowsHide: true },
    );
    await waitForUrl(`${origin}/`, 15000);

    const debugPort = await freePort();
    const chromePath = findChrome();
    const extraFlags = (process.env.PEIQ_CHROME_FLAGS ?? '')
      .split(/\s+/)
      .filter(Boolean);
    chrome = spawn(
      chromePath,
      [
        '--headless=new',
        `--remote-debugging-port=${debugPort}`,
        `--user-data-dir=${profile}`,
        '--disable-gpu',
        '--hide-scrollbars',
        '--no-first-run',
        '--no-default-browser-check',
        ...extraFlags,
        'about:blank',
      ],
      { cwd: repoRoot, stdio: 'ignore', windowsHide: true },
    );
    await waitForUrl(`http://127.0.0.1:${debugPort}/json/version`, 15000);

    writeFileSync(
      navFile,
      JSON.stringify({ url: `${origin}/?capture=${Date.now()}` }),
      'utf8',
    );
    cdp(['call', 'Page.navigate', `@${navFile}`, `--port=${debugPort}`]);
    await delay(800);

    const workspace = JSON.parse(
      cdp([
        'eval',
        scenes.workspace,
        '--width=1440',
        '--height=900',
        `--port=${debugPort}`,
      ]),
    );
    if (!Array.isArray(workspace.palette) || workspace.palette.length === 0) {
      throw new Error('the workspace scene did not load a palette');
    }
    cdp([
      'shot',
      path.join(outDir, 'workspace-dark.png'),
      '--width=1440',
      '--height=900',
      `--port=${debugPort}`,
    ]);

    const map = JSON.parse(
      cdp([
        'eval',
        scenes.map,
        '--width=1440',
        '--height=900',
        `--port=${debugPort}`,
      ]),
    );
    if (!String(map.count).includes('Game Boy')) {
      throw new Error(`the map scene selected "${map.count}"`);
    }
    cdp([
      'shot',
      path.join(outDir, 'map-dither-dark.png'),
      '--width=1440',
      '--height=900',
      `--port=${debugPort}`,
    ]);

    console.log(`capture: ${path.join(outDir, 'workspace-dark.png')}`);
    console.log(`capture: ${path.join(outDir, 'map-dither-dark.png')}`);
  } finally {
    stopProcess(chrome);
    stopProcess(server);
    await delay(300);
    try {
      rmSync(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
    } catch {
      // Chrome can keep a lock briefly; the OS temp directory is disposable.
    }
    rmSync(navFile, { force: true });
    rmSync(tmpSource, { force: true });
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
