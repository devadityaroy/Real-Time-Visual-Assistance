// engine.js — the non-speech audio layer, built on Web Audio. Three jobs:
//   1. Proximity cues: short beeps whose pitch rises and spacing tightens as a
//      tracked object gets closer (the sonar metaphor). Scheduling cadence comes
//      from the pure proximityToCue() so the feel is tuned in one place.
//   2. Panic tone: a loud attention-grabbing warble for the panic button.
//   3. Ambient meter: reads the mic RMS (smoothed by the pure updateLevel) so
//      Smart Silence knows how loud the room is. The mic is requested WITH noise
//      suppression / echo cancellation constraints.
//
// AudioContext is created lazily and resumed on user gesture (autoplay policy).

import { proximityToCue } from './cues.js';
import { rms, updateLevel } from './ambient.js';
import { AUDIO_CUE, PANIC } from '../../config.js';

export function isSupported() {
  return typeof (globalThis.AudioContext || globalThis.webkitAudioContext) !== 'undefined';
}

export function createAudioEngine() {
  let ctx = null;

  function audioCtx() {
    if (!ctx) {
      const Ctor = globalThis.AudioContext || globalThis.webkitAudioContext;
      if (!Ctor) return null;
      ctx = new Ctor();
    }
    return ctx;
  }

  function resume() {
    const c = audioCtx();
    if (c && c.state === 'suspended') c.resume().catch(() => {});
    return !!c;
  }

  function beep(hz, ms = AUDIO_CUE.beepMs, gain = AUDIO_CUE.gain) {
    const c = audioCtx();
    if (!c) return;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = 'sine';
    osc.frequency.value = hz;
    osc.connect(g).connect(c.destination);
    const t = c.currentTime;
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + ms / 1000);
    osc.start(t);
    osc.stop(t + ms / 1000);
  }

  // --- proximity cue scheduler ---
  let cueTimer = null;
  let cueProx = 0;
  let cueOn = false;

  function scheduleCue() {
    if (!cueOn) return;
    const { hz, intervalMs } = proximityToCue(cueProx);
    beep(hz);
    cueTimer = setTimeout(scheduleCue, intervalMs);
  }

  /** Set current proximity in [0,1]; 0 or less stops the cue train. */
  function setProximityCue(prox) {
    cueProx = prox;
    if (prox > 0 && !cueOn) {
      cueOn = true;
      resume();
      scheduleCue();
    } else if (prox <= 0 && cueOn) {
      stopCue();
    }
  }

  function stopCue() {
    cueOn = false;
    if (cueTimer) clearTimeout(cueTimer);
    cueTimer = null;
  }

  function panicTone() {
    const c = audioCtx();
    if (!c) return;
    resume();
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = 'square';
    osc.connect(g).connect(c.destination);
    const t = c.currentTime;
    const dur = PANIC.toneMs / 1000;
    g.gain.setValueAtTime(0.35, t);
    // Warble between the base tone and a fifth above for urgency.
    for (let i = 0; t + i * 0.2 < t + dur; i++) {
      osc.frequency.setValueAtTime(i % 2 ? PANIC.toneHz * 1.5 : PANIC.toneHz, t + i * 0.2);
    }
    g.gain.setValueAtTime(0.35, t + dur - 0.05);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.start(t);
    osc.stop(t + dur);
  }

  // --- ambient level meter ---
  let analyser = null;
  let micStream = null;
  let buf = null;
  let level = 0;
  let raf = null;

  async function startAmbient(onLevel) {
    const c = audioCtx();
    if (!c || typeof navigator === 'undefined' || !navigator.mediaDevices) return false;
    try {
      micStream = await navigator.mediaDevices.getUserMedia({
        audio: { noiseSuppression: true, echoCancellation: true, autoGainControl: true }
      });
      const src = c.createMediaStreamSource(micStream);
      analyser = c.createAnalyser();
      analyser.fftSize = 1024;
      buf = new Float32Array(analyser.fftSize);
      src.connect(analyser);
      const tick = () => {
        if (!analyser) return;
        analyser.getFloatTimeDomainData(buf);
        level = updateLevel(level, rms(buf));
        if (onLevel) onLevel(level);
        raf = requestAnimationFrame(tick);
      };
      tick();
      return true;
    } catch {
      return false;
    }
  }

  function stopAmbient() {
    if (raf) cancelAnimationFrame(raf);
    raf = null;
    if (micStream) micStream.getTracks().forEach((t) => t.stop());
    micStream = null;
    analyser = null;
  }

  function close() {
    stopCue();
    stopAmbient();
    if (ctx && ctx.state !== 'closed') ctx.close().catch(() => {});
    ctx = null;
  }

  return {
    isSupported,
    resume,
    beep,
    setProximityCue,
    stopCue,
    panicTone,
    startAmbient,
    stopAmbient,
    close,
    get level() {
      return level;
    }
  };
}
