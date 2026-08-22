// useSettings.js — user preferences, persisted through the defensive storage
// wrapper (localStorage with an in-memory fallback). This is the single source of
// truth for every toggle/slider in the app; components read `settings` and call
// `update`/`toggle`. Persistence is automatic on every change.

import { useState, useEffect, useCallback } from '../html.js';
import { store } from '../services/storage.js';
import { TTS, DETECTION } from '../config.js';

export const DEFAULT_SETTINGS = Object.freeze({
  // Vision
  detectionEnabled: true,
  roiRegion: 'full', // full | center | periphery
  powerSaver: false, // reduce detection frame-rate to save battery
  autoTorch: false, // luminance-driven flashlight in low light
  scoreThreshold: DETECTION.scoreThreshold,
  // Speech out (TTS)
  ttsEnabled: true,
  rate: TTS.rate,
  pitch: TTS.pitch,
  volume: TTS.volume,
  voiceURI: null,
  lang: 'en-US',
  // Modes
  dnd: false, // Do Not Disturb: mute non-critical hazard chatter
  smartSilence: false, // gate low-priority speech when the room is loud
  // Haptics
  hapticsEnabled: true,
  hapticStyle: 'byPriority', // byPriority | pulse | double | continuous | sos
  // Non-speech audio
  audioCuesEnabled: true, // sonar-style proximity beeps
  // Accessibility
  highContrast: false,
  // VQA providers (off until configured)
  vqaEndpointUrl: '',
  vqaHfToken: '',
  vqaHfModel: 'dandelin/vilt-b32-finetuned-vqa'
});

export function useSettings() {
  const [settings, setSettings] = useState(() => ({ ...DEFAULT_SETTINGS, ...store.load('settings', {}) }));

  useEffect(() => {
    store.save('settings', settings);
  }, [settings]);

  const update = useCallback((patch) => {
    setSettings((s) => ({ ...s, ...(typeof patch === 'function' ? patch(s) : patch) }));
  }, []);

  const toggle = useCallback((key) => {
    setSettings((s) => ({ ...s, [key]: !s[key] }));
  }, []);

  const reset = useCallback(() => setSettings({ ...DEFAULT_SETTINGS }), []);

  return { settings, update, toggle, reset, persistent: store.persistent };
}
