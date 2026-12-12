import { LANG } from './i18n.js';
// Liste de fuseaux horaires filtrable (réglages et horloges du monde).

function normalize(text) {
  return text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/_/g, ' ');
}

// Noms français des villes courantes, et anciens/nouveaux noms IANA (les navigateurs n'utilisent pas tous les mêmes).
const NAMES = {
  'Europe/Paris': 'Paris', 'Europe/London': 'Londres', 'Europe/Berlin': 'Berlin', 'Europe/Madrid': 'Madrid',
  'Europe/Rome': 'Rome', 'Europe/Brussels': 'Bruxelles', 'Europe/Zurich': 'Zurich', 'Europe/Lisbon': 'Lisbonne',
  'Europe/Moscow': 'Moscou', 'Europe/Athens': 'Athènes', 'Europe/Kiev': 'Kyiv', 'Europe/Kyiv': 'Kyiv', 'Europe/Vienna': 'Vienne',
  'Europe/Warsaw': 'Varsovie', 'Europe/Copenhagen': 'Copenhague', 'Europe/Stockholm': 'Stockholm',
  'America/New_York': 'New York', 'America/Los_Angeles': 'Los Angeles', 'America/Chicago': 'Chicago',
  'America/Montreal': 'Montréal', 'America/Toronto': 'Toronto', 'America/Sao_Paulo': 'São Paulo',
  'America/Mexico_City': 'Mexico', 'America/Martinique': 'Martinique', 'America/Guadeloupe': 'Guadeloupe',
  'America/Cayenne': 'Cayenne', 'Asia/Tokyo': 'Tokyo', 'Asia/Shanghai': 'Shanghai', 'Asia/Singapore': 'Singapour',
  'Asia/Dubai': 'Dubaï', 'Asia/Kolkata': 'Calcutta', 'Asia/Calcutta': 'Calcutta', 'Asia/Seoul': 'Séoul',
  'Asia/Hong_Kong': 'Hong Kong', 'Asia/Saigon': 'Hô Chi Minh-Ville', 'Asia/Ho_Chi_Minh': 'Hô Chi Minh-Ville',
  'Asia/Katmandu': 'Katmandou', 'Asia/Kathmandu': 'Katmandou', 'Asia/Jerusalem': 'Jérusalem',
  'Australia/Sydney': 'Sydney', 'Pacific/Auckland': 'Auckland', 'Africa/Cairo': 'Le Caire', 'Africa/Casablanca': 'Casablanca',
  'Indian/Reunion': 'La Réunion', 'Indian/Mayotte': 'Mayotte', 'Pacific/Tahiti': 'Tahiti', 'Pacific/Noumea': 'Nouméa',
  UTC: 'UTC',
};
const ALIASES = { 'Asia/Calcutta': 'Kolkata Inde', 'Asia/Kolkata': 'Inde', 'Europe/Kiev': 'Kyiv Ukraine', 'Asia/Saigon': 'Ho Chi Minh Vietnam', 'Asia/Katmandu': 'Kathmandu Nepal' };

// Noms anglais quand ils diffèrent du français (page /en/)
const NAMES_EN = {
  'Europe/London': 'London', 'Europe/Brussels': 'Brussels', 'Europe/Lisbon': 'Lisbon', 'Europe/Moscow': 'Moscow',
  'Europe/Athens': 'Athens', 'Europe/Vienna': 'Vienna', 'Europe/Warsaw': 'Warsaw', 'Europe/Copenhagen': 'Copenhagen',
  'America/Montreal': 'Montreal', 'America/Mexico_City': 'Mexico City', 'Asia/Singapore': 'Singapore', 'Asia/Dubai': 'Dubai',
  'Asia/Kolkata': 'Kolkata', 'Asia/Calcutta': 'Kolkata', 'Asia/Seoul': 'Seoul', 'Asia/Saigon': 'Ho Chi Minh City',
  'Asia/Ho_Chi_Minh': 'Ho Chi Minh City', 'Asia/Katmandu': 'Kathmandu', 'Asia/Kathmandu': 'Kathmandu',
  'Asia/Jerusalem': 'Jerusalem', 'Africa/Cairo': 'Cairo', 'Indian/Reunion': 'Réunion', 'Pacific/Noumea': 'Nouméa',
};
export const cityName = (tz) => (LANG === 'en' && NAMES_EN[tz]) || NAMES[tz] || tz.split('/').pop().replace(/_/g, ' ');
const haystack = (z) => normalize(`${z} ${NAMES[z] || ''} ${NAMES_EN[z] || ''} ${ALIASES[z] || ''}`);

let allZones = null;
function zones() {
  if (!allZones) {
    try { allZones = Intl.supportedValuesOf('timeZone'); } catch { allZones = ['UTC', 'Europe/Paris', 'Europe/London', 'America/New_York', 'Asia/Tokyo']; }
    if (!allZones.includes('UTC')) allZones.unshift('UTC');
  }
  return allZones;
}

/** Liste de fuseaux filtrable. */
export function zonePicker(input, list, onPick) {
  const draw = () => {
    const q = normalize(input.value.trim());
    const matches = zones().filter((z) => !q || haystack(z).includes(q)).slice(0, 60);
    list.replaceChildren(...matches.map((z) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.setAttribute('role', 'option');
      const name = document.createElement('span');
      name.textContent = cityName(z);
      const small = document.createElement('small');
      small.textContent = z;
      b.append(name, small);
      b.addEventListener('click', () => onPick(z));
      return b;
    }));
  };
  input.addEventListener('input', draw);
  draw();
  return draw;
}

