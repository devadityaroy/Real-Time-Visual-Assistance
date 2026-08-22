// endpoint.js — adapter for a user-supplied HTTP endpoint, so you can point the app
// at your own model server (a local llava via Ollama, a private inference box,
// etc.) without touching code. OFF unless a URL is set in Settings.
//
// Contract (kept deliberately simple): POST JSON { question, image } where image is
// a data URL; expect JSON back with an `answer` (or `text`/`response`) string.
// Preserves HTTP status on errors so the retry policy can decide.

export function createEndpointProvider({ url, headers = {} } = {}) {
  return {
    id: 'endpoint',
    isConfigured: () => !!url,
    async ask({ question, imageDataUrl, signal }) {
      if (!url) throw new Error('endpoint: not configured');
      const res = await fetch(url, {
        method: 'POST',
        signal,
        headers: { 'Content-Type': 'application/json', ...headers },
        body: JSON.stringify({ question, image: imageDataUrl })
      });
      if (!res.ok) {
        throw Object.assign(new Error(`endpoint ${res.status}`), { status: res.status });
      }
      const data = await res.json().catch(() => ({}));
      const text = data.answer || data.text || data.response;
      if (!text) throw new Error('endpoint: response had no answer/text/response field');
      return { text: String(text), provider: 'endpoint', raw: data };
    }
  };
}
