# Clock

L'heure, en grand : une horloge plein écran et les outils du temps, au style du portfolio d'Arthur Puechberty.
En ligne sur <https://clock.arthurp.fr>.

- **Horloge** : 6 cadrans (numérique, aiguilles, volets, en mots, barres, binaire), 11 thèmes, date, semaine, lever et coucher du soleil.
- **Chrono** avec tours (meilleur et pire tour en couleur).
- **Minuteur** avec préréglages ; la sonnerie est planifiée à l'avance et sonne même onglet en arrière-plan.
- **Réveils** (une fois ou certains jours, rappel 9 min) — seulement si la page reste ouverte.
- **Pomodoro** avec cycles, pauses longues et cloche entre les phases.
- **Horloges du monde** : villes réordonnables, écart avec l'heure locale, jour/nuit.
- Plein écran, écran maintenu allumé, masquage de l'interface après 3 s, raccourcis clavier (`?`), appli installable qui marche hors connexion.

Aucun cookie, aucun suivi, aucune ressource tierce : réglages dans le navigateur, polices servies par le site.

## Langues

Le français est à la racine, l'anglais sous `/en/` (`/en/legal-notice`, `/en/privacy`), avec un manifeste d'application anglais. Les textes de l'interface passent par `site/js/i18n.js` (`t("français")` renvoie la traduction anglaise quand la page est en anglais ; un test vérifie qu'aucune n'en manque) ; l'heure en mots, les noms de villes et les formats de date suivent la langue. Chaque page indique ses deux versions (`hreflang`), le serveur envoie `Content-Language`, et un bouton FR/EN et un bandeau proposent l'autre langue sans redirection (`lang-hint-dismissed` dans le stockage local).

## Fonctionnement

- `site/` : les sources (HTML, CSS, modules JavaScript natifs, sans framework) ; `site/en/` pour l'anglais.
- `scripts/build_site.py` : minifie, versionne les fichiers (`/assets/…-<hash>`), dessine les icônes et l'image d'aperçu, précompresse en gzip et brotli dans `dist/`.
- `src/main.rs` : serveur Axum qui embarque `dist/` dans le binaire et ajoute les en-têtes de sécurité (CSP stricte, etc.).

## Développer

```bash
python3 -m venv .venv && .venv/bin/pip install -r requirements-build.txt
.venv/bin/python scripts/build_site.py && cargo run   # http://127.0.0.1:8080
```

## Tests

```bash
node --test tests/js/   # logique de temps, réglages, pomodoro, fuseaux, traductions
cargo test              # serveur : en-têtes, cache, pages d'erreur, langues
```

## Déployer

```bash
docker compose up -d --build   # port 8084, conteneur en lecture seule
```
