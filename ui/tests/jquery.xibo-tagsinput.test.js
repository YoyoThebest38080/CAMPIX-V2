/**
 * Test fonctionnel du shim jquery.xibo-tagsinput.js sous jsdom.
 * Reprend le contrat attendu par les points d'appel du CMS
 * (forms.js, xibo-cms.js, xibo-datatables.js, toolbar.js).
 *
 * Exécution : npm run test:ui (à la racine du dépôt)
 * Prérequis : npm install (racine) et npm install dans frontend/ (pour jsdom).
 */
const path = require('path');

const { JSDOM } = require(path.join(
  __dirname,
  '../../frontend/node_modules/jsdom',
));

const dom = new JSDOM('<!DOCTYPE html><html><body></body></html>', {
  runScripts: 'dangerously',
});
global.window = dom.window;
global.document = dom.window.document;

const $ = require(path.join(__dirname, '../../node_modules/jquery'));
global.jQuery = $;
global.$ = $;
// Dans le bundle réel, ui/bundle_vendor.js pose window.jQuery avant de
// charger le shim ; on reproduit cette condition ici.
dom.window.jQuery = $;
dom.window.$ = $;
// corejs-typeahead : présent dans le bundle vendor réel, requis avant le
// shim pour que $.fn.typeahead existe.
require(path.join(
  __dirname,
  '../../node_modules/corejs-typeahead/dist/typeahead.bundle.js',
));

require(path.join(__dirname, '../src/vendor/jquery.xibo-tagsinput.js'));

// Élément déclaratif créé AVANT le chargement du shim : le callback
// document-ready de l'auto-init s'exécutera dessus.
$('<input type="text" data-role="tagsinput" id="auto"/>').appendTo('body');

let failures = 0;
function check(label, cond) {
  console.log((cond ? 'OK   ' : 'ECHEC') + ' ' + label);
  if (!cond) failures++;
}

// 1. Init avec valeur existante (contrat toolbar.js / templates)
const $input = $('<input type="text" id="tags" value="alpha,beta"/>').appendTo(
  'body',
);
$input.tagsinput();

check('conteneur .bootstrap-tagsinput créé', $('.bootstrap-tagsinput').length === 1);
check('conteneur inséré AVANT le champ', $input.prev().is('.bootstrap-tagsinput'));
check('2 tags initiaux', $('.bootstrap-tagsinput .tag').length === 2);
check('champ caché porte la valeur', $input.val() === 'alpha,beta');
check("champ d'origine masqué", $input.is(':hidden'));
check('input de saisie présent', $('.bootstrap-tagsinput input').length === 1);
check(
  'placeholder copié',
  (() => {
    const $i = $('<input type="text" placeholder="Recherche"/>').appendTo('body');
    $i.tagsinput();
    const ok = $i.prev().find('input').attr('placeholder') === 'Recherche';
    $i.tagsinput('destroy');
    return ok;
  })(),
);

// 2. add / événements
let added = [];
$input.on('itemAdded', (e) => added.push(e.item));
$input.tagsinput('add', 'gamma');
check('add : 3 tags', $('.bootstrap-tagsinput .tag').length === 3);
check('add : val synchronisée', $input.val() === 'alpha,beta,gamma');
check('add : itemAdded déclenché', added.length === 1 && added[0] === 'gamma');

// 3. dédoublonnage par défaut
$input.tagsinput('add', 'gamma');
check('doublon ignoré', $input.val() === 'alpha,beta,gamma');

// 4. add avec options {allowDuplicates:false} (xibo-datatables.js)
$input.tagsinput('add', 'gamma', { allowDuplicates: false });
check('add(tag, {allowDuplicates}) ne duplique pas', $input.val() === 'alpha,beta,gamma');

// 5. beforeItemAdd annulable
const $input2 = $('<input type="text" id="tags2"/>').appendTo('body');
$input2.tagsinput();
$input2.on('beforeItemAdd', (e) => {
  if (e.item === 'interdit') e.cancel = true;
});
$input2.tagsinput('add', 'interdit');
check('beforeItemAdd : annulation respectée', $input2.val() === '' && $('.tag', $input2.prev()).length === 0);

// 6. items()
const items = $input.tagsinput('items');
check("items() renvoie les 3 tags", Array.isArray(items) && items.length === 3);

// 7. remove
$input.tagsinput('remove', 'beta');
check('remove : tag retiré', $input.val() === 'alpha,gamma');
let removed = [];
$input.on('itemRemoved', (e) => removed.push(e.item));
$input.tagsinput('remove', 'alpha');
check('itemRemoved déclenché', removed.length === 1 && removed[0] === 'alpha');

// 8. clear — no-op dans l'original, fonctionnel dans le shim
$input.tagsinput('add', 'delta');
$input.tagsinput('clear');
check("clear vide le champ", $input.val() === '' && $('.tag', $input.prev()).length === 0);

// 9. saisie libre : Enter ajoute (confirmKeys 13)
const $input3 = $('<input type="text" id="tags3"/>').appendTo('body');
$input3.tagsinput();
const inner = $input3.prev().find('input');
inner.val('libre');
inner.trigger(
  $.Event('keypress', { which: 13, target: inner[0], bubbles: true }),
);
check('saisie libre : Enter ajoute le tag', $input3.val() === 'libre');

// 10. XSS : libellé hostile inséré en textNode, jamais en HTML
const $input4 = $('<input type="text" id="tags4"/>').appendTo('body');
$input4.tagsinput();
const payload = '<img src=x onerror=window.__xss=1>';
$input4.tagsinput('add', payload);
check(
  'XSS : aucun élément <img> créé',
  $('.bootstrap-tagsinput img').length === 0 && !window.__xss,
);
check(
  'XSS : le libellé est affiché en texte brut',
  $('.bootstrap-tagsinput .tag').last().text().startsWith('<img'),
);

// 11. destroy (forms.js : destroy puis ré-init)
const $before = $input4.prev();
$input4.tagsinput('destroy');
check('destroy : conteneur retiré', !document.body.contains($before[0]));
check('destroy : champ réaffiché', $input4.is(':visible') || $input4.css('display') !== 'none');
$input4.tagsinput();
check('ré-init après destroy fonctionne', $input4.prev().is('.bootstrap-tagsinput'));

// 12. typeaheadjs : array [config, dataset] (forms.js)
const $input5 = $('<input type="text" id="tags5"/>').appendTo('body');
$input5.tagsinput({
  typeaheadjs: [{ hint: true, highlight: true }, { name: 'tags', displayKey: 'tag', valueKey: 'tag', source: function() {} }],
});
check('typeaheadjs (array) : init sans erreur', $input5.prev().find('.tt-input, input').length >= 1);

// 13. typeaheadjs : dataset seul (xibo-cms.js)
const $input6 = $('<input type="text" id="tags6"/>').appendTo('body');
$input6.tagsinput({
  typeaheadjs: { name: 'tags', displayKey: 'tag', valueKey: 'tag', source: function() {} },
});
check('typeaheadjs (dataset seul) : init sans erreur', $input6.prev().length === 1);

// 14. auto-init déclaratif (data-role=tagsinput) — le callback ready de
// jQuery s'exécute de façon asynchrone, on laisse le tour d'événements passer.
setTimeout(() => {
  check(
    'auto-init data-role=tagsinput',
    $('#auto').data('tagsinput') !== undefined &&
      $('#auto').prev().is('.bootstrap-tagsinput'),
  );

  console.log('');
  if (failures > 0) {
    console.log(failures + ' test(s) en échec');
    process.exit(1);
  }
  console.log('Tous les tests passent.');
  process.exit(failures > 0 ? 1 : 0);
}, 100);
