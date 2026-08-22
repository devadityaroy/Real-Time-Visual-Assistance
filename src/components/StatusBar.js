// StatusBar.js — the top instrument strip: brand, and a right-aligned cluster of
// status pills that answer "is it working and is it safe right now?" at a glance —
// hazard state, active modes (DND / power saver), battery, and connectivity.

import { html } from '../html.js';
import { Icon } from './Icon.js';

export function StatusBar({ online, battery, counts, dnd, powerSaver }) {
  let hazClass = 'sf-badge sf-badge--clear';
  let hazText = 'clear';
  let hazIcon = null;
  if (counts.critical > 0) {
    hazClass = 'sf-badge sf-badge--critical';
    hazText = `${counts.critical} critical`;
    hazIcon = html`<${Icon} name="alert" size=${14} />`;
  } else if (counts.high > 0) {
    hazClass = 'sf-badge sf-badge--high';
    hazText = `${counts.high} caution`;
    hazIcon = html`<${Icon} name="alert" size=${14} />`;
  }

  return html`
    <header class="sf-statusbar">
      <div class="sf-statusbar__group">
        <span class="sf-brand"><span class="sf-brand__dot"></span>SeeForMe</span>
      </div>
      <div class="sf-statusbar__group">
        <span class=${hazClass} role="status" aria-label=${'Hazards: ' + hazText}>${hazIcon}${hazText}</span>
        ${dnd
          ? html`<span class="sf-status-pill sf-status-pill--warn" aria-label="Do not disturb on"><${Icon} name="bellOff" size=${13} />DND</span>`
          : null}
        ${powerSaver
          ? html`<span class="sf-status-pill sf-status-pill--warn" aria-label="Power saver on"><${Icon} name="zap" size=${13} />Saver</span>`
          : null}
        ${battery.supported && battery.level != null
          ? html`<span
              class=${'sf-status-pill' + (battery.low ? ' sf-status-pill--warn' : '')}
              aria-label=${'Battery ' + Math.round(battery.level * 100) + ' percent' + (battery.charging ? ', charging' : '')}
            ><${Icon} name="battery" size=${13} />${Math.round(battery.level * 100)}%</span>`
          : null}
        <span
          class=${'sf-status-pill ' + (online ? 'sf-status-pill--online' : 'sf-status-pill--offline')}
          aria-label=${online ? 'Online' : 'Offline'}
        >
          <span class="sf-status-pill__led"></span>${online ? 'online' : 'offline'}
        </span>
      </div>
    </header>
  `;
}
