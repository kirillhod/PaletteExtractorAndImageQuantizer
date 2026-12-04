// @ts-check
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const root = new URL('../', import.meta.url);
const html = fs.readFileSync(new URL('index.html', root), 'utf8');

/** @param {string} start @param {string} end */
function sliceBetween(start, end) {
  const from = html.indexOf(start);
  const to = html.indexOf(end);
  assert.ok(from >= 0 && to > from, `missing section: ${start}`);
  return html.slice(from, to);
}

test('Help explains extraction methods as well as mapping', () => {
  for (const key of [
    'help.extractTitle',
    'help.extractPopularityText',
    'help.extractMedianText',
    'help.extractWuText',
    'help.extractOctreeText',
    'help.extractKmeansText',
  ]) {
    assert.match(html, new RegExp(`data-i18n="${key}"`), key);
  }
  const help = sliceBetween('id="help-drawer"', 'id="palette-preview"');
  assert.match(help, /data-i18n="help.mapTitle"/);
  assert.match(help, /data-i18n="help.extractTitle"/);
});

test('Help covers output resize between extraction and mapping', () => {
  const help = sliceBetween('id="help-drawer"', 'id="palette-preview"');
  for (const key of [
    'help.resizeTitle',
    'help.resizeSize',
    'help.resizeKernel',
    'help.resizePalette',
    'help.resizeExport',
  ]) {
    assert.match(help, new RegExp(`data-i18n="${key}"`), key);
  }
  const extract = help.indexOf('data-i18n="help.extractTitle"');
  const resize = help.indexOf('data-i18n="help.resizeTitle"');
  const map = help.indexOf('data-i18n="help.mapTitle"');
  assert.ok(
    extract >= 0 && resize > extract && map > resize,
    'output resize sits after extraction and before mapping',
  );
});

test('Help uses the sectioned guide structure', () => {
  const help = sliceBetween('id="help-drawer"', 'id="palette-preview"');
  const sections = [...help.matchAll(/<section class="peiq-help-section">/g)];
  assert.equal(sections.length, 10, 'expected ten guide sections');
  for (const className of [
    'peiq-help-flow',
    'peiq-help-steps',
    'peiq-help-methods',
    'peiq-help-facts',
    'peiq-help-split',
    'peiq-help-metrics',
    'peiq-help-list',
  ]) {
    assert.match(help, new RegExp(`class="${className}"`), className);
  }
});

test('the Help version note describes the build, not a changelog', () => {
  const note = /'help\.current':\s*'([^']*)'/;
  for (const [file, expected] of [
    ['messages.en.js', /palette compiler/i],
    ['messages.ru.js', /компилятор палитр/i],
  ]) {
    const source = fs.readFileSync(new URL(`js/content/${file}`, root), 'utf8');
    const match = source.match(note);
    assert.ok(match, `missing help.current in ${file}`);
    assert.match(match[1], expected, `${file} names the product`);
    assert.doesNotMatch(match[1], /\badds\b|добавляет/i, `${file} is not a changelog`);
  }
});

test('saved-session clearing sits in the footer behind a confirmation dialog', () => {
  const footer = sliceBetween('<footer', '</footer>');
  assert.match(footer, /id="session-clear"/);
  assert.match(footer, /aria-controls="session-clear-dialog"/);

  const help = sliceBetween('id="help-drawer"', 'id="palette-preview"');
  assert.doesNotMatch(help, /id="session-clear"/);

  assert.match(html, /<dialog[^>]*id="session-clear-dialog"/);
  assert.match(html, /id="session-clear-cancel"[^>]*autofocus/);
  assert.match(html, /id="session-clear-confirm"[^>]*value="confirm"/);
});
