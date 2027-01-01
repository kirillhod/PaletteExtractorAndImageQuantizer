// @ts-check
/**
 * Minimal Chrome DevTools Protocol client for manual PEIQ UI checks.
 * Dev tooling only: it talks to a local Chrome and never ships with the site.
 *
 * Start Chrome first:
 *   chrome --headless=new --remote-debugging-port=9229 --user-data-dir=<temp>
 *
 * Usage:
 *   node tools/cdp.mjs eval <script.js> [--width=360] [--height=800] [--dpr=3] [--port=9229]
 *   node tools/cdp.mjs call <Domain.method> [json|@params.json] [--port=9229]
 *   node tools/cdp.mjs shot <out.png> [--width=1280] [--height=900] [--dpr=1]
 *
 * `eval` runs the file as one expression with top-level await support:
 *   (async () => ({ title: document.title }))()
 *
 * The same module exports the browser discovery and socket helpers used by the smoke
 * suite and the screenshot capture tool.
 */
import fs from 'node:fs';
import { createServer } from 'node:net';
import path from 'node:path';
import process from 'node:process';
import { pathToFileURL } from 'node:url';

/**
 * @param {number} ms
 */
export function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Reserve an ephemeral loopback port.
 * @param {string} [host]
 * @returns {Promise<number>}
 */
export function freePort(host = '127.0.0.1') {
  return new Promise((resolve, reject) => {
    const server = createServer();
    server.unref();
    server.on('error', reject);
    server.listen(0, host, () => {
      const address = server.address();
      if (!address || typeof address === 'string') {
        reject(new Error('could not allocate a port'));
        return;
      }
      const { port } = address;
      server.close(() => resolve(port));
    });
  });
}

/** @returns {Promise<string>} */
export async function findChrome() {
  const configured = process.env.CHROME_PATH;
  if (configured) {
    if (fs.existsSync(configured)) return configured;
    throw new Error(`CHROME_PATH points at a missing file: ${configured}`);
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
    if (fs.existsSync(file)) return file;
  }

  const names =
    process.platform === 'win32'
      ? ['chrome.exe', 'msedge.exe']
      : ['google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser', 'microsoft-edge'];
  for (const directory of (process.env.PATH ?? '').split(path.delimiter)) {
    if (!directory) continue;
    for (const name of names) {
      const file = path.join(directory, name);
      if (fs.existsSync(file)) return file;
    }
  }
  throw new Error(
    'Chrome or Edge was not found. Install one or set CHROME_PATH to the executable.',
  );
}

/**
 * Wait until an HTTP endpoint responds successfully.
 * @param {string} url
 * @param {number} timeoutMs
 */
export async function waitForUrl(url, timeoutMs) {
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

/**
 * Minimal Chrome DevTools Protocol client. The argument is the page target's
 * `webSocketDebuggerUrl`.
 *
 * @param {string} url
 */
export async function connect(url) {
  const socket = new WebSocket(url);
  await new Promise((resolve, reject) => {
    socket.addEventListener('open', resolve, { once: true });
    socket.addEventListener('error', () => reject(new Error('CDP socket failed')), {
      once: true,
    });
  });

  let nextId = 0;
  /** @type {Map<number, { resolve:(value:any)=>void, reject:(error:Error)=>void }>} */
  const pending = new Map();
  /** @type {Map<string, ((params:any)=>void)[]>} */
  const listeners = new Map();

  socket.addEventListener('message', (event) => {
    const message = JSON.parse(String(event.data));
    if (message.id) {
      const entry = pending.get(message.id);
      if (!entry) return;
      pending.delete(message.id);
      if (message.error) entry.reject(new Error(`${message.error.message} (${message.method ?? ''})`));
      else entry.resolve(message.result);
      return;
    }
    const handlers = listeners.get(message.method);
    if (handlers) for (const handler of handlers) handler(message.params);
  });
  socket.addEventListener('close', () => {
    for (const entry of pending.values()) entry.reject(new Error('CDP socket closed'));
    pending.clear();
  });

  /**
   * @param {string} method
   * @param {Record<string, unknown>} [params]
   * @returns {Promise<any>}
   */
  function send(method, params = {}) {
    const id = ++nextId;
    return new Promise((resolve, reject) => {
      pending.set(id, { resolve, reject });
      socket.send(JSON.stringify({ id, method, params }));
    });
  }

  /**
   * @param {string} method
   * @param {(params:any)=>void} handler
   */
  function on(method, handler) {
    const handlers = listeners.get(method) ?? [];
    handlers.push(handler);
    listeners.set(method, handlers);
  }

  return { send, on, close: () => socket.close() };
}

/**
 * Run the command-line client against a page target on the given port.
 * @param {number} port
 */
async function connectToPage(port) {
  const targets = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
  const target = targets.find((entry) => entry.type === 'page');
  if (!target) throw new Error(`No page target on port ${port}`);
  return connect(target.webSocketDebuggerUrl);
}

async function runCli(argv) {
  /** @type {Record<string,string>} */
  const flags = {};
  /** @type {string[]} */
  const rest = [];
  for (const arg of argv) {
    if (arg.startsWith('--')) {
      const [key, value = 'true'] = arg.slice(2).split('=');
      flags[key] = value;
    } else {
      rest.push(arg);
    }
  }

  const [command, ...params] = rest;
  const port = Number(flags.port ?? 9229);
  if (!command) {
    console.error('Usage: cdp.mjs eval <file.js> | call <Domain.method> [json] | shot <out.png>');
    process.exit(1);
  }

  const session = await connectToPage(port);
  try {
    if (command === 'call') {
      const [method, json = '{}'] = params;
      if (!method) throw new Error('call needs a method');
      const text = json.startsWith('@') ? fs.readFileSync(json.slice(1), 'utf8') : json;
      console.log(JSON.stringify(await session.send(method, JSON.parse(text)), null, 2));
    } else if (command === 'eval') {
      const [file] = params;
      if (!file) throw new Error('eval needs a script file');
      const viewportWidth = Number(flags.width ?? 0);
      if (viewportWidth > 0) {
        await session.send('Emulation.setDeviceMetricsOverride', {
          width: viewportWidth,
          height: Number(flags.height ?? 800),
          deviceScaleFactor: Number(flags.dpr ?? 1),
          mobile: viewportWidth < 600,
        });
        await delay(350);
      }
      const result = await session.send('Runtime.evaluate', {
        expression: fs.readFileSync(file, 'utf8'),
        awaitPromise: true,
        returnByValue: true,
        userGesture: true,
      });
      if (result.exceptionDetails) {
        throw new Error(
          result.exceptionDetails.exception?.description ?? result.exceptionDetails.text,
        );
      }
      console.log(JSON.stringify(result.result.value, null, 2));
    } else if (command === 'shot') {
      const [out] = params;
      if (!out) throw new Error('shot needs an output path');
      const width = Number(flags.width ?? 1280);
      const height = Number(flags.height ?? 900);
      await session.send('Emulation.setDeviceMetricsOverride', {
        width,
        height,
        deviceScaleFactor: Number(flags.dpr ?? 1),
        mobile: width < 600,
      });
      const shot = await session.send('Page.captureScreenshot', { format: 'png' });
      fs.writeFileSync(out, Buffer.from(shot.data, 'base64'));
      console.log(out);
    } else {
      throw new Error(`Unknown command: ${command}`);
    }
  } finally {
    session.close();
  }
}

if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) {
  await runCli(process.argv.slice(2));
}
