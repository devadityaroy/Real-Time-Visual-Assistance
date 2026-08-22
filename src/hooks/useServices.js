// useServices.js — instantiate the long-lived, stateful service objects exactly
// once for the app's lifetime and hand back stable references. These wrap browser
// APIs and must NOT be recreated on every render (that would drop the TTS queue,
// re-open the AudioContext, etc.). useRef gives us a per-mount singleton.

import { useRef } from '../html.js';
import { createSpeaker } from '../services/speech/tts.js';
import { createAudioEngine } from '../services/audio/engine.js';
import { createVqaService } from '../services/vqa/index.js';

export function useServices() {
  const ref = useRef(null);
  if (!ref.current) {
    ref.current = {
      speaker: createSpeaker(),
      audio: createAudioEngine(),
      vqa: createVqaService()
    };
  }
  return ref.current;
}
