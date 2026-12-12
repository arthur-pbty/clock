// Pomodoro : travail, pause, pause longue ; une cloche entre les phases.
import { elapsed, remaining, formatDuration } from './time.js';
import { getSettings, update } from './settings.js';
import { play, ensureAudible } from './sound.js';
import { el, setText, persisted, restTitle } from './ui.js';
import { nextPhase } from './pomodoro-core.js';
import { t } from './i18n.js';

const LABELS = { travail: t('Travail'), pause: t('Pause'), 'pause-longue': t('Pause longue') };
const R = 90;
const CIRC = 2 * Math.PI * R;

const cfg = () => getSettings().pomodoro;
const store = persisted('clock:pomodoro', { phase: 'travail', cycle: 1, running: false, startedAt: null, accumulated: 0, duration: 25 * 60000 });

let display, phaseLabel, cycleLabel, arc, btnStart, scheduled = null;

function render(now = Date.now()) {
  const st = store.get();
  const left = remaining(st, now);
  setText(display, formatDuration(Math.ceil(left / 1000) * 1000));
  setText(phaseLabel, LABELS[st.phase]);
  setText(cycleLabel, t('Cycle {n} · {i} sur {e}', { n: st.cycle, i: ((st.cycle - 1) % cfg().every) + 1, e: cfg().every }));
  arc.style.strokeDashoffset = String(CIRC * (left / st.duration));
  document.body.dataset.pomodoro = st.phase;
  if (st.running) document.title = `${st.phase === 'travail' ? '🍅' : '☕'} ${formatDuration(Math.ceil(left / 1000) * 1000)} — Clock`;
  else restTitle();
  if (st.running && left === 0) advance(st.startedAt + st.duration - st.accumulated);
}

function schedule(st, now) {
  scheduled?.stop();
  scheduled = play('cloche', { delay: remaining(st, now) / 1000 });
  ensureAudible();
}

function advance(endedAt) {
  const st = store.get();
  const n = nextPhase(st.phase, st.cycle, cfg());
  const next = store.set({ phase: n.phase, cycle: n.cycle, duration: n.minutes * 60000, accumulated: 0, startedAt: endedAt, running: true });
  if (remaining(next, Date.now()) > 0) schedule(next, Date.now());
  drawButtons(); render();
}

function toggle() {
  const now = Date.now();
  let st = store.get();
  if (st.running) {
    store.set({ running: false, accumulated: elapsed(st, now), startedAt: null });
    scheduled?.stop(); scheduled = null;
  } else {
    st = store.set({ running: true, startedAt: now });
    schedule(st, now);
  }
  drawButtons(); render(now);
}

function reset() {
  scheduled?.stop(); scheduled = null;
  store.set({ phase: 'travail', cycle: 1, running: false, startedAt: null, accumulated: 0, duration: cfg().work * 60000 });
  drawButtons(); render();
}

function skip() {
  const st = store.get();
  const n = nextPhase(st.phase, st.cycle, cfg());
  scheduled?.stop(); scheduled = null;
  const next = store.set({ phase: n.phase, cycle: n.cycle, duration: n.minutes * 60000, accumulated: 0, startedAt: st.running ? Date.now() : null });
  if (next.running) schedule(next, Date.now());
  drawButtons(); render();
}

function drawButtons() {
  const st = store.get();
  btnStart.textContent = t(st.running ? 'Pause' : st.accumulated ? 'Reprendre' : 'Démarrer');
}

export default {
  name: 'pomodoro',
  mount(root) {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 200 200');
    svg.setAttribute('class', 'ring');
    svg.setAttribute('aria-hidden', 'true');
    svg.innerHTML = `<circle cx="100" cy="100" r="${R}" class="ring-track"/><circle cx="100" cy="100" r="${R}" class="ring-arc" stroke-dasharray="${CIRC}" transform="rotate(-90 100 100)"/>`;
    arc = svg.querySelector('.ring-arc');
    display = el('div', { class: 'big-time', role: 'timer' });
    phaseLabel = el('p', { class: 'phase kicker' });
    cycleLabel = el('p', { class: 'cycle kicker' });
    btnStart = el('button', { class: 'btn primary', type: 'button', onclick: toggle });
    const num = (key, label, max) => el('label', { class: 'mini' }, label,
      el('input', { class: 'input num', type: 'number', min: 1, max, value: String(cfg()[key]),
        onchange: (e) => {
          update({ pomodoro: { ...cfg(), [key]: Math.floor(Number(e.target.value)) || cfg()[key] } });
          const st = store.get();
          if (!st.running && !st.accumulated) store.set({ duration: (st.phase === 'travail' ? cfg().work : st.phase === 'pause' ? cfg().short : cfg().long) * 60000 });
          render();
        } }));
    root.append(
      el('div', { class: 'ring-wrap' }, svg, el('div', { class: 'ring-center' }, phaseLabel, display, cycleLabel)),
      el('div', { class: 'tool-controls' }, btnStart,
        el('button', { class: 'btn', type: 'button', onclick: skip }, t('Phase suivante')),
        el('button', { class: 'btn', type: 'button', onclick: reset }, t('Remise à zéro'))),
      el('details', { class: 'pomo-settings' }, el('summary', { class: 'kicker' }, t('Durées')),
        el('div', { class: 'row' }, num('work', t('Travail (min)'), 180), num('short', t('Pause (min)'), 60), num('long', t('Pause longue (min)'), 120), num('every', t('Pause longue tous les'), 12))),
    );
    const st = store.get();
    if (st.running && remaining(st, Date.now()) > 0) schedule(st, Date.now());
    drawButtons(); render();
    document.addEventListener('tick', (e) => { if (store.get().running) render(e.detail.now); });
  },
  onShow() { render(); },
  onKey(key) {
    if (key === 'Space') { toggle(); return true; }
    if (key === 'r') { reset(); return true; }
    if (key === 'n') { skip(); return true; }
    return false;
  },
};
