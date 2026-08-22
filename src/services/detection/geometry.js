// geometry.js — pure box math shared by hazard, centering and heatmap logic.
//
// All boxes use the coco-ssd convention: bbox = [x, y, width, height] in pixels
// with a top-left origin. `frame` is { width, height } in the same pixel space.
// Keeping every geometric primitive here (instead of re-deriving it per feature)
// means the "where is this thing" math is defined once and tested once.

/** Area of a box in px². */
export function area([, , w, h]) {
  return Math.max(0, w) * Math.max(0, h);
}

/** Fraction of the frame a box covers, clamped to [0,1]. Our proximity proxy. */
export function areaFraction(bbox, frame) {
  const f = frame.width * frame.height;
  if (f <= 0) return 0;
  return Math.min(1, area(bbox) / f);
}

/** Pixel-space center of a box. */
export function center([x, y, w, h]) {
  return { x: x + w / 2, y: y + h / 2 };
}

/** Center expressed in [0,1] relative to the frame. Origin top-left. */
export function normCenter(bbox, frame) {
  const c = center(bbox);
  return {
    x: frame.width > 0 ? c.x / frame.width : 0.5,
    y: frame.height > 0 ? c.y / frame.height : 0.5
  };
}

/** Intersection-over-union of two boxes. Used to de-duplicate/track detections. */
export function iou(a, b) {
  const [ax, ay, aw, ah] = a;
  const [bx, by, bw, bh] = b;
  const x1 = Math.max(ax, bx);
  const y1 = Math.max(ay, by);
  const x2 = Math.min(ax + aw, bx + bw);
  const y2 = Math.min(ay + ah, by + bh);
  const iw = Math.max(0, x2 - x1);
  const ih = Math.max(0, y2 - y1);
  const inter = iw * ih;
  const union = area(a) + area(b) - inter;
  return union > 0 ? inter / union : 0;
}

/** Clamp helper used across services. */
export function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}
