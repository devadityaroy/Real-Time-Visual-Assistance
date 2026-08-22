import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  createQueue, enqueue, dequeue, peek, size, shouldInterrupt, dropBelow, clear
} from '../src/services/speech/ttsQueue.js';

test('enqueue orders by priority desc, stable within a level', () => {
  const q = createQueue();
  enqueue(q, { id: 'low', priority: 0 });
  enqueue(q, { id: 'crit', priority: 3 });
  enqueue(q, { id: 'med', priority: 1 });
  assert.deepEqual(q.items.map((i) => i.id), ['crit', 'med', 'low']);
});

test('stable FIFO within equal priority', () => {
  const q = createQueue();
  enqueue(q, { id: 'A', priority: 2 });
  enqueue(q, { id: 'B', priority: 2 });
  assert.deepEqual(q.items.map((i) => i.id), ['A', 'B']);
});

test('peek/dequeue/size', () => {
  const q = createQueue();
  enqueue(q, { id: 'x', priority: 1 });
  assert.equal(peek(q).id, 'x');
  assert.equal(size(q), 1);
  assert.equal(dequeue(q).id, 'x');
  assert.equal(dequeue(q), null);
});

test('shouldInterrupt only when strictly higher', () => {
  assert.equal(shouldInterrupt(1, 2), true);
  assert.equal(shouldInterrupt(2, 2), false);
  assert.equal(shouldInterrupt(3, 1), false);
});

test('dropBelow removes lower-priority chatter', () => {
  const q = createQueue();
  [0, 1, 3].forEach((p) => enqueue(q, { priority: p }));
  const dropped = dropBelow(q, 2);
  assert.equal(dropped, 2);
  assert.equal(q.items.length, 1);
  assert.equal(q.items[0].priority, 3);
});

test('clear empties and reports count', () => {
  const q = createQueue();
  enqueue(q, { priority: 1 });
  assert.equal(clear(q), 1);
  assert.equal(size(q), 0);
});
