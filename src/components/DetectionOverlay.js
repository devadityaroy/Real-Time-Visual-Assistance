// DetectionOverlay.js — draws the priority-coloured bounding boxes over the live
// video. The tricky part is coordinate mapping: the <video> uses object-fit:cover,
// so it is scaled to COVER the container and cropped. We replicate that transform
// (scale by the larger ratio, then center-crop) to place boxes exactly on the
// pixels they describe. Canvas is sized in device pixels for crisp strokes.

import { html, useRef, useEffect } from '../html.js';

const COLORS = { critical: '#ff4d4f', high: '#ffa726', medium: '#3e9bff', low: '#8b93a1' };
const HC_COLORS = { critical: '#ff5b5b', high: '#ffbf3d', medium: '#5bb0ff', low: '#c6cedb' };

export function DetectionOverlay({ hazards, frame, highContrast }) {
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
    if (!frame.width || !frame.height || !hazards.length) return;

    // object-fit: cover transform
    const scale = Math.max(cw / frame.width, ch / frame.height);
    const ox = (frame.width * scale - cw) / 2;
    const oy = (frame.height * scale - ch) / 2;

    const palette = highContrast ? HC_COLORS : COLORS;
    const lw = highContrast ? 4 : 2.5;
    const fs = highContrast ? 16 : 13;
    const chip = highContrast ? 23 : 18;
    ctx.font = `600 ${fs}px -apple-system, BlinkMacSystemFont, sans-serif`;
    ctx.textBaseline = 'top';

    for (const h of hazards) {
      const rx = h.bbox[0] * scale - ox;
      const ry = h.bbox[1] * scale - oy;
      const rw = h.bbox[2] * scale;
      const rh = h.bbox[3] * scale;
      const color = palette[h.priorityName] || palette.low;

      ctx.strokeStyle = color;
      ctx.lineWidth = lw;
      ctx.strokeRect(rx, ry, rw, rh);

      const label = h.band === 'near' ? `${h.class} · close` : h.class;
      const tw = ctx.measureText(label).width + 12;
      const ty = Math.max(0, ry - chip);
      ctx.fillStyle = color;
      ctx.fillRect(rx, ty, tw, chip);
      ctx.fillStyle = '#05121f';
      ctx.fillText(label, rx + 6, ty + (highContrast ? 3 : 2));
    }
  }, [hazards, frame, highContrast]);

  return html`<canvas ref=${ref} class="sf-overlay"></canvas>`;
}
