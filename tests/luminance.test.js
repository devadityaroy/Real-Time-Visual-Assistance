import { test } from 'node:test';
import assert from 'node:assert/strict';
import { meanLuma, isLowLight, torchDecision } from '../src/services/detection/luminance.js';
import { LUMINANCE } from '../src/config.js';

function solid(rgb, n = 100) {
  const d = new Uint8ClampedArray(n * 4);
  for (let i = 0; i < n; i++) {
    d[i * 4] = rgb[0];
    d[i * 4 + 1] = rgb[1];
    d[i * 4 + 2] = rgb[2];
    d[i * 4 + 3] = 255;
  }
  return d;
}

test('meanLuma: black is 0, white is 1', () => {
  assert.equal(meanLuma(solid([0, 0, 0]), 1), 0);
  assert.ok(Math.abs(meanLuma(solid([255, 255, 255]), 1) - 1) < 1e-9);
});

test('meanLuma weights green most (Rec.601)', () => {
  const g = meanLuma(solid([0, 255, 0]), 1);
  const b = meanLuma(solid([0, 0, 255]), 1);
  assert.ok(g > b);
});

test('meanLuma handles empty input', () => {
  assert.equal(meanLuma(new Uint8ClampedArray(0), 1), 0);
});

test('isLowLight against configured threshold', () => {
  assert.equal(isLowLight(LUMINANCE.lowThreshold - 0.01), true);
  assert.equal(isLowLight(LUMINANCE.highThreshold + 0.01), false);
});

test('torchDecision has hysteresis', () => {
  assert.equal(torchDecision(0.1, false), true); // dark → on
  assert.equal(torchDecision(0.3, true), true); // between thresholds → stay on
  assert.equal(torchDecision(0.5, true), false); // bright → off
  assert.equal(torchDecision(0.3, false), false); // between thresholds → stay off
});
