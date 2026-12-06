// Réveils : ils ne sonnent que si la page reste ouverte (aucun serveur ne les déclenche).
import { nextAlarmTime, timeParts } from './time.js';
import { getSettings, update } from './settings.js';
import { el, setText, ring } from './ui.js';

const DAYS = [[1, 'L', 'Lundi'], [2, 'M', 'Mardi'], [3, 'M', 'Mercredi'], [4, 'J', 'Jeudi'], [5, 'V', 'Vendredi'], [6, 'S', 'Samedi'], [7, 'D', 'Dimanche']];
const LATE_MS = 10 * 60 * 1000;
const SNOOZE_MS = 9 * 60 * 1000;

let list, nextLine, form;
const due = new Map(); // id -> prochain déclenchement (ms)
let snoozes = [];      // [{ at, label }]

const tz = () => getSettings().timeZone;
const newId = () => Math.random().toString(36).slice(2, 10);

function plan(now = new Date()) {
  due.clear();
  for (const a of getSettings().alarms) {
    const next = nextAlarmTime(a, now, tz());
    if (next) due.set(a.id, next.getTime());
  }
}

function inWords(ms) {
  if (ms < 60000) return "moins d'une minute";
  const mins = Math.ceil(ms / 60000);
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (h === 0) return `${m} min`;
  return `${h} h${m ? ` ${String(m).padStart(2, '0')} min` : ''}`;
}

function renderNext(now = Date.now()) {
  const times = [...due.values(), ...snoozes.map((s) => s.at)];
  if (!times.length) { setText(nextLine, 'Aucun réveil actif.'); return; }
  const next = Math.min(...times);
  setText(nextLine, `Prochain réveil dans ${inWords(Math.max(0, next - now))}.`);
}

function save(alarms) {
  update({ alarms });
  plan();
  draw();
}

function draw() {
  const alarms = [...getSettings().alarms].sort((a, b) => a.time.localeCompare(b.time));
  list.replaceChildren(...alarms.map((a) => el('li', { class: `alarm${a.enabled ? '' : ' off'}` },
    el('span', { class: 'alarm-time' }, a.time),
    el('span', { class: 'alarm-meta' },
      el('strong', {}, a.label || 'Réveil'),
      el('span', { class: 'kicker' }, a.days.length ? DAYS.filter(([d]) => a.days.includes(d)).map(([, , n]) => n.slice(0, 3)).join(' · ') : 'Une fois')),
    el('label', { class: 'switch' },
      el('input', { type: 'checkbox', checked: a.enabled, 'aria-label': `Activer le réveil de ${a.time}`, onchange: (e) => save(getSettings().alarms.map((x) => (x.id === a.id ? { ...x, enabled: e.target.checked } : x))) })),
    el('button', { class: 'icon-btn', type: 'button', title: 'Supprimer', onclick: () => save(getSettings().alarms.filter((x) => x.id !== a.id)) }, '✕'),
  )));
  renderNext();
}

function trigger(label, time, snoozable = true) {
  ring({
    kind: 'Réveil',
    title: time,
    label,
    snooze: snoozable ? () => { snoozes.push({ at: Date.now() + SNOOZE_MS, label, time }); renderNext(); } : null,
  });
}

function check(nowMs) {
  for (const a of getSettings().alarms) {
    const at = due.get(a.id);
    if (at === undefined || nowMs < at) continue;
    if (nowMs - at < LATE_MS) trigger(a.label || 'Réveil', a.time);
    if (!a.days.length) {
      save(getSettings().alarms.map((x) => (x.id === a.id ? { ...x, enabled: false } : x)));
    } else {
      const next = nextAlarmTime(a, new Date(nowMs), tz());
      if (next) due.set(a.id, next.getTime()); else due.delete(a.id);
    }
  }
  const ready = snoozes.filter((s) => nowMs >= s.at);
  if (ready.length) {
    snoozes = snoozes.filter((s) => nowMs < s.at);
    const s = ready[ready.length - 1];
    trigger(s.label, s.time);
  }
}

export default {
  name: 'reveil',
  mount(root) {
    const now = timeParts(new Date(), tz());
    const time = el('input', { class: 'input', type: 'time', required: true, value: `${String((now.h + 1) % 24).padStart(2, '0')}:00`, 'aria-label': 'Heure du réveil' });
    const label = el('input', { class: 'input', type: 'text', maxlength: 60, placeholder: 'Libellé (facultatif)', 'aria-label': 'Libellé' });
    const days = DAYS.map(([d, short, name]) => el('label', { class: 'choice day', title: name },
      el('input', { type: 'checkbox', value: String(d), 'aria-label': name }), el('span', {}, short)));
    form = el('form', { class: 'alarm-form' },
      time, label, el('div', { class: 'days', role: 'group', 'aria-label': 'Jours (aucun = une seule fois)' }, ...days),
      el('button', { class: 'btn primary', type: 'submit' }, 'Ajouter'));
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const chosen = days.map((d) => d.querySelector('input')).filter((i) => i.checked).map((i) => Number(i.value));
      save([...getSettings().alarms, { id: newId(), time: time.value, label: label.value.trim(), days: chosen, enabled: true }]);
      label.value = '';
    });
    list = el('ul', { class: 'alarms' });
    nextLine = el('p', { class: 'next kicker' });
    root.append(form, nextLine, list, el('p', { class: 'hint' }, 'Les réveils sonnent seulement si cette page reste ouverte.'));
    plan(); draw();
    document.addEventListener('settings', () => { plan(); draw(); });
    let lastMinute = -1;
    document.addEventListener('tick', (e) => {
      const now = e.detail.now;
      check(now);
      const minute = Math.floor(now / 60000);
      if (minute !== lastMinute) { lastMinute = minute; renderNext(now); }
    });
  },
};
