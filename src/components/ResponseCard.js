// ResponseCard.js — the floating card that shows the most recent question and
// answer over the viewfinder. aria-live=polite so a screen reader announces the
// answer too (the app also speaks it). Shows provider + latency so the ~2s VQA
// budget is observable, and flags when the answer came from the offline fallback.

import { html } from '../html.js';

export function ResponseCard({ current }) {
  if (!current) return null;
  const loading = current.loading;
  return html`
    <div class=${'sf-response' + (loading ? ' sf-response--loading' : '')} role="status" aria-live="polite">
      <div class="sf-response__q">${current.question}</div>
      <div class="sf-response__a">${loading ? 'Thinking…' : current.answer}</div>
      ${!loading
        ? html`
            <div class="sf-response__meta">
              <span>${current.provider}</span>
              <span>${current.ms} ms</span>
              ${current.degraded ? html`<span>offline fallback</span>` : null}
            </div>
          `
        : null}
    </div>
  `;
}
