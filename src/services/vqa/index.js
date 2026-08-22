// index.js — VQA orchestrator. Answering "what am I looking at?" can come from
// three providers, tried in order and always ending in a guaranteed local answer:
//
//   endpoint     → a user-configured HTTP endpoint (e.g. a local llava/Ollama proxy)
//   huggingface  → HF Inference API (needs a token)
//   offline      → the on-device synthesizer (detections + OCR + templated language)
//
// Online providers are OFF until configured in Settings. Retries use the tested
// exponential backoff; each attempt is bounded by an AbortController timeout. If
// every online attempt fails, we fall back to offline and mark the result degraded
// so the UI can say so honestly rather than pretending the cloud answered.

import { runWithBackoff } from '../backoff.js';
import { synthesizeAnswer } from './offline.js';
import { createHuggingFaceProvider } from './huggingface.js';
import { createEndpointProvider } from './endpoint.js';
import { VQA } from '../../config.js';

function isRetryable(err) {
  const s = err && err.status;
  if (s === undefined || s === null) return true; // network/timeout → retry
  return s === 429 || s >= 500;
}

export function createVqaService(initial = {}) {
  const providers = {
    endpoint: createEndpointProvider(initial.endpoint || {}),
    huggingface: createHuggingFaceProvider(initial.huggingface || {}),
    offline: {
      id: 'offline',
      isConfigured: () => true,
      async ask(ctx) {
        return { text: synthesizeAnswer(ctx), provider: 'offline' };
      }
    }
  };
  let order = initial.order || VQA.providerOrder;

  function setConfig(next = {}) {
    if (next.endpoint) providers.endpoint = createEndpointProvider(next.endpoint);
    if (next.huggingface) providers.huggingface = createHuggingFaceProvider(next.huggingface);
    if (next.order) order = next.order;
  }

  /** The first online provider that is actually configured, or null. */
  function activeOnlineProvider() {
    return order.map((id) => providers[id]).find((p) => p && p.id !== 'offline' && p.isConfigured && p.isConfigured()) || null;
  }

  async function askOnce(provider, ctx) {
    return runWithBackoff(
      () => {
        const ac = new AbortController();
        const to = setTimeout(() => ac.abort(), VQA.timeoutMs);
        return Promise.resolve(provider.ask({ ...ctx, signal: ac.signal })).finally(() => clearTimeout(to));
      },
      { shouldRetry: isRetryable }
    );
  }

  /**
   * ctx: { question, intent, detections, frame, ocrText, imageBlob, imageDataUrl }
   * Always resolves (never rejects) — worst case is a degraded offline answer.
   */
  async function ask(ctx) {
    const errors = [];
    for (const id of order) {
      const p = providers[id];
      if (!p || !(p.isConfigured && p.isConfigured())) continue;
      if (id === 'offline') {
        const res = await p.ask(ctx);
        return { ...res, degraded: errors.length > 0, errors };
      }
      try {
        const res = await askOnce(p, ctx);
        return { ...res, degraded: false, errors };
      } catch (err) {
        errors.push({ provider: id, message: String((err && err.message) || err) });
      }
    }
    // Order didn't include offline (or all online failed): guarantee an answer.
    const res = await providers.offline.ask(ctx);
    return { ...res, degraded: true, errors };
  }

  return { ask, setConfig, activeOnlineProvider, providers };
}
