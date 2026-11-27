/** K8-CL-R2.3-01 · El carregador del paquet trossejat fora dels optimitzadors de JavaScript.
 *  carregadorDelPaquet.js calcula la carpeta dels mòduls amb new URL('./', script.src): si
 *  SiteGround Speed Optimizer, Autoptimize, WP Rocket o LiteSpeed Cache el combinen o en
 *  servixen una còpia minificada amb un altre nom, dist/trossos/ ja no es troba i l'App no
 *  arrenca. La declaració en línia (SocDePobleConfig) va just abans del bundle i tampoc no es
 *  combina. Els noms dels filtres són els de la font pública de cada connector (261127).
 *  K8b-CL-R2.3-01 · La variant del directori de WordPress.org (monolítica) depén de React del
 *  nucli: si un optimitzador combina React al final de la pàgina i deixa el bundle exclòs al seu
 *  lloc, el bundle s'executa abans que React i l'App no arrenca. Les dependències registrades del
 *  handle, recursivament, també queden fora i en el seu ordre; el camí de WP Rocket va escapat.
 *  La prova estàtica no necessita PHP; la de comportament, sí (PHP_BIN o WordPress Studio). */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ARREL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const MARCATGE = path.join(ARREL, 'wordpress-plugin/includes/marcatge.php');
const FIXTURE = path.join(ARREL, 'tests/fixtures/enxufe-optimitzadors.php');
const studio = path.join(os.homedir(), '.studio/php-bin');
const PHP = [process.env.PHP_BIN, 'php', ...(fs.existsSync(studio) ? fs.readdirSync(studio).sort().reverse().map((v) => path.join(studio, v, 'php')) : [])]
  .filter(Boolean).find((bin) => spawnSync(bin, ['-v'], { timeout: 5000 }).status === 0);
const OPCIONS = { skip: !PHP && 'PHP absent (PHP_BIN o WordPress Studio).' };

/* Ganxo de cada connector → què ha de portar el callback. */
const GANXOS = {
  sgo_js_minify_exclude: /SOCDEPOBLE_ENXUFE_HANDLE/,
  sgo_javascript_combine_exclude: /SOCDEPOBLE_ENXUFE_HANDLE/,
  sgo_javascript_combine_excluded_inline_content: /'SocDePobleConfig'/,
  autoptimize_filter_js_exclude: /SOCDEPOBLE_ENXUFE_BUNDLE[\s\S]*'SocDePobleConfig'|'SocDePobleConfig'[\s\S]*SOCDEPOBLE_ENXUFE_BUNDLE/,
  autoptimize_filter_js_consider_minified: /SOCDEPOBLE_ENXUFE_BUNDLE/,
  rocket_exclude_js: /SOCDEPOBLE_ENXUFE_FITXER/,
  rocket_excluded_inline_js_content: /'SocDePobleConfig'/,
  litespeed_optimize_js_excludes: /SOCDEPOBLE_ENXUFE_BUNDLE|'SocDePobleConfig'/
};

/** El cos de la funció PHP `nom` de marcatge.php ('' si no hi és). */
function cosDe(text, nom) {
  const inici = text.search(new RegExp(`^function ${nom}\\(`, 'm'));
  if (inici < 0) return '';
  const fi = text.indexOf('\n}\n', inici);
  return fi < 0 ? '' : text.slice(inici, fi + 2);
}

test('marcatge.php enganxa, fora de cap guarda, els filtres d\'exclusió dels quatre optimitzadors', () => {
  const text = fs.readFileSync(MARCATGE, 'utf8');
  for (const [ganxo, porta] of Object.entries(GANXOS)) {
    const callbacks = [...text.matchAll(new RegExp(`^add_filter\\( '${ganxo}', '(socdepoble_enxufe_\\w+)' \\);$`, 'gm'))].map((m) => m[1]);
    assert.ok(callbacks.length > 0, `cap add_filter( '${ganxo}', … ) a nivell de fitxer`);
    assert.ok(callbacks.some((nom) => porta.test(cosDe(text, nom))), `${ganxo}: el callback no hi afig ${porta.source}`);
  }
  // LiteSpeed aplica la mateixa llista al src i al contingut en línia: hi han d'anar tots dos.
  const litespeed = [...text.matchAll(/^add_filter\( 'litespeed_optimize_js_excludes', '(\w+)' \);$/gm)].map((m) => cosDe(text, m[1])).join('\n');
  assert.match(litespeed, /SOCDEPOBLE_ENXUFE_BUNDLE/);
  assert.match(litespeed, /'SocDePobleConfig'/);
  // K8b-CL-R2.3-01 · També les dependències registrades del handle, i el camí de WP Rocket, escapat.
  const callbacksDe = (ganxo) => [...text.matchAll(new RegExp(`^add_filter\\( '${ganxo}', '(\\w+)' \\);$`, 'gm'))].map((m) => cosDe(text, m[1])).join('\n');
  for (const ganxo of ['sgo_js_minify_exclude', 'sgo_javascript_combine_exclude', 'autoptimize_filter_js_exclude', 'rocket_exclude_js', 'litespeed_optimize_js_excludes']) {
    assert.match(callbacksDe(ganxo), /socdepoble_enxufe_(?:camins_)?dependencies\(\)/, `${ganxo}: sense les dependències del handle`);
  }
  assert.match(callbacksDe('rocket_exclude_js'), /preg_quote\( \$cami \)/);
  assert.match(cosDe(text, 'socdepoble_enxufe_dependencies'), /wp_scripts\(\)->registered/);
});

function decisions(...args) {
  const r = spawnSync(PHP, ['-d', 'display_errors=stderr', FIXTURE, MARCATGE, ...args], { encoding: 'utf8', timeout: 10000 });
  assert.equal(r.status, 0, r.error?.message || r.stderr || r.stdout);
  assert.equal(r.stderr, '');
  return JSON.parse(r.stdout);
}

test('control: sense marcatge.php, l\'emulació de cada connector combina o minifica el carregador i la declaració', OPCIONS, () => {
  const d = decisions('sense');
  assert.deepEqual(d.siteground, { minifica_bundle: true, combina_bundle: true, combina_en_linia: true, conserva_els_seus: true });
  assert.deepEqual(d.autoptimize, { combina_bundle: true, combina_en_linia: true, minifica_bundle: true, conserva_els_seus: true });
  assert.deepEqual(d.rocket, { combina_bundle: true, combina_trossos: true, exclou_un_altre: false, combina_en_linia: true, conserva_els_seus: true });
  assert.deepEqual(d.litespeed, { combina_bundle: true, combina_en_linia: true, conserva_els_seus: true });
});

test('amb marcatge.php, cap dels quatre connectors combina, minifica ni reanomena el carregador, i tots conserven les seues exclusions', OPCIONS, () => {
  const d = decisions();
  assert.deepEqual(d.siteground, { minifica_bundle: false, combina_bundle: false, combina_en_linia: false, conserva_els_seus: true });
  assert.deepEqual(d.autoptimize, { combina_bundle: false, combina_en_linia: false, minifica_bundle: false, conserva_els_seus: true });
  assert.deepEqual(d.rocket, { combina_bundle: false, combina_trossos: false, exclou_un_altre: false, combina_en_linia: false, conserva_els_seus: true });
  assert.deepEqual(d.litespeed, { combina_bundle: false, combina_en_linia: false, conserva_els_seus: true });
});

/* K8b-CL-R2.3-01 · Cap optimitzador combina el bundle ni les seues dependències: es queden al
   seu lloc i en l'ordre de WordPress, i només el combinat (el tema) va al final. */
const OPTIMITZADORS = ['siteground', 'autoptimize_cadena', 'autoptimize_array', 'rocket', 'litespeed'];
const REACT = ['react', 'react-dom', 'react-jsx-runtime'];
const ordres = (d) => Object.fromEntries(OPTIMITZADORS.map((nom) => [nom, d.ordre[nom]]));
const tots = (ordre) => Object.fromEntries(OPTIMITZADORS.map((nom) => [nom, ordre]));

test('control de la variant del directori: sense marcatge.php, SiteGround, Autoptimize (sense la seua exclusió de wp-includes/js/dist/), WP Rocket i LiteSpeed combinen React i el bundle', OPCIONS, () => {
  const d = decisions('sense', 'directori');
  const tot = 'combinat:tema+react+react-dom+react-jsx-runtime+socdepoble-before+socdepoble';
  assert.deepEqual(ordres(d), { ...tots([tot]), autoptimize_cadena: [...REACT, 'combinat:tema+socdepoble-before+socdepoble'] });
});

test('variant del directori (React del nucli): ni el bundle ni cap dependència es combinen, i React s\'executa abans que el bundle', OPCIONS, () => {
  const d = decisions('amb', 'directori');
  assert.deepEqual(ordres(d), tots([...REACT, 'socdepoble-before', 'socdepoble', 'combinat:tema']));
  assert.deepEqual(d.sgo_minifica, []);
  assert.deepEqual(d.siteground, { minifica_bundle: false, combina_bundle: false, combina_en_linia: false, conserva_els_seus: true });
  assert.deepEqual(d.rocket, { combina_bundle: false, combina_trossos: false, exclou_un_altre: false, combina_en_linia: false, conserva_els_seus: true });
});

test('les dependències de les dependències també (SCRIPT_DEBUG: react depén de wp-react-refresh-entry, i este de wp-react-refresh-runtime)', OPCIONS, () => {
  const control = decisions('sense', 'directori-debug');
  assert.deepEqual(control.sgo_minifica, ['react', 'react-dom', 'react-jsx-runtime', 'wp-react-refresh-runtime', 'wp-react-refresh-entry', 'socdepoble']);
  const d = decisions('amb', 'directori-debug');
  assert.deepEqual(ordres(d), tots(['wp-react-refresh-runtime', 'wp-react-refresh-entry', ...REACT, 'socdepoble-before', 'socdepoble', 'combinat:tema']));
  assert.deepEqual(d.sgo_minifica, []);
});

test('carpeta amb parèntesis i espai («socdepoble (1)»): WP Rocket rep el camí escapat i com WordPress l\'imprimix (%20), i no combina el bundle ni els trossos', OPCIONS, () => {
  const control = decisions('sense', 'trossejat', 'socdepoble (1)');
  assert.equal(control.rocket.combina_bundle, true);
  const d = decisions('amb', 'trossejat', 'socdepoble (1)');
  assert.deepEqual(d.rocket, { combina_bundle: false, combina_trossos: false, exclou_un_altre: false, combina_en_linia: false, conserva_els_seus: true });
  assert.deepEqual(d.siteground, { minifica_bundle: false, combina_bundle: false, combina_en_linia: false, conserva_els_seus: true });
  assert.deepEqual(d.autoptimize, { combina_bundle: false, combina_en_linia: false, minifica_bundle: false, conserva_els_seus: true });
  assert.deepEqual(d.litespeed, { combina_bundle: false, combina_en_linia: false, conserva_els_seus: true });
  assert.deepEqual(ordres(d), tots(['socdepoble-before', 'socdepoble', 'combinat:tema']));
});
