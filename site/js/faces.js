// Les six types d'horloge. Chacun ne réécrit le DOM que lorsque la valeur change.
import { formatClock, progress, toBinary } from './time.js';
import { timeInWords } from './words.js';
import { t, LANG } from './i18n.js';

const h = (tag, attrs = {}, ...children) => {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'class') el.className = v; else el.setAttribute(k, v);
  }
  for (const c of children) el.append(c);
  return el;
};
const SVG = 'http://www.w3.org/2000/svg';
const s = (tag, attrs = {}) => {
  const el = document.createElementNS(SVG, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  return el;
};
const setText = (el, text) => { if (el.textContent !== text) el.textContent = text; };

function digital(root) {
  const digits = h('span', { class: 'digits' });
  const suffix = h('span', { class: 'suffix' });
  root.append(h('div', { class: 'face face-numerique' }, digits, suffix));
  let last = '';
  return {
    render(parts, st) {
      const { main, suffix: sfx } = formatClock(parts, st);
      if (main !== last) {
        if (main.length !== last.length) {
          digits.replaceChildren(...[...main].map((c) => h('span', { class: c === ':' ? 'colon' : 'd' }, c)));
        } else {
          [...main].forEach((c, i) => setText(digits.children[i], c));
        }
        last = main;
      }
      setText(suffix, sfx);
    },
  };
}

function analog(root) {
  const svg = s('svg', { viewBox: '0 0 200 200', class: 'face face-aiguilles', 'aria-hidden': 'true' });
  svg.append(s('circle', { cx: 100, cy: 100, r: 96, class: 'dial' }));
  for (let i = 0; i < 60; i++) {
    const big = i % 5 === 0;
    svg.append(s('line', { x1: 100, y1: big ? 10 : 8, x2: 100, y2: big ? 22 : 14, class: big ? 'tick big' : 'tick', transform: `rotate(${i * 6} 100 100)` }));
  }
  for (const [n, x, y] of [['12', 100, 42], ['3', 160, 105], ['6', 100, 166], ['9', 40, 105]]) {
    const t = s('text', { x, y, class: 'num', 'text-anchor': 'middle', 'dominant-baseline': 'middle' });
    t.textContent = n; svg.append(t);
  }
  const hour = s('line', { x1: 100, y1: 112, x2: 100, y2: 52, class: 'hand hour' });
  const min = s('line', { x1: 100, y1: 116, x2: 100, y2: 26, class: 'hand minute' });
  const sec = s('line', { x1: 100, y1: 124, x2: 100, y2: 18, class: 'hand second' });
  svg.append(hour, min, sec, s('circle', { cx: 100, cy: 100, r: 3.5, class: 'pin' }));
  root.append(svg);
  return {
    render(p, st) {
      const secs = p.s;
      hour.setAttribute('transform', `rotate(${(p.h % 12) * 30 + p.m * 0.5 + secs / 120} 100 100)`);
      min.setAttribute('transform', `rotate(${p.m * 6 + secs * 0.1} 100 100)`);
      sec.setAttribute('transform', `rotate(${secs * 6} 100 100)`);
      sec.style.display = st.seconds ? '' : 'none';
    },
  };
}

function flip(root) {
  const row = h('div', { class: 'face face-volets' });
  const suffix = h('span', { class: 'suffix' });
  root.append(row, suffix);
  let cards = [];
  let last = '';
  const card = (c) => {
    const el = h('span', { class: 'card' },
      h('span', { class: 'half top' }, h('span', {}, c)),
      h('span', { class: 'half bottom' }, h('span', {}, c)));
    el.dataset.value = c;
    return el;
  };
  const sep = () => h('span', { class: 'sep' }, ':');
  return {
    render(p, st) {
      const { main, suffix: sfx } = formatClock(p, st);
      setText(suffix, sfx);
      if (main === last) return;
      const chars = main.replace(/:/g, '');
      if (main.length !== last.length) {
        cards = [...chars].map((c, i) => { const el = card(c); if (i >= 4) el.classList.add('sec'); return el; });
        const nodes = [];
        cards.forEach((c, i) => { if (i && i % 2 === 0) nodes.push(sep()); nodes.push(c); });
        row.replaceChildren(...nodes);
      } else {
        [...chars].forEach((c, i) => {
          const el = cards[i];
          if (el.dataset.value === c) return;
          const old = el.dataset.value;
          el.dataset.value = c;
          el.querySelector('.top span').textContent = c;
          const flapTop = h('span', { class: 'flap flap-top' }, h('span', {}, old));
          const flapBottom = h('span', { class: 'flap flap-bottom' }, h('span', {}, c));
          el.append(flapTop, flapBottom);
          flapBottom.addEventListener('animationend', () => {
            el.querySelector('.bottom span').textContent = c;
            flapTop.remove(); flapBottom.remove();
          }, { once: true });
          if (matchMedia('(prefers-reduced-motion: reduce)').matches) flapBottom.dispatchEvent(new Event('animationend'));
        });
      }
      last = main;
    },
  };
}

function words(root) {
  const lead = h('span', { class: 'lead' });
  const word = h('em', { class: 'serif' });
  const exact = h('span', { class: 'exact kicker' });
  root.append(h('div', { class: 'face face-mots' }, h('p', {}, lead, word), exact));
  return {
    render(p, st) {
      const sentence = timeInWords(p.h, p.m);
      const prefix = LANG === 'en' ? "It's " : 'Il est ';
      setText(lead, prefix);
      setText(word, sentence.slice(prefix.length));
      setText(exact, formatClock(p, { ...st, seconds: false }).main + (st.hour12 ? ' ' + formatClock(p, st).suffix : ''));
    },
  };
}

function bars(root) {
  const rows = ['day', 'week', 'month', 'year'].map((k) => {
    const fill = h('span', { class: 'fill' });
    const pct = h('span', { class: 'pct' });
    const label = t({ day: 'Jour', week: 'Semaine', month: 'Mois', year: 'Année' }[k]);
    return { k, fill, pct, el: h('div', { class: 'bar-row' }, h('span', { class: 'label kicker' }, label), h('span', { class: 'track' }, fill), pct) };
  });
  const time = h('div', { class: 'bars-time' });
  root.append(h('div', { class: 'face face-barres' }, time, ...rows.map((r) => r.el)));
  return {
    render(p, st) {
      setText(time, formatClock(p, st).main + (st.hour12 ? ' ' + formatClock(p, st).suffix : ''));
      const pr = progress(p);
      for (const r of rows) {
        const v = pr[r.k];
        r.fill.style.transform = `scaleX(${v})`;
        setText(r.pct, `${(v * 100).toFixed(r.k === 'day' ? 2 : 1).replace('.', ',')}\u00a0%`);
      }
    },
  };
}

function binary(root) {
  const cols = ['h', 'm', 's'].map((k) => {
    const dots = Array.from({ length: 6 }, (_, i) => h('span', { class: 'dot', title: String(2 ** (5 - i)) }));
    const value = h('span', { class: 'value' });
    const el = h('div', { class: `bin-col bin-${k}` }, h('span', { class: 'label kicker' }, t({ h: 'Heures', m: 'Minutes', s: 'Secondes' }[k])), h('div', { class: 'dots' }, ...dots), value);
    return { k, dots, value, el };
  });
  root.append(h('div', { class: 'face face-binaire' }, ...cols.map((c) => c.el)));
  return {
    render(p, st) {
      const b = toBinary(p);
      for (const c of cols) {
        c.el.style.display = c.k === 's' && !st.seconds ? 'none' : '';
        [...b[c.k]].forEach((bit, i) => c.dots[i].classList.toggle('on', bit === '1'));
        setText(c.value, String(p[c.k]).padStart(2, '0'));
      }
    },
  };
}

const FACTORIES = { numerique: digital, aiguilles: analog, volets: flip, mots: words, barres: bars, binaire: binary };

export function mountFace(el, face) {
  el.replaceChildren();
  const make = FACTORIES[face] || digital;
  const comp = make(el);
  return { render: comp.render, destroy: () => el.replaceChildren() };
}
