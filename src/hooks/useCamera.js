// useCamera.js — owns the camera lifecycle and torch. Exposes a videoRef to attach
// to the <video> element, a coarse status machine (idle → starting → ready | error)
// with a typed error reason so the UI can show a helpful message, and torch
// controls (only meaningful on devices whose camera track reports torch support).

import { useState, useEffect, useRef, useCallback } from '../html.js';
import { startCamera, stopStream, getVideoTrack, supportsTorch, setTorch, isSupported } from '../services/camera.js';

export function useCamera({ enabled = true } = {}) {
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const trackRef = useRef(null);
  const [status, setStatus] = useState('idle');
  const [error, setError] = useState(null);
  const [torchOn, setTorchOn] = useState(false);
  const [canTorch, setCanTorch] = useState(false);

  const stop = useCallback(() => {
    stopStream(streamRef.current);
    streamRef.current = null;
    trackRef.current = null;
    setStatus('idle');
    setTorchOn(false);
    setCanTorch(false);
  }, []);

  const start = useCallback(async () => {
    if (!isSupported()) {
      setStatus('error');
      setError({ reason: 'unsupported', message: 'This browser has no camera API.' });
      return;
    }
    setStatus('starting');
    setError(null);
    try {
      const stream = await startCamera({ video: videoRef.current });
      streamRef.current = stream;
      trackRef.current = getVideoTrack(stream);
      setCanTorch(supportsTorch(trackRef.current));
      setStatus('ready');
    } catch (err) {
      setStatus('error');
      setError({ reason: err.reason || 'error', message: err.message });
    }
  }, []);

  useEffect(() => {
    if (enabled) start();
    else stop();
    return () => stop();
  }, [enabled, start, stop]);

  const applyTorch = useCallback(async (on) => {
    const ok = await setTorch(trackRef.current, on);
    if (ok) setTorchOn(on);
    return ok;
  }, []);

  const toggleTorch = useCallback(() => applyTorch(!torchOn), [applyTorch, torchOn]);

  return {
    videoRef,
    status,
    ready: status === 'ready',
    error,
    torchOn,
    canTorch,
    setTorch: applyTorch,
    toggleTorch,
    restart: start
  };
}
