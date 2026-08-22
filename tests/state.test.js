import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pushHistory } from '../src/services/history.js';
import { createStore } from '../src/services/storage.js';
import { selectPattern, canVibrate, vibrate } from '../src/services/haptics.js';
import { isLow, appendSample, downsample } from '../src/services/battery.js';
import { HAPTICS } from '../src/config.js';

// --- history -------------------------------------------------------------
test('pushHistory is newest-first and capped', () => {
  let h = [];
  h = pushHistory(h, 'a', 3);
  h = pushHistory(h, 'b', 3);
  h = pushHistory(h, 'c', 3);
  assert.deepEqual(h, ['c', 'b', 'a']);
  h = pushHistory(h, 'd', 3);
  assert.deepEqual(h, ['d', 'c', 'b']);
});

test('pushHistory does not mutate the input', () => {
  const orig = ['a'];
  pushHistory(orig, 'b', 3);
  assert.deepEqual(orig, ['a']);
});

// --- storage -------------------------------------------------------------
function mapBackend() {
  const m = new Map();
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => m.set(k, String(v)),
    removeItem: (k) => m.delete(k)
  };
}

test('storage round-trips JSON and namespaces keys', () => {
  const s = createStore({ backend: mapBackend(), prefix: 'p', version: 2 });
  assert.equal(s.key('foo'), 'p:v2:foo');
  assert.equal(s.persistent, true);
  s.save('foo', { a: 1 });
  assert.deepEqual(s.load('foo'), { a: 1 });
  assert.equal(s.load('missing', 'fallback'), 'fallback');
  s.remove('foo');
  assert.equal(s.load('foo', null), null);
});

test('storage swallows corrupt JSON and returns fallback', () => {
  const be = mapBackend();
  const s = createStore({ backend: be });
  be.setItem(s.key('bad'), '{not json');
  assert.equal(s.load('bad', 'safe'), 'safe');
});

test('storage save returns false when backend throws (quota/full)', () => {
  const throwing = { getItem: () => null, setItem: () => { throw new Error('quota'); }, removeItem: () => {} };
  const s = createStore({ backend: throwing });
  assert.equal(s.save('x', 1), false);
});

// --- haptics -------------------------------------------------------------
test('selectPattern picks by priority and returns a mutable copy', () => {
  assert.deepEqual(selectPattern({ priority: 3 }), [...HAPTICS.patterns.continuous]);
  assert.deepEqual(selectPattern({ priority: 0 }), [...HAPTICS.patterns.double]);
  const p = selectPattern({ priority: 3 });
  assert.notEqual(p, HAPTICS.patterns.continuous); // not the frozen original
});

test('selectPattern honours an explicit style, falls back for unknown', () => {
  assert.deepEqual(selectPattern({ style: 'sos' }), [...HAPTICS.patterns.sos]);
  assert.deepEqual(selectPattern({ style: 'nope', priority: 2 }), [...HAPTICS.patterns.pulse]);
});

test('vibration degrades safely without a browser', () => {
  assert.equal(canVibrate(), false);
  assert.equal(vibrate([100]), false);
});

// --- battery -------------------------------------------------------------
test('isLow threshold', () => {
  assert.equal(isLow(0.1), true);
  assert.equal(isLow(0.15), true);
  assert.equal(isLow(0.5), false);
  assert.equal(isLow(null), false);
});

test('appendSample keeps the most recent N', () => {
  let log = [];
  for (let i = 0; i < 5; i++) log = appendSample(log, i, 3);
  assert.deepEqual(log, [2, 3, 4]);
});

test('downsample thins to <= maxPoints and keeps the last point', () => {
  const log = Array.from({ length: 10 }, (_, i) => i);
  const d = downsample(log, 5);
  assert.equal(d.length, 5);
  assert.equal(d[d.length - 1], 9);
  assert.deepEqual(downsample([1, 2], 5), [1, 2]);
  assert.deepEqual(downsample(log, 0), []);
});
