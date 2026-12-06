// Calculs purs sur le temps : aucun accès au DOM, tout est testable.

const formatters = new Map();
function formatter(timeZone) {
  const key = timeZone || '';
  if (!formatters.has(key)) {
    formatters.set(key, new Intl.DateTimeFormat('en-US', {
      timeZone: timeZone || undefined, hourCycle: 'h23', year: 'numeric', month: 'numeric',
      day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric', weekday: 'short',
    }));
  }
  return formatters.get(key);
}

const WEEKDAYS = { Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6, Sun: 7 };

/** Heure murale dans un fuseau (null = fuseau de l'appareil). weekday : 1 = lundi … 7 = dimanche. */
export function timeParts(date, timeZone = null) {
  const out = { ms: date.getMilliseconds() };
  for (const { type, value } of formatter(timeZone).formatToParts(date)) {
    if (type === 'year') out.year = +value;
    else if (type === 'month') out.month = +value;
    else if (type === 'day') out.day = +value;
    else if (type === 'hour') out.h = +value % 24;
    else if (type === 'minute') out.m = +value;
    else if (type === 'second') out.s = +value;
    else if (type === 'weekday') out.weekday = WEEKDAYS[value];
  }
  return out;
}

const pad = (n, w = 2) => String(n).padStart(w, '0');

export function formatClock(parts, { hour12 = false, seconds = true } = {}) {
  let h = parts.h;
  let suffix = '';
  if (hour12) {
    suffix = h < 12 ? 'AM' : 'PM';
    h = h % 12 || 12;
  }
  const main = `${pad(h)}:${pad(parts.m)}` + (seconds ? `:${pad(parts.s)}` : '');
  return { main, suffix };
}

const utcDay = (y, m, d) => Date.UTC(y, m - 1, d);
const isLeap = (y) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
const daysInMonth = (y, m) => new Date(Date.UTC(y, m, 0)).getUTCDate();

export function dayOfYear({ year, month, day }) {
  return Math.round((utcDay(year, month, day) - utcDay(year, 1, 1)) / 86400000) + 1;
}

export function isoWeek({ year, month, day }) {
  const d = new Date(utcDay(year, month, day));
  const wd = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - wd);
  const start = Date.UTC(d.getUTCFullYear(), 0, 1);
  return Math.ceil(((d - start) / 86400000 + 1) / 7);
}

export function progress(parts) {
  const secs = parts.h * 3600 + parts.m * 60 + parts.s + (parts.ms || 0) / 1000;
  const weekday = parts.weekday || ((new Date(utcDay(parts.year, parts.month, parts.day)).getUTCDay()) || 7);
  return {
    day: secs / 86400,
    week: ((weekday - 1) * 86400 + secs) / (7 * 86400),
    month: ((parts.day - 1) * 86400 + secs) / (daysInMonth(parts.year, parts.month) * 86400),
    year: ((dayOfYear(parts) - 1) * 86400 + secs) / ((isLeap(parts.year) ? 366 : 365) * 86400),
  };
}

export function toBinary({ h, m, s }) {
  const bits = (n) => n.toString(2).padStart(6, '0');
  return { h: bits(h), m: bits(m), s: bits(s) };
}

export function formatDuration(ms, { tenths = false } = {}) {
  const total = Math.max(0, Math.floor(ms / 100));
  const t = total % 10;
  const secs = Math.floor(total / 10);
  const h = Math.floor(secs / 3600);
  const m = Math.floor((secs % 3600) / 60);
  const s = secs % 60;
  const base = h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`;
  return tenths ? `${base}.${t}` : base;
}

/** Durée écoulée d'un chrono/minuteur : toujours recalculée depuis l'horodatage de départ. */
export function elapsed(state, now) {
  return state.accumulated + (state.running && state.startedAt !== null ? now - state.startedAt : 0);
}

export function remaining(state, now) {
  return Math.max(0, (state.duration || 0) - elapsed(state, now));
}

/** Décalage du fuseau par rapport à UTC, en minutes, à cet instant. */
export function zoneOffsetMinutes(timeZone, date) {
  const p = timeParts(date, timeZone);
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.h, p.m, p.s);
  return Math.round((asUtc - Math.floor(date.getTime() / 1000) * 1000) / 60000);
}

/** Instant UTC d'une heure murale donnée dans un fuseau. */
function wallToDate(y, m, d, h, min, timeZone) {
  const guess = Date.UTC(y, m - 1, d, h, min);
  let t = guess - zoneOffsetMinutes(timeZone, new Date(guess)) * 60000;
  t = guess - zoneOffsetMinutes(timeZone, new Date(t)) * 60000;
  return new Date(t);
}

/**
 * Prochain déclenchement d'un réveil strictement après `now`.
 * alarm.days : 1 = lundi … 7 = dimanche ; vide = n'importe quel jour (réveil unique).
 */
export function nextAlarmTime(alarm, now, timeZone = null) {
  if (!alarm || !alarm.enabled) return null;
  const [H, M] = alarm.time.split(':').map(Number);
  const today = timeParts(now, timeZone);
  for (let k = 0; k <= 7; k++) {
    const day = new Date(Date.UTC(today.year, today.month - 1, today.day + k));
    const weekday = day.getUTCDay() || 7;
    if (alarm.days && alarm.days.length && !alarm.days.includes(weekday)) continue;
    const at = wallToDate(day.getUTCFullYear(), day.getUTCMonth() + 1, day.getUTCDate(), H, M, timeZone);
    if (at > now) return at;
  }
  return null;
}
