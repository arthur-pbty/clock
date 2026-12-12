// Horloges du monde : une carte par fuseau, avec l'écart par rapport à l'heure locale.
import { timeParts, formatClock, zoneOffsetMinutes } from './time.js';
import { getSettings, update } from './settings.js';
import { el, setText } from './ui.js';
import { zonePicker, cityName } from './zones.js';
import { t } from './i18n.js';

export function offsetLabel(minutes) {
  if (minutes === 0) return t('même heure');
  const sign = minutes > 0 ? '+' : '−';
  const a = Math.abs(minutes);
  return `${sign}${Math.floor(a / 60)} h${a % 60 ? ` ${String(a % 60).padStart(2, '0')}` : ''}`;
}

let grid, cards = [], dragFrom = null;

function local() {
  return getSettings().timeZone || Intl.DateTimeFormat().resolvedOptions().timeZone;
}

function draw() {
  const zones = getSettings().world;
  cards = zones.map((tz, i) => {
    const time = el('span', { class: 'w-time' });
    const day = el('span', { class: 'w-day kicker' });
    const card = el('li', { class: 'w-card', draggable: 'true', 'data-index': String(i) },
      el('div', { class: 'w-head' }, el('strong', {}, cityName(tz)),
        el('button', { class: 'icon-btn', type: 'button', title: t('Retirer {c}', { c: cityName(tz) }), onclick: () => update({ world: getSettings().world.filter((z) => z !== tz) }) }, '✕')),
      time, day, el('span', { class: 'w-zone' }, tz));
    card.addEventListener('dragstart', () => { dragFrom = i; card.classList.add('dragging'); });
    card.addEventListener('dragend', () => card.classList.remove('dragging'));
    card.addEventListener('dragover', (e) => e.preventDefault());
    card.addEventListener('drop', (e) => {
      e.preventDefault();
      if (dragFrom === null || dragFrom === i) return;
      const list = [...getSettings().world];
      const [moved] = list.splice(dragFrom, 1);
      list.splice(i, 0, moved);
      dragFrom = null;
      update({ world: list });
    });
    return { tz, time, day, card };
  });
  grid.replaceChildren(...cards.map((c) => c.card));
  render(Date.now(), true);
}

let lastSec = -1;
function render(nowMs, force = false) {
  const sec = Math.floor(nowMs / 1000);
  if (sec === lastSec && !force) return;
  lastSec = sec;
  const now = new Date(nowMs);
  const here = timeParts(now, local());
  const hereOff = zoneOffsetMinutes(local(), now);
  const st = getSettings();
  for (const c of cards) {
    const p = timeParts(now, c.tz);
    const f = formatClock(p, { hour12: st.hour12, seconds: false });
    setText(c.time, f.main + (f.suffix ? ` ${f.suffix}` : ''));
    const dayDiff = Math.round((Date.UTC(p.year, p.month - 1, p.day) - Date.UTC(here.year, here.month - 1, here.day)) / 86400000);
    const dayText = t(dayDiff === 0 ? "aujourd'hui" : dayDiff > 0 ? 'demain' : 'hier');
    setText(c.day, `${dayText} · ${offsetLabel(zoneOffsetMinutes(c.tz, now) - hereOff)}`);
    c.card.classList.toggle('night', p.h < 7 || p.h >= 21);
  }
}

export default {
  name: 'monde',
  mount(root) {
    const search = el('input', { class: 'input', type: 'search', placeholder: t('Ajouter une ville ou un fuseau…'), autocomplete: 'off', 'aria-label': t('Ajouter une ville') });
    const list = el('div', { class: 'zone-list', role: 'listbox', 'aria-label': t('Fuseaux horaires'), hidden: true });
    zonePicker(search, list, (tz) => {
      const w = getSettings().world;
      if (!w.includes(tz)) update({ world: [...w, tz] });
      search.value = ''; list.hidden = true;
    });
    search.addEventListener('focus', () => { list.hidden = false; });
    search.addEventListener('input', () => { list.hidden = false; });
    grid = el('ul', { class: 'world' });
    root.append(grid, el('div', { class: 'world-add' }, search, list));
    draw();
    document.addEventListener('settings', draw);
    document.addEventListener('tick', (e) => { if (document.body.dataset.tab === 'monde') render(e.detail.now); });
  },
  onShow() { render(Date.now(), true); },
};
