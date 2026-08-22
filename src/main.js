// main.js — the entry point. Its whole job is to fail *gracefully*.
//
// The rest of the app assumes React/htm are present (html.js throws loudly if not).
// So before importing any of that, we run a dependency health-check. If a hard
// dependency is missing — usually a CDN that 404'd, or a first visit with no network
// and no service-worker cache yet — we render a plain-DOM error card (no React
// needed) that explains what happened and how to fix it, instead of a blank white
// screen. Only once the core runtime is confirmed do we dynamically import the React
// app: dynamic import means App.js's module graph (including html.js) is evaluated
// only when we already know it's safe.
//
// NOTE: this file is intentionally named main.js, not app.js — the project targets
// case-insensitive filesystems (macOS/Windows) where app.js and App.js are the same
// file. Keeping the entry and the <App> component distinctly named avoids a clash.

import { checkCoreRuntime, detectEnvironment, degradedCapabilities } from './services/env.js';

function el(tag, attrs, children) {
  const node = document.createElement(tag);
  if (attrs) for (const k in attrs) node.setAttribute(k, attrs[k]);
  for (const c of children || []) node.appendChild(typeof c === 'string' ? document.createTextNode(c) : c);
  return node;
}

function renderDepError(missing) {
  const root = document.getElementById('root');
  if (!root) return;
  root.textContent = '';
  const list = el('ul', null, missing.map((m) => el('li', null, [m])));
  const card = el('div', { class: 'sf-dep-error__card' }, [
    el('h1', null, ['SeeForMe couldn’t start']),
    el('p', null, [
      'A required library failed to load. This usually means the page couldn’t reach the CDN ' +
        '(you may be offline on a first visit), or a script was blocked.'
    ]),
    el('p', null, ['Missing:']),
    list,
    el('p', null, [
      'Fix: reconnect and reload. To run fully offline, download the libraries once with ',
      el('code', null, ['npm run vendor']),
      ' and set ',
      el('code', null, ['window.SEEFORME_USE_VENDOR = true']),
      ' in index.html.'
    ]),
    el('button', { class: 'sf-btn sf-btn--primary', type: 'button' }, ['Reload'])
  ]);
  root.appendChild(el('div', { class: 'sf-dep-error', role: 'alert' }, [card]));
  const btn = card.querySelector('button');
  if (btn) btn.addEventListener('click', () => location.reload());
}

export async function start() {
  const health = checkCoreRuntime();
  if (!health.ok) {
    renderDepError(health.missing);
    return;
  }

  // Optional capabilities that are missing are not fatal — log them so it's
  // discoverable in devtools; the in-app Diagnostics panel shows the same truth.
  const notes = degradedCapabilities(detectEnvironment());
  if (notes.length) console.info('[SeeForMe] Running with reduced capabilities:\n- ' + notes.join('\n- '));

  const { mount } = await import('./App.js');
  mount(document.getElementById('root'));

  // Register the service worker for offline capability (progressive enhancement).
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js').catch((err) => console.warn('[SeeForMe] SW registration failed:', err));
  }
}
