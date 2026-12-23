// Démarrage de l'appli : onglets, horloge, réglages, masquage auto, plein écran, raccourcis.
import './langhint.js';
import { getSettings, update, THEMES, FACES, FACE_NAMES } from './settings.js';
import { timeParts, isoWeek, dayOfYear, zoneOffsetMinutes } from './time.js';
import { sunTimes } from './sun.js';
import { mountFace } from './faces.js';
import * as wake from './wakelock.js';
import * as sound from './sound.js';
import { TOOLS } from './tools.js';
import { zonePicker } from './zones.js';
import { restTitle, isRinging, stopRinging } from './ui.js';
import { t, LOCALE } from './i18n.js';

const $ = (sel) => document.querySelector(sel);
const TABS = ['horloge', 'chrono', 'minuteur', 'reveil', 'pomodoro', 'monde'];
const IDLE_MS = 3000;

let settings = getSettings();
let face = null;
let faceName = null;
let lastSecond = -1;
let lastMinute = -1;
const tools = new Map();

/* ---------- Réglages appliqués à la page ---------- */
function applySettings() {
  document.documentElement.dataset.theme = settings.theme;
  document.body.dataset.face = settings.face;
  document.documentElement.style.setProperty('--size', String(settings.size));
  const bg = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim();
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', bg || '#2447d8');
  if (faceName !== settings.face) {
    face?.destroy();
    face = mountFace($('#face'), settings.face);
    faceName = settings.face;
  }
  lastSecond = -1;
  lastMinute = -1;
}

/* ---------- Onglets ---------- */
function currentTab() {
  const t = location.hash.slice(1);
  return TABS.includes(t) ? t : 'horloge';
}

function showTab(tab = currentTab()) {
  document.body.dataset.tab = tab;
  for (const panel of document.querySelectorAll('[data-tab-panel]')) {
    panel.classList.toggle('is-active', panel.dataset.tabPanel === tab);
  }
  for (const link of document.querySelectorAll('[data-tab-link]')) {
    if (link.dataset.tabLink === tab) link.setAttribute('aria-current', 'page'); else link.removeAttribute('aria-current');
  }
  // Si la barre d'onglets défile (texte agrandi, écran minuscule), l'onglet affiché reste en vue.
  const bar = $('.tabs');
  const current = bar.querySelector('[aria-current]');
  if (bar.scrollWidth > bar.clientWidth) bar.scrollLeft += current.getBoundingClientRect().left - bar.getBoundingClientRect().left - (bar.clientWidth - current.offsetWidth) / 2;
  restTitle();
  tools.get(tab)?.onShow?.();
}

/* ---------- Horloge et ligne d'infos ---------- */
const dateFmt = new Map();
function longDate(date, timeZone) {
  const key = timeZone || '';
  if (!dateFmt.has(key)) dateFmt.set(key, new Intl.DateTimeFormat(LOCALE, { timeZone: timeZone || undefined, weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }));
  return dateFmt.get(key).format(date);
}

function zoneLabel(timeZone) {
  const tz = timeZone || Intl.DateTimeFormat().resolvedOptions().timeZone;
  const city = tz.split('/').pop().replace(/_/g, ' ');
  const off = zoneOffsetMinutes(tz, new Date());
  const sign = off < 0 ? '−' : '+';
  const a = Math.abs(off);
  return `${city} · UTC${sign}${Math.floor(a / 60)}${a % 60 ? ':' + String(a % 60).padStart(2, '0') : ''}`;
}

const hm = (date, timeZone) => {
  const p = timeParts(date, timeZone);
  return `${String(p.h).padStart(2, '0')}:${String(p.m).padStart(2, '0')}`;
};

function renderInfo(now, parts) {
  const items = [t('Semaine {n}', { n: isoWeek(parts) }), t('Jour {n}', { n: dayOfYear(parts) })];
  if (settings.location) {
    const sun = sunTimes(now, settings.location.lat, settings.location.lon);
    if (sun.rise) items.push(`☀ ${hm(sun.rise, settings.timeZone)} → ${hm(sun.set, settings.timeZone)}`);
    else items.push(t(sun.polar === 'jour' ? '☀ Jour polaire' : '☾ Nuit polaire'));
  }
  $('#info-left').replaceChildren(...items.map((text) => Object.assign(document.createElement('span'), { textContent: text })));
  $('#info-zone').textContent = zoneLabel(settings.timeZone);
}

function renderClock(nowMs) {
  const now = new Date(nowMs);
  const parts = timeParts(now, settings.timeZone);
  if (parts.s === lastSecond) return;
  lastSecond = parts.s;
  face.render(parts, settings);
  if (parts.m !== lastMinute) {
    lastMinute = parts.m;
    $('#clock-date').textContent = longDate(now, settings.timeZone);
    renderInfo(now, parts);
    $('#live').textContent = t('Il est {h} h {m}', { h: parts.h, m: String(parts.m).padStart(2, '0') });
  }
}

/* ---------- Boucle de temps : rAF visible, intervalle en arrière-plan ---------- */
function emitTick() {
  const now = Date.now();
  renderClock(now);
  document.dispatchEvent(new CustomEvent('tick', { detail: { now } }));
}
function frame() {
  emitTick();
  requestAnimationFrame(frame);
}
setInterval(() => { if (document.hidden) emitTick(); }, 1000);

/* ---------- Masquage automatique ---------- */
let idleTimer = null;
function wake_() {
  document.body.classList.remove('is-idle');
  clearTimeout(idleTimer);
  idleTimer = setTimeout(() => {
    if (!document.querySelector('dialog[open]') && !document.activeElement?.matches('input, select, textarea')) {
      document.body.classList.add('is-idle');
    }
  }, IDLE_MS);
}

/* ---------- Plein écran ---------- */
function toggleFullscreen() {
  const el = document.documentElement;
  if (document.fullscreenElement) { document.exitFullscreen?.(); return; }
  if (el.requestFullscreen && document.fullscreenEnabled !== false) {
    el.requestFullscreen({ navigationUI: 'hide' }).catch(() => $('#ios-help').showModal());
  } else if (el.webkitRequestFullscreen) {
    el.webkitRequestFullscreen();
  } else {
    $('#ios-help').showModal();
  }
}

/* ---------- Dialogue des réglages ---------- */
function choice(name, value, label, checked, extra) {
  const wrap = document.createElement('label');
  wrap.className = 'choice';
  const input = Object.assign(document.createElement('input'), { type: 'radio', name, value, checked });
  const span = document.createElement('span');
  if (extra) span.append(extra);
  span.append(label);
  wrap.append(input, span);
  return wrap;
}

function buildSettings() {
  const themeBox = $('#set-theme');
  themeBox.replaceChildren(...THEMES.map((theme) => {
    const sw = document.createElement('span');
    sw.className = 'swatch';
    sw.dataset.theme = theme.id;
    sw.style.background = 'var(--bg)';
    sw.style.borderColor = 'var(--accent)';
    sw.style.boxShadow = 'inset -6px 0 0 var(--accent)';
    return choice('theme', theme.id, t(theme.name), settings.theme === theme.id, sw);
  }));
  $('#set-face').replaceChildren(...FACES.map((f) => choice('face', f, t(FACE_NAMES[f]), settings.face === f)));
  themeBox.addEventListener('change', (e) => { settings = update({ theme: e.target.value }); });
  $('#set-face').addEventListener('change', (e) => { settings = update({ face: e.target.value }); });
  for (const [id, key] of [['#set-hour12', 'hour12'], ['#set-seconds', 'seconds'], ['#set-sound', 'sound']]) {
    $(id).addEventListener('change', (e) => { settings = update({ [key]: e.target.checked }); });
  }
  $('#set-size').addEventListener('input', (e) => { settings = update({ size: Number(e.target.value) }); });
  zonePicker($('#set-zone'), $('#set-zone-list'), (z) => { settings = update({ timeZone: z }); syncSettingsForm(); });
  $('#set-zone-local').addEventListener('click', () => { settings = update({ timeZone: null }); syncSettingsForm(); });
  $('#set-location').addEventListener('click', () => {
    if (!navigator.geolocation) { $('#set-location-state').textContent = t("La géolocalisation n'est pas disponible ici."); return; }
    $('#set-location-state').textContent = t('Recherche de la position…');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const round = (v) => Math.round(v * 10) / 10;
        settings = update({ location: { lat: round(pos.coords.latitude), lon: round(pos.coords.longitude) } });
        syncSettingsForm();
      },
      () => { $('#set-location-state').textContent = t('Position refusée ou indisponible : le lever et le coucher du soleil restent masqués.'); },
      { maximumAge: 3600000, timeout: 15000 },
    );
  });
  $('#set-location-clear').addEventListener('click', () => { settings = update({ location: null }); syncSettingsForm(); });
  $('#btn-help').addEventListener('click', () => { $('#settings').close(); $('#help').showModal(); });
}

function syncSettingsForm() {
  for (const input of document.querySelectorAll('#settings input[type="radio"]')) {
    input.checked = settings[input.name] === input.value;
  }
  $('#set-hour12').checked = settings.hour12;
  $('#set-seconds').checked = settings.seconds;
  $('#set-sound').checked = settings.sound;
  $('#set-size').value = String(settings.size);
  $('#set-zone-current').textContent = settings.timeZone
    ? t('Fuseau choisi : {z}', { z: settings.timeZone })
    : t("Fuseau de l'appareil : {z}", { z: Intl.DateTimeFormat().resolvedOptions().timeZone });
  $('#set-location-state').textContent = settings.location
    ? t('Position enregistrée : {lat}°, {lon}° (arrondie, jamais envoyée).', { lat: settings.location.lat, lon: settings.location.lon })
    : t("La position reste dans ce navigateur, arrondie à 10 km, et n'est jamais envoyée.");
}

function openSettings() {
  syncSettingsForm();
  $('#settings').showModal();
}

/* ---------- Raccourcis clavier ---------- */
function onKey(e) {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.target.closest?.('input, select, textarea, [contenteditable]')) return;
  if (document.querySelector('dialog[open]')) return;
  const key = e.key;
  // Une sonnerie en cours : Espace ou Échap l'arrête, rien d'autre ne passe.
  if (isRinging()) {
    if (key === ' ' || key === 'Escape') { e.preventDefault(); stopRinging(); }
    return;
  }
  // Espace ou Entrée sur un bouton ou un lien : on laisse le navigateur l'activer.
  if ((key === ' ' || key === 'Enter') && e.target.closest?.('button, a, summary')) return;
  const tool = tools.get(currentTab());
  if (tool?.onKey && tool.onKey(key === ' ' ? 'Space' : key.toLowerCase())) { e.preventDefault(); return; }
  switch (key.toLowerCase()) {
    case 'f': toggleFullscreen(); break;
    case 't': {
      const i = THEMES.findIndex((t) => t.id === settings.theme);
      settings = update({ theme: THEMES[(i + 1) % THEMES.length].id });
      break;
    }
    case 'c': settings = update({ face: FACES[(FACES.indexOf(settings.face) + 1) % FACES.length] }); break;
    case 's': openSettings(); break;
    case '?': $('#help').showModal(); break;
    default:
      if (/^[1-6]$/.test(key)) { location.hash = TABS[Number(key) - 1]; break; }
      return;
  }
  e.preventDefault();
}

/* ---------- Démarrage ---------- */
function start() {
  applySettings();
  buildSettings();
  for (const tool of TOOLS) {
    tools.set(tool.name, tool);
    tool.mount(document.getElementById(`tool-${tool.name}`));
  }
  showTab();
  addEventListener('hashchange', () => showTab());
  document.addEventListener('settings', (e) => { settings = e.detail; applySettings(); });

  for (const ev of ['pointermove', 'pointerdown', 'keydown', 'touchstart']) addEventListener(ev, wake_, { passive: true });
  wake_();
  const unlock = () => sound.unlock();
  addEventListener('pointerdown', unlock, { passive: true });
  addEventListener('keydown', unlock);

  $('#btn-settings').addEventListener('click', openSettings);
  $('#btn-full').addEventListener('click', toggleFullscreen);
  if (wake.isSupported()) {
    const btn = $('#btn-wake');
    btn.hidden = false;
    btn.addEventListener('click', async () => {
      if (wake.isEnabled()) wake.disable(); else await wake.enable();
      btn.setAttribute('aria-pressed', String(wake.isEnabled()));
    });
  }
  $('#sound-banner').addEventListener('click', () => sound.unlock());
  addEventListener('keydown', onKey);

  if ('serviceWorker' in navigator && window.isSecureContext) {
    navigator.serviceWorker.register('/sw.js').catch(() => {});
  }
  requestAnimationFrame(frame);
}

start();
