import { test } from 'node:test';
import assert from 'node:assert/strict';
import { synthesizeAnswer } from '../src/services/vqa/offline.js';

const FRAME = { width: 100, height: 100 };
const CAR_RIGHT = { class: 'car', score: 0.9, bbox: [80, 45, 10, 10] };
const PERSON_AHEAD = { class: 'person', score: 0.8, bbox: [45, 45, 10, 10] };

test('read: with OCR text quotes it back', () => {
  const a = synthesizeAnswer({ intent: { type: 'read' }, ocrText: 'CAFE MENU' });
  assert.match(a, /It reads: "CAFE MENU"/);
});

test('read: without OCR text admits it found nothing', () => {
  const a = synthesizeAnswer({ intent: { type: 'read' }, ocrText: '' });
  assert.match(a, /couldn't find any readable text/i);
});

test('find: present target reports count and position', () => {
  const a = synthesizeAnswer({
    intent: { type: 'find', target: 'car' },
    detections: [CAR_RIGHT],
    frame: FRAME
  });
  assert.match(a, /a car on your right/);
});

test('find: absent target is admitted honestly', () => {
  const a = synthesizeAnswer({
    intent: { type: 'find', target: 'dog' },
    detections: [CAR_RIGHT],
    frame: FRAME
  });
  assert.match(a, /don't see a dog/);
});

test('find: unrecognisable target does not pretend', () => {
  const a = synthesizeAnswer({ intent: { type: 'find', target: null, rawTarget: 'door' } });
  assert.match(a, /can't track "door"/);
});

test('describe: empty scene is admitted', () => {
  const a = synthesizeAnswer({ intent: { type: 'describe' }, detections: [], frame: FRAME });
  assert.match(a, /can't make out any distinct objects/i);
});

test('describe: summarises objects and flags closest hazard', () => {
  const a = synthesizeAnswer({
    intent: { type: 'describe' },
    detections: [PERSON_AHEAD, CAR_RIGHT],
    frame: FRAME
  });
  assert.match(a, /I can see/);
  assert.match(a, /car/);
  assert.match(a, /Closest hazard/);
});

test('question with focusClass confirms presence', () => {
  const a = synthesizeAnswer({
    intent: { type: 'question', focusClass: 'car' },
    detections: [CAR_RIGHT],
    frame: FRAME
  });
  assert.match(a, /Yes, I can see a car/);
});

test('question with focusClass denies absence but still describes', () => {
  const a = synthesizeAnswer({
    intent: { type: 'question', focusClass: 'dog' },
    detections: [CAR_RIGHT],
    frame: FRAME
  });
  assert.match(a, /don't see a dog/);
  assert.match(a, /car/);
});
