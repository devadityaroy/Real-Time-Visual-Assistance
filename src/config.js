// config.js — single source of truth for every tunable in SeeForMe.
//
// Design rule: nothing in here touches `window`, `navigator`, or the DOM, so it
// can be imported by the browser app AND by the Node test suite unchanged. Every
// value here is consumed somewhere in src/; tools/verify.mjs fails the build if a
// key becomes an "unread knob", so this file cannot rot into dead configuration.
//
// The numbers encode the core design constraint from the brief: a *tiered latency
// budget*. The hazard tier must feel instantaneous (<200 ms) and never needs the
// network; the VQA tier is allowed ~2 s and may reach out. Everything below is
// organised around keeping those two tiers honest.

/** Ordinal priority. Numeric so we can compare/interrupt with `>` cheaply. */
export const PRIORITY = Object.freeze({ CRITICAL: 3, HIGH: 2, MEDIUM: 1, LOW: 0 });

/** Reverse lookup for labels, TTS prefixes, CSS classes, and haptic selection. */
export const PRIORITY_NAME = Object.freeze(['low', 'medium', 'high', 'critical']);

/** The two-tier latency contract, surfaced in the diagnostics panel. */
export const LATENCY_BUDGET_MS = Object.freeze({ hazard: 200, vqa: 2000 });

// ---------------------------------------------------------------------------
// Hazard taxonomy
// ---------------------------------------------------------------------------
// COCO-SSD emits 80 classes. Only a subset is a *hazard* to a pedestrian; the
// rest are still detectable (used by VQA scene synthesis and target search) but
// never trigger the alert tier. `base` is the floor priority; proximity can
// escalate it (see services/detection/hazards.js). `kind` drives phrasing.
export const HAZARD_CLASSES = Object.freeze({
  car:           { base: PRIORITY.HIGH,   kind: 'vehicle' },
  bus:           { base: PRIORITY.HIGH,   kind: 'vehicle' },
  truck:         { base: PRIORITY.HIGH,   kind: 'vehicle' },
  motorcycle:    { base: PRIORITY.HIGH,   kind: 'vehicle' },
  train:         { base: PRIORITY.HIGH,   kind: 'vehicle' },
  bicycle:       { base: PRIORITY.MEDIUM, kind: 'vehicle' },
  person:        { base: PRIORITY.MEDIUM, kind: 'person' },
  dog:           { base: PRIORITY.MEDIUM, kind: 'animal' },
  'fire hydrant':{ base: PRIORITY.MEDIUM, kind: 'obstacle' },
  'stop sign':   { base: PRIORITY.MEDIUM, kind: 'signal' },
  'parking meter':{ base: PRIORITY.LOW,   kind: 'obstacle' },
  bench:         { base: PRIORITY.LOW,    kind: 'obstacle' },
  chair:         { base: PRIORITY.LOW,    kind: 'obstacle' },
  'potted plant':{ base: PRIORITY.LOW,    kind: 'obstacle' },
  'traffic light':{ base: PRIORITY.LOW,   kind: 'signal' }
});

/**
 * Proximity is estimated from the fraction of frame area a box occupies. It is a
 * coarse monocular proxy — documented as such — not a true depth measurement.
 * A box larger than `near` of the frame escalates its hazard one priority level.
 */
export const PROXIMITY = Object.freeze({
  near: 0.22,   // >22% of frame area → treat as close
  mid: 0.06,    // 6–22% → mid distance
  // anything below `mid` is "far"
  escalateAt: 0.22
});

// ---------------------------------------------------------------------------
// Detection loop
// ---------------------------------------------------------------------------
export const DETECTION = Object.freeze({
  // Throttle targets for the detector, expressed as an interval. The render loop
  // itself is requestAnimationFrame-driven and frame-rate independent; detection
  // is throttled to these intervals so a fast display doesn't melt the GPU.
  intervalMs: Object.freeze({ normal: 120, saver: 400 }), // ~8fps vs ~2.5fps
  scoreThreshold: 0.55, // ignore low-confidence boxes; tuned for fewer false alarms
  maxBoxes: 20
});

// ---------------------------------------------------------------------------
// Camera-centering guidance ("move left / move right")
// ---------------------------------------------------------------------------
export const CENTERING = Object.freeze({
  deadZone: 0.18,   // |offset| within this fraction of half-width ⇒ "centered"
  edgeMargin: 0.12, // box center within this fraction of an edge ⇒ nudge inward
  repeatMs: 1400    // min gap between spoken guidance cues
});

// ---------------------------------------------------------------------------
// Hazard announcement cadence
// ---------------------------------------------------------------------------
// How often the SAME standing hazard is re-spoken. A change in class/position or
// an escalation speaks immediately; otherwise we wait this long by priority so the
// user isn't nagged by a parked car that isn't going anywhere. `minGapMs` is a hard
// floor between any two spoken alerts so speech never becomes a stutter.
export const ANNOUNCE = Object.freeze({
  repeatMs: Object.freeze({ critical: 1200, high: 2200, medium: 4000, low: 6000 }),
  minGapMs: 700
});

// ---------------------------------------------------------------------------
// Hazard density heatmap
// ---------------------------------------------------------------------------
export const HEATMAP = Object.freeze({
  cols: 8,
  rows: 6,
  decay: 0.92,      // per-update multiplicative decay of each cell
  bump: 1.0,        // added to a cell when a hazard center falls in it
  maxAlpha: 0.5     // cap overlay opacity so it never hides the scene
});

// ---------------------------------------------------------------------------
// Spatial audio cue (proximity → pitch + cadence)
// ---------------------------------------------------------------------------
export const AUDIO_CUE = Object.freeze({
  minHz: 320,       // farthest hazard
  maxHz: 1180,      // closest hazard
  minIntervalMs: 140, // fastest beep (closest)
  maxIntervalMs: 900, // slowest beep (farthest)
  beepMs: 70,
  gain: 0.12
});

// ---------------------------------------------------------------------------
// Ambient noise / Smart Silence
// ---------------------------------------------------------------------------
export const AMBIENT = Object.freeze({
  rmsThreshold: 0.16, // normalised RMS above which non-critical TTS is muted
  smoothing: 0.85     // EMA smoothing on the level so it doesn't flicker
});

// ---------------------------------------------------------------------------
// Low-light / torch suggestion
// ---------------------------------------------------------------------------
export const LUMINANCE = Object.freeze({
  lowThreshold: 0.24, // mean luma (0..1) below which we suggest / auto-enable torch
  highThreshold: 0.42,// hysteresis: auto-torch turns back off above this
  sampleStride: 16    // sample every Nth pixel for a cheap luma estimate
});

// ---------------------------------------------------------------------------
// Battery
// ---------------------------------------------------------------------------
export const BATTERY = Object.freeze({
  lowThreshold: 0.15,   // 15% → warn via TTS + overlay
  logIntervalMs: 60_000 // sample cadence for the battery log chart
});

// ---------------------------------------------------------------------------
// History ring buffer
// ---------------------------------------------------------------------------
export const HISTORY = Object.freeze({ maxItems: 5 });

// ---------------------------------------------------------------------------
// Exponential backoff (VQA network retries)
// ---------------------------------------------------------------------------
export const BACKOFF = Object.freeze({
  baseMs: 300,
  factor: 2,
  maxRetries: 3,
  maxDelayMs: 4000,
  jitterRatio: 0.25 // ±25% full jitter to avoid thundering herd
});

// ---------------------------------------------------------------------------
// Speech synthesis defaults (all overridable + persisted in Settings)
// ---------------------------------------------------------------------------
export const TTS = Object.freeze({
  rate: 1.0,     // 0.5–2.0
  pitch: 1.0,
  volume: 1.0
});

// ---------------------------------------------------------------------------
// Haptic patterns (ms on/off sequences for navigator.vibrate)
// ---------------------------------------------------------------------------
export const HAPTICS = Object.freeze({
  patterns: Object.freeze({
    pulse: Object.freeze([60, 40, 60]),
    continuous: Object.freeze([220]),
    double: Object.freeze([40, 30, 40]),
    sos: Object.freeze([120, 60, 120, 60, 120]) // used by the panic action
  }),
  // Which pattern a hazard of each priority uses when style = "byPriority".
  byPriority: Object.freeze(['double', 'double', 'pulse', 'continuous'])
});

// ---------------------------------------------------------------------------
// VQA
// ---------------------------------------------------------------------------
export const VQA = Object.freeze({
  // Order in which providers are *attempted*. The chain falls through to the
  // next on failure; `offline` is always last and always succeeds.
  providerOrder: Object.freeze(['endpoint', 'huggingface', 'offline']),
  timeoutMs: 8000
});

export const PANIC = Object.freeze({ holdMs: 3000, toneHz: 880, toneMs: 1500 });

/** Namespaced, versioned localStorage keys — bump `v` to invalidate old shapes. */
export const STORAGE = Object.freeze({
  prefix: 'seeforme',
  v: 1
});

export default Object.freeze({
  PRIORITY, PRIORITY_NAME, LATENCY_BUDGET_MS, HAZARD_CLASSES, PROXIMITY,
  DETECTION, CENTERING, ANNOUNCE, HEATMAP, AUDIO_CUE, AMBIENT, LUMINANCE, BATTERY,
  HISTORY, BACKOFF, TTS, HAPTICS, VQA, PANIC, STORAGE
});
