// ocr.js — text reading via Tesseract.js (window.Tesseract CDN global). Used by the
// "read this" / "what does the sign say" intents. The worker is expensive to spin
// up, so it's created once, lazily, and reused.

let workerPromise = null;

export function isSupported() {
  return typeof globalThis.Tesseract !== 'undefined';
}

async function getWorker() {
  if (!isSupported()) throw new Error('Tesseract not loaded');
  if (!workerPromise) {
    // Tesseract v5: createWorker(lang) resolves to a ready worker.
    workerPromise = globalThis.Tesseract.createWorker('eng').catch((err) => {
      workerPromise = null;
      throw err;
    });
  }
  return workerPromise;
}

/** OCR an image source (canvas, data URL, blob, or ImageData). Returns trimmed text. */
export async function readText(imageSource) {
  const worker = await getWorker();
  const result = await worker.recognize(imageSource);
  return ((result && result.data && result.data.text) || '').trim();
}

export async function terminateOcr() {
  if (!workerPromise) return;
  try {
    const worker = await workerPromise;
    if (worker && worker.terminate) await worker.terminate();
  } catch {
    /* no-op */
  }
  workerPromise = null;
}
