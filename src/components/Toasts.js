// Toasts.js — the transient notification stack (top of screen). Non-blocking and
// aria-live so screen readers hear them. Each toast is dismissable; levels tint the
// left border (info / warn / critical).

import { html } from '../html.js';
import { Icon } from './Icon.js';

export function Toasts({ toasts, onDismiss }) {
  if (!toasts.length) return null;
  return html`
    <div class="sf-toasts" role="region" aria-label="Notifications" aria-live="polite">
      ${toasts.map(
        (t) => html`
          <div class=${'sf-toast' + (t.level === 'warn' ? ' sf-toast--warn' : t.level === 'critical' ? ' sf-toast--critical' : '')} key=${t.id}>
            <span class="sf-toast__msg">${t.msg}</span>
            <button class="sf-btn sf-btn--ghost sf-btn--icon" aria-label="Dismiss" onClick=${() => onDismiss(t.id)}>
              <span class="sf-btn__icon"><${Icon} name="x" size=${18} /></span>
            </button>
          </div>
        `
      )}
    </div>
  `;
}
