// Petits outils partagés par les onglets : création d'éléments, état persistant, écran de sonnerie.
import { play } from './sound.js';
import { t } from './i18n.js';

const TITLES = {
  horloge: t("Horloge en ligne plein écran, chrono et minuteur — Clock"), chrono: 'Chrono — Clock', minuteur: t('Minuteur — Clock'),
  reveil: t('Réveils — Clock'), pomodoro: 'Pomodoro — Clock', monde: t('Horloges du monde — Clock'),
};

/** Titre d'onglet par défaut de l'outil affiché. */
export function restTitle() {
  document.title = TITLES[document.body.dataset.tab] || TITLES.horloge;
}

export function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === false || v == null) continue;
    if (k === 'class') node.className = v;
    else if (k.startsWith('on')) node.addEventListener(k.slice(2), v);
    else if (v === true) node.setAttribute(k, '');
    else node.setAttribute(k, v);
  }
  for (const c of children.flat()) if (c != null) node.append(c);
  return node;
}

export const setText = (node, text) => { if (node.textContent !== text) node.textContent = text; };

/** État d'un chrono / minuteur gardé dans sessionStorage pour survivre à un rechargement. */
export function persisted(key, initial) {
  let value = initial;
  try {
    const raw = sessionStorage.getItem(key);
    if (raw) value = { ...initial, ...JSON.parse(raw) };
  } catch { /* état illisible : on repart de zéro */ }
  return {
    get: () => value,
    set(patch) {
      value = { ...value, ...patch };
      try { sessionStorage.setItem(key, JSON.stringify(value)); } catch { /* ignoré */ }
      return value;
    },
  };
}

let ringing = null;

/**
 * Affiche l'écran de sonnerie plein écran.
 * `sound` : un son déjà planifié (handle de play) ; sinon une alarme est jouée maintenant.
 */
export function ring({ kind, title, label = '', snooze = null, sound = null, onStop = null }) {
  stopRinging();
  const box = document.getElementById('ringing');
  document.getElementById('ringing-kind').textContent = kind;
  document.getElementById('ringing-title').textContent = title;
  document.getElementById('ringing-label').textContent = label;
  const snoozeBtn = document.getElementById('ringing-snooze');
  snoozeBtn.hidden = !snooze;
  const handle = sound || play('alarme', { repeat: Infinity });
  const stop = () => { handle.stop(); box.hidden = true; ringing = null; onStop?.(); };
  ringing = { stop };
  snoozeBtn.onclick = () => { stop(); snooze?.(); };
  document.getElementById('ringing-stop').onclick = stop;
  box.hidden = false;
  document.getElementById('ringing-stop').focus();
  document.body.classList.remove('is-idle');
}

export function stopRinging() {
  ringing?.stop();
}

export const isRinging = () => !!ringing;
