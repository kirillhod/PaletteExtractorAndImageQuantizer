// @ts-check
import test from 'node:test';
import assert from 'node:assert/strict';

import { acceptedColorCount, normalizeMethod } from '../js/ui/controls.js';

test('every extractor select value reaches its own algorithm', () => {
  for (const method of ['popularity', 'median-cut', 'wu', 'octree', 'kmeans']) {
    assert.equal(normalizeMethod(method), method);
  }
  assert.equal(normalizeMethod('unknown'), 'wu');
  assert.equal(normalizeMethod(undefined), 'wu');
});

test('partial or out-of-range color-count text is not accepted yet', () => {
  assert.equal(acceptedColorCount(''), null);
  assert.equal(acceptedColorCount('1'), null);
  assert.equal(acceptedColorCount('300'), null);
  assert.equal(acceptedColorCount('abc'), null);
  assert.equal(acceptedColorCount('2'), 2);
  assert.equal(acceptedColorCount('16'), 16);
  assert.equal(acceptedColorCount('16.5'), 17);
  assert.equal(acceptedColorCount('256'), 256);
});
