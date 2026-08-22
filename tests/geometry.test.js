import { test } from 'node:test';
import assert from 'node:assert/strict';
import { area, areaFraction, center, normCenter, iou, clamp } from '../src/services/detection/geometry.js';

test('area multiplies width and height, clamps negatives', () => {
  assert.equal(area([0, 0, 10, 20]), 200);
  assert.equal(area([0, 0, -5, 20]), 0);
});

test('areaFraction is box area over frame area, capped at 1', () => {
  assert.equal(areaFraction([0, 0, 10, 20], { width: 100, height: 100 }), 0.02);
  assert.equal(areaFraction([0, 0, 200, 200], { width: 100, height: 100 }), 1);
  assert.equal(areaFraction([0, 0, 10, 10], { width: 0, height: 0 }), 0);
});

test('center and normCenter', () => {
  assert.deepEqual(center([0, 0, 10, 20]), { x: 5, y: 10 });
  assert.deepEqual(normCenter([0, 0, 10, 20], { width: 100, height: 100 }), { x: 0.05, y: 0.1 });
  assert.deepEqual(normCenter([0, 0, 10, 10], { width: 0, height: 0 }), { x: 0.5, y: 0.5 });
});

test('iou: identical=1, disjoint=0, partial in (0,1)', () => {
  assert.equal(iou([0, 0, 10, 10], [0, 0, 10, 10]), 1);
  assert.equal(iou([0, 0, 10, 10], [100, 100, 10, 10]), 0);
  const p = iou([0, 0, 10, 10], [5, 0, 10, 10]);
  assert.ok(p > 0 && p < 1);
});

test('clamp bounds', () => {
  assert.equal(clamp(5, 0, 3), 3);
  assert.equal(clamp(-1, 0, 3), 0);
  assert.equal(clamp(2, 0, 3), 2);
});
