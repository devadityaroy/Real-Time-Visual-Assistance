import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resolveClass, isCocoClass, COCO_CLASSES } from '../src/services/detection/cocoClasses.js';

test('exact COCO class resolves to itself', () => {
  assert.equal(resolveClass('car'), 'car');
  assert.equal(resolveClass('fire hydrant'), 'fire hydrant');
});

test('synonyms map to canonical class', () => {
  assert.equal(resolveClass('bike'), 'bicycle');
  assert.equal(resolveClass('sofa'), 'couch');
  assert.equal(resolveClass('phone'), 'cell phone');
  assert.equal(resolveClass('people'), 'person');
});

test('plurals are singularised', () => {
  assert.equal(resolveClass('bikes'), 'bicycle');
  assert.equal(resolveClass('cars'), 'car');
  assert.equal(resolveClass('buses'), 'bus');
});

test('trailing noun is extracted from a phrase', () => {
  assert.equal(resolveClass('the red car'), 'car');
  assert.equal(resolveClass('my black bag'), 'handbag');
});

test('undetectable things resolve to null (honest miss)', () => {
  assert.equal(resolveClass('door'), null);
  assert.equal(resolveClass('staircase'), null);
  assert.equal(resolveClass(''), null);
  assert.equal(resolveClass(null), null);
});

test('isCocoClass and class list integrity', () => {
  assert.equal(isCocoClass('couch'), true);
  assert.equal(isCocoClass('door'), false);
  assert.equal(COCO_CLASSES.length, 80);
});
