import { test } from 'node:test';
import assert from 'node:assert/strict';
import { timeParts, formatClock, isoWeek, dayOfYear, progress, toBinary, formatDuration,
  elapsed, remaining, nextAlarmTime, zoneOffsetMinutes } from '../../site/js/time.js';

const P = 'Europe/Paris';

test("passage à l'heure d'été (29/03/2026)", () => {
  assert.equal(timeParts(new Date('2026-03-29T00:59:00Z'), P).h, 1);
  assert.equal(timeParts(new Date('2026-03-29T01:00:00Z'), P).h, 3);
});

test("heure répétée au passage à l'heure d'hiver (25/10/2026)", () => {
  assert.equal(timeParts(new Date('2026-10-25T00:30:00Z'), P).h, 2);
  assert.equal(timeParts(new Date('2026-10-25T01:30:00Z'), P).h, 2);
});

test('timeParts donne date et jour de semaine', () => {
  const p = timeParts(new Date('2026-12-06T13:05:09Z'), P);
  assert.deepEqual([p.year, p.month, p.day, p.h, p.m, p.s, p.weekday], [2026, 12, 6, 14, 5, 9, 7]);
});

test('formatClock 12 h et 24 h', () => {
  assert.deepEqual(formatClock({ h: 0, m: 5, s: 9 }, { hour12: true, seconds: true }), { main: '12:05:09', suffix: 'AM' });
  assert.equal(formatClock({ h: 13, m: 5, s: 9 }, { hour12: false, seconds: false }).main, '13:05');
  assert.deepEqual(formatClock({ h: 13, m: 5, s: 9 }, { hour12: true, seconds: false }), { main: '01:05', suffix: 'PM' });
});

test('numéro de semaine ISO et jour de l\'année', () => {
  assert.equal(isoWeek({ year: 2026, month: 12, day: 6 }), 49);
  assert.equal(isoWeek({ year: 2027, month: 1, day: 1 }), 53);
  assert.equal(dayOfYear({ year: 2026, month: 12, day: 6 }), 340);
});

test('progression de la journée', () => {
  const p = progress({ year: 2026, month: 12, day: 6, h: 12, m: 0, s: 0, ms: 0, weekday: 7 });
  assert.equal(p.day, 0.5);
  for (const k of ['week', 'month', 'year']) assert.ok(p[k] > 0 && p[k] < 1, k);
});

test('binaire sur 6 bits', () => {
  assert.equal(toBinary({ h: 13, m: 5, s: 9 }).h, '001101');
  assert.equal(toBinary({ h: 13, m: 5, s: 9 }).s, '001001');
});

test('formatDuration', () => {
  assert.equal(formatDuration(3723000, { tenths: false }), '1:02:03');
  assert.equal(formatDuration(123400, { tenths: true }), '02:03.4');
  assert.equal(formatDuration(0, { tenths: false }), '00:00');
});

test('elapsed et remaining résistent à un onglet en arrière-plan', () => {
  assert.equal(elapsed({ running: true, startedAt: 1000, accumulated: 500 }, 301000), 300500);
  assert.equal(elapsed({ running: false, startedAt: null, accumulated: 4200 }, 999999), 4200);
  assert.equal(remaining({ running: true, startedAt: 0, accumulated: 0, duration: 60000 }, 90000), 0);
  assert.equal(remaining({ running: true, startedAt: 0, accumulated: 10000, duration: 60000 }, 20000), 30000);
});

test('prochain réveil', () => {
  const now = new Date('2026-12-06T08:00:00+01:00'); // dimanche
  assert.equal(nextAlarmTime({ time: '07:00', days: [], enabled: true }, now, P).toISOString(), '2026-12-07T06:00:00.000Z');
  assert.equal(nextAlarmTime({ time: '07:00', days: [1], enabled: true }, now, P).toISOString(), '2026-12-07T06:00:00.000Z');
  assert.equal(nextAlarmTime({ time: '09:30', days: [], enabled: true }, now, P).toISOString(), '2026-12-06T08:30:00.000Z');
  assert.equal(nextAlarmTime({ time: '07:00', days: [3], enabled: true }, now, P).toISOString(), '2026-12-09T06:00:00.000Z');
  assert.equal(nextAlarmTime({ time: '07:00', days: [], enabled: false }, now, P), null);
});

test("prochain réveil à travers le passage à l'heure d'été", () => {
  const now = new Date('2026-03-28T23:00:00+01:00');
  assert.equal(nextAlarmTime({ time: '07:00', days: [], enabled: true }, now, P).toISOString(), '2026-03-29T05:00:00.000Z');
});

test('décalage d\'un fuseau', () => {
  const d = new Date('2026-12-06T12:00:00Z');
  assert.equal(zoneOffsetMinutes('Asia/Kolkata', d), 330);
  assert.equal(zoneOffsetMinutes('Europe/Paris', d), 60);
  assert.equal(zoneOffsetMinutes('America/St_Johns', d), -210);
});
