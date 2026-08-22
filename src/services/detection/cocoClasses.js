// cocoClasses.js — the 80 COCO labels coco-ssd can emit, plus a synonym map that
// turns everyday spoken words ("bike", "sofa", "my phone") into the exact class
// string the detector uses. Target-search ("where is the couch?") and offline VQA
// both resolve user language through here, so the mapping lives in one place.

export const COCO_CLASSES = Object.freeze([
  'person', 'bicycle', 'car', 'motorcycle', 'airplane', 'bus', 'train', 'truck',
  'boat', 'traffic light', 'fire hydrant', 'stop sign', 'parking meter', 'bench',
  'bird', 'cat', 'dog', 'horse', 'sheep', 'cow', 'elephant', 'bear', 'zebra',
  'giraffe', 'backpack', 'umbrella', 'handbag', 'tie', 'suitcase', 'frisbee',
  'skis', 'snowboard', 'sports ball', 'kite', 'baseball bat', 'baseball glove',
  'skateboard', 'surfboard', 'tennis racket', 'bottle', 'wine glass', 'cup',
  'fork', 'knife', 'spoon', 'bowl', 'banana', 'apple', 'sandwich', 'orange',
  'broccoli', 'carrot', 'hot dog', 'pizza', 'donut', 'cake', 'chair', 'couch',
  'potted plant', 'bed', 'dining table', 'toilet', 'tv', 'laptop', 'mouse',
  'remote', 'keyboard', 'cell phone', 'microwave', 'oven', 'toaster', 'sink',
  'refrigerator', 'book', 'clock', 'vase', 'scissors', 'teddy bear',
  'hair drier', 'toothbrush'
]);

const CLASS_SET = new Set(COCO_CLASSES);

// Common spoken word → canonical COCO class. Keys are singular, lowercase.
const SYNONYMS = Object.freeze({
  bike: 'bicycle',
  cycle: 'bicycle',
  auto: 'car',
  automobile: 'car',
  vehicle: 'car',
  cab: 'car',
  taxi: 'car',
  lorry: 'truck',
  man: 'person',
  woman: 'person',
  guy: 'person',
  people: 'person',
  human: 'person',
  someone: 'person',
  somebody: 'person',
  puppy: 'dog',
  kitten: 'cat',
  sofa: 'couch',
  television: 'tv',
  telly: 'tv',
  phone: 'cell phone',
  mobile: 'cell phone',
  cellphone: 'cell phone',
  smartphone: 'cell phone',
  computer: 'laptop',
  notebook: 'laptop',
  bag: 'handbag',
  purse: 'handbag',
  luggage: 'suitcase',
  plant: 'potted plant',
  table: 'dining table',
  glass: 'cup',
  mug: 'cup',
  bin: 'trash can', // not a COCO class → will resolve to null (honest miss)
  fridge: 'refrigerator',
  signal: 'traffic light',
  lights: 'traffic light',
  hydrant: 'fire hydrant'
});

/** Naive de-pluraliser: enough for spoken nouns, deliberately not a stemmer. */
function singularize(word) {
  if (word.endsWith('ies')) return word.slice(0, -3) + 'y';
  if (word.endsWith('ses') || word.endsWith('shes') || word.endsWith('ches')) {
    return word.slice(0, -2);
  }
  if (word.endsWith('s') && !word.endsWith('ss')) return word.slice(0, -1);
  return word;
}

/**
 * Resolve free text to a COCO class name, or null if we genuinely can't detect it.
 * Returning null is important: it lets the app say "I can't track a door" honestly
 * instead of pretending. Tries: exact class → synonym → singularised synonym/class.
 */
export function resolveClass(text) {
  if (!text) return null;
  const t = String(text).trim().toLowerCase().replace(/[^a-z\s]/g, '').trim();
  if (!t) return null;
  if (CLASS_SET.has(t)) return t;
  if (SYNONYMS[t] && CLASS_SET.has(SYNONYMS[t])) return SYNONYMS[t];
  const s = singularize(t);
  if (CLASS_SET.has(s)) return s;
  if (SYNONYMS[s] && CLASS_SET.has(SYNONYMS[s])) return SYNONYMS[s];
  // Try the last word (e.g. "the red car" → "car").
  const last = singularize(t.split(/\s+/).pop());
  if (CLASS_SET.has(last)) return last;
  if (SYNONYMS[last] && CLASS_SET.has(SYNONYMS[last])) return SYNONYMS[last];
  return null;
}

export function isCocoClass(name) {
  return CLASS_SET.has(name);
}
