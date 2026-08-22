// camera.js — everything that touches the camera MediaStream: start/stop, torch,
// and pulling frames for VQA/OCR and luminance. Kept separate from the detection
// loop so the loop can stay a pure scheduler.

import { meanLuma } from './detection/luminance.js';

export function isSupported() {
  return typeof navigator !== 'undefined' && !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
}

/** localhost counts as a secure context; camera needs one. */
export function isSecure() {
  return typeof isSecureContext === 'undefined' ? true : isSecureContext;
}

/**
 * Start the rear camera and (optionally) attach it to a <video>. Rejects with a
 * typed reason the UI can map to a helpful message (denied / notfound / insecure).
 */
export async function startCamera({ facingMode = 'environment', video } = {}) {
  if (!isSupported()) throw Object.assign(new Error('Camera API unavailable'), { reason: 'unsupported' });
  if (!isSecure()) throw Object.assign(new Error('Insecure context'), { reason: 'insecure' });
  let stream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode, width: { ideal: 1280 }, height: { ideal: 720 } },
      audio: false
    });
  } catch (err) {
    const map = { NotAllowedError: 'denied', NotFoundError: 'notfound', NotReadableError: 'inuse' };
    throw Object.assign(new Error(err.message || 'getUserMedia failed'), { reason: map[err.name] || 'error' });
  }
  if (video) {
    video.srcObject = stream;
    video.setAttribute('playsinline', '');
    video.muted = true;
    await video.play().catch(() => {});
  }
  return stream;
}

export function stopStream(stream) {
  if (stream) stream.getTracks().forEach((t) => t.stop());
}

export function getVideoTrack(stream) {
  return stream && stream.getVideoTracks ? stream.getVideoTracks()[0] || null : null;
}

export function supportsTorch(track) {
  try {
    return !!(track && track.getCapabilities && track.getCapabilities().torch);
  } catch {
    return false;
  }
}

export async function setTorch(track, on) {
  if (!track || !track.applyConstraints) return false;
  try {
    await track.applyConstraints({ advanced: [{ torch: !!on }] });
    return true;
  } catch {
    return false;
  }
}

/** Draw the current frame into a (reused) canvas, downscaled so the long edge ≤ maxEdge. */
export function captureFrame(video, maxEdge = 640, canvas) {
  const vw = video.videoWidth || 640;
  const vh = video.videoHeight || 480;
  const scale = Math.min(1, maxEdge / Math.max(vw, vh));
  const w = Math.max(1, Math.round(vw * scale));
  const h = Math.max(1, Math.round(vh * scale));
  const c = canvas || document.createElement('canvas');
  c.width = w;
  c.height = h;
  c.getContext('2d').drawImage(video, 0, 0, w, h);
  return c;
}

/** Mean luma of the current frame (uses a tiny 160px capture for speed). */
export function frameLuma(video, stride) {
  const c = captureFrame(video, 160);
  const { data } = c.getContext('2d').getImageData(0, 0, c.width, c.height);
  return meanLuma(data, stride);
}

export function frameDataUrl(video, quality = 0.82) {
  return captureFrame(video, 640).toDataURL('image/jpeg', quality);
}

export function frameBlob(video, quality = 0.82) {
  return new Promise((resolve) => captureFrame(video, 640).toBlob(resolve, 'image/jpeg', quality));
}
