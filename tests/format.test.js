import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  capitalize, article, pluralize, countPhrase, naturalList,
  priorityPrefix, positionPhrase, proximityWord, hazardPhrase, centeringPhrase
} from '../src/services/format.js';

test('capitalize / article', () => {
  assert.equal(capitalize('car'), 'Car');
  assert.equal(article('apple'), 'an');
  assert.equal(article('car'), 'a');
});

test('pluralize handles regular, -es, -y and irregular', () => {
  assert.equal(pluralize('car', 2), 'cars');
  assert.equal(pluralize('bus', 2), 'buses');
  assert.equal(pluralize('body', 2), 'bodies');
  assert.equal(pluralize('person', 2), 'people');
  assert.equal(pluralize('car', 1), 'car');
});

test('countPhrase', () => {
  assert.equal(countPhrase(1, 'car'), 'a car');
  assert.equal(countPhrase(1, 'apple'), 'an apple');
  assert.equal(countPhrase(2, 'car'), '2 cars');
  assert.equal(countPhrase(3, 'person'), '3 people');
});

test('naturalList joins with commas and a final and', () => {
  assert.equal(naturalList(['a']), 'a');
  assert.equal(naturalList(['a', 'b']), 'a and b');
  assert.equal(naturalList(['a', 'b', 'c']), 'a, b and c');
  assert.equal(naturalList([]), '');
});

test('semantic word maps', () => {
  assert.equal(priorityPrefix('critical'), 'Stop');
  assert.equal(priorityPrefix('low'), '');
  assert.equal(positionPhrase('left'), 'on your left');
  assert.equal(proximityWord('near'), 'very close');
});

test('hazardPhrase composes a full spoken alert', () => {
  const c = { priorityName: 'high', class: 'car', band: 'near', position: 'left' };
  assert.equal(hazardPhrase(c), 'Caution. A car very close on your left.');
});

test('hazardPhrase for low priority has no prefix', () => {
  const c = { priorityName: 'low', class: 'bench', band: 'far', position: 'ahead' };
  assert.equal(hazardPhrase(c), 'A bench in the distance ahead.');
});

test('centeringPhrase', () => {
  assert.equal(centeringPhrase({ centered: true }, 'door'), 'Door centered');
  assert.equal(centeringPhrase({ centered: false, direction: 'right' }), 'Move right');
});
