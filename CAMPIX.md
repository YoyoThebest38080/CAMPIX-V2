# CAMPIX — Document de référence

Fork du CMS Xibo, branche de travail `Amelioration_sncf`.

Ce document décrit l'état courant du projet. L'historique détaillé des modifications
est dans [CHANGELOG.md](CHANGELOG.md) — toute nouvelle entrée datée s'y ajoute.

---

## 1. Base amont (point 2 de la passe maintenabilité)

- **Version de base du fork : Xibo CMS 4.5.6** (tag local `4.5.6`). L'import initial
  (« Start main from the current release code ») est le snapshot de la release, pas
  un checkout d'un commit amont précis : le code contient donc bien les éléments de
  la 4.5.6 (BrandService, DisplayClaim, etc.).
- **Règle de resynchro** : un rebasage vers une version amont se fait depuis le tag
  de release correspondant (pas depuis `main` amont). Dernière publication amont
  connue : Xibo CMS 2026.11.88 — rebasage non décidé, voir CHANGELOG, section
  obsolescence.
- Tout écart au code amont doit rester localisable : les modifications du cœur sont
  listées dans CHANGELOG.md.

## 2. Image de déploiement (point 1 de la passe maintenabilité)

- `docker-compose.yml` : le service `cms-web` construit désormais l'image du fork
  (`build: .` sur le Dockerfile du dépôt) au lieu de tirer
  `ghcr.io/xibosignage/xibo-cms:stable` — les modifications du dépôt partent donc
  bien en déploiement.
- **Publication** : le job CI `docker-image` construit et publie l'image sur le GHCR
  du dépôt à chaque push sur `Amelioration_sncf` ou `main` :
  `ghcr.io/yoyothebest38080/campix-cms` (tags `latest` et SHA de commit). Le
  `GITHUB_TOKEN` fourni par GitHub suffit, aucun secret à configurer.
- En production, référencer une empreinte d'image précise (tag SHA) plutôt que
  `latest` une fois la version cible choisie.

## 3. Configuration de marque (point 3 de la passe maintenabilité)

Principe : le cœur ne contient pas de valeur SNCF en dur non surchargeable.

- `Login.php` : nom d'application, URL de support et URL de source passent par
  `getThemeConfig()` (défauts dans `ConfigService::loadTheme()`, surchargeables par
  un BrandService).
- **Mail de feedback** (« Aide et assistance ») : réglage CMS `mail_to` (table
  `setting`), sinon variable d'environnement `CMS_FEEDBACK_TO` (PassEnv Apache,
  `docker-compose.yml`, `.env.template`), sinon la boîte DSNU par défaut.
- **Liens frontend** (SharePoint DSNU, mailto feedback) : centralisés dans
  `frontend/src/config/branding.ts`, surchargeables au build via
  `VITE_TRAINING_URL` / `VITE_FEEDBACK_EMAIL`.

## 4. Authentification double : compte local / FID

La mire propose les deux modes, conformément au prototype : bouton
« Se connecter avec FID » au-dessus du formulaire compte local (voir
CHANGELOG 04/12 pour l'implémentation de la mire).

- **Mécanisme** : natif Xibo — `web/index.php:94` branche l'authentification
  définie dans `web/settings.php`, qui inclut `custom/settings-custom.php`.
  La FID parle SAML : `SAMLAuthentication` (routes `/saml/*`,
  provisionnement, groupes) fait le travail, aucun code spécifique à écrire.
- **Dev** : `custom/settings-custom.php` (ignoré par git) active le SAML avec
  des valeurs IdP factices et `showLoginPage => true` — le bouton s'affiche,
  le formulaire local reste fonctionnel, la connexion SSO n'aboutit pas tant
  que les vraies valeurs de recette ne sont pas en place. Droits requis :
  lisible par `www-data` (644/755), sinon l'`include` échoue silencieusement.
- **Déconnexion** : le menu SPA appelle `/saml/logout`, qui sans SLO se replie
  sur le logout local ; `User.php` ne masque le bouton que hors mode double
  (voir CHANGELOG 04/12).
- **Production** : rendre le template `docker/tmp/settings-custom.php.j2`,
  y ajouter `'showLoginPage' => true` et `workflow.name = 'FID'`, puis
  renseigner entityId/URLs/certificat de la FID recette. Avec
  `jit => false`, chaque utilisateur doit préexister dans le CMS avec
  `UserName = cn` (à valider : unicité/stabilité de `cn`, sinon basculer
  `field_to_identify` sur `email` ou activer `jit`).
- **Recette** : la FID doit pouvoir joindre `https://<fqdn>/saml/acs` —
  impossible depuis l'environnement de dev local (127.0.0.1) sans tunnel.

## 5. Dette connue (points 4 et 5 de la passe maintenabilité)

À traiter par ordre de priorité, chacun est un chantier autonome :

1. **PHPStan** : niveau 2 avec ~782 entrées de baseline. Monter le niveau
   progressivement en régénérant la baseline par domaine.
2. **Pas de tests de bout en bout sur l'upload** : la chaîne chunked/retry est
   couverte par tests unitaires PHP (BlueImp, XiboUploadHandler) et vitest
   (mediaApi), mais aucun test E2E navigateur. Candidat : Playwright.
3. **`ScheduleEventModal.tsx` : 2 745 lignes** — à découper par étapes du wizard
   (risque moyen, gain de maintenabilité élevé).
4. **Double pile webpack/Vite** : la racine conserve le build webpack et l'ancienne
   UI. Retirer la pile morte quand la refonte React couvre tous les écrans servis
   (vérifier les routes PHP avant).
5. **61 TODO** dans lib/ et frontend/src — à trier : amont à préserver vs actions.

## 6. CI

Workflow unique `.github/workflows/ci.yml` : construction de l'image CMS,
audits composer/npm (échec sur high/critical), PHPUnit, PHPStan (baseline),
eslint + vitest. Les actions sont épinglées par empreinte SHA ; exception
documentée en tête de fichier pour `shivammathur/setup-php`.

## Travaux ouverts (décisions en attente)

- Migration `i18next` (frontend, moderate, saut majeur 26/27).
- Rebasculement amont à surveiller (dernier tag vérifié : 2026.11.88, voir section 1).
- Déplacer éventuellement d'autres tests du shim/du build dans le dépôt.
