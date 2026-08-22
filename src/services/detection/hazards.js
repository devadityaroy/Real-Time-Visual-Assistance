// hazards.js — turn raw detections into a prioritised, spatially-aware hazard list.
//
// This is the brain of the always-on "hazard tier". It must be cheap and
// deterministic: no async, no allocations beyond the result. Proximity is a
// monocular proxy (box area ÷ frame area) — we are explicit that this is not true
// depth. A hazard that fills a large part of the frame is escalated one priority
// level, which is how a distant parked car (HIGH) and a car about to hit you
// (CRITICAL) end up phrased differently.

import { PRIORITY, PRIORITY_NAME, HAZARD_CLASSES, PROXIMITY } from '../../config.js';
import { areaFraction, normCenter, clamp } from './geometry.js';

/** Escalate a priority by one, capped at CRITICAL. */
export function escalate(priority) {
  return Math.min(priority + 1, PRIORITY.CRITICAL);
}

/** Coarse distance band from the area fraction of the frame a box covers. */
export function proximityBand(fraction) {
  if (fraction >= PROXIMITY.near) return 'near';
  if (fraction >= PROXIMITY.mid) return 'mid';
  return 'far';
}

/**
 * Continuous closeness score in [0,1] for audio-cue pitch and heatmap weighting.
 * sqrt keeps small-but-present boxes audible instead of collapsing them to ~0.
 */
export function proximityScore(fraction) {
  return clamp(Math.sqrt(fraction / PROXIMITY.near), 0, 1);
}

/** Horizontal position word from a normalised x center. */
export function positionOf(ncx) {
  if (ncx < 1 / 3) return 'left';
  if (ncx > 2 / 3) return 'right';
  return 'ahead';
}

/**
 * Classify a single detection. Always returns an object (never throws); non-hazard
 * classes come back with isHazard=false so VQA/target-search can still use them.
 */
export function classifyDetection(det, frame) {
  const spec = HAZARD_CLASSES[det.class];
  const fraction = areaFraction(det.bbox, frame);
  const nc = normCenter(det.bbox, frame);
  const band = proximityBand(fraction);
  let priority = spec ? spec.base : PRIORITY.LOW;
  if (spec && fraction >= PROXIMITY.escalateAt) priority = escalate(priority);
  return {
    class: det.class,
    score: det.score,
    bbox: det.bbox,
    isHazard: Boolean(spec),
    kind: spec ? spec.kind : 'object',
    areaFraction: fraction,
    proximity: proximityScore(fraction),
    band,
    nc,
    position: positionOf(nc.x),
    priority,
    priorityName: PRIORITY_NAME[priority]
  };
}

/** Comparator: highest priority first, then closest, then largest. */
export function byPriorityDesc(a, b) {
  if (b.priority !== a.priority) return b.priority - a.priority;
  if (b.proximity !== a.proximity) return b.proximity - a.proximity;
  return b.areaFraction - a.areaFraction;
}

/**
 * Assess a full set of detections.
 * @param {Array} detections coco-ssd style [{class,score,bbox}]
 * @param {{width:number,height:number}} frame
 * @param {{inRoi?:(nc:{x:number,y:number})=>boolean}} [opts]
 * @returns {{hazards:Array, top:Object|null, counts:Object, total:number}}
 */
export function assessHazards(detections, frame, opts = {}) {
  const inRoi = opts.inRoi || (() => true);
  const hazards = [];
  for (const det of detections) {
    const c = classifyDetection(det, frame);
    if (!c.isHazard) continue;
    if (!inRoi(c.nc)) continue;
    hazards.push(c);
  }
  hazards.sort(byPriorityDesc);
  const counts = { critical: 0, high: 0, medium: 0, low: 0 };
  for (const h of hazards) counts[h.priorityName]++;
  return { hazards, top: hazards[0] || null, counts, total: hazards.length };
}
