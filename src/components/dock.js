// dock.js — the bottom control dock and its buttons. The dock is the shutter
// metaphor made literal: a big central "shutter" that you press-and-hold to ask a
// question, flanked by icon buttons. Every control has a real tap target
// (min --sf-tap) and an aria-label; icons are decorative.

import { html, useRef, useState, useCallback } from '../html.js';
import { Icon } from './Icon.js';
import { PANIC } from '../config.js';

/** Square icon button used around the shutter. */
export function DockButton({ icon, label, active, disabled, onClick, variant }) {
  const cls = ['sf-btn', 'sf-btn--icon', variant ? `sf-btn--${variant}` : '', active ? 'sf-btn--active' : '']
    .filter(Boolean)
    .join(' ');
  return html`
    <button
      type="button"
      class=${cls}
      aria-label=${label}
      aria-pressed=${active ? 'true' : 'false'}
      disabled=${disabled}
      onClick=${onClick}
    >
      <span class="sf-btn__icon"><${Icon} name=${icon} /></span>
    </button>
  `;
}

/** Press-and-hold shutter: pointer-down starts listening, release asks. */
export function ShutterButton({ recording, onStart, onStop, disabled }) {
  const down = useCallback(
    (e) => {
      e.preventDefault();
      if (!disabled) onStart();
    },
    [disabled, onStart]
  );
  const up = useCallback(
    (e) => {
      e.preventDefault();
      onStop();
    },
    [onStop]
  );
  return html`
    <button
      type="button"
      class=${'sf-shutter' + (recording ? ' sf-shutter--recording' : '')}
      aria-label=${recording ? 'Listening — release to ask' : 'Hold to ask about your surroundings'}
      disabled=${disabled}
      onPointerDown=${down}
      onPointerUp=${up}
      onPointerLeave=${up}
      onPointerCancel=${up}
    >
      <span class="sf-shutter__label" style=${{ color: recording ? '#fff' : '#05121f' }}>
        <${Icon} name="mic" size=${28} />
      </span>
    </button>
  `;
}

/** Hold-to-arm panic button so an accidental tap can't fire it. */
export function PanicButton({ onTrigger }) {
  const [armed, setArmed] = useState(false);
  const timer = useRef(null);

  const start = useCallback(() => {
    setArmed(true);
    timer.current = setTimeout(() => {
      setArmed(false);
      onTrigger();
    }, PANIC.holdMs);
  }, [onTrigger]);

  const cancel = useCallback(() => {
    setArmed(false);
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  }, []);

  return html`
    <button
      type="button"
      class=${'sf-panic' + (armed ? ' sf-panic--armed' : '')}
      aria-label=${`Emergency alert — hold ${PANIC.holdMs / 1000} seconds to activate`}
      onPointerDown=${start}
      onPointerUp=${cancel}
      onPointerLeave=${cancel}
      onPointerCancel=${cancel}
    >
      <${Icon} name="alert" size=${22} />
    </button>
  `;
}

export function ControlBar({
  listening,
  asrSupported,
  busy,
  torchOn,
  canTorch,
  onAskStart,
  onAskStop,
  onType,
  onDescribe,
  onTorch,
  onOpenHistory,
  onOpenSettings,
  onPanic
}) {
  return html`
    <nav class="sf-dock" aria-label="Controls">
      <div class="sf-dock__side">
        <${DockButton} icon="eye" label="Describe the scene" onClick=${onDescribe} disabled=${busy} />
        <${DockButton} icon="clock" label="Question history" onClick=${onOpenHistory} />
      </div>

      ${asrSupported
        ? html`<${ShutterButton} recording=${listening} onStart=${onAskStart} onStop=${onAskStop} disabled=${busy} />`
        : html`<${DockButton} icon="text" label="Type a question" variant="primary" onClick=${onType} disabled=${busy} />`}

      <div class="sf-dock__side">
        ${canTorch ? html`<${DockButton} icon="torch" label="Flashlight" active=${torchOn} onClick=${onTorch} />` : null}
        <${DockButton} icon="gear" label="Settings" onClick=${onOpenSettings} />
        <${PanicButton} onTrigger=${onPanic} />
      </div>
    </nav>
  `;
}
