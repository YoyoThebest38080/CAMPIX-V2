# CAMPIX — Journal des modifications

Ce document recense les modifications apportées au projet CAMPIX-V2 (fork du CMS Xibo 4.5.6,
branche de travail `Amelioration_sncf`), par ordre logique : obsolescence, technique,
performance, fonctionnel. Chaque entrée est datée et renvoie, quand c'est possible, au commit
correspondant.

> Depuis le 04/12/2026, ce fichier est le journal historique ; l'état courant du projet
> (base amont, image de déploiement, configuration de marque, dette) est décrit dans
> CAMPIX.md.

---

## 1. Gestion de l'obsolescence

### 03/12/2026 — Mise à jour i18next 25.4.0 → 27.2.10 (S4)

Migration majeure de `i18next` dans `frontend/` : l'ancienne version portait un avis de
sécurité (GHSA-6jcc-5g8w-32mx, pollution de prototype). Après passage en v27 :
`npm audit --omit=dev` revient à 0 vulnérabilité. `react-i18next` 15.7.4 reste compatible.
Build, `tsc`, eslint et suite de tests frontend validés après migration.

### 01/12/2026 — Mise à jour des dépendances PHP (Composer) — commit `926348806`

Objectif : éliminer les vulnérabilités connues signalées par `composer audit` (17 avis au départ, 0 restant).

| Paquet | Avant | Après | Motif |
|---|---|---|---|
| `twig/twig` | 3.27.* | 3.31.* | Corrections de contournements de sandbox |
| `mongodb/mongodb` | 2.0.* | 2.4.* | Correctifs de sécurité |
| `symfony/config`, `symfony/filesystem`, `symfony/html-sanitizer`, `symfony/yaml` | — | versions patchées | Avis de sécurité (le résolveur a rétrogradé `symfony/config` 7.0.8 → 6.4.51 pour rester compatible avec la contrainte du dépôt : normal) |
| pin plateforme `ext-mongodb` (composer.json) | 2.0.0 | 2.5.8 | Alignement sur l'extension réellement présente au runtime |

Vérification : `composer audit` = 0 avis ; tests PHPUnit (`tests/Entity`, `tests/Helper`) : 367 OK.

### 01/12/2026 — Mise à jour des dépendances JavaScript (npm) — commit `926348806`

- Racine du dépôt : correctifs des avis critiques et high, dont `ckeditor5` 47.6.2 → 47.7.6 (XSS)
  et `cross-spawn` (critique). Nombre de vulnérabilités : 65 → 1.
- Frontend (`frontend/`) : vulnérabilités critiques corrigées ; restent des alertes liées au
  tooling de développement (eslint) et à `zod` 3.x / `i18next` (migrations majeures documentées, non réalisées).
- **pdfjs-dist 2.4 (high) : migré vers 6.5.438 le 02/12/2026** (voir section 5) ;
  à cette date il restait la seule vulnérabilité npm racine.

### 01/12/2026 — Remplacement de bootstrap-tagsinput — commit `1b2a5b931`

`bootstrap-tagsinput` est un projet abandonné, porteur d'une XSS non corrigée
(GHSA-v2jq-9475-r5g8). Il est remplacé par un shim local maintenu dans le dépôt :

- `ui/src/vendor/jquery.xibo-tagsinput.js` : API jQuery identique à l'originale
  (`add`, `remove`, `clear`, `items`, `destroy`, événements `beforeItemAdd` annulable /
  `itemAdded` / `itemRemoved` / `itemAddedOnInit`, option typeahead), contrat DOM conservé.
- `ui/src/vendor/jquery.xibo-tagsinput.css` : styles repris de l'originale.
- `ui/bundle_vendor.js` et `ui/bundle_style.js` basculés sur le shim ; `bootstrap-tagsinput`
  retiré de `package.json` / `package-lock.json`.

Améliorations par rapport à l'originale : insertion des libellés via nœuds texte (protection XSS
par construction), placeholder copié via `attr()`, méthode `clear` réellement implémentée
(no-op silencieux dans l'originale).

02/12/2026 — commit `7a4494bef` : tests fonctionnels jsdom intégrés au dépôt
(`ui/tests/jquery.xibo-tagsinput.test.js`, 26 vérifications couvrant le contrat utilisé par
`forms.js`, `xibo-cms.js`, `xibo-datatables.js`, `toolbar.js` : init, add/remove/clear/items,
dédoublonnage, `beforeItemAdd` annulable, saisie libre, XSS-safe, destroy/ré-init, typeahead).
Exécution : `npm run test:ui` à la racine (nécessite jsdom présent dans `frontend/node_modules`).

### Suivi amont

- Dernière publication amont connue : Xibo CMS 2026.11.88. Rebasculement/rebasage éventuel
  vers cette version : non décidé.

---

## 2. Technique

### 04/12/2026 — Update des dépendances PHP (23 advisories purgées)

- `composer update` ciblé : guzzle 7.19.1, getid3 1.9.29 (injection de
  commande OS), slim 4.16.1 (bypass de contrainte de route), carbon 3.15.2,
  lcobucci/jwt 5.6.2, fpdi 2.6.12, psr7 2.13.8, html-sanitizer 6.4.53 et
  dépendances liées. Le nombre d'advisories passe de 30 à 7.
- Restant : `robrichards/xmlseclibs` (< 4.0, dont 1 critique de forgery de
  signature SAML) — bloqué par la contrainte de `onelogin/php-saml`, sujet
  amont à instruire. Mitigation locale : mode strict SAML activé.
- Vérifié : 276 tests OK, PHPStan sans erreur, `/login` répond 200.

### 04/12/2026 — PHPMailer 7.5.0 (audit dépendances)

- `composer update phpmailer/phpmailer --with-all-dependencies` : v7.1.1 →
  v7.5.0, corrige les 8 advisories remontées par `composer audit` dans la CI
  (injections d'en-têtes via `Priority`/`type`/DKIM, fuite de données avant
  STARTTLS, ReDoS de `html2text`, backslashes non échappés en pièce jointe,
  adresses punycodées, SMTPUTF8). La contrainte `^7.1` de `composer.json` est
  conservée, seul `composer.lock` change.
- Vérifié : `composer audit --no-interaction --abandoned=ignore` sans
  vulnérabilité, 276 tests `tests/Controller` + `tests/Helper` OK, PHPStan
  sans erreur, `/login` répond 200.

### 04/12/2026 — Déconnexion rétablie en mode double (compte local / FID)

- Effet de bord amont : `User.php` masquait le bouton de déconnexion dès que
  le SAML était actif sans Single Logout (`hideLogoutButton`), pour éviter une
  reconnexion silencieuse via SSO. Ce raisonnement ne vaut qu'en mode « SSO
  pur » : en mode double, un logout local retombe sur la mire qui propose les
  deux connexions, la reconnexion silencieuse ne peut pas se produire.
- Correctif : `hideLogoutButton` reste vrai seulement si la page de connexion
  n'est pas montrée (`!isSamlLoginPageShown()`). Le menu SPA appelle déjà
  `/saml/logout`, qui sans SLO se replie sur le logout local
  (`SAMLAuthentication::samlLogout`).
- Vérifié en session réelle : `GET /user/me` renvoie désormais
  `samlEnabled: true, hideLogoutButton: false` ; tests PHPUnit Controller
  (54 tests) et phpstan verts.

## 2. Technique

### 04/12/2026 — Double authentification FID : configuration dev fonctionnelle

- `custom/settings-custom.php` (ignoré par git) : SAML activé avec
  `showLoginPage => true`, `workflow.name = 'FID'`, JIT désactivé et valeurs
  IdP de recette factices — la mire affiche le bouton « Se connecter avec FID »
  au-dessus du formulaire local ; le formulaire compte local reste fonctionnel
  et la connexion SSO n'aboutit pas tant que les vraies valeurs FID ne sont pas
  renseignées.
- Diagnostic au passage : un `custom/` illisible par `www-data` fait échouer
  l'`include` de `settings-custom.php` **silencieusement** (warning Apache
  seulement) — la mire retombe sur le compte local sans message. Droits 644/755
  requis ; noté dans CAMPIX.md, section 4 (nouvelle section « Authentification
  double »).
- Vérifié : `/login` sert le provider FID (`signInProviders` non vide) ;
  la sonde de debug posée pour le diagnostic a été retirée (arbre propre).

## 2. Technique

### 04/12/2026 — Mire de connexion : bouton SSO dédié à la manière du prototype

- `SignInProviders` : les boutons fournisseurs SSO passent au-dessus du
  formulaire local, style plein reprenant les tokens du bouton « Se connecter »
  (`--x-btn-primary-*`, donc thématisé), avec une icône carte d'identité, suivis
  du diviseur « ou avec un compte local » (nouvelle chaîne
  `or with a local account`, traduite en français dans `locale/fr.po` →
  `fr.mo` recompilé).
- Le bouton « Se connecter avec FID » apparaît dès que le SAML est configuré
  avec `workflow.showLoginPage => true` et `workflow.name = 'FID'` dans
  `settings-custom.php` ; sans SSO configuré, la mire reste inchangée.
- Tests : nouveau cas sur la position boutons/diviseur, suite login verte
  (8 tests), tsc, eslint, build + rsync `web/app`.

## 2. Technique

### 04/12/2026 — Actions CI passées sur Node 24

`actions/checkout` v4.3.0 → v7.0.1 et `actions/setup-node` v4.4.0 → v7.2.0,
toujours épinglées par SHA : les versions majeures récentes ciblent nativement
Node 24 et suppriment le warning de dépréciation Node 20 sur les runners.
`docker/login-action` v4 et `docker/build-push-action` v7 ciblaient déjà
Node 24 ; `shivammathur/setup-php@v2` reste le seul runtime Node 20 (non
signalé par les runners à ce stade).

## 2. Technique

### 04/12/2026 — Passe maintenabilité : image du fork, base amont, configuration de marque, CI, scission du journal

Traitement des points 1, 2, 3, 4 (épinglage) et 5 (scission) de la passe
maintenabilité :

1. **Image de déploiement** : `docker-compose.yml` construit désormais l'image du
   fork (`build: .`, tag `ghcr.io/yoyothebest38080/campix-cms`) au lieu de tirer
   l'image amont `xibo-cms:stable`. Nouveau job CI `docker-image` : build à chaque
   PR, build + push GHCR (tags `latest` et SHA) à chaque push, via `GITHUB_TOKEN`.
2. **Base amont documentée** : le fork part du snapshot de la release 4.5.6 (tag
   local `4.5.6`) ; règle de resynchro par tag de release écrite dans CAMPIX.md
   (section 1).
3. **Configuration de marque** : le mail de feedback de `Help.php` n'est plus en
   dur — réglage CMS `mail_to`, sinon env `CMS_FEEDBACK_TO` (PassEnv Apache,
   compose, `.env.template`), sinon boîte DSNU par défaut. Liens frontend
   (SharePoint, mailto) centralisés dans `frontend/src/config/branding.ts`,
   surchargeables au build via `VITE_TRAINING_URL` / `VITE_FEEDBACK_EMAIL`.
   `Login.php`/`ConfigService` passaient déjà par `getThemeConfig()`.
4. **CI durcie** : actions GitHub épinglées par empreinte SHA (checkout v4.3.0,
   setup-node v4.4.0, login-action v4.8.0, build-push-action v7.4.0) ;
   exception : `shivammathur/setup-php` reste sur `@v2`, SHA illisible via l'API
   au moment de l'épinglage (commenté dans le workflow).
5. **Journal scindé** : ce fichier (CHANGELOG.md) reprend tout l'historique daté ;
   CAMPIX.md devient un document de référence (base amont, déploiement, marque,
   dette). La dette restante est listée dans CAMPIX.md, section 4 : PHPStan
   niveau 2 (782 entrées de baseline), pas de test E2E upload, ScheduleEventModal
   2 745 lignes, double pile webpack/Vite, 61 TODO.

Vérifications : php -l, phpstan 0 erreur, tsc, eslint, vitest services/hooks,
build frontend + rsync `web/app`, `docker compose config` OK.

### 04/12/2026 — Passe sécurité : 7 points (identifiants, exposition réseau, DOMPurify, feedback, upload, CSP/HSTS, épinglage)

Traitement d'une passe sécurité externe, par point :

1. **Identifiants en clair dans CAMPIX.md (critique)** — l'entrée « Instance de test
   locale » ne documente plus aucun identifiant (comptes CMS ni MySQL). Les mots de
   passe des comptes concernés (2 comptes CMS et MySQL root) ont été changés ; la
   valeur n'est pas tracée dans ce fichier ni dans le dépôt : elle vit dans le `.env`
   local (git-ignoré), que `docker-compose.dev.yml` lit désormais via
   `MYSQL_PASSWORD`/`MYSQL_ROOT_PASSWORD` (le compose impose que la variable soit
   définie). `.env.template` documente les deux clés.
2. **Exposition réseau du compose dev (élevé)** — MySQL (3315), Swagger (8080) et XMR
   (9505) sont publiés sur `127.0.0.1` uniquement (`docker-compose.dev.yml`).
3. **DOMPurify (élevé)** — `dompurify` 3.4.17 → 3.4.19 à la racine
   (GHSA-qm7q-q8h9-jg8q et GHSA-hrxw-jjj6-2g2j, contournement SAFE_FOR_TEMPLATES).
   `npm audit` racine : 0 vulnérabilité. Le bundle `web/dist/dompurify.bundle.min.js`
   n'est référencé par aucune page : pas de rebuild nécessaire.
4. **Formulaire de feedback (moyen)** — `Help::feedback` impose désormais : maximum
   5 pièces jointes, 10 Mo par fichier, 20 Mo au total, extensions autorisées
   (png/jpg/jpeg/gif/webp/pdf/txt/csv), message limité à 5 000 caractères, et une
   limite de débit de 10 envois par heure et par utilisateur/IP (cache Stash, même
   mécanisme que la limitation de connexion). Route vérifiée : POST authentifié
   (hors routes publiques SPA) et protégé CSRF.
5. **Upload (moyen)** — la durée envoyée par le client est bornée à 24 h
   (`XiboUploadHandler::resolveDuration` retombe sur l'analyse serveur au-delà).
   Confirmé : le quota est recontrôlé à la finalisation (dernière tranche) dans
   `handleFormData`, et les tranches abandonnées sont purgées de `library/temp` par
   `removeTempFiles` (tâche MaintenanceRegularTask, rétention 24 h).
6. **CSP / HSTS (moyen)** — `lib/Middleware/Csp.php` ajoute `default-src 'self'`,
   `form-action 'self'` et des directives explicites (style/img/media/font/frame/
   worker/connect) calibrées pour ne pas casser les médias et iframes des layouts.
   `unsafe-eval` est conservé (l'UI historique jQuery/CKEditor tourne encore à côté
   de la SPA ; son retrait demande une passe fonctionnelle dédiée). HSTS
   (`max-age=31536000; includeSubDomains`) est envoyé quand la requête est HTTPS
   (direct ou `X-Forwarded-Proto`). `cookie_secure` reste Off par défaut (HTTP en
   dev) : à mettre sur `On` via `CMS_PHP_COOKIE_SECURE` dès que l'instance est
   servie en HTTPS, comme documenté dans `.env.template`.
7. **Épinglage (faible)** — `Dockerfile` : les téléchargements OpenOOH et help-links
   sont épinglés sur des commits précis (URL vérifiées 200). Compose dev :
   `memcached:1.6-alpine`, `swaggerapi/swagger-ui:v5.36.0`, `ianw/quickchart:v1.8.1`.
   Compose production : `memcached` et `quickchart` épinglés ; `xibo-cms:stable`
   laissé tel quel (à épingler lors du choix de l'image de déploiement).

Vérifications : `php -l` sur les fichiers touchés, phpstan niveau 2 avec baseline
régénérée (0 erreur), PHPUnit `tests/Helper` (218 tests), pile dev recréée et
`/login` en 200.

### 03/12/2026 — Tests de la file d'upload (M3)

- Le mock de `@/services/mediaApi` dans les deux fichiers de tests de `useUploadQueue`
  (`src/hooks/__tests__/useUploadQueue.test.ts` et `.test.tsx`) déclare désormais
  `detectMediaDuration` (nouvellement appelé par le hook pour les médias audio/vidéo) —
  son absence faisait échouer 11 tests.
- Les tests du flux d'upload (`.test.tsx`) sont adaptés au téléversement parallèle
  (3 fichiers simultanés) : plafonnement à 3 uploads en vol, tags saisis sur un fichier
  en attente, suppression d'un fichier avant son tour, annulation des uploads en vol au
  nettoyage de la file, suppression d'un upload en vol sans ré-upload résiduel.
  Le `knownFailure` historique (xibosignage/xibo#4061, prémisse file séquentielle) est
  remplacé par ce test. Total : 34 tests verts sur les deux fichiers.

### 03/12/2026 — Passe sécurité/maintenabilité : sessions durcies, PHPStan en CI, doc dev

Trois pistes de l'audit sécurité/maintenabilité appliquées :

- **Sessions durcies (S1)** — `docker/lib.sh` configure désormais
  `session.use_strict_mode` (nouveau `CMS_PHP_SESSION_STRICT_MODE`, On par
  défaut dans les deux images) et le sed de `session.cookie_secure` couvre la
  forme commentée et décommentée du php.ini. `.env.template` documente les deux
  variables : basculer `CMS_PHP_COOKIE_SECURE=On` une fois le CMS derrière
  HTTPS, sinon les navigateurs refusent le cookie.
- **PHPStan en CI (M1)** — `phpstan/phpstan` en require-dev (v2.3), niveau 2 sur
  `lib/`. Les 2 739 erreurs préexistantes sont consignées dans
  `phpstan-baseline.neon` (incluse depuis `phpstan.neon`) : toute nouvelle
  erreur fait échouer le job. Nouveau job CI « Analyse statique PHP » +
  script `composer phpstan`. La baseline ne doit être régénérée que
  délibérément.
- **DEVELOPING.md à jour (M4)** — nouvelle section « CAMPIX specifics » :
  Node >= 22 pour la SPA, workflow build + rsync vers `web/app`, PHP live via
  bind-mount, pipeline d'upload (parallèle, chunked, durée client), conf Apache
  (gzip, KeepAlive), PHPStan, manuel thématisé.

Bonus : le chemin chunked d'upload a été validé en conditions réelles dans le
conteneur de dev (session `xibo_admin`) — fichier de 17 Mo en 3 tranches de
8/8/1 Mo : les deux premières ne créent pas de média, la troisième rend le
`mediaId` et le md5 du fichier recomposé est identique à celui d'un envoi en un
seul POST. Données de test supprimées.

Reste à faire (audit du 03/12) : HSTS + cookie secure au passage en HTTPS,
CSP trop permissive (`unsafe-eval`, `strict-dynamic`), i18next < 26.3.4,
ports de dev liés à 127.0.0.1, lazy-loading frontend, preline, double pile
webpack, tuning MySQL.

### 02/12/2026 — Correction de l'audit Composer en CI

`composer audit` échouait (exit 1) à cause de `doctrine/annotations`, paquet abandonné
sans remplacement indiqué — ce n'est pas une vulnérabilité. Ajout de
`--abandoned=ignore` à l'étape d'audit du workflow CI (`.github/workflows/ci.yml`),
vérifié avec Composer 2.11 (0 avis de sécurité).

### 01/12/2026 — Niveau de langage PHP d'Intelephense à 8.4 — commit `03ee888a6`

`.vscode/settings.json` : `intelephense.environment.phpVersion: 8.4.0`. Le dépôt exige PHP >= 8.4
(constantes typées, appels fluent sur `new`) ; sans ce réglage, l'éditeur signalait quatre faux
positifs de syntaxe (`GeoHelper.php:39`, `SsrfProtectionMiddleware.php:176`, `xmds.php:246` x2),
vérifiés sains par `php -l` sous PHP 8.4.28.

### 01/12/2026 — Scripts d'exploitation de l'API CMS (hors dépôt)

Scripts livrés dans l'espace de travail de session (non committés, ne pas versionner les secrets) :

- Création d'un super administrateur par l'API (OAuth2 `client_credentials`), sans INSERT SQL direct.
- Jeu de données fictives `xibo-demo-data.js` : idempotent (relançable sans doublons), préfixe
  `DEMO-`, plus script de nettoyage associé.

Points d'API à connaître (constatés dans le code, à réutiliser) :

- Création d'un widget texte : `POST /api/library/widget/text` puis **`PUT` obligatoire** sur le
  widget, car `POST` ignore `duration`/`useDuration` (cf. `Widget::addWidget`).
- Modification des réglages admin (`/json/admin`) : le formulaire exige l'ensemble des champs
  (~96) et `ELEVATE_LOG_UNTIL` vide, avec jeton de session + CSRF.

### 01/12/2026 — Composer dans le conteneur

Dans le conteneur composer, exécuter au préalable
`git config --global url."https://github.com/".insteadOf "git@github.com:"` pour que
`dasgarner/picofeed` se télécharge en HTTPS (l'accès SSH échoue).

---

## 3. Performance

### 04/12/2026 — Passe performance : durée upload, memcached, KeepAlive, opcache, retry tranches

Traitement des 5 points de l'analyse du 04/12 :

1. **Élevé — régression sur la durée des vidéos** : la SPA envoie `duration` en
   champ simple, mais `XiboUploadHandler::getParam()` lisait
   `$_REQUEST['duration'][0]` — sur une chaîne PHP, c'est l'offset 0, donc le
   premier caractère (125 s → 1, 3600 → 3). `getParam()` teste désormais
   `is_array()` avant l'accès indexé et retourne le scalaire entier ; le plafond
   24 h (MAX_CLIENT_DURATION_SECONDS) reste en place. Nouveau test
   `tests/Helper/XiboUploadHandlerParamTest.php` (4 tests, réflexion sur getParam).
2. **Élevé — memcached** : `docker-compose.yml` passe `mem_limit` de 100M à 256M
   (le daemon tourne avec `-m 128` + overhead, l'ancienne limite tuait le
   conteneur).
3. **Moyen/élevé — KeepAlive et prefork** : MPM prefork confirmé
   (`apachectl -V`). `000-default.conf` : `KeepAliveTimeout 5 → 2`,
   `MaxKeepAliveRequests 200 → 100` — chaque connexion inactive n'occupe un
   worker que 2 s au lieu de 5, ce qui protège les 60 workers face au polling
   XMDS des lecteurs.
4. **Moyen — opcache.validate_timestamps=0** : passé à 1 avec
   `revalidate_freq=2` dans le Dockerfile — les modifications de `custom/` et
   `userscripts/` sont prises en compte sans redémarrage (coût : une stat par
   fichier toutes les 2 s).
5. **Moyen — retry des tranches** :
   - `mediaApi.ts` : retry par tranche (3 tentatives, backoff 500 ms × tentative,
     pas de retry sur annulation utilisateur), `detectMediaDuration` borne la
     durée à `Number.isFinite` (Infinity → 0), commentaire corrigé.
   - `BlueImpUploadHandler.php` : idempotence serveur — (a) `getUniqueFilename`
     garde le nom du partiel quand la tranche rejouée a une taille cohérente
     (fin du « chunk (1).mp4 » à chaque rejeu) ; (b) réalignement du partiel par
     `ftruncate` à l'offset du `Content-Range` avant append (une tranche rejouée
     ne duplique plus ses octets) ; (c) garde `alreadyComplete` : le rejeu de la
     dernière tranche (réponse perdue) ne réécrit plus le fichier complet avec
     la seule tranche.
   - Nouveau test vitest « a failed chunk is retried with the same
     Content-Range ».

Validation réelle du rejeu : upload en 3 tranches de 20 octets via curl avec
rejeu de la tranche 1 (contenu différent) — même nom de partiel conservé, taille
16 octets après réalignement (pas 24), fichier final de 20 octets dont le md5
correspond exactement à ck0+ck1b+ck2. BlueImpUploadHandlerTest (2 tests),
XiboUploadHandlerParamTest (4), 212 tests vitest services/hooks, tsc, eslint,
phpstan (0 erreur) tous verts ; build + rsync `web/app`.

### 03/12/2026 — Optimisations de l'upload (KeepAlive, parallélisme, chunked, durée client, ffmpeg)

Analyse lead tech centrée sur le pipeline d'upload, puis application des cinq pistes
validées (la sixième — MD5 calculé côté client — est écartée, le md5 reste calculé
serveur pour ne pas fragiliser la synchro XMDS) :

1. **KeepAlive On** — `000-default.conf` : `KeepAlive On`, `KeepAliveTimeout 5`,
   `MaxKeepAliveRequests 200`. La SPA envoie des dizaines de requêtes par page et
   les lecteurs interrogent XMDS en boucle ; chaque requête ne rouvre plus une
   connexion TCP.
2. **Uploads parallèles** — `useUploadQueue.ts` : jusqu'à 3 fichiers envoyés
   simultanément (plafond posé pour ne pas saturer les workers Apache), chaque
   item porte son propre `AbortController` (suppression/annulation par item).
3. **Upload chunked côté SPA** — `mediaApi.ts` : au-delà de 16 Mo, le fichier est
   envoyé en tranches de 8 Mo avec l'en-tête `Content-Range: bytes s-e/total`,
   protocole déjà supporté par le serveur (`BlueImpUploadHandler` + `accept_chunks`,
   jusqu'ici utilisé seulement par l'ancienne UI jQuery). Le serveur concatène les
   tranches et ne traite (getID3, save, vignette) que le dernier chunk. Progression
   agrégée sur l'ensemble des tranches, plafonnée à 99 % tant que le CMS n'a pas
   répondu. Le remplacement de média (`replaceMedia`) reste en POST simple.
4. **Durée calculée par le client** — pour vidéo/audio, la SPA lit la durée dans
   les métadonnées (`detectMediaDuration`, timeout 8 s) et l'envoie au POST ;
   `XiboUploadHandler::resolveDuration()` l'utilise et saute l'analyse getID3 du
   fichier complet (plusieurs secondes économisées sur une vidéo de 1,5 Go).
   Repli serveur sur getID3 si la durée n'est pas fournie ou invalide.
5. **ffmpeg dans les images** (Dockerfile + Dockerfile.dev) — génération de vraies
   vignettes vidéo désormais possible côté CMS.

Vérifications : tsc OK, eslint OK, build OK, `web/app` resynchronisé, image dev
rebuildée (ffmpeg présent, `apachectl -t` OK, deflate et KeepAlive actifs),
`/login` 200 avec gzip. Nouveau test unitaire `mediaApi.upload.test.ts` (POST
simple sans Content-Range, découpage en 3 tranches d'un fichier de 17 Mo avec
en-têtes exacts, `detectMediaDuration` hors média) + 247 tests Library/Media passent.

Limites connues : deux fichiers de même nom envoyés en parallèle restent soumis à
la résolution de nom côté serveur (cas rare, hérité de l'ancienne UI) ; sans
authentification testable par curl (rate limit de connexion), le chemin chunked
n'a pas été validé en conditions réelles — à contrôler au premier gros upload.

Pistes toujours de côté : lazy-loading des pages frontend lourdes, chunk preline
(investigation), retrait de la double pile webpack / ancienne UI, tuning MySQL et
indexes en production avec volume réaliste.

### 03/12/2026 — Optimisations 1, 4 et 6 : gzip, autoloader classmap, realpath cache

Application des trois pistes à faible risque restantes de l'analyse lead tech :

1. **Compression gzip des réponses** — `mod_deflate` activé dans les deux images
   (Dockerfile et Dockerfile.dev) et filtres `AddOutputFilterByType` (HTML, CSS, JS,
   JSON, SVG, polices) dans `000-default.conf`. Mesuré : le plus gros chunk JS
   passe de 518 Ko à 172 Ko (-67 %), en conservant le `Cache-Control: immutable`
   sur `/app/assets/`.
2. **Autoloader Composer en `classmap-authoritative`** — `Dockerfile` (production
   uniquement) : `composer install --classmap-authoritative`. Aucun proxy Doctrine
   généré à l'exécution dans `lib/` ni `web/`, donc pas de classe hors classmap.
   Le dev (Dockerfile.dev, sans composer) garde l'autoloader standard.
3. **Cache realpath PHP** — `Dockerfile` (production) : `zz-campix-realpath.ini`
   avec `realpath_cache_size=4096K` et `realpath_cache_ttl=600` pour Apache et CLI.
   Le dev garde les valeurs par défaut (utiles pour éditer les fichiers à chaud).

Rebuild de l'image dev (prune du cache BuildKit requis après l'arrêt machine),
relance du conteneur, vérifié par curl : `/login` 200 avec `Content-Encoding: gzip`,
asset Vite servi compressé + immutable.

Pistes toujours de côté : HTTP/2 (à coupler au TLS), lazy-loading des pages
frontend lourdes, chunk preline (investigation), retrait de la double pile
webpack / ancienne UI, tuning MySQL et indexes en production avec volume réaliste.

### 03/12/2026 — Optimisations servables (cache HTTP, chunks, langues, cache PHP)

Analyse lead tech puis application des 4 pistes à meilleur ratio gain/risque :

1. **Cache-Control immuable sur les assets Vite** — `docker/etc/apache2/sites-available/000-default.conf`
   ajoute `Cache-Control: public, max-age=31536000, immutable` sur `/var/www/cms/web/app/assets/`.
   Les fichiers ont le hash de contenu dans le nom, ils sont donc servis depuis le cache navigateur
   après la première visite. Vérifié par curl (header présent sur un asset, absent sur `/login`).
2. **tiptap isolé dans son propre chunk** — `frontend/vite.config.ts` : `manualChunks` range
   `@tiptap/*` et `prosemirror-*` dans `vendor-tiptap`. Auparavant l'éditeur riche (442 Ko) était
   fusionné dans le chunk Notification préchargé par `index.html` sur toutes les pages ; ce chunk
   passe de 484 Ko à 36 Ko, et tiptap n'est plus chargé que par la page Notification.
3. **Langues du SPA restreintes à fr + en_GB** — `frontend/scripts/convertMoToJson.ts` ne convertit
   plus que les langues demandées (défaut `fr,en_GB`, surcharge `I18N_LANGS=...`). en_GB reste
   toujours généré (langue de repli codée en dur dans `src/lib/i18n.ts`). Le sélecteur de langue
   (`LanguageSwitcher`) lit `locale/available.json` et se limite donc aux langues générées.
   `web/app` passe de 16 Mo à 9,3 Mo. Les 46 fichiers .mo restent dans `locale/` pour le PHP.
4. **opcache sans revalidation en production** — `Dockerfile` (prod uniquement) ajoute
   `/etc/php/8.4/apache2/conf.d/zz-campix-opcache.ini` avec `opcache.validate_timestamps=0` :
   plus de `stat()` par fichier à chaque requête. Le dev garde les valeurs par défaut.
5. **memcached 15 Mo → 128 Mo** — `docker-compose.yml` et `docker-compose.dev.yml` (éviction
   permanente au-delà de quelques utilisateurs avec 15 Mo).

Vérifications : tsc OK, eslint OK, build OK, `web/app` resynchronisé, assets servis avec
`Cache-Control: immutable`, `available.json` = `["en_GB","fr"]`, memcached relancé à 128 Mo.

### 01/12/2026 — Builds webpack sur machine à RAM limitée

Le build complet du CMS peut manquer de mémoire sur une machine à 7,9 Go. Le dernier build a été
produit avec `--devtool false` (pas de sourcemap) pour éviter l'OOM. Assets servis vérifiés
(HTTP 200 sur `vendor.bundle.min.js`, login CMS fonctionnel).

---

## 4. Fonctionnel

### 03/12/2026 — Icônes de badges en blanc en mode sombre, vignettes thématisées

Deux retours traités (thèmes clair / sombre / RGAA) :

- **Icônes des badges de statut en mode sombre** : le trait des icônes SVG des
  badges (colonne « Type » de la bibliothèque de médias, statuts des tableaux,
  états de diffusion…) suivait la couleur du texte, teintée en bleu sur fond
  bleu nuit — peu lisible. En mode sombre, le trait des icônes `.x-badge` est
  désormais forcé en blanc (`themes.css`) ; les libellés restent teintés par
  type. La règle RGAA (icônes noires) est inchangée.
- **Vignettes des tableaux** (colonne « Vignette » de Design > Layouts, image
  de la bibliothèque de médias) : la tuile `media-thumb` était posée en
  utilitaires Tailwind gris en dur. Elle est thématisée dans `themes.css` :
  fond clair (`#f8fafc`) en thème clair, fond bleu nuit (`#172033`) avec
  liseré blanc et icône claire en mode sombre, survol harmonisé (`#26334b`).
  Le RGAA conserve son contour noir à contraste maximal.

### 03/12/2026 — Retours : lien manuel cassé, dashboard, /welcome dans le thème, pastilles Planification

Quatre retours traités :

- **Lien « Manuel utilisateur » du centre d'aide** : l'API `/help/page-links` renvoyait
  `//manual/` — `rootUri` vaut `/` quand le CMS est à la racine, et la fabrique de
  `helpService` concaténait sans normalisation. Résolu en `http://manual/` (hôte inexistant)
  par le navigateur : le lien semblait « sans URL ». Correctif double : normalisation dans
  `ContainerFactory` (`rtrim`/`ltrim` des slashs) et garde-fou côté `HelpGuides` pour traiter
  une URL commençant par `//` comme un chemin relatif.
- **Icônes du dashboard** : les 6 SVG de `src/assets/dashboard/` étaient codées en dur
  `fill="#0E70F6"` (bleu Xibo) — passées en `currentColor`, colorées par le token
  `--x-icon-fg`. Les tuiles de l'IconDashboard passent des classes bleues en dur aux tokens
  `--x-icon-tile-bg/fg`, et les cartes du MediaDashboard gagnent leurs variantes `dark:`.
- **/welcome** : les liens vers le manuel (Documentation, « En savoir plus » des tuiles,
  carte Ressources) naviguent désormais dans la page centrale via la nouvelle route
  `/manual/:page` (iframe same-origin, `ManualPage.tsx`), au lieu d'un nouvel onglet.
  Les pages du manuel suivent le thème de l'application (`manuel-theme.js` recopie
  `data-theme` depuis la page parente et surveille les changements ; `manuel.css` définit
  les palettes sombre et RGAA). La page /welcome elle-même gagne ses variantes `dark:`
  (héros, tuiles, textes).
- **Planification (schedule/events)** : pastilles de la colonne sans titre — fonds
  translucides teintés par type en mode sombre dans `themes.css` (rattrapage des variantes
  `dark:`), RGAA déjà forcé en noir/blanc.

Nota : le build déployé dans `web/app` datait d'avant le commit de 13h08 ; une partie des
retours (badges, RGAA Planification) était déjà corrigé dans le code mais pas visible à
l'écran. Le build a été reconstruit et redéployé.

Vérifications : tsc OK, eslint OK, vitest OK (Welcome+Dashboard : 218 tests ; Schedule+ui :
838 tests) ; `landingPage` vérifié à `/manual/` sur l'instance ; manuel servi avec le script
de thème (10 pages).

### 03/12/2026 — Passe code mort frontend (knip + vérification manuelle)

Analyse statique (knip) complétée par une vérification manuelle de chaque candidat, afin d'écarter
les faux positifs (références dynamiques). Côté PHP, la grande majorité des symboles sans référence
directe est résolue dynamiquement (connecteurs via `className` en base, reports via `reports/*.report`,
tâches XTR via migrations, compatibility/providers/validators via `modules/*.xml`) : ils ne sont pas
touchés. Seul un lot PHP mort confirmé reste à traiter plus tard (`MongoDbTimeSeriesStore` +
`TimeSeriesMongoDbResults` câblés nowhere, `DisplayProfileLoadedEvent`, `CustomMiddlewareTrait`,
`NullHelpService`, exceptions Latitude/Longitude, traits de report orphelins).

Supprimé dans ce commit (frontend uniquement) :

- Dépendances npm inutilisées : `@tiptap/extension-image`, `-link`, `-task-item`, `-task-list`,
  `-typography` (jamais importées par l'éditeur), `papaparse`, et en devDependencies
  `autoprefixer`, `postcss` (utilisés uniquement par le webpack racine `ui/`, qui lit le
  `package.json` racine) et `eslint-plugin-react-refresh` (jamais référencé).
- Fichiers jamais importés : `src/App.css`, `LanguageSwitcher.tsx`, `useCloseOnScroll.ts`,
  `useTablePreferences.ts`, `getDropdownPosition.ts`, `shims/react-dom-dnd-compat.ts`.
- Exports sans appelant : `useHelpSource` (le Provider reste utilisé par l'éditeur),
  `redirectIfAuthedLoader`, `unassignLayoutFromCampaign`, `selectMenuBoardFolder`,
  `fetchMenuBoardProductsForWidget`, `fetchPlayerVersionById`, `fetchTaskById`,
  `fetchUserGroupMembers`, `incrementFileName`, et les alias dupliqués
  `getDisplaySchema` / `getDisplayProfileSchema`.

Conservés volontairement : les ~120 exports « unused » de knip qui sont des fixtures/helpers de
tests ou des objets `xQueryKeys` exportés par convention, ainsi que `i18next-cli` +
`i18next.config.ts` (chaîne d'extraction de traductions potentiellement utilisée en manuel) et
`public/theme/{default,alternative}/theme.css` (templates de white-label à confirmer).

Vérifications : tsc OK, eslint OK, vitest OK (schema/utils/routes/context : 62 tests ;
MenuBoard/PlayerVersions/Tasks : 230 tests).

### 03/12/2026 — Correction CI : suppression du code mort resolveSidebarBg

La CI (`npx vitest run`) échouait sur `src/utils/__tests__/sidebarBg.test.ts` : le test relisait la
courbe `oklch(from var(--brand-primary))` de `--sidebar-bg` dans `global.css`, règle supprimée lors
de la passe « sidebar rendue aux tokens » (commit `7440df1a0`) — d'où des NaN côté test alors que
l'utilitaire renvoyait des couleurs correctes.

`resolveSidebarBg` (et ses constantes `SIDEBAR_LIGHTNESS_EXPONENT` / `SIDEBAR_MAX_CHROMA`) n'avait
plus aucun appelant en production : la sidebar suit désormais les tokens de thème et
`BrandingContext` ne pose plus la couleur en style inline. Le code mort est retiré de
`contrastColor.ts` ; le test est remplacé par `contrastColor.test.ts`, qui couvre ce qui reste
utilisé (`getContrastMode`, `resolveToRgb`, y compris le cas canvas indisponible).

Vérifications : vitest OK (utils + context + layout : 116 tests), tsc OK, eslint OK.

### 03/12/2026 — Onzième passe retours : marque Campix sur /welcome, manuel lié, icônes et interrupteurs thématisés

1. **Nom « Campix » partout** — la valeur par défaut de `app_name` passe de « Xibo » à « Campix »
   (`lib/Service/ConfigService.php`, `lib/Controller/User.php`, `BrandingContext`). Conséquences :
   le titre de /welcome affiche « Bienvenue dans le CMS Campix », les vidéos YouTube Xibo et la
   carte Canva restent masquées, et les cartes « Formation » (SharePoint DSNU) / « Retours » du
   panneau d'aide sont désormais affichées sans condition de marque.
2. **Liens manuel locaux sur /welcome** — les 5 liens « En savoir plus » pointent vers le manuel
   local : Écrans → `ecrans.html`, Layouts → `layouts.html`, Planification → `planification.html`,
   et deux nouveaux tutoriels traduits en français : `premiers-pas-image.html` (importer une image,
   composer, valider, planifier) et `premiers-pas-playlist.html` (créer une playlist, l'intégrer,
   la diffuser), ajoutés au sommaire du manuel. Les 3 cartes ressources pointent vers les
   ressources Campix (manuel local, SharePoint DSNU, courriel Ecran.information@sncf.fr).
3. **Lien « Manuel de l'utilisateur » du panneau d'aide** — les liens relatifs du panneau sont
   résolus en URL absolue de l'instance (`HelpGuides.absoluteUrl`) : plus de lien tronqué.
4. **Tuiles d'icônes thématisées** — nouveaux tokens `--x-icon-tile-bg/--x-icon-tile-fg`
   (thèmes clair/sombre/RGAA) appliqués aux pastilles rondes : en-tête des rapports, cloche de
   notification, pages 404/erreur, avatar du menu utilisateur, déclencheur d'aide, chips de
   notification, icônes des cartes /welcome. Plus de fond bleu en dur.
5. **Badges de statut et RGAA** — classe stable `x-badge` sur le composant `Badge` + règle RGAA
   noir/blanc à contour 2px : la colonne « Type d'événement » de Planification (et tous les
   badges de tableau) suivent le thème RGAA.
6. **Interrupteurs (Switch) verts quand activés** — le composant partagé passe en vert thème-aware
   (piste + curseur + libellé « Activé », variantes sombres), visible dans
   Administration/Settings et partout ailleurs.

Vérifications : php -l OK (ConfigService, User), tsc OK, eslint OK, build OK, 528 tests vitest
verts sur les composants touchés, `web/app` resynchronisé, manuel local servi (200 sur les 2
nouvelles pages), traductions fr régénérées (`Email us` → « Nous écrire »).

### 03/12/2026 — Retours vérification : titre Campix, mire traduite, popins et icônes thématisées

Dixième passe de corrections après vérification de l'utilisateur.

- **Titre d'onglet** : le défaut `theme_title` passe de « Xibo Digital Signage » à
  « Campix » (`ConfigService`, mires Twig, `Login.php`, `User.php`, Vite HTML) —
  l'onglet affiche « Campix » sur la mire et dans l'application.
- **Mire de connexion traduite** : 26 entrées manquantes ajoutées à `locale/fr.po`
  (mot de passe, identifiant ou adresse électronique, double authentification,
  réinitialisation, pages « Page introuvable » / « Mise à niveau en cours » /
  « Instance suspendue ») ; la clé `signInProviderLogout` (bouton de déconnexion
  SSO) est désormais fournie par `Login.php` au lieu d'afficher sa clé brute.
  Les 19 traductions `/welcome` sont déplacées dans `fr.po` (elles avaient été
  posées directement dans `fr.json`, écrasé à chaque `i18n:convert`).
- **Messages de notification** : « CMS is running in DEV mode » et l'avertissement
  d'URL `/web/` traduits (fr.po) ; le bundle fr.json servi en contient la preuve.
- **Icônes du tableau de bord** : les 3 icônes SVG des cartes (écrans, bibliothèque,
  utilisateurs) sont inlinées dans `StatIcons.tsx` avec `currentColor` + token
  `--x-icon-fg` (clair `#0f172a`, sombre `#f1f5f9`, RGAA noir) — elles suivaient
  un bleu figé, illisible en thème sombre.
- **Menu vertical** : le bloc de sous-liens n'a plus de fond grisé en clair et RGAA
  (token `--sidebar-sublinks-bg`, transparent ; conservé en sombre).
- **Popin de notification** : variantes `dark:` posées (fond, en-tête, éléments non
  lus, bandeau système ambré, bouton « Centre de notification ») + classe
  `notif-popover` avec surcharges RGAA (blanc/noir, contour 2px).
- **Planification > Évènements** : colonne 1 (pastille d'état) avec variantes
  sombres et classe `event-badge` (RGAA noir/blanc) ; colonne 3 (type) : les
  badges `info`/`neutral` de `<Badge/>` gagnent leurs variantes sombres —
  l'agenda et la légende héritent des mêmes correctifs.
- **Design > Layouts** : la vignette (`MediaCell`) passe du gris moyen figé à
  `bg-gray-200`/`dark:bg-neutral-700`, avec liseré noir en RGAA.
- **« À propos »** : le bouton « Fermer » de la mire suit désormais les thèmes
  sombre et RGAA ; la fenêtre « À propos » de l'application reçoit la classe
  `about-modal` avec surcharges sombres et RGAA.

Vérifications : `php -l` OK, typecheck OK, eslint 0 erreur, 811 tests vitest verts
(dashboard, layout, schedule, ui), build production OK, synchronisé vers `web/app`,
instance en ligne (login 200, mire servie avec `<title>Campix</title>`,
fr.json servi avec la traduction du message DEV).

### 03/12/2026 — Aide : manuel français local, feedback par courriel, popin thématisée, /welcome traduit

Suite aux retours sur « Aide et assistance » et la page d'accueil.

- **Manuel utilisateur** : copie française statique sous `web/manual/` (index + 7
  chapitres : écrans, layouts, campagnes, médias, planification, utilisateurs,
  paramètres), style industriel du référentiel, servi directement par Apache sur
  `/manual/`. Le paramètre `HELP_BASE` de l'instance passe de
  `https://xibosignage.com/manual/en/` à `/manual/` — le lien « Consulter le manuel
  de l'utilisateur » du panneau d'aide pointe désormais vers la documentation locale.
- **« Accéder aux guides pour nous améliorer »** : le lien pointe vers le SharePoint
  E-SNCF (page « Comment ça marche Campix »).
- **Formulaire d'amélioration** : nouvelle route `POST /help/feedback`
  (`lib/Controller/Help.php`, enregistrée dans `lib/routes.php`) qui envoie un
  courriel à `Ecran.information@sncf.fr` via PHPMailer (expéditeur issu des
  paramètres `mail_from`/`mail_from_name`, pièces jointes jpg/png/pdf/mov acceptées,
  journal d'audit). En mode dev le mail est journalisé au lieu d'être envoyé ; en
  production, la configuration SMTP des paramètres CMS s'applique.
- **Popin « Aide et assistance »** : classe `help-popover` posée sur le panneau
  flottant + surcharges dark/RGAA dans `themes.css` (le panneau suivait le thème
  clair uniquement, car portail rendu hors de `<main>`).
- **Page `/welcome` traduite** : 19 clés manquantes ajoutées au catalogue français
  (titres et descriptions des cartes, boutons « Commencer » / « En savoir plus » /
  « Téléverser un contenu » / « Planifier un contenu », titres des vidéos).

Vérifications : typecheck OK, eslint 0 erreur, build OK, synchronisé vers `web/app`,
`/manual/` servi en 200 (8 pages + CSS), `HELP_BASE` mis à jour en base, `POST
/help/feedback` présent (302 sans session, comme attendu), `/welcome` 200.

### 03/12/2026 — Passe globale thèmes, marque CX sidebar, retours vérification — commit `7440df1a0`

Correctifs après la première vérification globale de l'utilisateur.

- **Passe générique dark/RGAA** (`themes.css`) : rattrapage non scopé des utilitaires
  Tailwind posés sans variante `dark:` — textes et bordures sur toutes les pages (les
  icônes SVG des bibliothèques suivent `currentColor`), surfaces scopées à `<main>` :
  les modales (portails sur `<body>`) restent hors périmètre.
- **« À propos » de la mire** : les utilitaires recopiés à la main dans le bundle login
  (textes gris, liens bleus, badge SHA) sont réécrits par thème — le texte était
  illisible en thème sombre.
- **Marque de la sidebar** : `SidebarHeader` affiche la marque CX inline (suit le
  thème) à la place de l'image `/brand/logo.svg` restée à l'ancien logo ; tokens
  sidebar sombres rendus plus lisibles (`--sidebar-fg: #f8fafc`,
  `--sidebar-fg-muted: #cbd5e1`).
- **Administration > Paramètres** : classe `page-settings` posée + surcharges RGAA.
- **Croix des cellules Oui-Non** (`CheckMarkCell`, colonne « Archivé » des utilisateurs
  entre autres) : rouge sur fond rouge pâle, variantes dark, noir en RGAA.
- **Favicon** : une seule ligne SVG (`logo-icon.svg?v=2`) dans les gabarits Twig, la
  référence à l'ancien `favicon.ico` est supprimée — c'est elle que reprenait l'onglet.

Vérifications : typecheck OK, eslint 0 erreur, 337 tests verts, build OK, synchronisé
vers `web/app`, instance en ligne (login 200, favicon SVG servi avec anti-cache).

**Note** : si l'onglet affiche encore l'ancienne icône, vider le cache favicon du
navigateur (le `?v=2` force une nouvelle URL) ; le `favicon.ico` existant n'est plus
référencé mais pas régénéré (aucun outil de conversion ICO disponible dans l'env).

### 02/12/2026 — Marque CX, « À propos » traduit, source GitHub — commit `fe2fa0613`

Personnalisation de la mire de connexion et de la fenêtre « À propos » (commune à la mire
et à l'application).

- **Logo remplacé** : l'image `/brand/logo-dark.svg` (et son lien vers xibosignage.com)
  cède la place à la marque **CX** du prototype, rendue inline dans `LoginCard` pour
  suivre la couleur du thème actif ; appliqué aussi aux shells Autorisation OAuth,
  changement de mot de passe forcé et vues message.
- **Icône projet** : nouveaux `docker/brand/logo-dark.svg` (transparent) et
  `logo-icon.svg` (favicon, fond blanc) ; lien favicon SVG ajouté dans les gabarits Twig
  (login, application, base, pages non authentifiées) avec repli sur le `.ico`.
- **Fenêtre « À propos »** : premier bloc remplacé par **E-SNCF / DSNU** ; nouveau bloc
  « Projet source » reprenant l'attribution Xibo (copyright AGPL conservé, obligatoire) ;
  sections Licence, Code source et Licences tierces traduites en français ; version
  4.5.6 retirée (badge du pied de page inclus) ; liens xibosignage.com retirés ;
  URL « Source » pointant vers `github.com/YoyoThebest38080/CAMPIX-V2` (frontend +
  valeurs par défaut PHP dans `ConfigService` et `Login`).

Vérifications : typecheck OK, eslint 0 erreur, 57 tests verts (About + login), build OK,
synchronisé vers `web/app`, instance en ligne (login 200, `/about/config` conforme,
`/brand/logo-icon.svg` servi).

### 02/12/2026 — Thèmes sur la mire de connexion (bascule 4/4) — commit `28e22c297`

Quatrième et dernière étape de la bascule : la SPA de connexion (login, TFA, mot de
passe oublié, vue message, modale « à propos », not-found). Les surcharges de surfaces
(clair/sombre/RGAA) existaient déjà ; cette passe élimine le bleu de marque resté en dur
et aligne la mire sur le référentiel du prototype.

- **Bouton primaire et liens** (`styles.css`) : le bouton « Se connecter », les liens
  (mot de passe oublié, pied de page) et l'icône des vues message passent des fallbacks
  `--brand-primary` (bleu) aux tokens par thème (`--x-btn-primary-bg/-hover/-text`) :
  navy/blanc en clair, inversé en sombre, noir sur blanc en RGAA.
- **Focus des champs** : la bordure de focus passe du bleu de marque à
  `--x-focus-color` (thème RGAA : 3px via la règle globale existante).
- **Boutons SSO** (`SignInProviders.css`) : bordure/texte sur tokens, survol sur fond
  `--x-btn-hover-bg` (plus d'inversion bleu foncé).
- **Surcharges dark/RGAA** (`themes.css`) pour les éléments restés en dur : identifiant
  affiché à l'étape 2, bandeaux d'erreur/information, diviseur et boutons SSO, vue
  message, pied de page (version, badge), modale « à propos » (carte, corps, pied,
  bouton secondaire), vue not-found.
- **Alignement référentiel** : rayons 12/10px → 8px (carte, boutons), ombre portée de
  la carte supprimée, `backdrop-filter: blur` de l'overlay remplacé par un token
  `--overlay` défini par thème (le référentiel interdit le blur).

Vérifications : typecheck OK, tests vitest login verts (7), build OK, CSS servi vérifié
(tokens et surcharges présents dans le bundle login), instance en ligne (login 200).

**Reste** : vérification globale des 3 thèmes sur l'ensemble du parcours par
l'utilisateur (mire : connexion, FID/CAS si configuré, TFA, à propos) ; échelle
`xibo-blue` résiduelle dans l'app (cases à cocher, badges info) et modales de l'app
toujours hors périmètre.

### 02/12/2026 — Thèmes sur les vues secondaires (bascule 3/4) — commit `3d8873713`

Troisième étape de la bascule : Layouts, Campagnes (liste, éditeur, aperçu), Médias,
Planification.

- **Classes de page** `page-layouts`, `page-campaigns`, `page-media`, `page-schedule`
  posées sur les racines des vues (y compris éditeur et aperçu de campagne).
- **`DataGrid`** (vue galerie, utilisée par Layouts/Médias) aligné sur `DataTable` :
  classes structurelles `data-table`/`data-table-content` et mêmes variantes `dark:`
  (surface, overlay de chargement, écran vide).
- **Rattrapage thématique étendu** dans `themes.css` aux quatre classes de page :
  mêmes règles que les tableaux (textes clairs et surfaces `#1e293b`/`#26334b` en
  thème sombre, noir/blanc en RGAA, bordures suivies), couvrant cartes de galerie,
  panneaux de l'éditeur de campagne et popups du calendrier.

Vérifications : typecheck OK, eslint 0 erreur, 1085 tests vitest verts (Layouts,
Campagnes, Médias, Planification, table), build OK, synchronisé vers `web/app`,
instance en ligne (login 200).

**Reste** : vérification visuelle des 3 thèmes sur ces vues (grille, éditeur,
calendrier) ; modales toujours hors périmètre (passe générique à prévoir).

### 02/12/2026 — Scrollbar thémée + textes de tableaux suivis (bascule 2/4, suite 2) — commit `e67e7cc68`

Correctifs après seconde vérification en interface :

- **Barre verticale bleue dans le menu** : c'était la scrollbar (`custom-scrollbar`),
  stylée sur l'échelle bleue de marque. Tokens `--x-scrollbar-thumb` /
  `--x-scrollbar-thumb-hover` par thème (gris neutres en clair/sombre, noirs en RGAA)
  définis dans `global.css` ; les variantes sombres « burnt sienna » sont supprimées.
- **Textes illisibles en thème sombre dans les tableaux** : de nombreuses cellules
  posent `text-gray-800`/`text-gray-600`… en dur sans variante `dark:`. Rattrapage
  générique dans `themes.css`, scopé à la zone de tableau (`.data-table`) : textes
  remontés en clair en sombre (et noirs en RGAA), bordures et fonds gris suivis.
  S'applique à tous les tableaux de l'application (Écrans, Design/Layout, Médias…).

Vérifications : typecheck OK, build OK, tokens présents dans le CSS servi
(`x-scrollbar-thumb`, rattrapage `.data-table`), instance en ligne (login 200).

### 02/12/2026 — Boutons et accents thémés, sidebar rendue aux tokens (bascule 2/4, suite) — commit `d45cdc03d`

Correctifs après vérification en interface de l'étape 2 : la sidebar restait bleue et
des boutons/textes/icônes restaient bleus (page Design/Layout notamment).

- **Cause sidebar** : `BrandingProvider` écrivait `--sidebar-bg` en style inline sur
  `<html>` à partir de la couleur de marque, ce qui écrasait les tokens de thème.
  L'injection inline est supprimée (l'attribut de contraste sidebar est conservé) ;
  la barre latérale suit désormais réellement les tokens par thème.
- **Boutons** : les variantes de `Button` (primaire, secondaire, tertiaire, lien) ne
  utilisent plus l'échelle bleue mais des tokens par thème (`--x-btn-primary-bg`,
  `--x-btn-primary-text`, `--x-btn-accent`, `--x-btn-hover-bg` définis dans
  `themes.css`) : primaire navy/texte blanc en thème clair (conforme au prototype),
  primaire clair/texte sombre en thème sombre, noir sur blanc en RGAA.
- **Accents de navigation** alignés sur le même token : onglets actifs (`TabNav`),
  breadcrumb de dossiers, actions rapides de ligne (`ActionsCell`), sélecteur de mode
  tableau/grille/carte (style segmenté du prototype), hamburger mobile, liens du
  tableau de bord, compteur de filtres.
- **Toujours bleu (assumé)** : l'échelle `xibo-blue` reste la couleur d'accent pour
  les cases à cocher, badges `info`, liens d'aide et éléments de données — un
  éventuel passage complet au navy se ferait via `--brand-primary` et demanderait une
  passe dédiée (lisibilité en thème sombre à revoir).

Vérifications : typecheck OK, eslint 0 erreur, 1098 tests vitest verts (ui, Displays,
Dashboard, layout, BrandingContext), build OK, synchronisé vers `web/app`, instance
relancée et login 200.

### 02/12/2026 — Thèmes sur le menu latéral et le tableau de bord (bascule 2/4) — commit `1bb7ca3f8`

Deuxième étape de la bascule des thèmes. Le menu latéral ne suivait pas les thèmes :
ses couleurs étaient dérivées de la marque (bleu) et forcées en orange en thème sombre.

- **Menu latéral aligné sur les thèmes** : les tokens `--sidebar-*` (global.css) ne
  sont plus dérivés de `--brand-primary` mais définis par thème, selon le prototype —
  clair : surface blanche, texte slate ; sombre : surface `#1e293b` ; RGAA : blanc +
  noir, bordure droite 2px. Suppression du `dark:bg-orange-300` dans `RootLayout` et
  des surcharges `dark:` héritées de l'ancienne sidebar (`SidebarItem`, `SidebarFooter`).
  La surcouche white-label reste possible en redéfinissant `--sidebar-bg`.
- **Tableau de bord** : variantes `dark:` sur `StatusDashboard` (cartes de stats,
  graphiques Display Activity / Bandwidth / Library Usage, Actualités), `IconDashboard`,
  `DashboardRouter` et libellés SVG des graphiques recharts. Surcharges RGAA scopées
  `page-dashboard` (texte noir, bordures noires, surfaces blanches, libellés SVG noirs).
- **Icônes** : le jeu d'icônes lucide (contour) est conservé — cohérent avec le style
  du prototype ; pas de remplacement d'icônes à cette étape.

Vérifications : typecheck OK, eslint 0 erreur, 279 tests vitest verts (layout, sidebar,
dashboard), build production OK, synchronisé vers `web/app`, instance locale répond.

**Reste** : vérification visuelle des 3 thèmes (menu + dashboard) ; logo du header de
sidebar à contrôler en fond sombre selon le branding servi.

### 02/12/2026 — Thèmes sur la vue Écrans (bascule 1/4) — commit `3420b013a`

Première étape de la bascule des thèmes sur l'ensemble du projet (séquence : Écrans →
tableau de bord → vues secondaires → mire de connexion). Le thème sombre et le thème
RGAA sont désormais suivis par l'ensemble de la vue Écrans (Displays) :

- **Composants partagés passés aux variantes `dark:`** (le sombre existait via la classe
  `.dark` mais ces composants restaient en couleurs claires codées en dur) :
  `DataTable` (surface, en-têtes, cellules, ligne sélectionnée, écran vide, overlay de
  chargement), `DataTablePagination` (menu de taille de page, numéros de page),
  `DataTableOptions` (menu colonnes, sélecteur de mode tableau/grille/carte),
  `DataTableBulkActions`, `FolderSidebar`, `FolderBreadCrumb`, `TabNav`,
  `CheckboxCell`, champ de recherche et zone de chargement de la page `Displays`.
- **Thème RGAA** : surcharges dans `themes.css` scopées par la classe `page-displays`
  (posée sur la racine de la page) — texte intégralement noir, bordures noires,
  cadre 2px autour du tableau, séparateur d'en-têtes 2px, champ de recherche à
  bordure 2px, surfaces grises repassées en blanc.
- Conséquence volontaire : ces composants étant partagés, les autres pages à tableau
  (Layouts, Médias, Campagnes…) profitent des mêmes variantes sombres ; chaque page
  reste à vérifier visuellement lors de sa propre étape.

Vérifications : typecheck OK, eslint 0 erreur, 880 tests vitest verts (page Displays,
table, ui), build production OK, synchronisé vers `web/app`.

**Reste sur cette vue** : modales (portal hors de la page, passe générique prévue) et
aperçu de capture d'écran ; vérification visuelle des 3 thèmes sur l'instance.

### 02/12/2026 — Fondations du design system IHM (3 thèmes, badges haute visibilité) — commit `7cec4fe79`

Application de la direction artistique validée sur prototype (`prototypes/refonte-ihm.html`)
aux fondations du frontend React réel, en gardant intact l'existant :

- **Tokens 3 thèmes** (`frontend/src/styles/themes.css`) : clair, sombre, RGAA pilotés par
  `data-theme` sur `<html>` ; la classe `.dark` est conservée pour la variante Tailwind ;
  le RGAA reste sur surfaces claires (contraste renforcé, focus clavier 3px + offset 3px,
  badges noir/blanc à bordure 2px, aucune information portée par la seule couleur).
- **`useTheme`** étendu à 3 thèmes avec persistance `localStorage` et initialisation avant
  premier rendu des deux SPAs (app et login).
- **`ThemeSwitcher`** refondu en contrôle segmenté accessible (`aria-pressed`), monté dans
  la barre supérieure de l'application et en haut à droite de la page de connexion ;
  clés i18n ajoutées (`Login.php` + `locale/fr.po`).
- **`Badge`** haute visibilité (bordure colorée 1.5px, fond teinté, icône SVG + libellé
  pour `success`/`warning`/`danger`) : adopté automatiquement par tous les tableaux via
  `StatusCell` (Displays, Playlists, Media, Schedule, Reporting, Templates…).

Vérifications : typecheck OK, eslint 0 erreur, 549 tests vitest verts (ui, layout, login,
table), build production OK, instance locale vérifiée (sélecteur présent dans le bundle
servi, page de login 200).

**Périmètre restant** (écrans à basculer progressivement sur les tokens, hors fondations) :
rayons de coins normalisés 6–8px, densification des tableaux, drawer de détail écran,
mire de connexion FID. Le prototype reste la référence visuelle.

#### Référentiel visuel — `prototypes/refonte-ihm.html`

Prototype interactif auto-suffisant (un seul fichier HTML, aucune dépendance réseau),
versionné dans le dépôt. S'ouvre directement dans un navigateur (`prototypes/refonte-ihm.html`)
ou est servi par n'importe quel serveur statique. Il documente la cible visuelle de la
refonte : page de connexion (FID + compte local, sélecteur de thème), vue Écrans &amp;
Diffusions (KPIs, tableau dense, filtres de statut, drawer de détail), tableau de bord et
vues secondaires, le tout commutable en direct entre les trois thèmes.

Conventions à respecter lors de la bascule de chaque écran (décisions de design validées) :

- Style industriel sobre : aucune ombre floue marquée, aucun dégradé, aucun effet de
  verre ; bordures nettes de 1px, rayons de coins limités à 6–8px.
- Typographie sans-serif (Inter / système) ; `font-variant-numeric: tabular-nums`
  (utilitaire Tailwind `tabular-nums`) sur horaires, résolutions, durées et compteurs.
- Statuts jamais portés par la seule couleur : toujours icône SVG distincte + libellé
  texte explicite (composant `Badge` — voir plus haut).
- Thème RGAA : contraste maximal (noir/blanc), bordures 2px sur contrôles et badges,
  focus clavier `outline: 3px solid` avec `offset: 3px`, soulignement des états actifs.
- Tableaux denses : en-têtes en petites capitales espacées, lignes cliquables avec
  panneau de détail latéral, actions rapides en bout de ligne.

Séquence de bascule proposée : vue Écrans (la plus utilisée en exploitation), puis
tableau de bord, puis Layouts/Campagnes/Médias/Planification, puis mire de connexion
(bouton FID + sélecteur de thème déjà en place).

### 02/12/2026 — Internationalisation française complète de l'IHM — commit `b4ec151a3`

Passe globale sur les anglicismes de l'interface en français, validée en amont avec la
terminologie « écran » (Display = écran, Display Group = groupe d'écrans), en remplacement
des « afficheur(s) » historiques.

- `locale/fr.po` ajouté au dépôt comme source éditable du fork (généré depuis `fr.mo`,
  puis enrichi) ; mécanisme inchangé : `fr.po` → `msgfmt` → `fr.mo` → `npm run i18n:convert`
  → `frontend/public/locale/langs/fr.json` → build frontend.
- 2 071 chaînes React utilisées via `t()` mais absentes du catalogue ont été traduites
  (audit initial : 3 429 clés utilisées, 2 071 manquantes, 64 identiques EN=FR).
- 95 msgstr PHP contenant « afficheur » harmonisés en « écran » ; 2 chaînes identiques
  EN=FR traduites ; 63 laissées volontairement identiques (termes techniques : API, JSON,
  RSS, URL, CSV, PDF, OAuth, Xibo, HTTP, ID).
- État final : 5 415 messages traduits, 0 msgstr vide, 0 « afficheur » restant
  (`msgfmt --check` sans erreur) ; fr.json servi sur `/app/locale/langs/fr.json` vérifié.
- Limite connue : les clés `t()` construites dynamiquement (template literals) ne sont pas
  détectées par l'extraction et restent en anglais.

### 01/12/2026 — Instance de test locale

Environnement Docker de développement (`docker-compose.dev.yml`) : conteneurs `xibo-dev-web-1`,
`xibo-dev-db-1`, base MySQL `cms` (port 3315), CMS sur http://localhost.

- Les identifiants des comptes de cette instance (comptes CMS, MySQL) ne sont pas
  documentés ici ; ils sont communiqués par un canal séparé. Les mots de passe de
  l'instance de test ont été changés le 04/12/2026 (passe sécurité).
- Application OAuth déclarée dans le CMS pour les scripts : `API-Script-Test`
  (identifiant/secret fournis via variables d'environnement, jamais en dur dans le code).

### 01/12/2026 — Configuration de l'instance

- Layout système `Layout-Systeme-Defaut` (id 9) désigné layout par défaut via l'interface
  d'administration ; l'ancien layout par défaut (id 2) a été supprimé.

### 01/12/2026 — Jeu de données fictives pour l'évaluation ergonomique

Créé exclusivement via l'API REST (aucune écriture directe en base), script idempotent :

- 3 groupes d'utilisateurs avec droits différents, 5 utilisateurs fictifs répartis ;
- 10 médias de test (images générées par script, textes) ;
- 3 layouts publiés (2 régions : widget texte + 2 images chacun) ;
- 2 campagnes regroupant ces layouts ;
- 2 groupes d'écrans virtuels + 2 plannings (eventTypeId 5).

Limite documentée : les plannings sont associés à des groupes d'écrans virtuels (aucun écran
physique requis). Suppression complète possible via le script de nettoyage associé (préfixe
`DEMO-`), pour repartir de zéro.

---

## 5. Sécurité — synthèse des actions (02/12/2026)

### 02/12/2026 — Migration zod 3.x → 4.6.7 (frontend) — commit `07e3ec553`

Corrige GHSA-mrhx-c7xc-m3w5 (épuisement mémoire lors de la validation de collections surdimensionnées).
Adaptations v4 : `ZodError.errors` → `issues` (EditMediaModal), paramètres
`invalid_type_error`/`required_error`/`errorMap` remplacés par le paramètre unifié `error`
(dataset, userGroup, scheduleEvent, displayProfile). Suite vitest complète verte.
Reste : alertes dev-tooling uniquement (zod épinglé en transitive par eslint-plugin-react-compiler).

### 02/12/2026 — Migration pdfjs-dist 2.4 → 6.5.438 — commit `b486d1e7b`

Corrige GHSA-wgrm-67xf-hhpq (exécution de JS arbitraire à l'ouverture d'un PDF malveillant,
affecte <= 4.1.392). L'amont Xibo est encore en 2.4.456 : divergence de fork assumée.
Le build es5 n'existe plus : le bundle player importe le build ESM legacy (`pdf.min.mjs`),
webpack copie `pdf.worker.min.mjs`, `pdf.renderer.min.mjs` (module workers) et les codecs wasm,
et `modules/pdf.xml` enregistre le worker de rendu et le répertoire wasm. Vérifié par build,
validation XML et parsing d'un PDF réel. Audit npm racine : 0 vulnérabilité.

### 02/12/2026 — CI GitHub Actions — commit `54732153c`

`.github/workflows/ci.yml` : quatre jobs (audit composer, PHPUnit, audits npm production,
lint + tests frontend) sur push/PR vers `main` et `Amelioration_sncf`.

### 02/12/2026 — Scan gitleaks

Aucun secret détecté : scan des commits propres au fork et de l'arbre de travail.

---

## 6. Base de référence et rebasage amont (02/12/2026)

### M1 — Rebasage amont : aucun nécessaire

Le tag amont le plus récent, `2026.11.88`, correspond exactement à `631c04d0c`, la base de
notre branche, et `upstream/develop` y est entièrement inclus. Les seuls écarts sont nos
commits CAMPIX. Point à re-vérifier avant chaque évolution majeure
(`git fetch upstream --tags` puis comparaison).

### M2 — Baseline PHPUnit

Exécution dans `xibo-dev-web-1` (le PHP hôte est inutilisable : conflit libstdc++ de
l'extension VS Code). Résultat :

| Suite | Tests | État |
|---|---|---|
| Helper | 218 | Verte |
| Entity + Factory + Middleware | 188 | Verte |
| Storage, Service, Widget, XTR, CapabilityMatrix, Migration | 268 | Verte |
| Controller | 54 | Verte |
| **Xmds** | 73 (39 passent) | **Dépendante de fixtures non fournies** |

Limite documentée `tests/Xmds` : suite d'intégration HTTP qui suppose une base semée
avec la clé serveur `6v4RduQhaw5Q` (codée en dur dans `XmdsHelperTrait`), des polices et
médias de démo et des écrans pré-autorisés. Le provisionnement du conteneur génère une clé
aléatoire (`docker/lib.sh:197`) et ne sème pas ces données : ces tests ne peuvent passer que
dans l'environnement de CI amont. Ce ne sont pas des régressions (aucun chemin de code
touché par nos mises à jour). Sur l'instance de test, la clé serveur a été alignée sur la
valeur attendue par les tests (via `PUT /json/admin`, puis en dernier recours le même
UPDATE de configuration que l'entrypoint lui-même). La CI exclut `tests/Xmds`.

### M3 — Tests du shim tagsinput dans le dépôt

Commit `7a4494bef` : les 26 vérifications jsdom du shim `jquery.xibo-tagsinput` vivent
désormais dans `ui/tests/` (elles étaient auparavant hors dépôt, dans l'espace de travail de
session). Script npm `test:ui` ajouté à la racine.

### M5 — Style PHP

Aucune configuration phpcs/php-cs-fixer dans le dépôt, l'amont n'en a pas non plus :
décision de suivre le style amont à l'œil. À ne rajouter que si plusieurs développeurs
touchent au PHP.

---

## Travaux ouverts (décisions en attente)

- Migration `i18next` (frontend, moderate, saut majeur 26/27).
- Rebasculement amont à surveiller (dernier tag vérifié : 2026.11.88, voir M1).
- Déplacer éventuellement d'autres tests du shim/du build dans le dépôt.
