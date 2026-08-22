// useHazards.js — the always-on hazard tier's React binding, and the most
// safety-critical hook in the app. Every detection cycle it: (1) assesses hazards
// through the pure, tested pipeline, (2) drives the proximity sonar cue for the
// nearest one, and (3) decides whether to (re-)announce the top hazard by voice +
// haptics, throttled by ANNOUNCE cadence so a standing obstacle doesn't nag.
//
// Announcement rules, made explicit:
//   • A change of class/position/priority speaks immediately (subject to minGap).
//   • Otherwise the same hazard re-speaks only after its per-priority repeat time.
//   • The speaker applies Do-Not-Disturb / Smart-Silence gating itself; haptics are
//     gated here so they still fire when the room is loud (you can't hear) but are
//     muted for non-critical hazards under Do-Not-Disturb.

import { useEffect, useRef, useState, useMemo, useCallback } from '../html.js';
import { assessHazards } from '../services/detection/hazards.js';
import { makeRoiPredicate } from '../services/detection/roi.js';
import { hazardPhrase } from '../services/format.js';
import { selectPattern, vibrate } from '../services/haptics.js';
import { PRIORITY, ANNOUNCE } from '../config.js';

const EMPTY = { hazards: [], top: null, counts: { critical: 0, high: 0, medium: 0, low: 0 }, total: 0 };

export function useHazards({ detections, frame, settings, speaker, audio, enabled = true }) {
  const inRoi = useMemo(() => makeRoiPredicate(settings.roiRegion), [settings.roiRegion]);
  const assessment = useMemo(
    () => (frame.width ? assessHazards(detections, frame, { inRoi }) : EMPTY),
    [detections, frame, inRoi]
  );
  const { hazards, top, counts, total } = assessment;

  const [count, setCount] = useState(0);
  const [criticalLog, setCriticalLog] = useState([]);
  const lastSpoken = useRef({ key: '', at: 0 });

  useEffect(() => {
    if (!enabled || !top) {
      audio.stopCue();
      return;
    }

    // Sonar cue always tracks the nearest hazard (independent of the speech throttle).
    if (settings.audioCuesEnabled) audio.setProximityCue(top.proximity || 0);
    else audio.stopCue();

    const key = `${top.class}:${top.position}:${top.priorityName}`;
    const now = Date.now();
    const repeat = ANNOUNCE.repeatMs[top.priorityName] || 4000;
    const changed = key !== lastSpoken.current.key;
    const dueByRepeat = now - lastSpoken.current.at >= repeat;
    const pastMinGap = now - lastSpoken.current.at >= ANNOUNCE.minGapMs;

    if ((changed || dueByRepeat) && pastMinGap) {
      lastSpoken.current = { key, at: now };
      speaker.speak(hazardPhrase(top), { priority: top.priority, kind: 'hazard' });
      const hapticAllowed = settings.hapticsEnabled && !(settings.dnd && top.priority < PRIORITY.CRITICAL);
      if (hapticAllowed) vibrate(selectPattern({ priority: top.priority, style: settings.hapticStyle }));
      setCount((c) => c + 1);
      if (top.priority >= PRIORITY.CRITICAL) {
        setCriticalLog((l) =>
          [{ t: now, label: top.class, position: top.position, phrase: hazardPhrase(top) }, ...l].slice(0, 100)
        );
      }
    }
  }, [top, enabled, settings.audioCuesEnabled, settings.hapticsEnabled, settings.hapticStyle, settings.dnd, audio, speaker]);

  // Silence the cue if the hook unmounts.
  useEffect(() => () => audio.stopCue(), [audio]);

  const resetCount = useCallback(() => setCount(0), []);
  const clearLog = useCallback(() => setCriticalLog([]), []);

  return { hazards, top, counts, total, count, criticalLog, resetCount, clearLog };
}
