// App.js — the orchestrator. It owns no business logic of its own; it wires the
// hooks together (camera → detector → hazards/heatmap/search, plus speech, VQA,
// battery, network, wake-lock, panic) and composes the UI. Read top-to-bottom it is
// the whole app on one page: what state exists, what reacts to what, and what gets
// drawn.

import { html, useState, useEffect, useMemo, useCallback, useRef, ReactDOM } from './html.js';

import { useSettings } from './hooks/useSettings.js';
import { useServices } from './hooks/useServices.js';
import { useToasts } from './hooks/useToasts.js';
import { useNetwork } from './hooks/useNetwork.js';
import { useOrientation } from './hooks/useOrientation.js';
import { useBattery } from './hooks/useBattery.js';
import { useWakeLock } from './hooks/useWakeLock.js';
import { useCamera } from './hooks/useCamera.js';
import { useDetector } from './hooks/useDetector.js';
import { useSpeech } from './hooks/useSpeech.js';
import { useHazards } from './hooks/useHazards.js';
import { useHeatmap } from './hooks/useHeatmap.js';
import { useVqa } from './hooks/useVqa.js';
import { useSearch } from './hooks/useSearch.js';
import { usePanic } from './hooks/usePanic.js';

import { StatusBar } from './components/StatusBar.js';
import { CameraView } from './components/CameraView.js';
import { ControlBar } from './components/dock.js';
import { Toasts } from './components/Toasts.js';
import { SettingsPanel } from './components/SettingsPanel.js';
import { HistoryPanel } from './components/HistoryPanel.js';

import { detectEnvironment } from './services/env.js';
import { torchDecision } from './services/detection/luminance.js';
import { parseIntents } from './services/speech/intents.js';
import { PRIORITY } from './config.js';

const CAMERA_ERROR_MESSAGE = {
  denied: 'Camera access was blocked. Allow the camera in your browser’s site settings, then reload.',
  notfound: 'No camera was found on this device.',
  inuse: 'The camera is being used by another app. Close it and try again.',
  insecure: 'The camera needs a secure page — open this over HTTPS or on localhost.',
  unsupported: 'This browser doesn’t provide camera access.',
  error: 'Something went wrong starting the camera.'
};

export function App() {
  const env = useMemo(() => detectEnvironment(), []);
  const { settings, update, toggle, reset, persistent } = useSettings();
  const services = useServices();
  const { toasts, push, dismiss } = useToasts();

  const online = useNetwork();
  const orientation = useOrientation();
  const battery = useBattery();

  const camera = useCamera({ enabled: true });
  useWakeLock(camera.ready);

  const detector = useDetector({
    videoRef: camera.videoRef,
    active: settings.detectionEnabled && camera.ready,
    powerSaver: settings.powerSaver,
    scoreThreshold: settings.scoreThreshold,
    sampleLuma: settings.autoTorch && camera.canTorch
  });

  const speech = useSpeech({ speaker: services.speaker, settings });

  const hazards = useHazards({
    detections: detector.detections,
    frame: detector.frame,
    settings,
    speaker: services.speaker,
    audio: services.audio,
    enabled: settings.detectionEnabled
  });

  const heatmap = useHeatmap({ hazards: hazards.hazards, active: settings.detectionEnabled });

  const vqa = useVqa({
    vqa: services.vqa,
    speaker: services.speaker,
    videoRef: camera.videoRef,
    detections: detector.detections,
    frame: detector.frame,
    onToast: push
  });

  const search = useSearch({ detections: detector.detections, frame: detector.frame, speaker: services.speaker });
  const panic = usePanic({ audio: services.audio, speaker: services.speaker });

  const [panel, setPanel] = useState(null); // 'settings' | 'history' | null

  // Keep the VQA provider config in sync with user settings.
  useEffect(() => {
    services.vqa.setConfig({
      endpoint: { url: settings.vqaEndpointUrl },
      huggingface: { token: settings.vqaHfToken, model: settings.vqaHfModel }
    });
  }, [services.vqa, settings.vqaEndpointUrl, settings.vqaHfToken, settings.vqaHfModel]);

  // Browsers won't start an AudioContext until a user gesture; resume on first tap so
  // the proximity sonar can sound without the user explicitly asking a question.
  useEffect(() => {
    const wake = () => services.audio.resume();
    window.addEventListener('pointerdown', wake, { once: true });
    return () => window.removeEventListener('pointerdown', wake);
  }, [services.audio]);

  // Auto-torch: drive the flashlight from measured scene luminance (with hysteresis).
  useEffect(() => {
    if (!settings.autoTorch || !camera.canTorch) return;
    const desired = torchDecision(detector.luma, camera.torchOn);
    if (desired !== camera.torchOn) camera.setTorch(desired);
  }, [settings.autoTorch, camera.canTorch, camera.torchOn, detector.luma, camera]);

  // One-shot notifications for state changes worth surfacing.
  const notifiedLowBattery = useRef(false);
  useEffect(() => {
    if (battery.low && !battery.charging && !notifiedLowBattery.current) {
      notifiedLowBattery.current = true;
      push('Battery low — consider enabling Power Saver in Settings.', { level: 'warn', ttl: 8000 });
    }
    if (!battery.low) notifiedLowBattery.current = false;
  }, [battery.low, battery.charging, push]);

  const firstNet = useRef(true);
  useEffect(() => {
    if (firstNet.current) {
      firstNet.current = false;
      return;
    }
    push(online ? 'Back online.' : 'Offline — answering on-device.', { level: online ? 'info' : 'warn' });
  }, [online, push]);

  // Announce detector readiness / failure once it settles.
  const detNotified = useRef(false);
  useEffect(() => {
    if (!settings.detectionEnabled || detNotified.current) return;
    if (detector.status === 'ready') {
      detNotified.current = true;
    } else if (detector.status === 'error' || detector.status === 'unsupported') {
      detNotified.current = true;
      push('Hazard detection is unavailable in this browser — you can still ask questions.', { level: 'warn', ttl: 7000 });
    }
  }, [detector.status, settings.detectionEnabled, push]);

  // ---- Actions --------------------------------------------------------------

  const handleQuestion = useCallback(
    (text) => {
      const q = (text || '').trim();
      if (!q) return;
      const intents = parseIntents(q);
      const find = intents.find((i) => i.type === 'find' && i.target);
      if (find) search.startSearch(find.target, find.rawTarget || find.target);
      else search.stopSearch();
      vqa.ask(q);
    },
    [search, vqa]
  );

  const onAskStart = useCallback(() => {
    services.audio.resume();
    speech.startListen({
      onResult: handleQuestion,
      onError: () => push('I didn’t catch that. Hold the button and speak, or type your question.', { level: 'warn' })
    });
  }, [services.audio, speech, handleQuestion, push]);

  const onAskStop = useCallback(() => speech.stopListen(), [speech]);

  const onType = useCallback(() => {
    services.audio.resume();
    const t = typeof window !== 'undefined' && window.prompt ? window.prompt('Ask about your surroundings') : '';
    if (t) handleQuestion(t);
  }, [services.audio, handleQuestion]);

  const onDescribe = useCallback(() => {
    services.audio.resume();
    search.stopSearch();
    vqa.ask('describe the scene');
  }, [services.audio, search, vqa]);

  const onReplay = useCallback(
    (item) => services.speaker.speak(item.answer, { priority: PRIORITY.HIGH, kind: 'response', interrupt: true }),
    [services.speaker]
  );

  // Escape closes any open panel.
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') setPanel(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // ---- Derived view state ---------------------------------------------------

  const overlay = useMemo(() => {
    if (!env.secureContext) {
      return { title: 'Secure page required', body: CAMERA_ERROR_MESSAGE.insecure };
    }
    if (camera.status === 'starting') return { spinner: true, title: 'Starting camera…' };
    if (camera.status === 'error') {
      return {
        title: 'Camera unavailable',
        body: CAMERA_ERROR_MESSAGE[(camera.error && camera.error.reason) || 'error'],
        action: html`<button class="sf-btn sf-btn--primary" style=${{ marginTop: '16px' }} onClick=${camera.restart}>Try again</button>`
      };
    }
    return null;
  }, [env.secureContext, camera.status, camera.error, camera.restart]);

  const caption = speech.listening ? { text: speech.interim || 'Listening…', interim: true } : null;
  const alert = !!(hazards.top && hazards.top.priority >= PRIORITY.CRITICAL);
  const providerId = useMemo(() => {
    const p = services.vqa.activeOnlineProvider();
    return p ? p.id : 'offline';
  }, [services.vqa, settings.vqaEndpointUrl, settings.vqaHfToken]);

  return html`
    <div class=${'sf-app' + (settings.highContrast ? ' sf-app--hc' : '')}>
      <${StatusBar}
        online=${online}
        battery=${battery}
        counts=${hazards.counts}
        dnd=${settings.dnd}
        powerSaver=${settings.powerSaver}
      />

      <${CameraView}
        videoRef=${camera.videoRef}
        hazards=${hazards.hazards}
        frame=${detector.frame}
        heatmap=${heatmap}
        showHeatmap=${settings.detectionEnabled && heatmap.cells.length > 0}
        highContrast=${settings.highContrast}
        alert=${alert}
        guidance=${search.guidance}
        caption=${caption}
        overlay=${overlay}
        current=${vqa.current}
      />

      <${ControlBar}
        listening=${speech.listening}
        asrSupported=${speech.asrSupported}
        busy=${vqa.busy}
        torchOn=${camera.torchOn}
        canTorch=${camera.canTorch}
        onAskStart=${onAskStart}
        onAskStop=${onAskStop}
        onType=${onType}
        onDescribe=${onDescribe}
        onTorch=${camera.toggleTorch}
        onOpenHistory=${() => setPanel('history')}
        onOpenSettings=${() => setPanel('settings')}
        onPanic=${panic}
      />

      <${Toasts} toasts=${toasts} onDismiss=${dismiss} />

      <${SettingsPanel}
        open=${panel === 'settings'}
        onClose=${() => setPanel(null)}
        settings=${settings}
        update=${update}
        toggle=${toggle}
        onReset=${reset}
        voices=${speech.voices}
        asrSupported=${speech.asrSupported}
        env=${env}
        fps=${detector.fps}
        detStatus=${detector.status}
        providerId=${providerId}
        lastVqaMs=${vqa.current ? vqa.current.ms : null}
        persistent=${persistent}
        batteryLog=${battery.log}
      />

      <${HistoryPanel}
        open=${panel === 'history'}
        onClose=${() => setPanel(null)}
        history=${vqa.history}
        onReplay=${onReplay}
        onClear=${vqa.clearHistory}
      />
    </div>
  `;
}

export function mount(el) {
  const root = ReactDOM.createRoot(el);
  root.render(html`<${App} />`);
  return root;
}
