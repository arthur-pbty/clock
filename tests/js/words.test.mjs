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

test("l'heure en mots, en anglais", () => {
  assert.equal(timeInWords(14, 45, 'en'), "It's quarter to three");
  assert.equal(timeInWords(0, 0, 'en'), "It's midnight");
  assert.equal(timeInWords(12, 30, 'en'), "It's half past twelve");
  assert.equal(timeInWords(9, 58, 'en'), "It's ten o'clock");
  assert.equal(timeInWords(1, 5, 'en'), "It's five past one");
  assert.equal(timeInWords(23, 40, 'en'), "It's twenty to midnight");
  assert.equal(timeInWords(16, 15, 'en'), "It's quarter past four");
  assert.equal(timeInWords(11, 25, 'en'), "It's twenty-five past eleven");
  assert.equal(timeInWords(11, 58, 'en'), "It's noon");
});
