import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sunTimes } from '../../site/js/sun.js';

const between = (d, a, b) => d >= new Date(a) && d <= new Date(b);

test('lever et coucher à Bordeaux le 6 décembre', () => {
  const r = sunTimes(new Date('2026-12-06T12:00:00Z'), 44.84, -0.58);
  assert.ok(between(r.rise, '2026-12-06T07:20:00Z', '2026-12-06T07:40:00Z'), r.rise.toISOString());
  assert.ok(between(r.set, '2026-12-06T16:10:00Z', '2026-12-06T16:30:00Z'), r.set.toISOString());
});

test('jour et nuit polaires au Svalbard', () => {
  assert.deepEqual(sunTimes(new Date('2026-06-21T12:00:00Z'), 78, 15.6), { polar: 'jour' });
  assert.deepEqual(sunTimes(new Date('2026-12-21T12:00:00Z'), 78, 15.6), { polar: 'nuit' });
});
