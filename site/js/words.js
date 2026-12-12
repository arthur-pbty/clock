// L'heure dite en toutes lettres (français ou anglais), arrondie aux 5 minutes les plus proches.
import { LANG } from './i18n.js';

const NUMBERS = ['zéro', 'une', 'deux', 'trois', 'quatre', 'cinq', 'six', 'sept', 'huit', 'neuf', 'dix', 'onze'];

function hourName(h) {
  const h24 = ((h % 24) + 24) % 24;
  if (h24 === 0) return 'minuit';
  if (h24 === 12) return 'midi';
  const h12 = h24 % 12;
  return `${NUMBERS[h12]} heure${h12 > 1 ? 's' : ''}`;
}

const AFTER = { 5: 'cinq', 10: 'dix', 15: 'et quart', 20: 'vingt', 25: 'vingt-cinq', 30: 'et demie' };
const BEFORE = { 35: 'moins vingt-cinq', 40: 'moins vingt', 45: 'moins le quart', 50: 'moins dix', 55: 'moins cinq' };

export function timeInWords(h, m, lang = LANG) {
  if (lang === 'en') return timeInWordsEn(h, m);
  let rounded = Math.round(m / 5) * 5;
  let hour = h;
  if (rounded === 60) { rounded = 0; hour += 1; }
  if (rounded > 30) hour += 1;
  const name = hourName(hour);
  const tail = rounded === 0 ? '' : ' ' + (rounded <= 30 ? AFTER[rounded] : BEFORE[rounded]);
  return `Il est ${name}${tail}`;
}

// En anglais : « It's quarter past three », « It's twenty to four », « It's noon ».
const EN_NUMBERS = ['twelve', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven'];
const EN_MINUTES = { 5: 'five', 10: 'ten', 15: 'quarter', 20: 'twenty', 25: 'twenty-five', 30: 'half' };

function timeInWordsEn(h, m) {
  let rounded = Math.round(m / 5) * 5;
  let hour = h;
  if (rounded === 60) { rounded = 0; hour += 1; }
  if (rounded > 30) hour += 1;
  const h24 = ((hour % 24) + 24) % 24;
  const special = h24 === 0 ? 'midnight' : h24 === 12 ? 'noon' : null;
  const name = EN_NUMBERS[h24 % 12];
  if (rounded === 0) return `It's ${special || `${name} o'clock`}`;
  if (rounded <= 30) return `It's ${EN_MINUTES[rounded]} past ${name}`;
  return `It's ${EN_MINUTES[60 - rounded]} to ${special || name}`;
}
