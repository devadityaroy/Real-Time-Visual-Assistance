// env.js — one place that answers "what can this browser actually do?" The app
// degrades gracefully instead of assuming APIs exist, so the UI and the startup
// health-check both read from here. All checks are safe to call before any
// permission prompt (they only test for the *presence* of APIs).

export function detectEnvironment() {
  const nav = typeof navigator !== 'undefined' ? navigator : {};
  const R = globalThis.SpeechRecognition || globalThis.webkitSpeechRecognition;
  return {
    secureContext: typeof isSecureContext === 'undefined' ? true : isSecureContext,
    camera: !!(nav.mediaDevices && nav.mediaDevices.getUserMedia),
    detection: typeof globalThis.cocoSsd !== 'undefined' && typeof globalThis.tf !== 'undefined',
    ocr: typeof globalThis.Tesseract !== 'undefined',
    tts: typeof globalThis.speechSynthesis !== 'undefined',
    asr: typeof R !== 'undefined',
    webaudio: typeof (globalThis.AudioContext || globalThis.webkitAudioContext) !== 'undefined',
    vibrate: typeof nav.vibrate === 'function',
    battery: typeof nav.getBattery === 'function',
    orientation: typeof globalThis.DeviceOrientationEvent !== 'undefined',
    wakeLock: !!(nav.wakeLock && nav.wakeLock.request),
    online: typeof nav.onLine === 'boolean' ? nav.onLine : true
  };
}

/**
 * The hard runtime dependencies (the app can't render without these). Returns the
 * list of anything missing so index.html can show a clear, actionable error card
 * instead of a blank screen.
 */
export function checkCoreRuntime() {
  const missing = [];
  if (!globalThis.React) missing.push('React');
  if (!globalThis.ReactDOM) missing.push('ReactDOM');
  if (!globalThis.htm) missing.push('htm');
  return { ok: missing.length === 0, missing };
}

/** Human-readable summary of which optional capabilities are unavailable. */
export function degradedCapabilities(env = detectEnvironment()) {
  const notes = [];
  if (!env.camera) notes.push('No camera API — live vision is unavailable.');
  if (!env.detection) notes.push('Object detection failed to load — hazard alerts are off.');
  if (!env.tts) notes.push('No speech synthesis — answers will be shown as text only.');
  if (!env.asr) notes.push('No speech recognition — use the on-screen question buttons.');
  if (!env.secureContext) notes.push('Not a secure context — camera and mic need HTTPS or localhost.');
  return notes;
}
