# clock.arthurp.fr en Rust — plan de travail

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**But :** remplacer l'appli Next.js de `clock.arthurp.fr` par un site servi par un binaire Rust : une horloge plein écran au style du portfolio, avec 6 types d'horloge, 5 outils et une dizaine de thèmes.

**Architecture :** copie du modèle `~/Documents/projects/hub`. Un script Python construit `dist/` (minification, assets versionnés, précompression), et Axum l'embarque avec `include_dir`. Toute la logique tourne dans le navigateur, en modules ES natifs sans framework. Les fonctions de calcul pures sont séparées de l'affichage pour être testées avec `node --test`.

**Technologies :** Rust 2021 (axum 0.8, tokio, include_dir, blake3, mime_guess), Python 3.13 (Pillow, brotli, beautifulsoup4) pour le build, JavaScript ES2022 (modules natifs), tests `cargo test` et `node --test` (Node ≥ 20).

**Document de conception :** `docs/superpowers/specs/2026-12-06-clock-rust-design.md`

## Contraintes globales

- Pas de Matomo, ni aucun suivi ou service tiers à l'exécution. Aucune requête hors de `clock.arthurp.fr`.
- Pas de framework JS, pas de WebAssembly, pas de bundler. Les dépendances Rust sont celles de `hub`, rien de plus.
- Tout est stocké en `localStorage` sous une seule clé `clock:v1`, sans cookie.
- Le temps se calcule toujours à partir d'horodatages de référence (`Date.now()` pour l'heure, `performance.now()` pour les durées), jamais en comptant des ticks.
- Les contrôles disparaissent après **3 s** sans mouvement ; le curseur aussi.
- Polices auto-hébergées (`woff2`, OFL) : Space Grotesk 500/700, DM Sans 400/500/700, DM Mono 400/500, sous-ensemble latin.
- Palette « Portfolio » : papier `#f9f6ee`, encre `#1e252b`, bleu `#2447d8`, bleu foncé `#1a2d8b`, corail `#f28f70`, menthe `#dcebe2`, jaune `#e7ec7b`, brume `#dfe7f7`, fond `#e5e5e1`.
- CSP exacte : `default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'; worker-src 'self'; manifest-src 'self'; object-src 'none'; frame-ancestors 'none'; base-uri 'self'; form-action 'none'`.
- `Permissions-Policy` : `camera=(), microphone=(), geolocation=(self), screen-wake-lock=(self), fullscreen=(self)`.
- Conteneur `arthur-clock`, image `arthur-clock:local`, publié sur le port **8084** du LXC 200.
- Interface et textes en français. Commits sans co-auteur, e-mail `arthur.puechberty@outlook.com`.
- Pomodoro par défaut : 25 / 5 / 15 min, pause longue tous les 4 cycles.

## Points de vigilance (non couverts ailleurs, testés dans la tâche indiquée)

1. **Onglet en arrière-plan** : après 5 minutes cachées, le chrono et le minuteur affichent le bon temps et le minuteur a sonné à l'heure. → tâche 5, tests `elapsed` et `remaining` avec des horodatages éloignés.
2. **Changement d'heure** (dernier dimanche d'octobre et de mars) : l'horloge locale, les réveils et le n° de semaine restent justes. → tâche 3, tests `timeParts` et `nextAlarmTime` autour du 29/03/2026 et du 25/10/2026, fuseau `Europe/Paris`.
3. **`localStorage` corrompu ou d'une ancienne version** : le site démarre avec les réglages par défaut au lieu de planter. → tâche 2, test `loadSettings` avec du JSON invalide et des champs inconnus.
4. **Son bloqué par le navigateur** (aucun clic avant la sonnerie) : un bandeau « touchez pour activer le son » apparaît au lieu d'un échec silencieux. → tâche 5, `sound.js`, vérification manuelle décrite.
5. **Régions polaires ou position refusée** : pas de lever ou coucher du soleil (nuit ou jour polaire, position refusée), la ligne d'infos l'omet proprement. → tâche 3, test `sunTimes` à 78° N en juin et en décembre.

---

## Structure des fichiers

```
Cargo.toml, Cargo.lock, Dockerfile, compose.yaml, .dockerignore, .gitignore,
requirements-build.txt, site-settings.json, README.md, LICENSE (conservée)
src/main.rs                    serveur Axum (adapté de hub)
scripts/build_site.py          build de dist/ (adapté de hub)
site/index.html                l'appli (une seule page, onglets par ancre)
site/mentions-legales.html, site/confidentialite.html, site/errors/{403,404,405,500,503}.html
site/css/base.css              mise en page, typographie, barre du haut, masquage
site/css/themes.css            un bloc [data-theme="…"] de variables par thème
site/css/faces.css             styles des 6 types d'horloge
site/css/tools.css             styles des 5 outils
site/css/legal.css, site/css/error.css
site/fonts/*.woff2             polices auto-hébergées
site/icons/                    icon-192.png, icon-512.png, maskable-512.png, favicon.ico
site/manifest.webmanifest, site/sw.js
site/js/app.js                 démarrage, onglets, masquage auto, plein écran, raccourcis
site/js/settings.js            réglages (lecture, écriture, valeurs par défaut)
site/js/time.js                calculs purs sur le temps (testés)
site/js/words.js               l'heure en mots, en français (testé)
site/js/sun.js                 lever et coucher du soleil (testé)
site/js/faces.js               rendu des 6 horloges
site/js/sound.js               sons Web Audio, déverrouillage
site/js/wakelock.js            maintien de l'écran allumé
site/js/chrono.js, timer.js, alarm.js, pomodoro.js, world.js   les outils
tests/js/*.test.mjs            tests node --test
```

Suppressions dans le dépôt : tout le code Next.js (`src/app`, `src/components`, `src/lib`, `package*.json`, `next.config.ts`, `tsconfig.json`, `eslint.config.mjs`, `postcss.config.mjs`, `docker-compose.yml`, `.env.example`, `.github/`, `public/`).

---

### Tâche 1 : Branche `nextjs`, squelette Rust et build

**Fichiers :**
- Créer : `Cargo.toml`, `src/main.rs`, `scripts/build_site.py`, `requirements-build.txt`, `site-settings.json`, `Dockerfile`, `compose.yaml`, `.dockerignore`, `.gitignore`, `site/index.html` (provisoire), `site/errors/*.html`, `site/css/error.css`
- Supprimer : les fichiers Next.js listés plus haut
- Test : `src/main.rs` (module `#[cfg(test)]`)

**Interfaces :**
- Produit : le build remplace dans les HTML les marqueurs `__CSS_BASE__`, `__CSS_THEMES__`, `__CSS_FACES__`, `__CSS_TOOLS__`, `__CSS_LEGAL__`, `__CSS_ERROR__` (CSS versionnés `/assets/<nom>.<hash12>.css`) et `__JS_DIR__` (dossier `/assets/js-<hash12>/`, une seule empreinte calculée sur tous les fichiers de `site/js/`, imports relatifs conservés). Il remplace aussi `__BUILD_ID__` (même `hash12`) dans `sw.js`, et `__PRECACHE__` par un tableau JSON des URLs à mettre en cache.
- Produit : `fonts/`, `icons/`, `manifest.webmanifest` et `sw.js` copiés tels quels à la racine de `dist/`.

- [ ] **Étape 1 : garder l'ancien code** — `git branch nextjs main && git push -u origin nextjs` (après accord d'Arthur pour le push, voir tâche 9 ; jusque-là, branche locale seulement).
- [ ] **Étape 2 : copier le squelette de hub** (`Cargo.toml` avec `name = "arthur-clock"`, `src/main.rs`, `scripts/build_site.py`, `Dockerfile`, `compose.yaml`, `.dockerignore`, `requirements-build.txt`) et supprimer les fichiers Next.js.
- [ ] **Étape 3 : écrire les tests Rust qui doivent échouer**, dans `src/main.rs` :

```rust
#[tokio::test] async fn healthz_ok()            // GET /healthz -> 200, corps "ok\n"
#[tokio::test] async fn index_has_csp()          // GET / -> 200, en-tête content-security-policy == CSP (valeur exacte des contraintes)
#[tokio::test] async fn permissions_policy()     // en-tête permissions-policy == "camera=(), microphone=(), geolocation=(self), screen-wake-lock=(self), fullscreen=(self)"
#[tokio::test] async fn sw_not_cached()          // GET /sw.js -> 200, cache-control == "no-cache", content-type commence par "text/javascript"
#[tokio::test] async fn manifest_type()          // GET /manifest.webmanifest -> content-type "application/manifest+json; charset=utf-8"
#[tokio::test] async fn assets_immutable()       // GET d'un fichier sous /assets/ -> "public, max-age=31536000, immutable"
#[tokio::test] async fn fonts_long_cache()       // GET /fonts/<fichier>.woff2 -> "public, max-age=31536000, immutable", content-type "font/woff2"
#[tokio::test] async fn unknown_is_404()         // GET /nope -> 404 avec la page errors/404.html
#[tokio::test] async fn legal_redirects()        // GET /mentions-legales.html -> 308 Location /mentions-legales
```

  Pour les tester sans réseau, extraire `fn app() -> Router` de `main` et appeler `tower::ServiceExt::oneshot` (ajouter `tower` en `[dev-dependencies]` seulement).
- [ ] **Étape 4 : vérifier l'échec** — `python3 scripts/build_site.py && cargo test` → les tests `permissions_policy`, `sw_not_cached`, `fonts_long_cache` et `index_has_csp` échouent.
- [ ] **Étape 5 : adapter** `CSP`, `common_headers` (Permissions-Policy ci-dessus), le cache (`sw.js` et `manifest.webmanifest` en `no-cache` ; `assets/` et `fonts/` en immutable ; le reste comme dans hub), `mime()` (`.woff2` → `font/woff2`), et `build_site.py` (marqueurs ci-dessus, polices, icônes, manifeste et sw copiés, précompression aussi pour `.webmanifest`). Le message de démarrage devient « Clock prêt sur … ». `compose.yaml` : service `clock`, `container_name: arthur-clock`, `image: arthur-clock:local`, `ports: "8084:8080"`, `SITE_URL: https://clock.arthurp.fr`, lecture seule et `cap_drop: ALL` comme hub.
- [ ] **Étape 6 : vérifier** — `cargo test` → tous PASS ; `docker compose build` réussit.
- [ ] **Étape 7 : commit** — `git commit -m "Squelette Rust de clock (modèle hub), suppression de Next.js"`

### Tâche 2 : Réglages, mise en page et thèmes

**Fichiers :**
- Créer : `site/js/settings.js`, `site/css/base.css`, `site/css/themes.css`, `site/fonts/*.woff2`, `tests/js/settings.test.mjs`
- Modifier : `site/index.html` (structure finale de la page)

**Interfaces :**
- Produit (`settings.js`) :
  - `export const THEMES` : tableau `{ id, name }`, dans l'ordre `portfolio`, `portfolio-sombre`, `encre`, `terminal`, `nuit`, `ocean`, `foret`, `coucher-de-soleil`, `lavande`, `cyberpunk`, `neige` ;
  - `export const FACES` : `['numerique', 'aiguilles', 'volets', 'mots', 'barres', 'binaire']` ;
  - `export const DEFAULTS = { theme: 'portfolio', face: 'numerique', hour12: false, seconds: true, timeZone: null, size: 1, sound: true, location: null, alarms: [], world: ['Europe/Paris', 'America/New_York', 'Asia/Tokyo'], timer: { presets: [60, 300, 600, 1500] }, pomodoro: { work: 25, short: 5, long: 15, every: 4 } }` (`timeZone: null` = fuseau du navigateur, `size` entre 0.6 et 1.6) ;
  - `export function loadSettings(storage = localStorage): Settings` : fusionne la clé `clock:v1` avec `DEFAULTS`, ignore les champs inconnus et les valeurs de mauvais type, ne lève jamais d'exception ;
  - `export function saveSettings(settings, storage = localStorage): void` ;
  - `export function update(patch): Settings` : enregistre et émet l'événement `settings` sur `document`.
- Produit (HTML) : `<html data-theme>`, `<body data-face data-tab>`, la barre `#topbar` (onglets `#horloge #chrono #minuteur #reveil #pomodoro #monde`), un panneau `#settings` (`<dialog>`), une zone `#stage` par outil (`section[data-tab-panel="horloge"]`, etc.) et la ligne d'infos `#infobar`.

- [ ] **Étape 1 : tests qui échouent**, dans `tests/js/settings.test.mjs`, avec un faux `storage` (`{getItem, setItem}`) :
  - stockage vide → `DEFAULTS` ;
  - `'{pas du json'` → `DEFAULTS`, sans exception ;
  - `{"theme":"inconnu","hour12":"oui","extra":1}` → `theme === 'portfolio'`, `hour12 === false`, pas de clé `extra` ;
  - `{"theme":"terminal","size":9}` → `theme === 'terminal'`, `size === 1.6` (borné) ;
  - aller-retour `saveSettings` puis `loadSettings` → objet identique.
- [ ] **Étape 2 :** `node --test tests/js/` → FAIL (module absent).
- [ ] **Étape 3 :** implémenter `settings.js`, puis `base.css` et `themes.css`.
  - `base.css` : barre du haut comme hub (`.topbar`, logo « CLOCK » en Space Grotesk avec un point bleu), petite barre bleue de 7 px en haut à droite, chiffres en `clamp()` × `var(--size)`, ligne d'infos en DM Mono capitales espacées, `.is-idle` qui masque la barre, les boutons et le curseur.
  - `themes.css` : variables `--bg --ink --accent --accent-2 --muted --line` pour chaque thème. « Nuit » : `--bg:#000`, texte `#5a0a0a`, sans aucun bleu.
- [ ] **Étape 4 :** `node --test tests/js/` → PASS.
- [ ] **Étape 5 : commit** — `"Réglages, mise en page et thèmes"`

### Tâche 3 : Calculs sur le temps (purs, testés)

**Fichiers :**
- Créer : `site/js/time.js`, `site/js/words.js`, `site/js/sun.js`, `tests/js/time.test.mjs`, `tests/js/words.test.mjs`, `tests/js/sun.test.mjs`

**Interfaces :**
- Produit (`time.js`) :
  - `timeParts(date: Date, timeZone: string|null): { h, m, s, ms, weekday, day, month, year }`, via `Intl.DateTimeFormat(...).formatToParts`, `h` de 0 à 23 ;
  - `formatClock(parts, { hour12, seconds }): { main: string, suffix: ''|'AM'|'PM' }` ;
  - `isoWeek(parts): number`, `dayOfYear(parts): number` ;
  - `progress(parts): { day, week, month, year }`, chacun entre 0 et 1 ;
  - `toBinary(parts): { h: string, m: string, s: string }` (6 bits chacun) ;
  - `formatDuration(ms, { tenths }): string` (`"1:02:03"`, `"02:03.4"`) ;
  - `elapsed(state, now): number` et `remaining(state, now): number`, avec `state = { running: boolean, startedAt: number|null, accumulated: number, duration?: number }` ;
  - `nextAlarmTime(alarm, now: Date, timeZone): Date|null`, avec `alarm = { id, time: 'HH:MM', label, days: number[] /* 1=lundi…7=dimanche, vide = une fois */, enabled }` ;
  - `zoneOffsetMinutes(timeZone, date): number`.
- Produit (`words.js`) : `timeInWords(h, m): string` (arrondi aux 5 minutes les plus proches).
- Produit (`sun.js`) : `sunTimes(date: Date, lat: number, lon: number): { rise: Date, set: Date } | { polar: 'jour'|'nuit' }` (algorithme NOAA simplifié, précision ± 2 min).

- [ ] **Étape 1 : tests qui échouent :**
  - `timeParts(new Date('2026-03-29T00:59:00Z'), 'Europe/Paris').h === 1` et `timeParts(new Date('2026-03-29T01:00:00Z'), 'Europe/Paris').h === 3` (passage à l'heure d'été) ;
  - `timeParts(new Date('2026-10-25T00:30:00Z'), 'Europe/Paris').h === 2` et `timeParts(new Date('2026-10-25T01:30:00Z'), 'Europe/Paris').h === 2` (heure répétée) ;
  - `formatClock({h:0,m:5,s:9}, {hour12:true, seconds:true})` → `{ main: '12:05:09', suffix: 'AM' }` ; `formatClock({h:13,m:5,s:9}, {hour12:false, seconds:false}).main === '13:05'` ;
  - `isoWeek` du 2026-12-06 = 49, du 2027-01-01 = 53 ; `dayOfYear` du 2026-12-06 = 340 ;
  - `progress` à 12:00:00 → `day === 0.5` ;
  - `toBinary({h:13,m:5,s:9}).h === '001101'` ;
  - `formatDuration(3723000, {tenths:false}) === '1:02:03'` ; `formatDuration(123400, {tenths:true}) === '02:03.4'` ;
  - `elapsed({running:true, startedAt:1000, accumulated:500}, 301000) === 300500` (5 min « en arrière-plan ») ; `remaining({running:true, startedAt:0, accumulated:0, duration:60000}, 90000) === 0` (jamais négatif) ;
  - `nextAlarmTime({time:'07:00', days:[], enabled:true}, new Date('2026-12-06T08:00:00+01:00'), 'Europe/Paris')` → le 7 décembre à 07:00 heure de Paris ; avec `days:[1]` → lundi 7 décembre ; à travers le passage à l'heure d'été (réveil 07:00, `now` = samedi 28/03/2026 23:00 heure de Paris) → `2026-03-29T05:00:00Z` ; `enabled:false` → `null` ;
  - `timeInWords(14, 45) === 'Il est trois heures moins le quart'`, `(0, 0) === 'Il est minuit'`, `(12, 30) === 'Il est midi et demie'`, `(9, 58) === 'Il est dix heures'`, `(1, 5) === 'Il est une heure cinq'` ;
  - `sunTimes(new Date('2026-12-06T12:00:00Z'), 44.84, -0.58)` (Bordeaux) : lever entre 07:20Z et 07:40Z, coucher entre 16:10Z et 16:30Z ; à 78° N (Svalbard) → `{ polar: 'jour' }` le 21 juin et `{ polar: 'nuit' }` le 21 décembre.
- [ ] **Étape 2 :** `node --test tests/js/` → FAIL.
- [ ] **Étape 3 :** implémenter les trois modules (seulement `Intl` et des calculs, aucun accès au DOM).
- [ ] **Étape 4 :** `node --test tests/js/` → PASS.
- [ ] **Étape 5 : commit** — `"Calculs sur le temps : heure par fuseau, semaine, progression, binaire, mots, soleil"`

### Tâche 4 : Écran principal et les 6 horloges

**Fichiers :**
- Créer : `site/js/app.js`, `site/js/faces.js`, `site/js/wakelock.js`, `site/css/faces.css`
- Modifier : `site/index.html`

**Interfaces :**
- Consomme : `settings.js` (tâche 2), `time.js`, `words.js`, `sun.js` (tâche 3).
- Produit (`faces.js`) : `export function mountFace(el: HTMLElement, face: string): { render(parts, settings): void, destroy(): void }`. Un composant par type ; `render` n'écrit dans le DOM que ce qui change.
- Produit (`app.js`) :
  - `registerTool(name, { mount(el), onKey?(key) })` pour les outils des tâches 5 à 7 ;
  - une boucle `requestAnimationFrame` unique qui émet l'événement `tick` (`detail: { now: number }`) sur `document`, avec le DOM horloge mis à jour une fois par seconde, recalé sur la seconde ;
  - le masquage auto (`body.is-idle` après 3000 ms sans `pointermove`, `pointerdown` ni `keydown`) ;
  - le plein écran (`document.documentElement.requestFullscreen` ; sur iPhone sans cette API, le bouton ouvre une aide « Partager → Sur l'écran d'accueil ») ;
  - les raccourcis `F`, `Espace`, `T`, `C`, `1`–`6`, `?` (ignorés quand le focus est dans un champ) ;
  - la région `aria-live="polite"` mise à jour une fois par minute.
- Produit (`wakelock.js`) : `isSupported(): boolean`, `enable(): Promise<void>`, `disable(): void`. Réacquiert le verrou sur `visibilitychange` ; le bouton est masqué si l'API n'existe pas.

- [ ] **Étape 1 :** structure HTML finale de l'onglet horloge, puis les 6 horloges :
  - **numérique** : chiffres tabulaires Space Grotesk ;
  - **aiguilles** : SVG avec graduations, aiguille des secondes corail ;
  - **volets** : une carte par chiffre, animation de bascule de 0,6 s, désactivée si `prefers-reduced-motion` ;
  - **mots** : `timeInWords`, avec le mot clé en italique Georgia comme le `.serif` du portfolio ;
  - **barres** : 4 barres libellées JOUR, SEMAINE, MOIS, ANNÉE avec le pourcentage ;
  - **binaire** : 3 rangées de 6 pastilles.
- [ ] **Étape 2 :** ligne d'infos `SEMAINE nn • JOUR nnn • ☀ hh:mm → hh:mm`. La partie soleil n'apparaît que si `settings.location` est défini. Le réglage « Utiliser ma position » appelle `navigator.geolocation.getCurrentPosition` une seule fois et enregistre la position arrondie à 0,1°.
- [ ] **Étape 3 : panneau des réglages** (`<dialog>`) : thème (vignettes de couleur), type d'horloge, 12/24 h, secondes, fuseau (liste `Intl.supportedValuesOf('timeZone')` avec recherche), taille, son, position.
- [ ] **Étape 4 : vérification dans le navigateur** — `python3 scripts/build_site.py && cargo run`, ouvrir `http://127.0.0.1:8080` avec le navigateur intégré, puis vérifier :
  - les 6 horloges dans les thèmes `portfolio`, `nuit` et `terminal` ;
  - le masquage au bout de 3 s ;
  - `F`, `T`, `C` ;
  - une console sans erreur ni violation de CSP.
- [ ] **Étape 5 :** `cargo test && node --test tests/js/` → PASS.
- [ ] **Étape 6 : commit** — `"Écran principal : six horloges, réglages, masquage auto, plein écran, raccourcis"`

### Tâche 5 : Son, chrono et minuteur

**Fichiers :**
- Créer : `site/js/sound.js`, `site/js/chrono.js`, `site/js/timer.js`, `site/css/tools.css`

**Interfaces :**
- Consomme : `registerTool`, l'événement `tick` (tâche 4) ; `elapsed`, `remaining`, `formatDuration` (tâche 3).
- Produit (`sound.js`) :
  - `unlock(): Promise<boolean>`, appelé au premier `pointerdown` ou `keydown` ;
  - `isUnlocked(): boolean` ;
  - `play(kind: 'bip'|'alarme'|'cloche', { repeat }): { stop() }` ;
  - `ensureAudible(): void` : si le son n'est pas déverrouillé, affiche le bandeau `#sound-banner` « Touchez pour activer le son ». Les sons sont générés avec des `OscillatorNode` et des enveloppes, sans aucun fichier.
- État persistant : `chrono` et `timer` sont gardés en mémoire **et** dans `sessionStorage` (`clock:chrono`, `clock:timer`), au format `state` de la tâche 3, pour survivre à un rechargement.

- [ ] **Étape 1 : chrono** — boutons Démarrer, Pause, Reprendre, Tour, Remise à zéro (`Espace` démarre ou met en pause, `L` ajoute un tour). Tableau des tours (n°, temps du tour, total), avec le meilleur tour en menthe et le plus lent en corail.
- [ ] **Étape 2 : minuteur** :
  - saisie hh:mm:ss et préréglages `settings.timer.presets` ;
  - affichage en grand du temps restant et d'une barre de progression ;
  - le titre de l'onglet devient `⏳ 04:59 — Clock` ;
  - à zéro : `play('alarme', {repeat:true})` jusqu'à un clic sur « Arrêter », plus `ensureAudible()`.
- [ ] **Étape 3 : vérification manuelle** :
  - lancer un minuteur d'1 min, passer sur un autre onglet pendant 2 min, revenir : il est à 00:00 et sonne ;
  - lancer le chrono, recharger la page : il continue au bon temps ;
  - minuteur lancé sans aucun clic préalable dans la page (lancé avec `Espace` juste après le chargement) : le bandeau du son apparaît.
- [ ] **Étape 4 :** `node --test tests/js/` → PASS (les tests `elapsed` et `remaining` de la tâche 3 couvrent le calcul).
- [ ] **Étape 5 : commit** — `"Chrono avec tours, minuteur, sons Web Audio"`

### Tâche 6 : Réveils et pomodoro

**Fichiers :**
- Créer : `site/js/alarm.js`, `site/js/pomodoro.js`, `tests/js/pomodoro.test.mjs`

**Interfaces :**
- Consomme : `nextAlarmTime` (tâche 3), `sound.js` (tâche 5), `update` et `settings.alarms` / `settings.pomodoro` (tâche 2).
- Produit (`pomodoro.js`) : fonction pure `nextPhase(phase: 'travail'|'pause'|'pause-longue', cycle: number, cfg): { phase, cycle, minutes }`, exportée pour les tests.

- [ ] **Étape 1 : test qui échoue** (`pomodoro.test.mjs`) :
  - avec `cfg = {work:25, short:5, long:15, every:4}`, `nextPhase('travail', 1, cfg)` → `{phase:'pause', cycle:1, minutes:5}` ;
  - `nextPhase('travail', 4, cfg)` → `{phase:'pause-longue', cycle:4, minutes:15}` ;
  - `nextPhase('pause-longue', 4, cfg)` → `{phase:'travail', cycle:5, minutes:25}`.
- [ ] **Étape 2 :** `node --test tests/js/` → FAIL, puis implémenter, puis PASS.
- [ ] **Étape 3 : réveils** :
  - liste éditable (heure, libellé, jours L M M J V S D, interrupteur), enregistrée dans `settings.alarms` ;
  - à chaque `tick`, comparer `now` au prochain déclenchement calculé par `nextAlarmTime` ;
  - un réveil dont l'heure est passée pendant que l'onglet dormait (moins de 10 min de retard) sonne quand même ;
  - écran de sonnerie plein écran avec « Arrêter » et « Rappel dans 9 min » ;
  - texte fixe sous la liste : « Les réveils sonnent seulement si cette page reste ouverte. ».
- [ ] **Étape 4 : pomodoro** — grand anneau de progression, phase en cours, n° de cycle, cloche entre les phases, réglages des 4 valeurs. Il utilise le même `state` que le minuteur, avec la clé `sessionStorage` `clock:pomodoro`.
- [ ] **Étape 5 : vérification manuelle** :
  - réveil réglé à la minute suivante : il sonne, « Rappel dans 9 min » le reprogramme ;
  - pomodoro réglé à 1/1/2 min, every 2 : les phases s'enchaînent dans l'ordre.
- [ ] **Étape 6 : commit** — `"Réveils et pomodoro"`

### Tâche 7 : Horloges du monde

**Fichiers :**
- Créer : `site/js/world.js`

**Interfaces :**
- Consomme : `timeParts`, `formatClock`, `zoneOffsetMinutes` (tâche 3) ; `settings.world` (tâche 2).

- [ ] **Étape 1 :**
  - grille de cartes, une par fuseau : nom de la ville (dernier segment du fuseau, `_` remplacé par une espace, ou un libellé français pour une vingtaine de grandes villes), heure, jour (« demain » ou « hier » si différent), écart (`+9 h`, `−5 h 30`) ;
  - ajout avec la même recherche de fuseau que les réglages, suppression par carte, ordre par glisser-déposer ;
  - les fuseaux sont enregistrés dans `settings.world`.
- [ ] **Étape 2 : vérification** — ajouter `Asia/Kolkata` : l'écart affiché est `+4 h 30` en décembre.
- [ ] **Étape 3 : commit** — `"Horloges du monde"`

### Tâche 8 : Appli installable, hors connexion, pages légales

**Fichiers :**
- Créer : `site/manifest.webmanifest`, `site/sw.js`, `site/icons/*`, `site/mentions-legales.html`, `site/confidentialite.html`, `site/css/legal.css`, `README.md`
- Modifier : `site-settings.json` (carte OG : « CLOCK » / « L'heure, en grand »), `scripts/build_site.py` (image OG)

**Interfaces :**
- Consomme : `__BUILD_ID__` et `__PRECACHE__` (tâche 1).

- [ ] **Étape 1 : manifeste** — `name: "Clock — Arthur Puechberty"`, `short_name: "Clock"`, `start_url: "/"`, `display: "standalone"`, `background_color: "#f9f6ee"`, `theme_color: "#2447d8"`, `lang: "fr"`, icônes 192, 512 et maskable. Les icônes sont générées par `build_site.py` avec Pillow (cadran bleu sur fond papier).
- [ ] **Étape 2 : `sw.js`** :
  - cache `clock-__BUILD_ID__` qui précharge `__PRECACHE__` ;
  - stratégie « cache d'abord » pour `/assets/` et `/fonts/`, « réseau d'abord avec repli sur le cache » pour les pages ;
  - suppression des anciens caches à l'activation.
  - Il est enregistré dans `app.js` (`navigator.serviceWorker.register('/sw.js')`).
- [ ] **Étape 3 : pages légales** reprises de hub, adaptées : éditeur Arthur Puechberty, hébergement personnel, contact `https://contact.arthurp.fr`. La confidentialité dit : aucun cookie, aucun suivi, réglages stockés seulement dans le navigateur, position utilisée seulement si on l'active et jamais envoyée.
- [ ] **Étape 4 : vérification** :
  - `cargo test && node --test tests/js/` → PASS ;
  - dans le navigateur intégré : l'onglet Application montre le service worker actif ;
  - après rechargement hors connexion (serveur arrêté), la page se charge avec ses polices ;
  - l'outil Lighthouse « installable » est vert s'il est disponible.
- [ ] **Étape 5 : `README.md`** — ce que c'est, `python3 scripts/build_site.py && cargo run`, les tests, `docker compose up -d --build`.
- [ ] **Étape 6 : commit** — `"Appli installable, hors connexion, pages légales, README"`

### Tâche 9 : Mise en ligne et notes du homelab

**Fichiers :**
- Modifier : `~/Documents/obsidian/homelab/homelab/programme/clock.md`, et `programme/homepage/services.yaml` si la description change

- [ ] **Étape 1 :** demander à Arthur l'accord pour pousser :
  - la branche `nextjs` (ancien code) ;
  - le nouveau `main` (`git push --force-with-lease origin main` : l'historique Next.js reste dans `nextjs`).
- [ ] **Étape 2 :** sur le LXC 200 :
  - `cd /opt/clock && docker compose down` (ancien conteneur `clock`), puis `git fetch && git reset --hard origin/main` ;
  - supprimer `.env` et `compose.override.yaml` (inutiles) ;
  - `docker compose up -d --build`, puis `docker builder prune -af`.
- [ ] **Étape 3 : vérifier** :
  - `curl -s https://clock.arthurp.fr/healthz` → `ok` ;
  - `https://clock.arthurp.fr` répond 200, avec la CSP exacte et `permissions-policy` ;
  - `docker ps` montre `arthur-clock` sur `8084` ;
  - la sonde Uptime Kuma `clock` reste verte (à vérifier quand Uptime Kuma est rallumé).
- [ ] **Étape 4 :** proposer à Arthur la mise à jour de `programme/clock.md` (installation Rust, conteneur `arthur-clock`, plus de `.env` ni d'override), puis commiter après son accord.
