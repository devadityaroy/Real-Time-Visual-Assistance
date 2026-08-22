// Panel.js — the shared slide-in side panel (Settings, History). Renders a scrim
// that closes on click and a labelled dialog. Children are only mounted while open
// so panel-only effects (chart drawing, battery observation) don't run in the
// background. Escape-to-close is wired by the parent app.

import { html } from '../html.js';
import { Icon } from './Icon.js';

export function Panel({ open, title, onClose, children }) {
  return html`
    ${open ? html`<button class="sf-scrim" aria-label="Close ${title}" onClick=${onClose}></button>` : null}
    <aside
      class=${'sf-panel' + (open ? ' sf-panel--open' : '')}
      role="dialog"
      aria-modal="true"
      aria-label=${title}
      aria-hidden=${open ? 'false' : 'true'}
    >
      <div class="sf-panel__header">
        <div class="sf-panel__title">${title}</div>
        <button class="sf-panel__close" aria-label="Close" onClick=${onClose}><${Icon} name="x" size=${20} /></button>
      </div>
      <div class="sf-panel__body">${open ? children : null}</div>
    </aside>
  `;
}
