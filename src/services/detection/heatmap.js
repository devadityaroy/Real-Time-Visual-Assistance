// heatmap.js — accumulate where hazards appear over time into a coarse grid, so
// the UI can shade "danger zones" and the user gets an at-a-glance sense of which
// part of their field of view is busy. Pure state transitions on a Float64Array;
// the canvas drawing lives in the component, this file never touches the DOM.

import { HEATMAP } from '../../config.js';
import { clamp } from './geometry.js';

/** Allocate a fresh heatmap grid. */
export function createHeatmap(cfg = HEATMAP) {
  return { cols: cfg.cols, rows: cfg.rows, cells: new Float64Array(cfg.cols * cfg.rows) };
}

const index = (hm, col, row) => row * hm.cols + col;

/** Multiplicatively fade every cell; flush denormals to zero. Mutates + returns. */
export function decayHeatmap(hm, decay = HEATMAP.decay) {
  const { cells } = hm;
  for (let i = 0; i < cells.length; i++) {
    const v = cells[i] * decay;
    cells[i] = v < 1e-4 ? 0 : v;
  }
  return hm;
}

/** Add `amount` to the cell containing a normalised center. Mutates + returns. */
export function bump(hm, nc, amount) {
  const col = clamp(Math.floor(nc.x * hm.cols), 0, hm.cols - 1);
  const row = clamp(Math.floor(nc.y * hm.rows), 0, hm.rows - 1);
  hm.cells[index(hm, col, row)] += amount;
  return hm;
}

/**
 * One update tick: fade, then deposit weighted by priority so a critical hazard
 * heats its zone faster than incidental clutter.
 */
export function updateHeatmap(hm, classifiedHazards, cfg = HEATMAP) {
  decayHeatmap(hm, cfg.decay);
  for (const h of classifiedHazards) {
    bump(hm, h.nc, cfg.bump * (1 + h.priority));
  }
  return hm;
}

export function maxCell(hm) {
  let m = 0;
  for (let i = 0; i < hm.cells.length; i++) if (hm.cells[i] > m) m = hm.cells[i];
  return m;
}

/**
 * Cells normalised to [0,1] against the current peak, ready for drawing. Cells at
 * zero are omitted so callers can skip fully-transparent rectangles.
 */
export function normalizedCells(hm) {
  const m = maxCell(hm);
  const out = [];
  if (m <= 0) return out;
  for (let row = 0; row < hm.rows; row++) {
    for (let col = 0; col < hm.cols; col++) {
      const v = hm.cells[index(hm, col, row)];
      if (v > 0) out.push({ col, row, value: v / m });
    }
  }
  return out;
}
