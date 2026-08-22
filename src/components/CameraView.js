// CameraView.js — the viewfinder. Stacks, from back to front: the live <video>,
// the density heatmap, the detection boxes, the diegetic chrome (corner brackets +
// reticle), an optional centering-guidance chevron, the live ASR caption, a
// full-screen overlay message (loading / permission / error), and the floating
// response card. Everything above the video is pointer-transparent so controls
// underneath still work.

import { html } from '../html.js';
import { DetectionOverlay } from './DetectionOverlay.js';
import { HeatmapOverlay } from './HeatmapOverlay.js';
import { ResponseCard } from './ResponseCard.js';

export function CameraView({
  videoRef,
  hazards,
  frame,
  heatmap,
  showHeatmap,
  highContrast,
  alert,
  guidance,
  caption,
  overlay,
  current
}) {
  return html`
    <main class=${'sf-viewfinder' + (alert ? ' sf-viewfinder--alert' : '')}>
      <video ref=${videoRef} class="sf-video" autoPlay=${true} muted=${true} playsInline=${true}></video>

      ${showHeatmap ? html`<${HeatmapOverlay} cells=${heatmap.cells} cols=${heatmap.cols} rows=${heatmap.rows} />` : null}
      <${DetectionOverlay} hazards=${hazards} frame=${frame} highContrast=${highContrast} />

      <div class="sf-brackets"><span></span></div>
      <div class="sf-reticle"></div>

      ${guidance
        ? html`<div class="sf-guidance" role="status" aria-live="assertive">
            <span class="sf-guidance__arrow" aria-hidden="true">${guidance.arrow}</span>
            <span>${guidance.text}</span>
          </div>`
        : null}

      ${caption
        ? html`<div class=${'sf-caption' + (caption.interim ? ' sf-caption--interim' : '')}>${caption.text}</div>`
        : null}

      ${overlay
        ? html`<div class="sf-overlay-msg" role="alert">
            ${overlay.spinner ? html`<div class="sf-spinner"></div>` : null}
            <div class="sf-overlay-msg__title">${overlay.title}</div>
            ${overlay.body ? html`<div class="sf-overlay-msg__body">${overlay.body}</div>` : null}
            ${overlay.action || null}
          </div>`
        : null}

      <${ResponseCard} current=${current} />
    </main>
  `;
}
