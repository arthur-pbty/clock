// Réglages de l'appli : une seule clé localStorage, valeurs par défaut sûres.

export const STORAGE_KEY = 'clock:v1';

export const THEMES = [
  { id: 'portfolio', name: 'Portfolio' },
  { id: 'portfolio-sombre', name: 'Portfolio sombre' },
  { id: 'encre', name: 'Encre' },
  { id: 'terminal', name: 'Terminal' },
  { id: 'nuit', name: 'Nuit' },
  { id: 'ocean', name: 'Océan' },
  { id: 'foret', name: 'Forêt' },
  { id: 'coucher-de-soleil', name: 'Coucher de soleil' },
  { id: 'lavande', name: 'Lavande' },
  { id: 'cyberpunk', name: 'Cyberpunk' },
  { id: 'neige', name: 'Neige' },
];

export const FACES = ['numerique', 'aiguilles', 'volets', 'mots', 'barres', 'binaire'];

export const FACE_NAMES = {
  numerique: 'Numérique', aiguilles: 'À aiguilles', volets: 'À volets',
  mots: 'En mots', barres: 'Barres', binaire: 'Binaire',
};

export const DEFAULTS = Object.freeze({
  theme: 'portfolio',
  face: 'numerique',
  hour12: false,
  seconds: true,
  timeZone: null,
  size: 1,
  sound: true,
  location: null,
  alarms: [],
  world: ['Europe/Paris', 'America/New_York', 'Asia/Tokyo'],
  timer: { presets: [60, 300, 600, 1500] },
  pomodoro: { work: 25, short: 5, long: 15, every: 4 },
});

const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const isZone = (v) => {
  if (typeof v !== 'string') return false;
  try { new Intl.DateTimeFormat('fr-FR', { timeZone: v }); return true; } catch { return false; }
};
const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
const posInt = (v, lo, hi) => (Number.isInteger(v) && v >= lo && v <= hi ? v : null);

function cleanAlarm(a) {
  if (!isObj(a) || typeof a.id !== 'string' || typeof a.time !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d$/.test(a.time)) return null;
  const days = Array.isArray(a.days) ? [...new Set(a.days.filter((d) => Number.isInteger(d) && d >= 1 && d <= 7))].sort() : [];
  return { id: a.id, time: a.time, label: typeof a.label === 'string' ? a.label.slice(0, 60) : '', days, enabled: a.enabled !== false };
}

/** Fusionne une valeur brute avec DEFAULTS ; tout champ inconnu ou invalide est ignoré. */
export function sanitize(raw) {
  const s = structuredClone(DEFAULTS);
  if (!isObj(raw)) return s;
  if (THEMES.some((t) => t.id === raw.theme)) s.theme = raw.theme;
  if (FACES.includes(raw.face)) s.face = raw.face;
  if (typeof raw.hour12 === 'boolean') s.hour12 = raw.hour12;
  if (typeof raw.seconds === 'boolean') s.seconds = raw.seconds;
  if (raw.timeZone === null || isZone(raw.timeZone)) s.timeZone = raw.timeZone ?? null;
  if (typeof raw.size === 'number' && Number.isFinite(raw.size)) s.size = clamp(raw.size, 0.6, 1.6);
  if (typeof raw.sound === 'boolean') s.sound = raw.sound;
  if (isObj(raw.location) && Number.isFinite(raw.location.lat) && Number.isFinite(raw.location.lon)
      && Math.abs(raw.location.lat) <= 90 && Math.abs(raw.location.lon) <= 180) {
    s.location = { lat: raw.location.lat, lon: raw.location.lon };
  }
  if (Array.isArray(raw.alarms)) s.alarms = raw.alarms.map(cleanAlarm).filter(Boolean).slice(0, 20);
  if (Array.isArray(raw.world)) s.world = [...new Set(raw.world.filter(isZone))].slice(0, 24);
  if (isObj(raw.timer) && Array.isArray(raw.timer.presets)) {
    const p = raw.timer.presets.filter((v) => posInt(v, 1, 359999) !== null).slice(0, 8);
    if (p.length) s.timer.presets = p;
  }
  if (isObj(raw.pomodoro)) {
    for (const [k, lo, hi] of [['work', 1, 180], ['short', 1, 60], ['long', 1, 120], ['every', 1, 12]]) {
      const v = posInt(raw.pomodoro[k], lo, hi);
      if (v !== null) s.pomodoro[k] = v;
    }
  }
  return s;
}

export function loadSettings(storage = globalThis.localStorage) {
  try {
    const text = storage?.getItem(STORAGE_KEY);
    return sanitize(text ? JSON.parse(text) : null);
  } catch {
    return sanitize(null);
  }
}

export function saveSettings(settings, storage = globalThis.localStorage) {
  try { storage?.setItem(STORAGE_KEY, JSON.stringify(settings)); } catch { /* stockage plein ou interdit */ }
}

let current = null;

export function getSettings() {
  if (!current) current = loadSettings();
  return current;
}

/** Applique un changement, l'enregistre et prévient le reste de l'appli. */
export function update(patch) {
  current = sanitize({ ...getSettings(), ...patch });
  saveSettings(current);
  globalThis.document?.dispatchEvent(new CustomEvent('settings', { detail: current }));
  return current;
}
