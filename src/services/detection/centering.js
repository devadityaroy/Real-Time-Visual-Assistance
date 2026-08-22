// centering.js — audio orientation guidance. Given a target box and the frame,
// work out which way the user should pan the camera to bring the target to the
// middle, with a dead zone so we say "centered" instead of oscillating.
//
// Convention: if the target sits to the right of frame center, the user pans the
// camera to the right to catch it, so direction = 'right'. Vertical works the same
// (down/up). We report a single dominant axis to keep spoken guidance to one clear
// instruction at a time.

import { normCenter } from './geometry.js';
import { CENTERING } from '../../config.js';

/**
 * @param {[number,number,number,number]} bbox target box
 * @param {{width:number,height:number}} frame
 * @param {typeof CENTERING} [cfg]
 * @returns {{centered:boolean, direction:('left'|'right'|'up'|'down'|null),
 *            axis:('x'|'y'|null), offset:{x:number,y:number}, magnitude:number}}
 */
export function centeringGuidance(bbox, frame, cfg = CENTERING) {
  const nc = normCenter(bbox, frame);
  const offX = (nc.x - 0.5) * 2; // -1 (left edge) .. +1 (right edge)
  const offY = (nc.y - 0.5) * 2;
  const axis = Math.abs(offX) >= Math.abs(offY) ? 'x' : 'y';
  const primary = axis === 'x' ? offX : offY;
  const magnitude = Math.abs(primary);

  if (magnitude <= cfg.deadZone) {
    return { centered: true, direction: null, axis: null, offset: { x: offX, y: offY }, magnitude };
  }
  let direction;
  if (axis === 'x') direction = primary > 0 ? 'right' : 'left';
  else direction = primary > 0 ? 'down' : 'up';
  return { centered: false, direction, axis, offset: { x: offX, y: offY }, magnitude };
}
