// HistoryPanel.js — the last N questions and answers, newest first. Tapping an item
// replays its answer through TTS. History is capped (HISTORY.maxItems) and persisted
// so it survives a reload.

import { html } from '../html.js';
import { Panel } from './Panel.js';

function fmtTime(ts) {
  try {
    return new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
}

export function HistoryPanel({ open, onClose, history, onReplay, onClear }) {
  return html`
    <${Panel} open=${open} title="History" onClose=${onClose}>
      ${!history.length
        ? html`<p class="sf-history__empty">No questions yet. Hold the shutter and ask about your surroundings.</p>`
        : html`
            <div class="sf-history">
              ${history.map(
                (item) => html`
                  <button class="sf-history__item" key=${item.id} onClick=${() => onReplay(item)}>
                    <span class="sf-history__q">${item.question}</span>
                    <span class="sf-history__a">${item.answer}</span>
                    <span class="sf-history__time">${fmtTime(item.t)}${item.degraded ? ' · offline' : ''}</span>
                  </button>
                `
              )}
            </div>
            <button class="sf-btn sf-btn--ghost" style=${{ marginTop: '16px' }} onClick=${onClear}>Clear history</button>
          `}
    <//>
  `;
}
