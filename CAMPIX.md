# CAMPIX — Journal des modifications

Ce document recense les modifications apportées au projet CAMPIX-V2 (fork du CMS Xibo 4.5.6,
branche de travail `Amelioration_sncf`), par ordre logique : obsolescence, technique,
performance, fonctionnel. Chaque entrée est datée et renvoie, quand c'est possible, au commit
correspondant.

---

## 1. Gestion de l'obsolescence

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
- **Restant connu** : `pdfjs-dist` 2.4 (high). Migration majeure 2.x → 6.x non faite (saut de
  versions, passage ESM) ; usage limité à `modules/src/player_bundle.js` et `modules/pdf.xml`.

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
(no-op silencieux dans l'originale). Validé par 26/26 tests jsdom et build complet.

### Suivi amont

- Dernière publication amont connue : Xibo CMS 2026.11.88. Rebasculement/rebasage éventuel
  vers cette version : non décidé.

---

## 2. Technique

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

### 01/12/2026 — Builds webpack sur machine à RAM limitée

Le build complet du CMS peut manquer de mémoire sur une machine à 7,9 Go. Le dernier build a été
produit avec `--devtool false` (pas de sourcemap) pour éviter l'OOM. Assets servis vérifiés
(HTTP 200 sur `vendor.bundle.min.js`, login CMS fonctionnel).

---

## 4. Fonctionnel

### 01/12/2026 — Instance de test locale

Environnement Docker de développement (`docker-compose.dev.yml`) : conteneurs `xibo-dev-web-1`,
`xibo-dev-db-1`, base MySQL `cms` (root/root, port 3315), CMS sur http://localhost.

- Comptes : `xibo_admin` / `password` (compte de développement par défaut),
  `7210856M` / `SNCF2026` (super administrateur créé sur cette instance de test uniquement).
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

## Travaux ouverts (décisions en attente)

- Migration `pdfjs-dist` 2.x → 6.x (dernière vulnérabilité npm racine, saut majeur + ESM).
- Migration `zod` 3.x → 4.x et `i18next` (frontend).
- Rebasculement vers Xibo amont 2026.11.88.
- Déplacer éventuellement les tests jsdom du shim tagsinput dans le dépôt (ex. `ui/tests/`).
