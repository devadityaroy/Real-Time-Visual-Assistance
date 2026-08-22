// battery.js — battery-log math (pure) plus a feature-detected observer around the
// Battery Status API. The API is Chromium-only and being deprecated, so everything
// degrades cleanly to "no battery data" rather than throwing.

import { BATTERY } from '../config.js';

export function isLow(level) {
  return level != null && level <= BATTERY.lowThreshold;
}

/** Append a sample, keeping at most `maxSamples` most-recent points. Pure. */
export function appendSample(log, sample, maxSamples = 1440) {
  const next = log.concat([sample]);
  return next.length > maxSamples ? next.slice(next.length - maxSamples) : next;
}

/** Evenly thin a log down to <= maxPoints for charting, always keeping the last. */
export function downsample(log, maxPoints) {
  if (maxPoints <= 0) return [];
  if (log.length <= maxPoints) return log.slice();
  const step = log.length / maxPoints;
  const out = [];
  for (let i = 0; i < maxPoints; i++) out.push(log[Math.floor(i * step)]);
  out[out.length - 1] = log[log.length - 1];
  return out;
}

/**
 * Subscribe to battery changes. Calls onChange({level, charging, t}) immediately
 * and on every level/charging change. Returns an unsubscribe fn, or null if the
 * API is unavailable.
 */
export async function observeBattery(onChange) {
  if (typeof navigator === 'undefined' || !navigator.getBattery) return null;
  try {
    const b = await navigator.getBattery();
    const emit = () => onChange({ level: b.level, charging: b.charging, t: Date.now() });
    emit();
    b.addEventListener('levelchange', emit);
    b.addEventListener('chargingchange', emit);
    return () => {
      b.removeEventListener('levelchange', emit);
      b.removeEventListener('chargingchange', emit);
    };
  } catch {
    return null;
  }
}
