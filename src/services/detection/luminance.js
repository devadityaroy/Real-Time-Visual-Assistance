// luminance.js — cheap scene-brightness estimate for the low-light / auto-torch
// features. Pure: it takes raw RGBA pixel data (the camera module supplies it from
// a downscaled frame) and returns mean luma in [0,1]. The torch decision uses
// hysteresis so the light doesn't strobe on a threshold boundary.

import { LUMINANCE } from '../../config.js';

/** Rec.601 luma, averaged over every `stride`-th pixel. Input: Uint8ClampedArray RGBA. */
export function meanLuma(data, stride = LUMINANCE.sampleStride) {
  if (!data || data.length === 0) return 0;
  const step = 4 * Math.max(1, stride | 0);
  let sum = 0;
  let n = 0;
  for (let i = 0; i + 2 < data.length; i += step) {
    sum += 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
    n++;
  }
  return n ? sum / n / 255 : 0;
}

export function isLowLight(luma, cfg = LUMINANCE) {
  return luma < cfg.lowThreshold;
}

/**
 * Hysteretic torch decision: turn ON below lowThreshold, OFF again only once we
 * climb back above highThreshold. Prevents flicker near the boundary.
 */
export function torchDecision(luma, currentlyOn, cfg = LUMINANCE) {
  if (!currentlyOn && luma < cfg.lowThreshold) return true;
  if (currentlyOn && luma > cfg.highThreshold) return false;
  return currentlyOn;
}
