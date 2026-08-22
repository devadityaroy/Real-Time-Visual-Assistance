import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  classifyDetection, assessHazards, escalate, proximityBand, positionOf, byPriorityDesc
} from '../src/services/detection/hazards.js';
import { PRIORITY } from '../src/config.js';

const FRAME = { width: 100, height: 100 };

test('escalate caps at CRITICAL', () => {
  assert.equal(escalate(PRIORITY.HIGH), PRIORITY.CRITICAL);
  assert.equal(escalate(PRIORITY.CRITICAL), PRIORITY.CRITICAL);
});

test('proximityBand thresholds', () => {
  assert.equal(proximityBand(0.3), 'near');
  assert.equal(proximityBand(0.1), 'mid');
  assert.equal(proximityBand(0.01), 'far');
});

test('positionOf splits frame into thirds', () => {
  assert.equal(positionOf(0.1), 'left');
  assert.equal(positionOf(0.5), 'ahead');
  assert.equal(positionOf(0.9), 'right');
});

test('a large near car escalates HIGH→CRITICAL', () => {
  const c = classifyDetection({ class: 'car', score: 0.9, bbox: [0, 0, 60, 60] }, FRAME);
  assert.equal(c.isHazard, true);
  assert.equal(c.kind, 'vehicle');
  assert.equal(c.band, 'near');
  assert.equal(c.priority, PRIORITY.CRITICAL);
  assert.equal(c.priorityName, 'critical');
  assert.equal(c.position, 'left');
});

test('a small distant car stays HIGH', () => {
  const c = classifyDetection({ class: 'car', score: 0.9, bbox: [0, 0, 10, 10] }, FRAME);
  assert.equal(c.priority, PRIORITY.HIGH);
  assert.equal(c.band, 'far');
});

test('non-hazard classes are marked isHazard=false', () => {
  const c = classifyDetection({ class: 'book', score: 0.9, bbox: [0, 0, 10, 10] }, FRAME);
  assert.equal(c.isHazard, false);
  assert.equal(c.kind, 'object');
});

test('assessHazards filters, sorts, counts', () => {
  const dets = [
    { class: 'book', score: 0.9, bbox: [0, 0, 5, 5] }, // ignored
    { class: 'person', score: 0.8, bbox: [10, 10, 8, 8] }, // medium far
    { class: 'car', score: 0.9, bbox: [0, 0, 60, 60] } // critical near
  ];
  const r = assessHazards(dets, FRAME);
  assert.equal(r.total, 2);
  assert.equal(r.top.class, 'car');
  assert.equal(r.counts.critical, 1);
  assert.equal(r.counts.medium, 1);
});

test('assessHazards honours an ROI predicate', () => {
  const dets = [{ class: 'car', score: 0.9, bbox: [0, 0, 10, 10] }];
  const none = assessHazards(dets, FRAME, { inRoi: () => false });
  assert.equal(none.total, 0);
});

test('byPriorityDesc orders critical before high', () => {
  const a = { priority: 3, proximity: 0.1, areaFraction: 0.1 };
  const b = { priority: 2, proximity: 0.9, areaFraction: 0.9 };
  assert.ok(byPriorityDesc(a, b) < 0);
});
