// controls.js — small, accessible form primitives used by the Settings panel. Each
// maps to design-system classes in base.css and forwards proper ARIA state so the
// panel stays usable with a screen reader and keyboard.

import { html } from '../html.js';

/** A labelled row wrapping any control (toggle/slider/select). */
export function SettingRow({ label, hint, htmlFor, children }) {
  return html`
    <div class="sf-setting">
      <div class="sf-setting__text">
        <label class="sf-setting__label" for=${htmlFor}>${label}</label>
        ${hint ? html`<div class="sf-setting__hint">${hint}</div>` : null}
      </div>
      <div class="sf-setting__control">${children}</div>
    </div>
  `;
}

/** ARIA switch. */
export function Toggle({ id, checked, onChange, label }) {
  return html`
    <button
      id=${id}
      type="button"
      role="switch"
      aria-checked=${checked ? 'true' : 'false'}
      aria-label=${label}
      class=${'sf-toggle' + (checked ? ' sf-toggle--on' : '')}
      onClick=${() => onChange(!checked)}
    >
      <span class="sf-toggle__thumb"></span>
    </button>
  `;
}

/** Range slider with a live monospaced value readout. */
export function Slider({ id, min, max, step, value, onChange, format, label }) {
  return html`
    <input
      id=${id}
      class="sf-slider"
      type="range"
      min=${min}
      max=${max}
      step=${step}
      value=${value}
      aria-label=${label}
      onInput=${(e) => onChange(parseFloat(e.target.value))}
    />
    <span class="sf-slider-value">${format ? format(value) : value}</span>
  `;
}

/** Native select. */
export function Select({ id, value, onChange, options, label }) {
  return html`
    <select id=${id} class="sf-select" value=${value} aria-label=${label} onChange=${(e) => onChange(e.target.value)}>
      ${options.map((o) => html`<option key=${o.value} value=${o.value}>${o.label}</option>`)}
    </select>
  `;
}

/** Segmented control (radio group styled as pills). */
export function Segment({ value, onChange, options, label }) {
  return html`
    <div class="sf-segment" role="radiogroup" aria-label=${label}>
      ${options.map(
        (o) => html`
          <button
            key=${o.value}
            type="button"
            role="radio"
            aria-checked=${value === o.value ? 'true' : 'false'}
            class=${'sf-segment__opt' + (value === o.value ? ' sf-segment__opt--active' : '')}
            onClick=${() => onChange(o.value)}
          >
            ${o.label}
          </button>
        `
      )}
    </div>
  `;
}

/** Full-width labelled text field (VQA endpoint URL / token). */
export function TextField({ id, label, hint, value, onChange, placeholder, type = 'text' }) {
  return html`
    <div class="sf-field">
      <label class="sf-field__label" for=${id}>${label}</label>
      ${hint ? html`<div class="sf-field__hint">${hint}</div>` : null}
      <input
        id=${id}
        class="sf-input"
        type=${type}
        value=${value}
        placeholder=${placeholder || ''}
        autocomplete="off"
        autocapitalize="off"
        spellcheck="false"
        onInput=${(e) => onChange(e.target.value)}
      />
    </div>
  `;
}
