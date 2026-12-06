import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadSettings, saveSettings, DEFAULTS, THEMES, FACES } from '../../site/js/settings.js';

function fakeStorage(initial) {
  const data = new Map(initial === undefined ? [] : [['clock:v1', initial]]);
  return { getItem: (k) => (data.has(k) ? data.get(k) : null), setItem: (k, v) => data.set(k, String(v)) };
}

test('stockage vide : valeurs par défaut', () => {
  assert.deepEqual(loadSettings(fakeStorage()), DEFAULTS);
});

test('JSON invalide : valeurs par défaut, sans exception', () => {
  assert.deepEqual(loadSettings(fakeStorage('{pas du json')), DEFAULTS);
});

test('valeurs inconnues ou de mauvais type ignorées', () => {
  const s = loadSettings(fakeStorage('{"theme":"inconnu","hour12":"oui","extra":1}'));
  assert.equal(s.theme, 'portfolio');
  assert.equal(s.hour12, false);
  assert.equal('extra' in s, false);
});

test('taille bornée entre 0.6 et 1.6', () => {
  const s = loadSettings(fakeStorage('{"theme":"terminal","size":9}'));
  assert.equal(s.theme, 'terminal');
  assert.equal(s.size, 1.6);
});

test('aller-retour save puis load', () => {
  const storage = fakeStorage();
  const custom = { ...DEFAULTS, theme: 'nuit', face: 'binaire', hour12: true, world: ['Asia/Tokyo'],
    alarms: [{ id: 'a1', time: '07:00', label: 'Lever', days: [1, 2], enabled: true }] };
  saveSettings(custom, storage);
  assert.deepEqual(loadSettings(storage), custom);
});

test('listes des thèmes et des horloges', () => {
  assert.deepEqual(THEMES.map((t) => t.id), ['portfolio', 'portfolio-sombre', 'encre', 'terminal', 'nuit', 'ocean', 'foret', 'coucher-de-soleil', 'lavande', 'cyberpunk', 'neige']);
  assert.deepEqual(FACES, ['numerique', 'aiguilles', 'volets', 'mots', 'barres', 'binaire']);
});
