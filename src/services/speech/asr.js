// asr.js — speech recognition (the "listen" side). Wraps the Web Speech API's
// SpeechRecognition, which is prefixed on most engines. It exposes a controller so
// the UI can start on press and stop on release (press-and-hold shutter), and
// surfaces interim + final transcripts plus typed errors.
//
// Honest limitation, documented rather than hidden: the standard SpeechRecognition
// API captures the microphone itself and gives no hook to inject a processed audio
// graph, so the app's Web-Audio noise handling can't be piped into it. We rely on
// the browser's own capture (which already applies noise suppression) and request
// the ambient-meter mic with suppression constraints separately (see audio/engine).

export function isSupported() {
  return typeof (globalThis.SpeechRecognition || globalThis.webkitSpeechRecognition) !== 'undefined';
}

function createRecognizer({ lang = 'en-US', continuous = false, interimResults = true } = {}) {
  const Ctor = globalThis.SpeechRecognition || globalThis.webkitSpeechRecognition;
  if (!Ctor) return null;
  const rec = new Ctor();
  rec.lang = lang;
  rec.continuous = continuous;
  rec.interimResults = interimResults;
  rec.maxAlternatives = 1;
  return rec;
}

/**
 * Begin a listening session. Callbacks: onInterim(text), onResult(finalText),
 * onError(Error), onEnd(). Returns { stop, abort, supported } — call stop() to end
 * capture and receive the final transcript via onResult.
 */
export function startListening({ lang = 'en-US', onInterim, onResult, onError, onEnd } = {}) {
  const rec = createRecognizer({ lang });
  if (!rec) {
    onError?.(Object.assign(new Error('SpeechRecognition unavailable'), { reason: 'unsupported' }));
    return { stop() {}, abort() {}, supported: false };
  }
  let finalText = '';
  let ended = false;

  rec.onresult = (e) => {
    let interim = '';
    for (let i = e.resultIndex; i < e.results.length; i++) {
      const r = e.results[i];
      if (r.isFinal) finalText += r[0].transcript;
      else interim += r[0].transcript;
    }
    if (interim && onInterim) onInterim(interim.trim());
  };
  rec.onerror = (e) => {
    onError?.(Object.assign(new Error(e.error || 'asr-error'), { reason: e.error }));
  };
  rec.onend = () => {
    if (ended) return;
    ended = true;
    onResult?.(finalText.trim());
    onEnd?.();
  };

  try {
    rec.start();
  } catch (err) {
    onError?.(err);
  }

  return {
    supported: true,
    stop() {
      try {
        rec.stop();
      } catch {
        /* no-op */
      }
    },
    abort() {
      ended = true;
      try {
        rec.abort();
      } catch {
        /* no-op */
      }
    }
  };
}
