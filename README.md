# SeeForMe

A real-time visual assistant for low-vision users. Point your phone at the world; SeeForMe watches the camera feed, calls out hazards the instant they appear, and answers spoken questions about what's in front of you — reading signs, describing the scene, or guiding you to center an object in frame.

It runs entirely in a browser, installs as a PWA, and keeps working offline after the first load.

---

## The one idea everything is built around: a tiered latency budget

Two jobs with very different deadlines share one camera:

| Tier | Deadline | Runs where | Needs network? |
|------|----------|------------|----------------|
| **Hazard alerts** | < 200 ms, always-on | On device (TensorFlow.js + COCO-SSD) | Never |
| **Answering questions (VQA)** | ~2 s, on demand | On device first, cloud optionally | Only if you enable a cloud provider |

The hazard tier must feel instantaneous and must never depend on a connection — a warning about an approaching car is worthless if it waits on a round trip. The question-answering tier is allowed to be slower and may reach out to a cloud model, but always falls back to an on-device answer so it can't leave you with nothing. Every tunable in [`src/config.js`](src/config.js) exists to keep those two deadlines honest.

---

## What it does

**Vision & hazards**
- Continuous on-device object detection (COCO-SSD, 80 classes), throttled to a power-aware interval (~8 fps normal, ~2.5 fps in power-saver).
- A hazard taxonomy that maps detected classes to priority levels (a moving car outranks a bench), with proximity escalation from a monocular area estimate — documented as a coarse proxy, not true depth.
- Spoken alerts with a priority-aware cadence so a parked car doesn't nag you, plus a hard floor between utterances so speech never stutters.
- A live hazard-density **heatmap** overlay and an on-screen hazard **counter**.
- Region-of-interest config (full frame / center / periphery) and an adjustable confidence threshold.

**Asking questions**
- Press-and-hold the shutter and speak; the transcript shows live. Speech recognition uses the Web Speech API, with an on-screen text fallback where it isn't available.
- Batch multi-intent parsing: "what's ahead and read that sign" is split and handled in one turn.
- **Describe scene**, **read text (OCR)** via Tesseract.js, and **target search** ("find the door") — which switches to continuous pan guidance ("move left… centered").
- Answer **history** (last 5 Q&A), persisted across reloads; tap any entry to replay it.

**Guidance & feedback**
- Camera-centering audio guidance with directional chevrons.
- Distance-based audio **sonar** cue: pitch and beep cadence rise as a hazard gets closer.
- Configurable **haptics** (per-priority, pulse, double, continuous) via the Vibration API.
- Full TTS control: voice selector, rate, pitch, volume.

**Awareness & safety**
- Network/offline indicator, low-battery warning with a battery-history chart, device-orientation check.
- **Do-Not-Disturb** and **Smart Silence** (auto-mutes non-critical speech when ambient noise is high).
- **Torch** toggle and luminance-driven **auto-torch** in low light (with hysteresis so it doesn't flicker).
- **Power saver**, a **panic** action (hold to arm), and a **diagnostics** panel exposing FPS, detector status, the active VQA provider, and the last VQA latency against its budget.

**Accessibility & platform**
- High-contrast mode, large tap targets (56 px), visible focus rings, `prefers-reduced-motion` support, ARIA live regions for alerts, zoom left enabled.
- Installable PWA with offline support via a service worker.

---

## Run it locally

**You need:** Node.js ≥ 18 and a modern browser. Node is used only to run the tiny static server and the test tooling — **the app itself ships no dependencies and has no build step.**

```bash
cd seeforme
npm start          # serves the folder on http://localhost:8080
```

Then open **http://localhost:8080**, and grant camera (and, for voice questions, microphone) permission.

A few things worth knowing:

- **`localhost` is a "secure context",** so the camera, microphone, and Vibration API all work over plain HTTP here — no certificate needed for desktop testing.
- **First load needs internet** to fetch the six CDN libraries and the ML model weights. After that the service worker caches everything, and the app works fully offline. To skip the CDN entirely, see [Offline & air-gapped](#offline--air-gapped).
- **Testing on a phone:** `npm start` binds `0.0.0.0`, so the machine is reachable on your LAN at `http://<your-computer-ip>:8080` — but mobile browsers refuse camera access over plain HTTP off-localhost. Phones therefore require **HTTPS**: put the server behind a TLS reverse proxy or a tunneling service, or load a trusted cert. This is a browser security rule, not an app limitation.

Other scripts:

```bash
npm test           # 93 unit tests over the pure logic (node --test)
npm run verify     # static wiring analyzer (imports, exports, CSS classes, components, config)
npm run mutate     # proves the verifier actually catches faults
npm run check      # all three of the above, in sequence — the full gate
npm run check-cdn  # confirm every pinned CDN URL still resolves (needs network)
npm run vendor     # download the CDN libraries into ./vendor for offline use (needs network)
```

---

## Browser support

Best on **Chrome / Edge / Android Chrome**, which support the full stack including WebGL-accelerated detection, `SpeechRecognition`, the Vibration API, torch control, and wake lock.

**Safari / iOS** runs the core experience (camera, detection, TTS, OCR, VQA) but some capabilities are unavailable or partial — notably `SpeechRecognition` (voice input falls back to on-screen text) and the Vibration API. The app detects each capability at startup and degrades gracefully rather than assuming an API exists; the Diagnostics panel shows exactly what's active. **Firefox** works with a similar reduced feature set.

Camera and microphone require a **secure context** (HTTPS, or `http://localhost`) in every browser.

---

## How it's built

**No build step, on purpose.** Libraries load as classic `<script>` globals from a CDN; the app's own code is native ES modules the browser loads directly. There's nothing to transpile, bundle, or `npm install` to run it. JSX-like markup is written with [htm](https://github.com/developit/htm) tagged templates bound to `React.createElement` in a single seam — [`src/html.js`](src/html.js) — so the whole runtime can be swapped from one file.

**Logic is split from the browser.** Anything that can be pure is pure: the hazard taxonomy, proximity math, centering geometry, backoff timing, intent parsing, heatmap decay, the TTS priority queue, and so on live in plain modules that touch no `window`, `navigator`, or DOM. That's what makes them unit-testable in Node, and it's why 93 tests can run headless. Browser wrappers and React hooks sit on top of that core.

```
seeforme/
├── index.html              # bootstraps CDN globals, then imports src/main.js
├── manifest.webmanifest    # PWA manifest
├── sw.js                   # service worker (offline shell + stale-while-revalidate)
├── icon.svg                # maskable app icon
├── package.json
├── src/
│   ├── main.js             # entry: dependency health-check → mount the app
│   ├── App.js              # the orchestrator (wires hooks + components)
│   ├── html.js             # the single React/htm binding seam
│   ├── config.js           # every tunable, in one place
│   ├── components/         # viewfinder, dock, panels, overlays, toasts…
│   ├── hooks/              # camera, detector, speech, hazards, vqa, battery…
│   ├── services/           # pure logic + browser wrappers
│   │   ├── detection/      # hazards, geometry, centering, heatmap, ROI, luminance
│   │   ├── speech/         # ASR, TTS, TTS queue, intent parsing
│   │   ├── audio/          # sonar cues, ambient level, WebAudio engine
│   │   └── vqa/            # endpoint → huggingface → offline provider chain
│   └── styles/             # base.css + high-contrast.css
├── scripts/                # zero-dep static server, CDN check, vendoring
├── tools/                  # verify.mjs + mutate.mjs
└── tests/                  # 14 files, 93 unit tests
```

**Startup fails gracefully.** [`src/main.js`](src/main.js) runs a dependency health-check before importing anything that assumes React exists. If a CDN library didn't load (offline first visit, blocked script), it renders a plain-DOM error card explaining what's missing and how to fix it — never a blank white screen.

---

## Reliability

There's no type-checker and no test runner baked into a no-build project, so this repo brings its own gate. `npm run check` runs three layers:

**1. Unit tests — 93 of them ([`tests/`](tests/)).** Every pure-logic module is tested in Node: hazard prioritization and proximity escalation, centering guidance, exponential backoff with jitter, multi-intent parsing, heatmap decay, ROI filtering, luminance/torch hysteresis, the offline VQA responder, the TTS priority queue, and more.

**2. Static wiring analysis ([`tools/verify.mjs`](tools/verify.mjs)).** A dependency-free analyzer that catches the class of bugs a browser would otherwise only reveal at runtime:
- **Import resolution** — every relative import points at a file that exists.
- **Named-export match** — every `import { x }` names something the target actually exports.
- **CSS class coverage** — every static `sf-*` class used in markup is defined in CSS.
- **Component scope** — every `<${X}>` referenced in an htm template is imported or declared in that file (the "forgot to import the component → white screen" bug).
- **No dead config** — every export in `config.js` is imported somewhere, so configuration can't rot.

**3. Mutation testing ([`tools/mutate.mjs`](tools/mutate.mjs)).** A static checker that always passes is worse than none — it manufactures false confidence. So this harness deliberately injects a known fault for each check above into a throwaway copy of the source and asserts the verifier *newly* reports it. If any injected fault slips through, the harness fails. All five are currently caught, against a clean baseline.

Current status: **93/93 tests pass, verify reports 0 problems across 61 JS + 2 CSS files, and all 5 mutations are caught.**

---

## What is NOT verified here — read this

Honesty matters more than a green checkmark. The gate above proves the code is *wired* correctly and that its *pure logic* is right. It does **not** — and from a headless environment cannot — prove the following, which you should confirm by actually opening the app in a browser on a real device:

- **Live camera, microphone, vibration, battery, wake-lock, and device-orientation behavior** — all require real hardware and user-granted permissions.
- **On-device inference quality** — how well COCO-SSD detects hazards and how usefully Tesseract reads text in your real lighting and framing.
- **Cloud VQA providers** — the HuggingFace and custom-endpoint paths need network access and credentials; only the offline fallback runs without them.
- **Runtime rendering of the htm templates** — template *syntax* is exercised only when the browser parses it; the static check confirms references resolve, not that every tag balances.
- **That the pinned CDN URLs resolve from your network** — run `npm run check-cdn` to confirm (it needs internet; the authoring sandbox had none).
- **Service-worker offline behavior** — verify by loading once online, then reloading offline.

None of these can be faked from Node. They're the last mile, and they belong on a device.

---

## Offline & air-gapped

The service worker precaches the app shell and then caches the ML weights, OCR data, and CDN libraries at runtime (stale-while-revalidate), so after one online load the app works with no connection.

For a **hard-offline / air-gapped** deployment that never touches a CDN:

```bash
npm run vendor     # downloads the six pinned libraries into ./vendor
```

Then set `window.SEEFORME_USE_VENDOR = true` in [`index.html`](index.html) (there's a commented block marking where) to load from `./vendor` instead of the CDN.

---

## Configuration

[`src/config.js`](src/config.js) is the single source of truth for every tunable — latency budgets, the hazard taxonomy and proximity thresholds, detection intervals, announcement cadence, heatmap decay, audio-cue frequencies, luminance/torch thresholds, battery thresholds, backoff parameters, TTS defaults, haptic patterns, and the VQA provider order. It touches no browser API, so the tests import it unchanged.

**VQA provider chain** (attempted in order, falling through on failure): a custom `endpoint`, then `huggingface`, then `offline` — which always succeeds so a question is never left unanswered. Configure the endpoint URL and HuggingFace token/model in the in-app Settings panel; both persist locally.

---

## License

MIT © Devaditya Roy
