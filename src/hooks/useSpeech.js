// useSpeech.js — binds the TTS speaker and ASR recognizer to React. It keeps the
// speaker's settings in sync with the user's preferences, tracks the async voice
// list, and manages a listening session (press-and-hold): interim transcript while
// speaking, final transcript on release via onResult.

import { useState, useEffect, useRef, useCallback } from '../html.js';
import { startListening, isSupported as asrIsSupported } from '../services/speech/asr.js';

export function useSpeech({ speaker, settings }) {
  const [voices, setVoices] = useState([]);
  const [listening, setListening] = useState(false);
  const [interim, setInterim] = useState('');
  const controllerRef = useRef(null);

  // Keep the speaker's runtime settings aligned with user preferences.
  useEffect(() => {
    speaker.setSettings({
      enabled: settings.ttsEnabled,
      rate: settings.rate,
      pitch: settings.pitch,
      volume: settings.volume,
      voiceURI: settings.voiceURI,
      dnd: settings.dnd,
      smartSilence: settings.smartSilence
    });
  }, [
    speaker,
    settings.ttsEnabled,
    settings.rate,
    settings.pitch,
    settings.volume,
    settings.voiceURI,
    settings.dnd,
    settings.smartSilence
  ]);

  // Voices populate asynchronously on most browsers.
  useEffect(() => {
    if (!speaker.isSupported()) return;
    const load = () => setVoices(speaker.getVoices());
    load();
    if (typeof speechSynthesis !== 'undefined' && speechSynthesis.addEventListener) {
      speechSynthesis.addEventListener('voiceschanged', load);
      return () => speechSynthesis.removeEventListener('voiceschanged', load);
    }
  }, [speaker]);

  const speak = useCallback((text, opts) => speaker.speak(text, opts), [speaker]);
  const stopSpeaking = useCallback(() => speaker.stop(), [speaker]);

  const startListen = useCallback(
    ({ onResult, onError } = {}) => {
      if (listening) return;
      setInterim('');
      const controller = startListening({
        lang: settings.lang,
        onInterim: setInterim,
        onResult: (text) => {
          setListening(false);
          setInterim('');
          if (onResult) onResult(text);
        },
        onError: (err) => {
          setListening(false);
          setInterim('');
          if (onError) onError(err);
        },
        onEnd: () => setListening(false)
      });
      controllerRef.current = controller;
      if (controller.supported) setListening(true);
      else if (onError) onError(new Error('SpeechRecognition unavailable'));
    },
    [listening, settings.lang]
  );

  const stopListen = useCallback(() => {
    if (controllerRef.current && controllerRef.current.stop) controllerRef.current.stop();
  }, []);

  return { voices, speak, stopSpeaking, listening, interim, startListen, stopListen, asrSupported: asrIsSupported() };
}
