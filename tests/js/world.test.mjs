import { test } from 'node:test';
import assert from 'node:assert/strict';
import { offsetLabel } from '../../site/js/world.js';
import { cityName } from '../../site/js/zones.js';
import { zoneOffsetMinutes } from '../../site/js/time.js';

test('Calcutta a 4 h 30 d’avance sur Paris en décembre', () => {
  const d = new Date('2026-12-06T12:00:00Z');
  assert.equal(offsetLabel(zoneOffsetMinutes('Asia/Kolkata', d) - zoneOffsetMinutes('Europe/Paris', d)), '+4 h 30');
});

test('écart négatif et identique', () => {
  assert.equal(offsetLabel(-360), '−6 h');
  assert.equal(offsetLabel(0), 'même heure');
});

test('noms de villes en français, ancien et nouveau nom IANA', () => {
  assert.equal(cityName('Asia/Calcutta'), 'Calcutta');
  assert.equal(cityName('Asia/Kolkata'), 'Calcutta');
  assert.equal(cityName('America/Argentina/Buenos_Aires'), 'Buenos Aires');
});
