import { test } from 'node:test';
import assert from 'node:assert/strict';
import { computeDelay, runWithBackoff } from '../src/services/backoff.js';
import { BACKOFF } from '../src/config.js';

test('computeDelay grows geometrically (zero jitter) and caps', () => {
  const noJitter = () => 0.5; // maps to 0 jitter
  assert.equal(computeDelay(0, BACKOFF, noJitter), BACKOFF.baseMs);
  assert.equal(computeDelay(1, BACKOFF, noJitter), BACKOFF.baseMs * BACKOFF.factor);
  assert.equal(computeDelay(10, BACKOFF, noJitter), BACKOFF.maxDelayMs);
});

test('computeDelay jitter stays within [0, maxDelay]', () => {
  for (let i = 0; i < 100; i++) {
    const d = computeDelay(2, BACKOFF, Math.random);
    assert.ok(d >= 0 && d <= BACKOFF.maxDelayMs);
  }
});

test('runWithBackoff returns on first success without sleeping', async () => {
  let slept = 0;
  const r = await runWithBackoff(async () => 'ok', { sleep: async () => void slept++ });
  assert.equal(r, 'ok');
  assert.equal(slept, 0);
});

test('runWithBackoff retries then succeeds', async () => {
  const retries = [];
  const r = await runWithBackoff(
    async (attempt) => {
      if (attempt < 2) throw new Error('transient');
      return 'recovered';
    },
    { sleep: async () => {}, onRetry: (info) => retries.push(info.attempt) }
  );
  assert.equal(r, 'recovered');
  assert.deepEqual(retries, [0, 1]);
});

test('runWithBackoff gives up after maxRetries', async () => {
  let calls = 0;
  await assert.rejects(
    runWithBackoff(
      async () => {
        calls++;
        throw new Error('down');
      },
      { sleep: async () => {} }
    ),
    /down/
  );
  assert.equal(calls, BACKOFF.maxRetries + 1);
});

test('runWithBackoff honours shouldRetry=false (no retries)', async () => {
  let calls = 0;
  await assert.rejects(
    runWithBackoff(
      async () => {
        calls++;
        throw new Error('fatal');
      },
      { sleep: async () => {}, shouldRetry: () => false }
    ),
    /fatal/
  );
  assert.equal(calls, 1);
});
