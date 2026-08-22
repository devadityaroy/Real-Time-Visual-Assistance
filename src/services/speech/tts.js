// tts.js — the speaking voice of the app. This is the browser-facing shell around
// the pure ttsQueue (priority ordering / interruption logic) and the ambient
// gating rule in audio/ambient.js. It never decides *what* to say — callers do —
// but it decides *whether and when* given priority, Do-Not-Disturb, and Smart
// Silence (suppress low-priority chatter when the room is loud).
//
// Utterances are tagged with a monotonic token so that a late `onend` from a
// cancelled utterance can't accidentally advance the queue twice.

import { createQueue, enqueue, dequeue, shouldInterrupt, dropBelow, clear, size } from './ttsQueue.js';
import { shouldSpeak } from '../audio/ambient.js';
import { TTS, PRIORITY } from '../../config.js';

export function isSupported() {
  return typeof globalThis.speechSynthesis !== 'undefined' && typeof globalThis.SpeechSynthesisUtterance !== 'undefined';
}

export function createSpeaker() {
  const synth = globalThis.speechSynthesis;
  const queue = createQueue();
  let current = null; // { text, priority, kind, token }
  let token = 0;
  let ambient = 0;
  let settings = {
    enabled: true,
    rate: TTS.rate,
    pitch: TTS.pitch,
    volume: TTS.volume,
    voiceURI: null,
    dnd: false,
    smartSilence: false
  };

  function setSettings(patch) {
    settings = { ...settings, ...patch };
  }
  function setAmbient(level) {
    ambient = level;
  }
  function getVoices() {
    return isSupported() ? synth.getVoices() : [];
  }
  function pickVoice() {
    if (!settings.voiceURI) return null;
    return getVoices().find((v) => v.voiceURI === settings.voiceURI) || null;
  }

  function startUtterance(item) {
    current = item;
    const u = new SpeechSynthesisUtterance(item.text);
    u.rate = settings.rate;
    u.pitch = settings.pitch;
    u.volume = settings.volume;
    const v = pickVoice();
    if (v) u.voice = v;
    const mine = item.token;
    const done = () => {
      // Only advance if this exact utterance is still the active one.
      if (current && current.token === mine) {
        current = null;
        pump();
      }
    };
    u.onend = done;
    u.onerror = done;
    try {
      synth.speak(u);
    } catch {
      done();
    }
  }

  function pump() {
    if (current) return;
    const next = dequeue(queue);
    if (next) startUtterance(next);
  }

  // Whether an item is allowed to speak at all, given the current mode.
  function gate(item) {
    if (!settings.enabled) return false;
    // Do-Not-Disturb silences ambient hazard chatter but never the user's own
    // requested answers (kind 'response') or explicit critical alerts.
    if (settings.dnd && item.kind === 'hazard' && item.priority < PRIORITY.CRITICAL) return false;
    if (settings.smartSilence && !shouldSpeak(ambient, item.priority)) return false;
    return true;
  }

  return {
    isSupported,
    setSettings,
    setAmbient,
    getVoices,
    get speaking() {
      return !!current;
    },
    get pending() {
      return size(queue);
    },
    /**
     * Queue something to say. priority drives ordering + interruption; kind is
     * 'response' | 'hazard' | 'status'. Returns false if suppressed by a mode.
     */
    speak(text, { priority = PRIORITY.MEDIUM, kind = 'response', interrupt = null } = {}) {
      if (!isSupported() || !text) return false;
      const item = { text, priority, kind, token: ++token };
      if (!gate(item)) return false;
      const doInterrupt = interrupt != null ? interrupt : current ? shouldInterrupt(current.priority, priority) : false;
      if (doInterrupt) {
        // A critical alert clears lower-priority backlog so it isn't followed by stale chatter.
        if (priority >= PRIORITY.CRITICAL) dropBelow(queue, PRIORITY.HIGH);
        current = null;
        try {
          synth.cancel();
        } catch {
          /* no-op */
        }
      }
      enqueue(queue, item);
      pump();
      return true;
    },
    /** Hard stop: cancel current speech and empty the queue. */
    stop() {
      current = null;
      clear(queue);
      if (isSupported()) {
        try {
          synth.cancel();
        } catch {
          /* no-op */
        }
      }
    }
  };
}
