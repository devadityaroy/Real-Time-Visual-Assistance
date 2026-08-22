import { test } from 'node:test';
import assert from 'node:assert/strict';
import { proximityToCue } from '../src/services/audio/cues.js';
import { rms, updateLevel, shouldSpeak } from '../src/services/audio/ambient.js';
import { AUDIO_CUE } from '../src/config.js';
import { PRIORITY } from '../src/config.js';

test('proximityToCue: closest is highest pitch and fastest cadence', () => {
  const near = proximityToCue(1);
  const far = proximityToCue(0);
  assert.equal(near.hz, AUDIO_CUE.maxHz);
  assert.equal(near.intervalMs, AUDIO_CUE.minIntervalMs);
  assert.equal(far.hz, AUDIO_CUE.minHz);
  assert.equal(far.intervalMs, AUDIO_CUE.maxIntervalMs);
});

test('proximityToCue is monotonic in pitch', () => {
  assert.ok(proximityToCue(0.75).hz > proximityToCue(0.25).hz);
});

test('rms of a constant-amplitude square wave is its amplitude', () => {
  assert.equal(rms([1, -1, 1, -1]), 1);
  assert.equal(rms([0, 0, 0]), 0);
  assert.equal(rms([]), 0);
});

test('updateLevel seeds on first sample then EMA-smooths', () => {
  assert.equal(updateLevel(null, 0.5), 0.5);
  assert.ok(Math.abs(updateLevel(0.2, 0.4, 0.5) - 0.3) < 1e-9); // float-safe
});

test('shouldSpeak: high/critical always speak; low is gated by noise', () => {
  assert.equal(shouldSpeak(0.9, PRIORITY.CRITICAL), true);
  assert.equal(shouldSpeak(0.9, PRIORITY.LOW), false);
  assert.equal(shouldSpeak(0.05, PRIORITY.LOW), true);
});
