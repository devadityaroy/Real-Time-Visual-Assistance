// useDetector.js — loads the on-device model once, then runs a self-scheduling
// detection loop while active. The loop uses setTimeout (not setInterval) so a slow
// frame can never stack up work, and the cadence switches with Power Saver. It also
// samples scene luminance every few frames (cheaply) for the auto-torch feature.
//
// The heavy reasoning is elsewhere: this hook only produces raw detections + frame
// size + a measured FPS. Hazard logic consumes those in useHazards.

import { useState, useEffect, useRef } from '../html.js';
import { loadModel, detect, isSupported } from '../services/detection/detector.js';
import { frameLuma } from '../services/camera.js';
import { DETECTION } from '../config.js';

export function useDetector({ videoRef, active, powerSaver, scoreThreshold = DETECTION.scoreThreshold, sampleLuma = false }) {
  const [status, setStatus] = useState('idle'); // idle | loading | ready | error | unsupported
  const [detections, setDetections] = useState([]);
  const [frame, setFrame] = useState({ width: 0, height: 0 });
  const [fps, setFps] = useState(0);
  const [luma, setLuma] = useState(1);
  const loop = useRef({ running: false, timer: null, tick: 0 });

  // Load the model once.
  useEffect(() => {
    if (!isSupported()) {
      setStatus('unsupported');
      return;
    }
    let cancelled = false;
    setStatus('loading');
    loadModel()
      .then(() => !cancelled && setStatus('ready'))
      .catch(() => !cancelled && setStatus('error'));
    return () => {
      cancelled = true;
    };
  }, []);

  // Detection loop.
  useEffect(() => {
    const state = loop.current;
    if (status !== 'ready' || !active) {
      state.running = false;
      if (state.timer) clearTimeout(state.timer);
      return;
    }
    state.running = true;
    let last = performance.now();
    const cadence = () => (powerSaver ? DETECTION.intervalMs.saver : DETECTION.intervalMs.normal);

    const run = async () => {
      if (!state.running) return;
      const video = videoRef.current;
      if (video && video.readyState >= 2 && video.videoWidth) {
        try {
          const preds = await detect(video, { maxBoxes: DETECTION.maxBoxes, scoreThreshold });
          if (!state.running) return;
          setDetections(preds);
          setFrame({ width: video.videoWidth, height: video.videoHeight });
          const now = performance.now();
          const dt = now - last;
          last = now;
          if (dt > 0) setFps(Math.round(1000 / dt));
          if (sampleLuma) {
            state.tick = (state.tick + 1) % 4; // ~every 4th frame
            if (state.tick === 0) {
              try {
                setLuma(frameLuma(video));
              } catch {
                /* frame not ready */
              }
            }
          }
        } catch {
          /* transient detect error — keep the loop alive */
        }
      }
      state.timer = setTimeout(run, cadence());
    };

    run();
    return () => {
      state.running = false;
      if (state.timer) clearTimeout(state.timer);
    };
  }, [status, active, powerSaver, scoreThreshold, sampleLuma, videoRef]);

  return { status, detections, frame, fps, luma };
}
