import { test } from 'node:test';
import assert from 'node:assert/strict';
import { timeInWords } from '../../site/js/words.js';

test("l'heure en mots", () => {
  assert.equal(timeInWords(14, 45), 'Il est trois heures moins le quart');
  assert.equal(timeInWords(0, 0), 'Il est minuit');
  assert.equal(timeInWords(12, 30), 'Il est midi et demie');
  assert.equal(timeInWords(9, 58), 'Il est dix heures');
  assert.equal(timeInWords(1, 5), 'Il est une heure cinq');
  assert.equal(timeInWords(23, 40), 'Il est minuit moins vingt');
  assert.equal(timeInWords(16, 15), 'Il est quatre heures et quart');
  assert.equal(timeInWords(11, 25), 'Il est onze heures vingt-cinq');
  assert.equal(timeInWords(11, 58), 'Il est midi');
});
