// useSearch.js — "target search": after the user asks to find something (e.g.
// "where is the chair?"), keep guiding them until it's centered in the frame. This is
// what finally wires the pure centeringGuidance() service to the UI.
//
// Each detection frame we pick the nearest matching box, compute which way to pan,
// and expose a { arrow, text } object the viewfinder draws as a big chevron. We also
// speak gentle, throttled guidance ("move right", "chair centered") at MEDIUM
// priority so hazard alerts always win. Search auto-ends when the target is centered,
// after a timeout, or when the user starts something else.

import { useState, useEffect, useRef, useCallback } from '../html.js';
import { centeringGuidance } from '../services/detection/centering.js';
import { centeringPhrase } from '../services/format.js';
import { classifyDetection } from '../services/detection/hazards.js';
import { PRIORITY } from '../config.js';

const ARROW = { left: '◀', right: '▶', up: '▲', down: '▼', centered: '◉' };
const MAX_MS = 25000; // give up after 25s so it can't guide forever
const SPEAK_GAP_MS = 1100; // don't nag faster than this
const LOST_GRACE_MS = 2500; // keep searching briefly if the target flickers out

export function useSearch({ detections, frame, speaker, label = 'search' }) {
  const [target, setTarget] = useState(null); // COCO class string
  const [guidance, setGuidance] = useState(null); // { arrow, text }
  const startedAt = useRef(0);
  const lastSpoke = useRef({ text: '', at: 0 });
  const lastSeen = useRef(0);

  const stopSearch = useCallback(() => {
    setTarget(null);
    setGuidance(null);
  }, []);

  const startSearch = useCallback((cls, spokenLabel) => {
    if (!cls) return;
    startedAt.current = Date.now();
    lastSpoke.current = { text: '', at: 0 };
    lastSeen.current = Date.now();
    setTarget({ cls, label: spokenLabel || cls });
    setGuidance({ arrow: ARROW.centered, text: `Looking for ${spokenLabel || cls}…` });
  }, []);

  useEffect(() => {
    if (!target) return;
    const now = Date.now();

    // Hard timeout.
    if (now - startedAt.current > MAX_MS) {
      speaker.speak(`Stopping the search for ${target.label}.`, { priority: PRIORITY.MEDIUM, kind: 'status' });
      stopSearch();
      return;
    }
    if (!frame.width) return;

    const matches = detections
      .filter((d) => d.class === target.cls)
      .map((d) => classifyDetection(d, frame));

    if (matches.length === 0) {
      // Tolerate brief dropouts before admitting we've lost it.
      if (now - lastSeen.current > LOST_GRACE_MS) {
        setGuidance({ arrow: ARROW.centered, text: `Looking for ${target.label}…` });
      }
      return;
    }
    lastSeen.current = now;

    // Guide toward the nearest instance.
    const nearest = matches.reduce((a, b) => (b.proximity > a.proximity ? b : a));
    const g = centeringGuidance(nearest.bbox, frame);
    const arrow = g.centered ? ARROW.centered : ARROW[g.direction];
    const text = centeringPhrase(g, target.label);
    setGuidance({ arrow, text });

    const speakable = g.centered ? `${target.label} centered` : `Move ${g.direction}`;
    if (speakable !== lastSpoke.current.text && now - lastSpoke.current.at >= SPEAK_GAP_MS) {
      lastSpoke.current = { text: speakable, at: now };
      speaker.speak(speakable, { priority: PRIORITY.MEDIUM, kind: 'status' });
    }

    // Once centered, announce success and finish.
    if (g.centered) {
      const done = setTimeout(stopSearch, 900);
      return () => clearTimeout(done);
    }
  }, [detections, frame, target, speaker, stopSearch]);

  return { target: target ? target.cls : null, guidance, startSearch, stopSearch };
}
