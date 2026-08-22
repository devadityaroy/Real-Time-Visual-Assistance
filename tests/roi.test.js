import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeRoiPredicate, describeRoi, ROI_REGIONS } from '../src/services/detection/roi.js';

test('full region accepts everything', () => {
  const p = makeRoiPredicate('full');
  assert.equal(p({ x: 0, y: 0 }), true);
  assert.equal(p({ x: 0.99, y: 0.99 }), true);
});

test('center region accepts the middle, rejects edges', () => {
  const p = makeRoiPredicate('center');
  assert.equal(p({ x: 0.5, y: 0.5 }), true);
  assert.equal(p({ x: 0.05, y: 0.5 }), false);
});

test('periphery is the complement of center', () => {
  const c = makeRoiPredicate('center');
  const e = makeRoiPredicate('periphery');
  const pts = [{ x: 0.5, y: 0.5 }, { x: 0.05, y: 0.5 }, { x: 0.9, y: 0.1 }];
  for (const pt of pts) assert.notEqual(c(pt), e(pt));
});

test('custom rect predicate', () => {
  const p = makeRoiPredicate({ rect: { x: 0, y: 0, w: 0.5, h: 0.5 } });
  assert.equal(p({ x: 0.25, y: 0.25 }), true);
  assert.equal(p({ x: 0.6, y: 0.6 }), false);
});

test('unknown region fails open', () => {
  assert.equal(makeRoiPredicate('nonsense')({ x: 0.1, y: 0.1 }), true);
});

test('describeRoi labels and region list', () => {
  assert.equal(describeRoi('center'), 'Center only');
  assert.equal(describeRoi('full'), 'Whole frame');
  assert.deepEqual([...ROI_REGIONS], ['full', 'center', 'periphery']);
});
