// offline.js — the offline VQA provider's answer synthesizer, and the reason
// SeeForMe is useful with no network at all. It cannot answer truly open questions
// ("what colour is the awning?"), and it says so honestly rather than inventing an
// answer — that's a hard rule for an accessibility tool people trust with a street
// crossing. What it CAN do well: describe the scene, confirm/deny a specific object,
// locate a class, and read text when OCR text is supplied.
//
// Pure: takes detections + optional OCR text, returns a spoken-ready string.

import { classifyDetection } from '../detection/hazards.js';
import {
  countPhrase, article, positionPhrase, proximityWord, naturalList, capitalize
} from '../format.js';

const DEFAULT_FRAME = { width: 640, height: 480 };

function groupByClass(classified) {
  const map = new Map();
  for (const c of classified) {
    if (!map.has(c.class)) map.set(c.class, []);
    map.get(c.class).push(c);
  }
  return map;
}

function nearest(list) {
  return list.reduce((a, b) => (b.proximity > a.proximity ? b : a));
}

/** "2 people ahead, a car on your left" — up to the 4 nearest classes. */
function summarizeScene(classified) {
  if (classified.length === 0) return '';
  const groups = [...groupByClass(classified).entries()]
    .map(([cls, items]) => ({ cls, items, near: nearest(items) }))
    .sort((a, b) => b.near.proximity - a.near.proximity)
    .slice(0, 4)
    .map((g) => `${countPhrase(g.items.length, g.cls)} ${positionPhrase(g.near.position)}`);
  return naturalList(groups);
}

/**
 * @param {{question?:string, intent?:object, detections?:Array, frame?:object, ocrText?:string}} input
 * @returns {string}
 */
export function synthesizeAnswer(input = {}) {
  const { intent, detections = [], frame = DEFAULT_FRAME, ocrText } = input;
  const type = (intent && intent.type) || 'question';
  const classified = detections.map((d) => classifyDetection(d, frame));

  if (type === 'read') {
    const t = (ocrText || '').trim();
    return t
      ? `It reads: "${t}".`
      : `I couldn't find any readable text in view. Hold steady and let the text fill the frame.`;
  }

  if (type === 'find') {
    if (!intent.target) {
      const what = intent.rawTarget ? `"${intent.rawTarget}"` : 'that';
      return `I can't track ${what} — it isn't something I'm able to recognise.`;
    }
    const matches = classified.filter((c) => c.class === intent.target);
    if (matches.length === 0) {
      return `I don't see ${article(intent.target)} ${intent.target} right now.`;
    }
    const c = nearest(matches);
    const closeNote = c.band === 'near' ? ', very close' : '';
    return `Yes — ${countPhrase(matches.length, intent.target)} ${positionPhrase(c.position)}${closeNote}.`;
  }

  // describe / question
  if (classified.length === 0) {
    return `I can't make out any distinct objects right now. Try moving the camera slowly, or improving the lighting.`;
  }

  const focus = intent && intent.focusClass;
  if (type === 'question' && focus) {
    const matches = classified.filter((c) => c.class === focus);
    if (matches.length) {
      const c = nearest(matches);
      return `Yes, I can see ${countPhrase(matches.length, focus)} ${positionPhrase(c.position)}.`;
    }
    return `I don't see ${article(focus)} ${focus}. ${capitalize(summarizeScene(classified))}.`;
  }

  const scene = summarizeScene(classified);
  const hazards = classified
    .filter((c) => c.isHazard)
    .sort((a, b) => b.priority - a.priority || b.proximity - a.proximity);
  const lead = type === 'describe' ? 'I can see' : 'Offline, I can see';
  let out = `${lead} ${scene}.`;
  if (hazards.length) {
    const h = hazards[0];
    out += ` Closest hazard: ${countPhrase(1, h.class)} ${proximityWord(h.band)} ${positionPhrase(h.position)}.`;
  }
  return out;
}
