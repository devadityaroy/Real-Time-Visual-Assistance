// SettingsPanel.js — every user-facing preference, grouped. Reads `settings` and
// calls update/toggle from useSettings; changes persist immediately. The final group
// is Diagnostics — the app reporting honestly on its own capabilities, frame-rate,
// active VQA provider, last-answer latency, and battery trend.

import { html } from '../html.js';
import { Panel } from './Panel.js';
import { SettingRow, Toggle, Slider, Select, Segment, TextField } from './controls.js';
import { Diagnostics } from './Diagnostics.js';
import { BatteryChart } from './BatteryChart.js';

const pct = (v) => Math.round(v * 100) + '%';
const x1 = (v) => v.toFixed(1) + '×';

function Group({ title, children }) {
  return html`
    <section class="sf-setting-group">
      <h3 class="sf-setting-group__title">${title}</h3>
      ${children}
    </section>
  `;
}

export function SettingsPanel({
  open,
  onClose,
  settings,
  update,
  toggle,
  onReset,
  voices,
  asrSupported,
  // diagnostics
  env,
  fps,
  detStatus,
  providerId,
  lastVqaMs,
  persistent,
  batteryLog
}) {
  const voiceOptions = [{ value: '', label: 'System default' }].concat(
    (voices || []).map((v) => ({ value: v.voiceURI, label: `${v.name} (${v.lang})` }))
  );

  return html`
    <${Panel} open=${open} title="Settings" onClose=${onClose}>
      <${Group} title="Voice & speech">
        <${SettingRow} label="Spoken feedback" hint="Announce hazards and answers aloud" htmlFor="set-tts">
          <${Toggle} id="set-tts" label="Spoken feedback" checked=${settings.ttsEnabled} onChange=${() => toggle('ttsEnabled')} />
        <//>
        <${SettingRow} label="Voice" htmlFor="set-voice">
          <${Select}
            id="set-voice"
            label="Voice"
            value=${settings.voiceURI || ''}
            options=${voiceOptions}
            onChange=${(v) => update({ voiceURI: v || null })}
          />
        <//>
        <${SettingRow} label="Speed" htmlFor="set-rate">
          <${Slider} id="set-rate" label="Speech rate" min=${0.6} max=${1.8} step=${0.1} value=${settings.rate} format=${x1} onChange=${(v) => update({ rate: v })} />
        <//>
        <${SettingRow} label="Pitch" htmlFor="set-pitch">
          <${Slider} id="set-pitch" label="Speech pitch" min=${0} max=${2} step=${0.1} value=${settings.pitch} format=${x1} onChange=${(v) => update({ pitch: v })} />
        <//>
        <${SettingRow} label="Volume" htmlFor="set-vol">
          <${Slider} id="set-vol" label="Speech volume" min=${0} max=${1} step=${0.05} value=${settings.volume} format=${pct} onChange=${(v) => update({ volume: v })} />
        <//>
      <//>

      <${Group} title="Alerts & haptics">
        <${SettingRow} label="Vibration" hint="Buzz on nearby hazards" htmlFor="set-haptics">
          <${Toggle} id="set-haptics" label="Vibration" checked=${settings.hapticsEnabled} onChange=${() => toggle('hapticsEnabled')} />
        <//>
        <${SettingRow} label="Vibration pattern" htmlFor="set-hstyle">
          <${Segment}
            label="Vibration pattern"
            value=${settings.hapticStyle}
            onChange=${(v) => update({ hapticStyle: v })}
            options=${[
              { value: 'byPriority', label: 'Auto' },
              { value: 'pulse', label: 'Pulse' },
              { value: 'double', label: 'Double' },
              { value: 'continuous', label: 'Long' }
            ]}
          />
        <//>
        <${SettingRow} label="Proximity beeps" hint="Sonar-style tone that speeds up as hazards get closer" htmlFor="set-cues">
          <${Toggle} id="set-cues" label="Proximity beeps" checked=${settings.audioCuesEnabled} onChange=${() => toggle('audioCuesEnabled')} />
        <//>
        <${SettingRow} label="Do Not Disturb" hint="Mute everything except critical, imminent hazards" htmlFor="set-dnd">
          <${Toggle} id="set-dnd" label="Do Not Disturb" checked=${settings.dnd} onChange=${() => toggle('dnd')} />
        <//>
        <${SettingRow} label="Smart silence" hint="Hold back low-priority speech when your surroundings are loud" htmlFor="set-ss">
          <${Toggle} id="set-ss" label="Smart silence" checked=${settings.smartSilence} onChange=${() => toggle('smartSilence')} />
        <//>
      <//>

      <${Group} title="Vision">
        <${SettingRow} label="Hazard detection" hint="Always-on, on-device object detection" htmlFor="set-det">
          <${Toggle} id="set-det" label="Hazard detection" checked=${settings.detectionEnabled} onChange=${() => toggle('detectionEnabled')} />
        <//>
        <${SettingRow} label="Focus area" hint="Where to watch for hazards" htmlFor="set-roi">
          <${Segment}
            label="Focus area"
            value=${settings.roiRegion}
            onChange=${(v) => update({ roiRegion: v })}
            options=${[
              { value: 'full', label: 'Full' },
              { value: 'center', label: 'Center' },
              { value: 'periphery', label: 'Edges' }
            ]}
          />
        <//>
        <${SettingRow} label="Power saver" hint="Detect less often to save battery" htmlFor="set-ps">
          <${Toggle} id="set-ps" label="Power saver" checked=${settings.powerSaver} onChange=${() => toggle('powerSaver')} />
        <//>
        <${SettingRow} label="Auto flashlight" hint="Turn on the torch automatically in low light" htmlFor="set-at">
          <${Toggle} id="set-at" label="Auto flashlight" checked=${settings.autoTorch} onChange=${() => toggle('autoTorch')} />
        <//>
        <${SettingRow} label="Sensitivity" hint="Higher = fewer, more confident detections" htmlFor="set-score">
          <${Slider} id="set-score" label="Detection sensitivity" min=${0.3} max=${0.8} step=${0.05} value=${settings.scoreThreshold} format=${pct} onChange=${(v) => update({ scoreThreshold: v })} />
        <//>
      <//>

      <${Group} title="Accessibility">
        <${SettingRow} label="High contrast" hint="Bolder overlays and heavier outlines" htmlFor="set-hc">
          <${Toggle} id="set-hc" label="High contrast" checked=${settings.highContrast} onChange=${() => toggle('highContrast')} />
        <//>
      <//>

      <${Group} title="Cloud vision (optional)">
        <p class="sf-setting__hint" style=${{ marginBottom: '12px' }}>
          Without a provider, questions are answered fully on-device from what the camera detects.
          Add your own endpoint or Hugging Face token for richer answers${asrSupported ? '' : ' (voice input is unavailable in this browser)'}.
        </p>
        <${TextField}
          id="set-ep"
          label="Custom VQA endpoint URL"
          hint="POSTs { question, image } and returns { answer }"
          value=${settings.vqaEndpointUrl}
          placeholder="https://your-server.example/vqa"
          onChange=${(v) => update({ vqaEndpointUrl: v })}
        />
        <${TextField}
          id="set-hf"
          label="Hugging Face token"
          hint="Used only in your browser to call the Inference API"
          type="password"
          value=${settings.vqaHfToken}
          placeholder="hf_…"
          onChange=${(v) => update({ vqaHfToken: v })}
        />
        <${TextField}
          id="set-hfm"
          label="Hugging Face VQA model"
          value=${settings.vqaHfModel}
          placeholder="dandelin/vilt-b32-finetuned-vqa"
          onChange=${(v) => update({ vqaHfModel: v })}
        />
      <//>

      <${Group} title="Diagnostics">
        <${Diagnostics}
          env=${env}
          fps=${fps}
          detStatus=${detStatus}
          providerId=${providerId}
          lastVqaMs=${lastVqaMs}
          persistent=${persistent}
        />
        <div style=${{ marginTop: '16px' }}>
          <${BatteryChart} log=${batteryLog} />
        </div>
      <//>

      <button class="sf-btn sf-btn--ghost" style=${{ marginTop: '20px' }} onClick=${onReset}>Reset all settings</button>
    <//>
  `;
}
