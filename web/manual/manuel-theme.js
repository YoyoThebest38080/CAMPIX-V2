/*
 * Manuel utilisateur CAMPIX — suivi du thème de l'application.
 *
 * Les pages du manuel sont affichées soit dans une iframe de la SPA
 * (route /manual/:page), soit directement (lien « Manuel utilisateur »
 * du centre d'aide). Dans les deux cas, le thème courant est porté par
 * localStorage['campix-theme'] et par l'attribut data-theme du <html>
 * parent. Ce script recopie cet état sur le <html> de la page, puis
 * suit les changements (MutationObserver côté parent + event storage).
 */
(function () {
  'use strict';

  var STORAGE_KEY = 'campix-theme';
  var THEMES = ['light', 'dark', 'rgaa'];

  function normalize(value) {
    return THEMES.indexOf(value) !== -1 ? value : null;
  }

  function currentTheme() {
    try {
      var stored = normalize(window.localStorage.getItem(STORAGE_KEY));
      if (stored) return stored;
    } catch (e) {
      /* stockage indisponible */
    }
    try {
      var parent = window.parent;
      if (parent && parent.document && parent.document !== document) {
        var attr = normalize(
          parent.document.documentElement.getAttribute('data-theme'),
        );
        if (attr) return attr;
      }
    } catch (e) {
      /* parent non accessible (origine différente) */
    }
    return 'light';
  }

  function apply(theme) {
    document.documentElement.setAttribute('data-theme', theme);
  }

  apply(currentTheme());

  try {
    var parent = window.parent;
    if (parent && parent.document && parent.document !== document) {
      var observer = new MutationObserver(function () {
        apply(currentTheme());
      });
      observer.observe(parent.document.documentElement, {
        attributes: true,
        attributeFilter: ['data-theme'],
      });
    }
  } catch (e) {
    /* iframe cross-origin ou parent absent */
  }

  window.addEventListener('storage', function (e) {
    if (e.key === STORAGE_KEY) apply(currentTheme());
  });
})();
