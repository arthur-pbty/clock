// Langue de l'interface : celle de la page (<html lang="en"> sous /en/), français par défaut.
// Les textes restent écrits en français dans le code : t('Démarrer') renvoie l'anglais sur /en/.
// Hors navigateur (tests node), document n'existe pas : français.

export const LANG = typeof document !== 'undefined' && document.documentElement.lang === 'en' ? 'en' : 'fr';
export const LOCALE = LANG === 'en' ? 'en-GB' : 'fr-FR';

const EN = {
  // Boutons communs
  'Démarrer': 'Start', 'Reprendre': 'Resume', 'Pause': 'Pause', 'Remise à zéro': 'Reset', 'Supprimer': 'Delete',
  // Chrono
  'Tour': 'Lap', 'Temps': 'Time', 'Total': 'Total',
  // Minuteur
  'Minuteur': 'Timer', '{d} écoulées': '{d} elapsed', 'Heures': 'Hours', 'Minutes': 'Minutes', 'Secondes': 'Seconds',
  // Réveils
  'Réveil': 'Alarm', "moins d'une minute": 'less than a minute', 'Aucun réveil actif.': 'No active alarm.',
  'Prochain réveil dans {d}.': 'Next alarm in {d}.', 'Une fois': 'Once', 'Activer le réveil de {t}': 'Turn on the {t} alarm',
  'Heure du réveil': 'Alarm time', 'Libellé (facultatif)': 'Label (optional)', 'Libellé': 'Label',
  'Jours (aucun = une seule fois)': 'Days (none = once only)', 'Ajouter': 'Add',
  'Les réveils sonnent seulement si cette page reste ouverte.': 'Alarms only ring while this page stays open.',
  // Pomodoro
  'Travail': 'Focus', 'Pause longue': 'Long break', 'Phase suivante': 'Next phase', 'Durées': 'Durations',
  'Travail (min)': 'Focus (min)', 'Pause (min)': 'Break (min)', 'Pause longue (min)': 'Long break (min)',
  'Pause longue tous les': 'Long break every', 'Cycle {n} · {i} sur {e}': 'Cycle {n} · {i} of {e}',
  // Monde
  'même heure': 'same time', "aujourd'hui": 'today', 'demain': 'tomorrow', 'hier': 'yesterday',
  'Retirer {c}': 'Remove {c}', 'Ajouter une ville ou un fuseau…': 'Add a city or a time zone…',
  'Ajouter une ville': 'Add a city', 'Fuseaux horaires': 'Time zones',
  // Cadrans
  'Jour': 'Day', 'Semaine': 'Week', 'Mois': 'Month', 'Année': 'Year',
  // Thèmes et cadrans (réglages)
  'Portfolio sombre': 'Dark portfolio', 'Encre': 'Ink', 'Nuit': 'Night', 'Océan': 'Ocean', 'Forêt': 'Forest',
  'Coucher de soleil': 'Sunset', 'Lavande': 'Lavender', 'Neige': 'Snow',
  'Numérique': 'Digital', 'À aiguilles': 'Analogue', 'À volets': 'Flip', 'En mots': 'In words', 'Barres': 'Bars', 'Binaire': 'Binary',
  // Titres d'onglet
  "Horloge en ligne plein écran, chrono et minuteur — Clock": 'Online clock, full screen, with stopwatch and timer — Clock', 'Minuteur — Clock': 'Timer — Clock',
  'Réveils — Clock': 'Alarms — Clock', 'Horloges du monde — Clock': 'World clocks — Clock',
  // Barre d'informations et réglages
  '☀ Jour polaire': '☀ Polar day', '☾ Nuit polaire': '☾ Polar night', 'Il est {h} h {m}': 'It is {h}:{m}',
  "La géolocalisation n'est pas disponible ici.": 'Geolocation is not available here.',
  'Recherche de la position…': 'Looking up your position…',
  'Position refusée ou indisponible : le lever et le coucher du soleil restent masqués.': 'Position refused or unavailable: sunrise and sunset stay hidden.',
  'Fuseau choisi : {z}': 'Chosen time zone: {z}', "Fuseau de l'appareil : {z}": 'Device time zone: {z}',
  'Position enregistrée : {lat}°, {lon}° (arrondie, jamais envoyée).': 'Saved position: {lat}°, {lon}° (rounded, never sent).',
  "La position reste dans ce navigateur, arrondie à 10 km, et n'est jamais envoyée.": 'Your position stays in this browser, rounded to 10 km, and is never sent.',
  'Semaine {n}': 'Week {n}', 'Jour {n}': 'Day {n}',
};

/** Texte dans la langue de la page ; {nom} est remplacé par vars.nom. */
export function t(fr, vars) {
  let s = LANG === 'en' ? (EN[fr] ?? fr) : fr;
  if (vars) for (const [k, v] of Object.entries(vars)) s = s.replaceAll(`{${k}}`, String(v));
  return s;
}

/** Les textes anglais, pour le test qui vérifie que chaque t('…') du code a sa traduction. */
export const translations = EN;
