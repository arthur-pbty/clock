import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nextPhase } from '../../site/js/pomodoro-core.js';

const cfg = { work: 25, short: 5, long: 15, every: 4 };

test('après le travail : pause courte', () => {
  assert.deepEqual(nextPhase('travail', 1, cfg), { phase: 'pause', cycle: 1, minutes: 5 });
});

test('tous les 4 cycles : pause longue', () => {
  assert.deepEqual(nextPhase('travail', 4, cfg), { phase: 'pause-longue', cycle: 4, minutes: 15 });
});

test('après une pause : cycle suivant', () => {
  assert.deepEqual(nextPhase('pause-longue', 4, cfg), { phase: 'travail', cycle: 5, minutes: 25 });
  assert.deepEqual(nextPhase('pause', 2, cfg), { phase: 'travail', cycle: 3, minutes: 25 });
});
