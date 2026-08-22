// HeatmapOverlay.js — shades the coarse hazard-density grid over the scene so busy
// regions of the field of view are visible at a glance. Reads the normalised cells
// produced by useHeatmap and fills each with a red whose alpha scales with density
// (capped by HEATMAP.maxAlpha so the scene is never obscured).

import { html, useRef, useEffect } from '../html.js';
import { HEATMAP } from '../config.js';

export function HeatmapOverlay({ cells, cols, rows }) {
  const ref = useRef(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas || !canvas.parentElement) return;
    const cw = canvas.parentElement.clientWidth;
    const ch = canvas.parentElement.clientHeight;
    const dpr = window.devicePixelRatio || 1;
    if (canvas.width !== cw * dpr || canvas.height !== ch * dpr) {
      canvas.width = cw * dpr;
      canvas.height = ch * dpr;
    }
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, cw, ch);
    if (!cells || !cells.length) return;

    const cellW = cw / cols;
    const cellH = ch / rows;
    for (const c of cells) {
      const alpha = Math.min(HEATMAP.maxAlpha, c.value * HEATMAP.maxAlpha);
      ctx.fillStyle = `rgba(255,77,79,${alpha.toFixed(3)})`;
      ctx.fillRect(c.col * cellW, c.row * cellH, cellW + 0.5, cellH + 0.5);
    }
  }, [cells, cols, rows]);

  return html`<canvas ref=${ref} class="sf-heatmap"></canvas>`;
}
