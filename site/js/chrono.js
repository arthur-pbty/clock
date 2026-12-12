// Chrono avec tours. Le temps est toujours recalculé depuis l'horodatage de départ.
import { elapsed, formatDuration } from './time.js';
import { el, setText, persisted } from './ui.js';
import { t } from './i18n.js';

const store = persisted('clock:chrono', { running: false, startedAt: null, accumulated: 0, laps: [] });

let display, btnStart, btnLap, btnReset, lapsBody, lapsTable;

function render(now = Date.now()) {
  const st = store.get();
  setText(display, formatDuration(elapsed(st, now), { tenths: true }));
}

function drawButtons() {
  const st = store.get();
  const fresh = !st.running && st.accumulated === 0;
  btnStart.textContent = t(st.running ? 'Pause' : fresh ? 'Démarrer' : 'Reprendre');
  btnStart.classList.toggle('primary', !st.running);
  btnLap.disabled = !st.running;
  btnReset.disabled = fresh;
}

function drawLaps() {
  const { laps } = store.get();
  lapsTable.hidden = laps.length === 0;
  const splits = laps.map((t, i) => t - (laps[i - 1] || 0));
  const best = splits.length > 1 ? Math.min(...splits) : null;
  const worst = splits.length > 1 ? Math.max(...splits) : null;
  lapsBody.replaceChildren(...laps.map((total, i) => i).reverse().map((i) => el('tr', {
    class: splits[i] === best ? 'best' : splits[i] === worst ? 'worst' : '',
  }, el('td', {}, String(i + 1).padStart(2, '0')),
  el('td', {}, formatDuration(splits[i], { tenths: true })),
  el('td', {}, formatDuration(laps[i], { tenths: true })))));
}

function toggle() {
  const st = store.get();
  const now = Date.now();
  if (st.running) store.set({ running: false, accumulated: elapsed(st, now), startedAt: null });
  else store.set({ running: true, startedAt: now });
  drawButtons(); render(now);
}

function lap() {
  const st = store.get();
  if (!st.running) return;
  store.set({ laps: [...st.laps, elapsed(st, Date.now())] });
  drawLaps();
}

function reset() {
  store.set({ running: false, startedAt: null, accumulated: 0, laps: [] });
  drawButtons(); drawLaps(); render();
}

export default {
  name: 'chrono',
  mount(root) {
    display = el('div', { class: 'big-time', role: 'timer', 'aria-live': 'off' });
    btnStart = el('button', { class: 'btn primary', type: 'button', onclick: toggle });
    btnLap = el('button', { class: 'btn', type: 'button', onclick: lap }, t('Tour'));
    btnReset = el('button', { class: 'btn', type: 'button', onclick: reset }, t('Remise à zéro'));
    lapsBody = el('tbody');
    lapsTable = el('table', { class: 'laps' },
      el('thead', {}, el('tr', {}, el('th', { scope: 'col' }, t('Tour')), el('th', { scope: 'col' }, t('Temps')), el('th', { scope: 'col' }, t('Total')))),
      lapsBody);
    root.append(display, el('div', { class: 'tool-controls' }, btnStart, btnLap, btnReset), lapsTable);
    drawButtons(); drawLaps(); render();
    document.addEventListener('tick', (e) => { if (store.get().running) render(e.detail.now); });
  },
  onKey(key) {
    if (key === 'Space') { toggle(); return true; }
    if (key === 'l') { lap(); return true; }
    if (key === 'r') { reset(); return true; }
    return false;
  },
};
