// BatteryChart.js — a dependency-free canvas sparkline of the battery log. Uses the
// pure downsample() so a long log renders in bounded time. Falls back to a friendly
// note until at least two samples exist (samples are taken about once a minute).

import { html, useRef, useEffect } from '../html.js';
import { downsample } from '../services/battery.js';

export function BatteryChart({ log }) {
  const ref = useRef(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas || !log || log.length < 2) return;
    const cw = canvas.clientWidth || 320;
    const ch = 140;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = cw * dpr;
    canvas.height = ch * dpr;
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, cw, ch);

    const pts = downsample(log, Math.min(120, log.length));
    const pad = 8;
    const x = (i) => pad + (i / (pts.length - 1)) * (cw - 2 * pad);
    const y = (v) => pad + (1 - v) * (ch - 2 * pad);

    // baseline
    ctx.strokeStyle = '#2a323d';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, ch - 1);
    ctx.lineTo(cw, ch - 1);
    ctx.stroke();

    // 15% low-battery threshold marker
    ctx.strokeStyle = 'rgba(255,77,79,0.4)';
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(0, y(0.15));
    ctx.lineTo(cw, y(0.15));
    ctx.stroke();
    ctx.setLineDash([]);

    // level line
    ctx.strokeStyle = '#3ddc97';
    ctx.lineWidth = 2;
    ctx.beginPath();
    pts.forEach((p, i) => (i ? ctx.lineTo(x(i), y(p.level)) : ctx.moveTo(x(i), y(p.level))));
    ctx.stroke();

    const last = pts[pts.length - 1];
    ctx.fillStyle = last.level <= 0.15 ? '#ff4d4f' : '#3ddc97';
    ctx.beginPath();
    ctx.arc(x(pts.length - 1), y(last.level), 3, 0, Math.PI * 2);
    ctx.fill();
  }, [log]);

  if (!log || log.length < 2) {
    return html`<div class="sf-chart-empty">Collecting battery data… (a sample is taken about once a minute).</div>`;
  }
  return html`<canvas ref=${ref} class="sf-chart" aria-label="Battery level over time"></canvas>`;
}
