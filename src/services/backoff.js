// backoff.js — exponential backoff with full jitter for VQA network retries.
// The delay computation is pure and seedable (inject `rand`), and the runner takes
// an injectable `sleep` so the retry behaviour can be tested without real timers.

import { BACKOFF } from '../config.js';
import { clamp } from './detection/geometry.js';

/**
 * Delay before retry `attempt` (0-based). Capped at maxDelayMs, with ±jitter so a
 * fleet of clients doesn't retry in lockstep.
 */
export function computeDelay(attempt, cfg = BACKOFF, rand = Math.random) {
  const raw = cfg.baseMs * Math.pow(cfg.factor, attempt);
  const capped = Math.min(raw, cfg.maxDelayMs);
  const jitter = capped * cfg.jitterRatio * (rand() * 2 - 1);
  return Math.round(clamp(capped + jitter, 0, cfg.maxDelayMs));
}

const defaultSleep = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * Run `fn(attempt)` with retries. Resolves with fn's value, or rejects with the
 * last error after exhausting retries (or when shouldRetry returns false).
 * @param {(attempt:number)=>Promise<any>} fn
 * @param {{cfg?:object, sleep?:(ms:number)=>Promise<void>, shouldRetry?:(err:any)=>boolean, onRetry?:Function}} [opts]
 */
export async function runWithBackoff(fn, opts = {}) {
  const { cfg = BACKOFF, sleep = defaultSleep, shouldRetry = () => true, onRetry } = opts;
  let lastErr;
  for (let attempt = 0; attempt <= cfg.maxRetries; attempt++) {
    try {
      return await fn(attempt);
    } catch (err) {
      lastErr = err;
      if (attempt === cfg.maxRetries || !shouldRetry(err)) break;
      const delay = computeDelay(attempt, cfg);
      if (onRetry) onRetry({ attempt, delay, err });
      await sleep(delay);
    }
  }
  throw lastErr;
}
