// Diagnostics.js — the honesty panel. It reports exactly which capabilities this
// browser/device actually provides (so the user knows what's degraded), the live
// detection frame-rate, the active VQA provider, and the last answer's latency
// checked against the 2s budget. Nothing here is decorative — it's the app telling
// the truth about its own reliability.

import { html } from '../html.js';
import { LATENCY_BUDGET_MS } from '../config.js';

function Row({ label, value, state }) {
  const cls = 'sf-diag__val' + (state === 'ok' ? ' sf-diag__val--ok' : state === 'bad' ? ' sf-diag__val--bad' : '');
  return html`<div class="sf-diag__row"><span>${label}</span><span class=${cls}>${value}</span></div>`;
}

export function Diagnostics({ env, fps, detStatus, providerId, lastVqaMs, persistent }) {
  const caps = [
    ['Secure context', env.secureContext],
    ['Camera', env.camera],
    ['Object detection', env.detection && detStatus === 'ready'],
    ['Speech output', env.tts],
    ['Speech input', env.asr],
    ['Web Audio cues', env.webaudio],
    ['Haptics', env.vibrate],
    ['Battery API', env.battery],
    ['Settings persist', persistent]
  ];
  const vqaState = lastVqaMs == null ? '' : lastVqaMs <= LATENCY_BUDGET_MS.vqa ? 'ok' : 'bad';

  return html`
    <div class="sf-diag">
      ${caps.map(([label, ok]) => html`<${Row} key=${label} label=${label} value=${ok ? 'ready' : 'unavailable'} state=${ok ? 'ok' : 'bad'} />`)}
      <${Row} label="Detection rate" value=${fps + ' fps'} />
      <${Row} label="VQA provider" value=${providerId || 'offline'} />
      <${Row} label="Last answer" value=${lastVqaMs != null ? lastVqaMs + ' ms' : '—'} state=${vqaState} />
      <${Row} label=${'Hazard budget'} value=${LATENCY_BUDGET_MS.hazard + ' ms'} />
    </div>
  `;
}
