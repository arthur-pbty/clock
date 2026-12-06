# clock.arthurp.fr en Rust — conception

Date : 6 décembre 2026. Statut : à valider par Arthur.

## Intention

Refaire au propre `clock.arthurp.fr` (aujourd'hui une appli Next.js) sur le même modèle que les sites `hub`, `links` et `contact` : un binaire Rust qui sert des pages déjà prêtes, au style du portfolio.

L'usage principal est **une horloge affichée en plein écran** (sur un écran ou une tablette à côté de soi). Autour, Arthur veut **beaucoup d'outils** liés au temps et **beaucoup de styles**.

## Objectifs

- Une horloge plein écran très lisible, qui s'ouvre instantanément, même sur un vieil appareil.
- Le style de base reprend la charte du portfolio, plus une dizaine d'autres thèmes.
- 6 types d'horloge et 5 outils (liste plus bas).
- Les réglages restent mémorisés dans le navigateur.
- Le site est installable comme une appli et marche hors connexion une fois chargé.
- Même structure, même build et même déploiement Docker que `hub`.

## Non-objectifs

- **Pas de Matomo**, ni aucun autre suivi ou service tiers à l'exécution.
- Pas de compte utilisateur, pas de synchronisation entre appareils, pas de base de données : tout reste dans le navigateur (`localStorage`).
- Pas de framework JavaScript (React, etc.) ni de WebAssembly.
- Pas de notification push côté serveur.

## À éviter absolument (échecs même si « ça marche »)

- Une horloge qui saute ou dérive : l'affichage doit suivre l'horloge système, pas un compteur qui s'incrémente.
- Un chrono ou un minuteur qui se trompe quand l'onglet passe en arrière-plan : tout se calcule à partir d'heures de référence (`Date.now()` / `performance.now()`), jamais en comptant les ticks.
- Des contrôles qui restent affichés par-dessus l'horloge en plein écran.
- Une page lourde : pas de dépendance lourde, viser moins de 100 Ko compressés hors polices.

## Approches envisagées

| | Approche | Avantages | Inconvénients |
|---|---|---|---|
| **A (retenue)** | Comme `hub` : binaire Rust (Axum) qui sert des pages précompilées, logique en JavaScript simple | Même base que les 3 autres sites, ultra léger, simple à faire évoluer | Le Rust ne fait « que » servir |
| B | Tout en Rust avec WebAssembly (Leptos) | Du Rust jusque dans le navigateur | Build lourd, page plus grosse, structure différente des autres sites |
| C | Pages générées par le serveur Rust (modèles) + un peu de JS | — | Rien à générer côté serveur pour une horloge |

**Arthur a choisi A**, comme `hub`.

## Ce qui a été décidé avec Arthur

### Écran principal : l'horloge

- Au chargement, seule l'heure est affichée, en très grand, au style du portfolio. Elle est accompagnée de la date, du lieu (fuseau) et d'une ligne d'infos en bas (n° de semaine, jour de l'année, lever et coucher du soleil si une position est connue).
- Une barre du haut (onglets des outils, réglages) et les boutons disparaissent après **3 s sans mouvement** de souris ou de doigt, et reviennent au moindre mouvement. Le curseur se cache en même temps.
- Boutons **plein écran** (Fullscreen API) et **garder l'écran allumé** (Screen Wake Lock API, réactivé au retour sur l'onglet).

### Types d'horloge (6)

1. **Numérique** (refaite)
2. **À aiguilles** (refaite, en SVG)
3. **À volets** (refaite, animation de volets qui tombent)
4. **En mots** : « il est trois heures moins le quart », en français
5. **Barres de progression** : jour, semaine, mois, année
6. **Binaire**

### Outils (un onglet chacun, chacun affichable en plein écran)

- **Chrono** : départ, pause, reprise, remise à zéro ; tours avec temps partiel et temps total.
- **Minuteur** : durée au choix plus des préréglages ; sonnerie à la fin ; titre de l'onglet qui affiche le temps restant.
- **Réveil(s)** : plusieurs réveils (heure, libellé, jours de la semaine, activé ou non). Ils ne sonnent que si la page est ouverte : à dire clairement dans l'interface.
- **Pomodoro** : travail, pause courte et pause longue réglables, compteur de cycles, sonnerie entre les phases.
- **Horloges du monde** : plusieurs villes côte à côte (ajouter ou retirer), avec le décalage par rapport à l'heure locale.

### Styles

- **« Portfolio »** par défaut :
  - fond papier `#f9f6ee`, encre `#1e252b`, bleu `#2447d8`, corail `#f28f70`, menthe `#dcebe2`, jaune `#e7ec7b`, brume `#dfe7f7` ;
  - polices Space Grotesk (chiffres et titres), DM Sans (texte), DM Mono (petites étiquettes en capitales espacées) ;
  - petite barre bleue en haut à droite, filets fins, comme les « feuilles » du portfolio.
- Une dizaine d'autres thèmes, dont :
  - **Portfolio sombre** (même palette, fond encre) ;
  - **Encre** (noir et papier) ;
  - **Terminal** (vert sur noir, police mono) ;
  - **Nuit** (rouge très sombre, faible luminosité, pour la chambre) ;
  - quelques thèmes de l'ancienne version : Océan, Forêt, Coucher de soleil, Lavande, Cyberpunk, Neige.
- Réglages mémorisés : thème, type d'horloge, 12 h / 24 h, secondes affichées ou non, fuseau horaire, taille des chiffres.

### Le reste

- **Raccourcis clavier** :
  - `F` : plein écran ;
  - `Espace` : lancer ou arrêter l'outil affiché ;
  - `T` : thème suivant ;
  - `C` : type d'horloge suivant ;
  - `1` à `6` : onglets ;
  - `?` : aide des raccourcis.
- **Appli installable** (manifeste web, icônes) et **hors connexion** (service worker qui met en cache les pages et les ressources versionnées).
- Pages **mentions légales** et **confidentialité**, comme sur les autres sites. La confidentialité indique : aucun cookie, aucun suivi, réglages stockés seulement dans le navigateur.

## Comment c'est construit (choix techniques de Claude, à corriger si besoin)

- **Dépôt** : `arthur-pbty/clock`.
  - L'actuel `main` (Next.js) est conservé dans une branche `nextjs`, comme pour `hub`, `links` et `contact`.
  - Le nouveau code remplace `main`.
  - Le workflow GitHub `deploy.yml` (runner auto-hébergé, chemin `/opt/apps/clock` qui n'existe pas) est supprimé.
- **Structure** calquée sur `hub` :
  - `site/` : HTML, CSS, JS sources ;
  - `scripts/build_site.py` : minification, assets versionnés par empreinte, précompression gzip et Brotli, image de partage OG ;
  - `src/main.rs` : Axum, le contenu de `dist/` est embarqué avec `include_dir`, `/healthz`, en-têtes de sécurité, pages d'erreur ;
  - `Dockerfile` en 3 étapes (Python → Rust → distroless `nonroot`), `compose.yaml` en lecture seule avec `cap_drop: ALL`.
- **JavaScript** :
  - modules ES natifs, sans bundler, un fichier par outil (`clock.js`, `chrono.js`, `timer.js`, `alarm.js`, `pomodoro.js`, `world.js`), plus `app.js` (onglets, réglages, raccourcis, masquage auto) ;
  - boucle d'affichage avec `requestAnimationFrame`, recalée sur la seconde ;
  - sons générés avec la Web Audio API, donc aucun fichier audio ;
  - lever et coucher du soleil calculés localement à partir de la position (demandée seulement si l'utilisateur l'active), sans service externe.
- **Polices** : servies **par le site lui-même** (fichiers `woff2` sous licence OFL, embarqués dans le binaire), et non plus via Google Fonts. Raison : le mode hors connexion et l'absence de service tiers. La CSP peut alors se limiter à `'self'`.
- **CSP** : `default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'; worker-src 'self'; manifest-src 'self'; object-src 'none'; frame-ancestors 'none'; base-uri 'self'; form-action 'none'`.
- **Pages** : `/` (l'appli, les onglets sont gérés par l'ancre `#chrono`, `#minuteur`, etc.), `/mentions-legales`, `/confidentialite`, plus les pages d'erreur 404/500.
- **Déploiement** sur le LXC docker (200) :
  - remplace le conteneur `clock` actuel ;
  - nouveau conteneur `arthur-clock` (image `arthur-clock:local`), toujours publié sur le **port 8084** ; Caddy, Pi-hole et OVH ne changent pas ;
  - l'ancien `.env` et le `compose.override.yaml` de `/opt/clock` deviennent inutiles.
- **Contraintes des navigateurs** (relecture « développeur ») :
  - **Son** : les navigateurs, Safari surtout, n'autorisent le son qu'après un geste de l'utilisateur. Le premier clic ou toucher « déverrouille » l'audio. Un réveil réglé puis laissé sans aucun clic affiche un bandeau « touchez pour activer le son ».
  - **Plein écran sur iPhone** : Safari ne permet pas le plein écran d'une page. Sur iPhone, le bouton propose d'**ajouter l'appli à l'écran d'accueil**, qui s'ouvre ensuite sans barre d'adresse (mode `standalone`).
  - **Maintien de l'écran allumé** : si l'API n'existe pas, le bouton est masqué plutôt que de faire semblant.
- **Liens** : les pages légales renvoient vers `https://contact.arthurp.fr` et `https://arthurp.fr`, comme les autres sites.
- **Accessibilité** :
  - l'heure est lue correctement par les lecteurs d'écran (une région `aria-live` mise à jour chaque minute seulement, pas chaque seconde) ;
  - contraste suffisant sur tous les thèmes ;
  - animations réduites si `prefers-reduced-motion`.

## Laissé au développeur

- Le détail visuel de chaque type d'horloge et de chaque thème, dans l'esprit du portfolio.
- Les préréglages exacts du minuteur et les durées par défaut du pomodoro (25/5/15 min, long tous les 4 cycles, sauf avis contraire).
- La liste des villes proposées pour les horloges du monde et des fuseaux dans les réglages.
- Le contenu de l'image de partage OG et des icônes de l'appli.

## Vérification

- `cargo build --release` et `docker compose build` passent.
- `https://clock.arthurp.fr` répond 200 et `/healthz` répond `ok`.
- Les 6 horloges, les 5 outils, les thèmes, les raccourcis, le plein écran et le maintien de l'écran allumé fonctionnent dans Chrome et Firefox, et sur iPhone (Safari).
- Le chrono et le minuteur restent justes après 5 minutes avec l'onglet en arrière-plan.
- Le site se recharge hors connexion après une première visite.
- Les notes du homelab (`programme/clock.md`) sont mises à jour.
