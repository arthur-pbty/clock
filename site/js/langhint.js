// Bandeau qui propose l'autre langue quand celle du navigateur ne correspond pas à la page.
// Jamais de redirection : on propose seulement. Le refus est gardé dans le stockage local.
const hint = document.querySelector('[data-lang-hint]');
if (hint) {
  const KEY = 'lang-hint-dismissed';
  let dismissed = false;
  try { dismissed = localStorage.getItem(KEY) === '1'; } catch (_) { /* stockage indisponible */ }
  const preferred = ((navigator.languages && navigator.languages[0]) || navigator.language || '').toLowerCase();
  const target = hint.dataset.langHint;
  const wants = target === 'fr' ? preferred.startsWith('fr') : preferred !== '' && !preferred.startsWith('fr');
  if (wants && !dismissed) {
    hint.hidden = false;
    hint.querySelector('button').addEventListener('click', () => {
      hint.hidden = true;
      try { localStorage.setItem(KEY, '1'); } catch (_) { /* stockage indisponible */ }
    });
  }
}
