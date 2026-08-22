// cues.js — map a hazard's closeness to a sonar-style audio cue. Closer hazards
// are higher-pitched and repeat faster, giving spatial awareness without constant
// speech. Pure mapping; the WebAudio oscillator that plays it lives in audio.js.

import { AUDIO_CUE } from '../../config.js';
import { clamp } from '../detection/geometry.js';

/**
 * @param {number} proximity closeness in [0,1] (1 = closest)
 * @param {typeof AUDIO_CUE} [cfg]
 * @returns {{hz:number, intervalMs:number}}
 */
export function proximityToCue(proximity, cfg = AUDIO_CUE) {
  const p = clamp(proximity, 0, 1);
  const hz = Math.round(cfg.minHz + (cfg.maxHz - cfg.minHz) * p);
  const intervalMs = Math.round(cfg.maxIntervalMs - (cfg.maxIntervalMs - cfg.minIntervalMs) * p);
  return { hz, intervalMs };
}
