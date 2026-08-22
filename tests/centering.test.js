import { test } from 'node:test';
import assert from 'node:assert/strict';
import { centeringGuidance } from '../src/services/detection/centering.js';

const FRAME = { width: 100, height: 100 };

test('a centered box reports centered with no direction', () => {
  const g = centeringGuidance([45, 45, 10, 10], FRAME);
  assert.equal(g.centered, true);
  assert.equal(g.direction, null);
});

test('box to the right → move right', () => {
  const g = centeringGuidance([80, 45, 10, 10], FRAME);
  assert.equal(g.centered, false);
  assert.equal(g.axis, 'x');
  assert.equal(g.direction, 'right');
});

test('box to the left → move left', () => {
  const g = centeringGuidance([0, 45, 10, 10], FRAME);
  assert.equal(g.direction, 'left');
});

test('box high in frame → move up (vertical dominates)', () => {
  const g = centeringGuidance([45, 0, 10, 10], FRAME);
  assert.equal(g.axis, 'y');
  assert.equal(g.direction, 'up');
});

test('box low in frame → move down', () => {
  const g = centeringGuidance([45, 90, 10, 10], FRAME);
  assert.equal(g.direction, 'down');
});
