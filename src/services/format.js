// format.js — natural-language phrasing. Keeping all the "how do we say it" logic
// here (rather than sprinkled through components) means spoken and on-screen text
// stay consistent, and the phrasing is unit-testable without a speech engine.

const PRIORITY_PREFIX = { critical: 'Stop', high: 'Caution', medium: 'Heads up', low: '' };
const PROXIMITY_WORD = { near: 'very close', mid: 'nearby', far: 'in the distance' };
const POSITION_PHRASE = { left: 'on your left', ahead: 'ahead', right: 'on your right' };
const IRREGULAR_PLURAL = { person: 'people', man: 'men', woman: 'women', mouse: 'mice' };

export function capitalize(s) {
  return s ? s.charAt(0).toUpperCase() + s.slice(1) : s;
}

/** "a car" vs "an apple". */
export function article(word) {
  return /^[aeiou]/i.test(word) ? 'an' : 'a';
}

export function pluralize(word, n) {
  if (n === 1) return word;
  if (IRREGULAR_PLURAL[word]) return IRREGULAR_PLURAL[word];
  if (/[^aeiou]y$/i.test(word)) return word.slice(0, -1) + 'ies';
  if (/(s|x|z|ch|sh)$/i.test(word)) return word + 'es';
  return word + 's';
}

/** "a car" / "2 cars" / "3 people". */
export function countPhrase(n, word) {
  return n === 1 ? `${article(word)} ${word}` : `${n} ${pluralize(word, n)}`;
}

/** Join a list into "a, b and c". */
export function naturalList(items) {
  const a = items.filter(Boolean);
  if (a.length === 0) return '';
  if (a.length === 1) return a[0];
  if (a.length === 2) return `${a[0]} and ${a[1]}`;
  return `${a.slice(0, -1).join(', ')} and ${a[a.length - 1]}`;
}

export function priorityPrefix(priorityName) {
  return PRIORITY_PREFIX[priorityName] || '';
}

export function positionPhrase(position) {
  return POSITION_PHRASE[position] || 'ahead';
}

export function proximityWord(band) {
  return PROXIMITY_WORD[band] || 'nearby';
}

/** Spoken alert for a single classified hazard, e.g. "Caution. A car very close on your left." */
export function hazardPhrase(c) {
  const prefix = priorityPrefix(c.priorityName);
  const body = `${countPhrase(1, c.class)} ${proximityWord(c.band)} ${positionPhrase(c.position)}`;
  return prefix ? `${prefix}. ${capitalize(body)}.` : `${capitalize(body)}.`;
}

/** Guidance phrase for centering a target: "move right" or "door centered". */
export function centeringPhrase(guidance, label = 'target') {
  return guidance.centered ? `${capitalize(label)} centered` : `Move ${guidance.direction}`;
}
