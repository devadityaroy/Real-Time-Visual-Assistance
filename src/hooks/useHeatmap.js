// useHeatmap.js — maintains the persistent hazard-density grid across frames. It
// consumes the already-assessed hazards from useHazards (no double work) and, each
// time they change, applies one decay-then-deposit tick and snapshots the
// normalised cells for the overlay component to draw.

import { useState, useEffect, useRef, useCallback } from '../html.js';
import { createHeatmap, updateHeatmap, normalizedCells } from '../services/detection/heatmap.js';

export function useHeatmap({ hazards, active = true }) {
  const hmRef = useRef(null);
  if (!hmRef.current) hmRef.current = createHeatmap();
  const [cells, setCells] = useState([]);

  useEffect(() => {
    if (!active) return;
    updateHeatmap(hmRef.current, hazards || []);
    setCells(normalizedCells(hmRef.current));
  }, [hazards, active]);

  const reset = useCallback(() => {
    hmRef.current.cells.fill(0);
    setCells([]);
  }, []);

  return { cells, cols: hmRef.current.cols, rows: hmRef.current.rows, reset };
}
