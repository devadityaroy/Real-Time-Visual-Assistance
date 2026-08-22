// roi.js — Region-of-Interest filtering. Lets the user restrict hazard alerts to
// where they're walking (the center) or, less commonly, to the periphery, so a
// stream of distant cars along the top edge doesn't generate constant chatter.
//
// Predicates operate on a *normalised* center {x,y} in [0,1] (origin top-left) so
// they're resolution-independent and trivially testable.

/** The central rectangle used by 'center' / 'periphery'. Normalised coords. */
const CENTER_RECT = Object.freeze({ x0: 0.2, y0: 0.2, x1: 0.8, y1: 0.8 });

export const ROI_REGIONS = Object.freeze(['full', 'center', 'periphery']);

function inRect(nc, r) {
  return nc.x >= r.x0 && nc.x <= r.x1 && nc.y >= r.y0 && nc.y <= r.y1;
}

/**
 * Build a predicate (nc) => boolean for a region.
 * @param {'full'|'center'|'periphery'|{rect:{x:number,y:number,w:number,h:number}}} region
 */
export function makeRoiPredicate(region) {
  if (!region || region === 'full') return () => true;
  if (region === 'center') return (nc) => inRect(nc, CENTER_RECT);
  if (region === 'periphery') return (nc) => !inRect(nc, CENTER_RECT);
  if (typeof region === 'object' && region.rect) {
    const { x, y, w, h } = region.rect;
    const r = { x0: x, y0: y, x1: x + w, y1: y + h };
    return (nc) => inRect(nc, r);
  }
  return () => true; // unknown → no filtering, fail open
}

export function describeRoi(region) {
  if (!region || region === 'full') return 'Whole frame';
  if (region === 'center') return 'Center only';
  if (region === 'periphery') return 'Edges only';
  return 'Custom region';
}
