// haptics.js — non-visual confirmation via the Vibration API. Pattern *selection*
// is pure and tested; the navigator.vibrate call is feature-detected so importing
// this module never touches a browser global at load time.

import { HAPTICS } from '../config.js';

/**
 * Choose a vibration pattern (a fresh mutable copy — navigator.vibrate needs one).
 * @param {{priority?:number, style?:string, patterns?:object, byPriority?:string[]}} [o]
 * @returns {number[]}
 */
export function selectPattern(o = {}) {
  const patterns = o.patterns || HAPTICS.patterns;
  const byPriority = o.byPriority || HAPTICS.byPriority;
  const style = o.style || 'byPriority';
  if (style !== 'byPriority' && patterns[style]) return patterns[style].slice();
  const p = Math.max(0, Math.min(byPriority.length - 1, o.priority || 0));
  const name = byPriority[p];
  return (patterns[name] || patterns.pulse).slice();
}

export function canVibrate() {
  return typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function';
}

export function vibrate(pattern) {
  if (!canVibrate()) return false;
  try {
    return navigator.vibrate(pattern);
  } catch {
    return false;
  }
}

export function stopVibration() {
  if (canVibrate()) {
    try {
      navigator.vibrate(0);
    } catch {
      /* ignore */
    }
  }
}
