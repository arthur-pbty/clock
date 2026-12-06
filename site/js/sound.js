// Sons générés avec la Web Audio API (aucun fichier audio).
// Les navigateurs n'autorisent le son qu'après un geste : unlock() est appelé au premier clic ou touche.
import { getSettings } from './settings.js';

let ctx = null;

function context() {
  if (!ctx) {
    const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  return ctx;
}

export const isUnlocked = () => !!ctx && ctx.state === 'running';

export async function unlock() {
  const c = context();
  if (!c) return false;
  if (c.state !== 'running') {
    try { await c.resume(); } catch { /* geste non reconnu */ }
  }
  if (c.state === 'running') {
    // Un son silencieux très court « réveille » Safari.
    const o = c.createOscillator(); const g = c.createGain();
    g.gain.value = 0; o.connect(g).connect(c.destination); o.start(); o.stop(c.currentTime + 0.01);
    const banner = document.getElementById('sound-banner');
    if (banner) banner.hidden = true;
  }
  return c.state === 'running';
}

/** Affiche le bandeau « touchez pour activer le son » si le son est encore bloqué. */
export function ensureAudible() {
  if (!getSettings().sound) return;
  if (!isUnlocked()) {
    const banner = document.getElementById('sound-banner');
    if (banner) banner.hidden = false;
  }
}

function beep(c, start, freq, length, volume = 0.25, type = 'sine', out) {
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, start);
  g.gain.setValueAtTime(0.0001, start);
  g.gain.exponentialRampToValueAtTime(volume, start + 0.015);
  g.gain.exponentialRampToValueAtTime(0.0001, start + length);
  o.connect(g).connect(out);
  o.start(start);
  o.stop(start + length + 0.02);
}

const PATTERNS = {
  // [décalage en s, fréquence, durée]
  bip: { notes: [[0, 880, 0.12]], period: 1 },
  alarme: { notes: [[0, 988, 0.12], [0.18, 988, 0.12], [0.36, 988, 0.12], [0.54, 988, 0.12]], period: 1.2 },
  cloche: { notes: [[0, 1318, 1.6], [0.02, 659, 1.8]], period: 3, type: 'triangle' },
};

/**
 * Joue un son, éventuellement plus tard (`delay` en secondes, sur l'horloge audio :
 * elle continue de tourner même quand l'onglet est en arrière-plan).
 * `repeat` : nombre de répétitions (Infinity possible, limité à 2 minutes).
 */
export function play(kind, { repeat = 1, delay = 0 } = {}) {
  const c = context();
  const handle = { stop() {} };
  if (!c || !getSettings().sound) return handle;
  if (c.state !== 'running') { ensureAudible(); }
  const p = PATTERNS[kind] || PATTERNS.bip;
  const out = c.createGain();
  out.connect(c.destination);
  const times = Math.min(repeat, Math.ceil(120 / p.period));
  const t0 = c.currentTime + Math.max(0, delay);
  for (let i = 0; i < times; i++) {
    for (const [off, f, len] of p.notes) beep(c, t0 + i * p.period + off, f, len, 0.25, p.type, out);
  }
  handle.stop = () => {
    try { out.gain.setValueAtTime(0, c.currentTime); out.disconnect(); } catch { /* déjà arrêté */ }
  };
  return handle;
}
