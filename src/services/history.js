// history.js — newest-first ring buffer for the last N VQA interactions. Pure so
// the re-trigger / browse UI can be reasoned about and tested in isolation.

import { HISTORY } from '../config.js';

/**
 * Prepend `item` and cap the list at `max`. Returns a new array (never mutates).
 * @template T
 * @param {T[]} list
 * @param {T} item
 * @param {number} [max]
 * @returns {T[]}
 */
export function pushHistory(list, item, max = HISTORY.maxItems) {
  const next = [item, ...list];
  return next.length > max ? next.slice(0, max) : next;
}
