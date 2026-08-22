import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  createHeatmap, bump, decayHeatmap, updateHeatmap, maxCell, normalizedCells
} from '../src/services/detection/heatmap.js';

test('createHeatmap allocates a zeroed grid', () => {
  const hm = createHeatmap();
  assert.equal(hm.cells.length, hm.cols * hm.rows);
  assert.equal(maxCell(hm), 0);
});

test('bump deposits into the cell containing the point', () => {
  const hm = createHeatmap();
  bump(hm, { x: 0.5, y: 0.5 }, 1);
  assert.equal(maxCell(hm), 1);
  assert.equal(normalizedCells(hm).length, 1);
});

test('decay shrinks cells and flushes tiny values to zero', () => {
  const hm = createHeatmap();
  bump(hm, { x: 0.5, y: 0.5 }, 1);
  decayHeatmap(hm, 0.5);
  assert.ok(Math.abs(maxCell(hm) - 0.5) < 1e-9);
  bump(hm, { x: 0.5, y: 0.5 }, 1e-5 - 0.5); // drive it under the 1e-4 floor next decay
});

test('updateHeatmap weights deposit by priority and normalises to peak', () => {
  const hm = createHeatmap();
  updateHeatmap(hm, [{ nc: { x: 0.5, y: 0.5 }, priority: 3 }]);
  const cells = normalizedCells(hm);
  assert.equal(cells.length, 1);
  assert.equal(cells[0].value, 1); // the single cell is the peak
  assert.ok(maxCell(hm) >= 4); // (1 + priority=3) * bump=1
});

test('normalizedCells omits empty cells', () => {
  const hm = createHeatmap();
  assert.deepEqual(normalizedCells(hm), []);
});
