import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseIntents, splitUtterances } from '../src/services/speech/intents.js';

test('splitUtterances breaks on and / then / commas / question marks', () => {
  assert.deepEqual(splitUtterances('a, b and c?'), ['a', 'b', 'c']);
  assert.deepEqual(splitUtterances(''), []);
});

test('read intent (menu / read / says)', () => {
  assert.equal(parseIntents('read me this menu')[0].type, 'read');
  assert.equal(parseIntents('what does the sign say')[0].type, 'read');
});

test('describe intent', () => {
  assert.equal(parseIntents('describe my surroundings')[0].type, 'describe');
  assert.equal(parseIntents('what do you see')[0].type, 'describe');
});

test('find intent resolves a known target', () => {
  const [i] = parseIntents('where is the car');
  assert.equal(i.type, 'find');
  assert.equal(i.target, 'car');
});

test('find intent keeps rawTarget and null target when undetectable', () => {
  const [i] = parseIntents('where is the door');
  assert.equal(i.type, 'find');
  assert.equal(i.target, null);
  assert.equal(i.rawTarget, 'door');
});

test('multi-intent: describe + find', () => {
  const intents = parseIntents('what do you see and is there a dog');
  assert.equal(intents.length, 2);
  assert.equal(intents[0].type, 'describe');
  assert.equal(intents[1].type, 'find');
  assert.equal(intents[1].target, 'dog');
});

test('generic question carries a best-effort focusClass', () => {
  const [i] = parseIntents('tell me about the bicycle');
  assert.equal(i.type, 'question');
  assert.equal(i.focusClass, 'bicycle');
});
