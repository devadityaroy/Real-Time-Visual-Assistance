// usePanic.js — the panic action. Fires an unmistakable multi-channel alert: a loud
// warbling tone, the SOS haptic pattern, and a spoken, interrupting announcement.
// This is intentionally simple and side-effect-only; the arming interaction
// (hold-to-confirm) lives in the PanicButton component so an accidental tap can't
// trigger it.

import { useCallback } from '../html.js';
import { vibrate, selectPattern } from '../services/haptics.js';
import { PRIORITY } from '../config.js';

export function usePanic({ audio, speaker }) {
  return useCallback(() => {
    audio.resume();
    audio.panicTone();
    vibrate(selectPattern({ style: 'sos' }));
    speaker.speak('Emergency alert activated.', { priority: PRIORITY.CRITICAL, kind: 'status', interrupt: true });
  }, [audio, speaker]);
}
