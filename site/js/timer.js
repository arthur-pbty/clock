// Minuteur. La sonnerie est planifiée sur l'horloge audio dès le départ :
// elle sonne à l'heure même si l'onglet est en arrière-plan.
import { elapsed, remaining, formatDuration } from './time.js';
import { getSettings } from './settings.js';
import { play, ensureAudible } from './sound.js';
import { el, setText, persisted, ring, restTitle } from './ui.js';
import { t } from './i18n.js';

const store = persisted('clock:timer', { running: false, startedAt: null, accumulated: 0, duration: 300000, done: false });

let display, bar, inputs, btnStart, btnReset, presetsBox, scheduled = null;

const fmtPreset = (s) => (s % 3600 === 0 ? `${s / 3600} h` : s % 60 === 0 ? `${s / 60} min` : `${s} s`);

function readInputs() {
  const [h, m, s] = inputs.map((i) => Math.max(0, Math.floor(Number(i.value) || 0)));
  return ((h * 60 + m) * 60 + s) * 1000;
}

function writeInputs(ms) {
  const secs = Math.round(ms / 1000);
  inputs[0].value = String(Math.floor(secs / 3600));
  inputs[1].value = String(Math.floor((secs % 3600) / 60)).padStart(2, '0');
  inputs[2].value = String(secs % 60).padStart(2, '0');
}

function title(st, now) {
  if (st.running) document.title = `⏳ ${formatDuration(Math.ceil(remaining(st, now) / 1000) * 1000)} — Clock`;
  else restTitle();
}

function render(now = Date.now()) {
  const st = store.get();
  const left = remaining(st, now);
  setText(display, formatDuration(Math.ceil(left / 1000) * 1000));
  bar.style.transform = `scaleX(${st.duration ? 1 - left / st.duration : 0})`;
  title(st, now);
  if (st.running && left === 0 && !st.done) finish();
}

function drawButtons() {
  const st = store.get();
  const fresh = !st.running && (st.accumulated === 0 || st.done);
  btnStart.textContent = t(st.running ? 'Pause' : fresh ? 'Démarrer' : 'Reprendre');
  btnReset.disabled = fresh && !st.done;
  for (const i of inputs) i.disabled = !fresh;
  document.body.classList.toggle('timer-running', st.running);
}

function schedule(st, now) {
  scheduled?.stop();
  scheduled = play('alarme', { repeat: Infinity, delay: remaining(st, now) / 1000 });
  ensureAudible();
}

function toggle() {
  const now = Date.now();
  let st = store.get();
  if (st.running) {
    st = store.set({ running: false, accumulated: elapsed(st, now), startedAt: null });
    scheduled?.stop(); scheduled = null;
  } else {
    if (st.accumulated === 0 || st.done) {
      const duration = readInputs();
      if (!duration) return;
      st = store.set({ duration, accumulated: 0, done: false });
    }
    st = store.set({ running: true, startedAt: now });
    schedule(st, now);
  }
  drawButtons(); render(now);
}

function reset() {
  scheduled?.stop(); scheduled = null;
  const st = store.get();
  store.set({ running: false, startedAt: null, accumulated: 0, done: false });
  writeInputs(st.duration);
  drawButtons(); render();
}

function finish() {
  const st = store.set({ running: false, done: true, accumulated: store.get().duration, startedAt: null });
  drawButtons();
  const sound = scheduled || play('alarme', { repeat: Infinity });
  scheduled = null;
  ring({ kind: t('Minuteur'), title: '00:00', label: t('{d} écoulées', { d: formatDuration(st.duration) }), sound, onStop: restTitle });
}

function setPreset(secs) {
  if (store.get().running) return;
  store.set({ duration: secs * 1000, accumulated: 0, done: false });
  writeInputs(secs * 1000);
  drawButtons(); render();
}

export default {
  name: 'minuteur',
  mount(root) {
    display = el('div', { class: 'big-time', role: 'timer' });
    bar = el('span', { class: 'fill' });
    const mk = (label, max) => el('input', { class: 'input num', type: 'number', min: 0, max, inputmode: 'numeric', 'aria-label': label });
    inputs = [mk(t('Heures'), 99), mk(t('Minutes'), 59), mk(t('Secondes'), 59)];
    for (const i of inputs) i.addEventListener('change', () => { store.set({ duration: readInputs(), accumulated: 0, done: false }); render(); });
    btnStart = el('button', { class: 'btn primary', type: 'button', onclick: toggle });
    btnReset = el('button', { class: 'btn', type: 'button', onclick: reset }, t('Remise à zéro'));
    presetsBox = el('div', { class: 'presets' });
    root.append(
      display,
      el('div', { class: 'progress' }, bar),
      el('div', { class: 'tool-controls' },
        el('div', { class: 'hms' }, inputs[0], el('span', {}, 'h'), inputs[1], el('span', {}, 'min'), inputs[2], el('span', {}, 's')),
        btnStart, btnReset),
      presetsBox,
    );
    const drawPresets = () => presetsBox.replaceChildren(...getSettings().timer.presets.map((s) => el('button', { class: 'chip', type: 'button', onclick: () => setPreset(s) }, fmtPreset(s))));
    drawPresets();
    document.addEventListener('settings', drawPresets);
    writeInputs(store.get().duration);
    const st = store.get();
    if (st.running) {
      if (remaining(st, Date.now()) > 0) schedule(st, Date.now());
    }
    drawButtons(); render();
    document.addEventListener('tick', (e) => { if (store.get().running) render(e.detail.now); });
  },
  onShow() { title(store.get(), Date.now()); },
  onKey(key) {
    if (key === 'Space') { toggle(); return true; }
    if (key === 'r') { reset(); return true; }
    return false;
  },
};
