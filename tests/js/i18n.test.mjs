import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { translations } from '../../site/js/i18n.js';

// Chaînes littérales du premier argument de chaque appel t(…) (y compris les ternaires et objets t({ … }[k])).
function keys(source) {
  const found = [];
  for (const m of source.matchAll(/\bt\(/g)) {
    let depth = 0, i = m.index + 2, arg = '';
    for (; i < source.length; i++) {
      const c = source[i];
      if (c === "'" || c === '"' || c === '`') { const end = source.indexOf(c, i + 1); arg += source.slice(i, end + 1); i = end; continue; }
      if (c === '(' || c === '{' || c === '[') depth++;
      if (c === ')' || c === '}' || c === ']') { if (depth === 0) break; depth--; }
      if (c === ',' && depth === 0) break;
      arg += c;
    }
    // Dans un objet { clé: 'valeur' }, seules les valeurs sont des textes ; une comparaison (=== 'x') n'en est pas un.
    for (let j = 0; j < arg.length; j++) {
      const q = arg[j];
      if (q !== "'" && q !== '"') continue;
      const end = arg.indexOf(q, j + 1);
      const before = arg.slice(0, j).trimEnd();
      const after = arg.slice(end + 1).trimStart();
      if (!/[=!]==$/.test(before) && !after.startsWith(':')) found.push(arg.slice(j + 1, end));
      j = end;
    }
  }
  return found;
}

test('chaque texte traduit avec t() a sa version anglaise', () => {
  const dir = new URL('../../site/js/', import.meta.url);
  const missing = [];
  for (const file of readdirSync(dir).filter((f) => f.endsWith('.js') && f !== 'i18n.js')) {
    for (const k of keys(readFileSync(new URL(file, dir), 'utf8'))) {
      if (!(k in translations)) missing.push(`${file} : ${k}`);
    }
  }
  assert.deepEqual(missing, []);
});
