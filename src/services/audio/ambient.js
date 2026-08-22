// ambient.js — Smart Silence. Measure ambient loudness from the mic and suppress
// NON-critical spoken alerts when the environment is noisy, so SeeForMe doesn't add
// to the clutter on a busy street. Critical/high hazards always speak regardless.
//
// Pure: RMS from a time-domain buffer, an exponential moving average to keep the
// level from flickering, and the speak/don't-speak decision. The AnalyserNode that
// feeds these lives in audio.js.

import { AMBIENT } from '../../config.js';
import { PRIORITY } from '../../config.js';

/** Root-mean-square of a normalised (-1..1) time-domain buffer. */
export function rms(buffer) {
  if (!buffer || buffer.length === 0) return 0;
  let sum = 0;
  for (let i = 0; i < buffer.length; i++) sum += buffer[i] * buffer[i];
  return Math.sqrt(sum / buffer.length);
}

/** EMA update. First sample (prev == null/undefined) seeds the average. */
export function updateLevel(prev, sample, smoothing = AMBIENT.smoothing) {
  if (prev == null || Number.isNaN(prev)) return sample;
  return prev * smoothing + sample * (1 - smoothing);
}

/**
 * Decide whether an utterance of a given priority should be spoken given ambient
 * level. High/critical always speak; lower priorities are gated by the threshold.
 */
export function shouldSpeak(level, priority, cfg = AMBIENT) {
  if (priority >= PRIORITY.HIGH) return true;
  return level < cfg.rmsThreshold;
}
