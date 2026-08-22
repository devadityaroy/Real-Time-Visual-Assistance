// detector.js — thin wrapper over coco-ssd (window.cocoSsd, backed by window.tf,
// both loaded as CDN globals in index.html). It owns exactly two things: loading
// the model once, and running detection on a video frame. Every bit of hazard
// reasoning lives in the pure services layered on top, so this file stays tiny and
// swappable (e.g. for a WASM YOLO-nano later).

let model = null;
let loadPromise = null;

export function isSupported() {
  return typeof globalThis.cocoSsd !== 'undefined' && typeof globalThis.tf !== 'undefined';
}

/**
 * Load the detection model once. `base` selects the coco-ssd variant
 * ('lite_mobilenet_v2' is the fastest and the right default for on-device). A
 * `modelUrl` can point at a self-hosted/vendored copy for fully-offline use.
 */
export async function loadModel({ base = 'lite_mobilenet_v2', modelUrl } = {}) {
  if (model) return model;
  if (!isSupported()) throw new Error('TensorFlow.js / coco-ssd not available');
  if (!loadPromise) {
    if (globalThis.tf?.ready) await globalThis.tf.ready();
    loadPromise = globalThis.cocoSsd
      .load(modelUrl ? { modelUrl } : { base })
      .then((m) => {
        model = m;
        return m;
      })
      .catch((err) => {
        loadPromise = null; // allow retry
        throw err;
      });
  }
  return loadPromise;
}

export function isReady() {
  return model !== null;
}

/**
 * Detect objects in a video/image/canvas element. Returns coco-ssd's raw shape:
 * [{ class, score, bbox:[x,y,w,h] }] filtered to a confidence floor.
 */
export async function detect(source, { maxBoxes = 20, scoreThreshold = 0 } = {}) {
  if (!model) return [];
  const preds = await model.detect(source, maxBoxes);
  return scoreThreshold > 0 ? preds.filter((p) => p.score >= scoreThreshold) : preds;
}

export function disposeModel() {
  if (model && typeof model.dispose === 'function') model.dispose();
  model = null;
  loadPromise = null;
}
