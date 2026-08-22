// huggingface.js — adapter for the Hugging Face Inference API VQA models
// (default: dandelin/vilt-b32-finetuned-vqa). OFF unless a token is provided in
// Settings.
//
// RELIABILITY NOTE (honest): this path cannot be verified end-to-end in this
// project without a live token and network, so it is written defensively — typed
// errors, status codes preserved for the retry policy, response shape checked
// before use. The request/response shape follows the ViLT VQA contract at time of
// writing; if HF changes it, only this file needs to change.

async function blobToBase64(blob) {
  const buf = await blob.arrayBuffer();
  let binary = '';
  const bytes = new Uint8Array(buf);
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  return typeof btoa === 'function' ? btoa(binary) : Buffer.from(binary, 'binary').toString('base64');
}

export function createHuggingFaceProvider({ token, model = 'dandelin/vilt-b32-finetuned-vqa' } = {}) {
  return {
    id: 'huggingface',
    isConfigured: () => !!token,
    async ask({ question, imageBlob, signal }) {
      if (!token) throw new Error('huggingface: not configured');
      if (!imageBlob) throw new Error('huggingface: no image');
      const image = await blobToBase64(imageBlob);
      const res = await fetch(`https://api-inference.huggingface.co/models/${model}`, {
        method: 'POST',
        signal,
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ inputs: { question, image } })
      });
      if (!res.ok) {
        const detail = await res.text().catch(() => '');
        throw Object.assign(new Error(`huggingface ${res.status}: ${detail.slice(0, 140)}`), { status: res.status });
      }
      const data = await res.json();
      if (Array.isArray(data) && data[0] && data[0].answer) {
        return { text: data[0].answer, provider: 'huggingface', confidence: data[0].score, raw: data };
      }
      throw new Error('huggingface: unexpected response shape');
    }
  };
}
