// useVqa.js — the on-demand "answer a question about the scene" flow (the ~2s VQA
// tier). It parses the spoken/typed question into intents, gathers the inputs each
// provider needs (a frame image for online providers; OCR text for "read this"),
// asks the provider chain, then speaks + records the answer. It always resolves to
// an answer — the offline synthesizer is the guaranteed floor — and records latency
// so the diagnostics panel can check it against the 2s budget.

import { useState, useEffect, useCallback } from '../html.js';
import { frameDataUrl, frameBlob } from '../services/camera.js';
import { readText } from '../services/vqa/ocr.js';
import { parseIntents } from '../services/speech/intents.js';
import { pushHistory } from '../services/history.js';
import { store } from '../services/storage.js';
import { HISTORY, PRIORITY } from '../config.js';

export function useVqa({ vqa, speaker, videoRef, detections, frame, onToast }) {
  // History persists across reloads (text + metadata only — frames aren't stored).
  const [history, setHistory] = useState(() => store.load('history', []));
  const [busy, setBusy] = useState(false);
  const [current, setCurrent] = useState(null);

  useEffect(() => {
    store.save('history', history);
  }, [history]);

  const ask = useCallback(
    async (question) => {
      const q = (question || '').trim();
      if (!q) return null;
      setBusy(true);
      setCurrent({ question: q, answer: null, loading: true });
      const started = performance.now();

      try {
        const intents = parseIntents(q);
        const intent = intents[0] || { type: 'question' };
        const video = videoRef.current;

        // OCR only when a "read" intent is present (it's comparatively slow).
        let ocrText;
        if (video && intents.some((i) => i.type === 'read')) {
          try {
            ocrText = await readText(frameDataUrl(video));
          } catch {
            /* OCR unavailable — offline synthesizer will explain */
          }
        }

        // Only pay to encode a frame image if an online provider is actually configured.
        let imageBlob;
        let imageDataUrl;
        if (video && vqa.activeOnlineProvider()) {
          try {
            imageDataUrl = frameDataUrl(video);
            imageBlob = await frameBlob(video);
          } catch {
            /* fall back to detections-only */
          }
        }

        const res = await vqa.ask({ question: q, intent, detections, frame, ocrText, imageBlob, imageDataUrl });
        const ms = Math.round(performance.now() - started);
        const item = {
          id: Date.now(),
          question: q,
          answer: res.text,
          provider: res.provider,
          degraded: !!res.degraded,
          ms,
          t: Date.now()
        };
        setCurrent({ ...item, loading: false });
        setHistory((h) => pushHistory(h, item, HISTORY.maxItems));
        speaker.speak(res.text, { priority: PRIORITY.HIGH, kind: 'response' });
        if (res.degraded && onToast) onToast('Answered on-device — online VQA was unavailable.', { level: 'warn' });
        return item;
      } catch (err) {
        const ms = Math.round(performance.now() - started);
        const answer = `Sorry, I couldn't answer that.${err && err.message ? ' ' + err.message : ''}`;
        const item = { id: Date.now(), question: q, answer, provider: 'error', degraded: true, ms, t: Date.now() };
        setCurrent({ ...item, loading: false });
        speaker.speak(answer, { priority: PRIORITY.HIGH, kind: 'response' });
        return item;
      } finally {
        setBusy(false);
      }
    },
    [vqa, speaker, videoRef, detections, frame, onToast]
  );

  const clearHistory = useCallback(() => setHistory([]), []);

  return { ask, busy, current, history, clearHistory };
}
