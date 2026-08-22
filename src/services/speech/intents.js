// intents.js — turn a raw ASR transcript into one or more structured intents.
//
// Supports the "batch / multi-intent" feature: "what is that, and is it a dog?"
// splits into two intents. Each sub-utterance is classified into exactly one of:
//   read      → OCR the frame ("read me this menu", "what does the sign say")
//   describe  → broad scene narrative ("what do you see", "describe my surroundings")
//   find      → locate a class ("where is the car", "find my bag")
//   question  → anything else; carries a best-effort focusClass so offline VQA can
//               still confirm/deny a specific object honestly.
//
// Pure and synchronous. Resolving spoken nouns to COCO classes is delegated to
// cocoClasses.resolveClass so the vocabulary lives in one place.

import { resolveClass } from '../detection/cocoClasses.js';

const READ_RE = /\bread\b|what\s+(?:does|do)\b.*\bsays?\b|\bmenu\b|\blabel\b/;
const DESCRIBE_RE =
  /\bdescribe\b|look around|surround|the scene|what(?:'?s| is| are you seeing| do you see)\b|in front of me/;
const FIND_RE = /\b(?:where(?:'?s| is| are)?|find|locate|look for|show me|is there|do you see|can you see)\b/;

// Leading phrases we strip to isolate the target noun of a find intent.
const FIND_LEAD_RE =
  /^(?:where(?:'?s| is| are)?|find|locate|look for|show me|is there(?:\s+a|\s+an)?|do you see(?:\s+a|\s+an)?|can you see(?:\s+a|\s+an)?)\s+/;
const ARTICLE_RE = /^(?:the|a|an|my|some|any)\s+/;

function normalize(s) {
  return String(s || '').toLowerCase().replace(/\s+/g, ' ').trim();
}

/** Split a compound utterance into sub-utterances on and / then / comma / ?. */
export function splitUtterances(transcript) {
  return normalize(transcript)
    .split(/\s+and\s+|\s+then\s+|[,?]/)
    .map((s) => s.trim())
    .filter(Boolean);
}

function classifyOne(sub) {
  if (READ_RE.test(sub)) return { type: 'read', text: sub };
  if (DESCRIBE_RE.test(sub)) return { type: 'describe', text: sub };
  if (FIND_RE.test(sub)) {
    const rest = sub.replace(FIND_LEAD_RE, '').replace(ARTICLE_RE, '').trim();
    return { type: 'find', target: resolveClass(rest) || resolveClass(sub), rawTarget: rest, text: sub };
  }
  return { type: 'question', text: sub, focusClass: resolveClass(sub) };
}

/**
 * @param {string} transcript
 * @returns {Array<{type:string,text:string,target?:string|null,rawTarget?:string,focusClass?:string|null}>}
 */
export function parseIntents(transcript) {
  const subs = splitUtterances(transcript);
  if (subs.length === 0) return [];
  return subs.map(classifyOne);
}
