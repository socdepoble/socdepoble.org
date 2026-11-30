import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/* v1.2.29 · r31 (Onada IDEA-474, T3 Push real) · Paritat entre supabase/config.toml i les ordres de
   desplegament de supabase/README.md. Una funció que el README desplega amb --no-verify-jwt (el cron
   de notifica-xat només porta x-sdp-cron, sense JWT) ha de constar a config.toml amb
   verify_jwt = false: si no, un «supabase functions deploy» sense la bandera la torna a tancar al
   gateway (401) i els avisos del xat es perden en silenci. Lectura de l'arbre, cap xarxa. */
const arrel = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const llig = (rel) => fs.readFileSync(path.join(arrel, rel), 'utf8');

/* Un analitzador tancat (no hi ha cap analitzador TOML a node_modules): qualsevol verify_jwt fora d'una
   secció [functions.<slug>] reconeguda, o qualsevol altra grafia (cometes, claus amb punts), és un error. */
function verifyJwtDeConfig(toml) {
  const mapa = new Map(), estranyes = [];
  let actual = null;
  for (const linia of toml.split('\n')) {
    const net = linia.replace(/#.*$/, '').trim();
    if (!net) continue;
    const seccio = /^\[functions\.([a-z0-9-]+)\]$/.exec(net);
    if (seccio) { actual = seccio[1]; continue; }
    if (net.startsWith('[')) { actual = null; if (/functions/.test(net)) estranyes.push(net); continue; }
    const clau = /^verify_jwt\s*=\s*(true|false)$/.exec(net);
    if (clau && actual && !mapa.has(actual)) mapa.set(actual, clau[1] === 'true');
    else if (/verify_jwt/.test(net)) estranyes.push(net);
  }
  return { mapa, estranyes };
}

function senseJwtAlReadme(md) {
  const noms = new Set();
  for (const m of md.matchAll(/supabase functions deploy ([a-z0-9-]+)([^\n`]*)/g)) {
    if (/(^|\s)--no-verify-jwt(\s|$)/.test(m[2])) noms.add(m[1]);
  }
  return noms;
}

/* Paritat en els dos sentits: el conjunt de verify_jwt = false és EXACTAMENT el de --no-verify-jwt del
   README (cap funció s'obri al gateway sense que el README ho diga), i l'única entrada a true és el relleu. */
function problemes(toml, md, dirs) {
  const { mapa: config, estranyes } = verifyJwtDeConfig(toml), errors = [], publiques = senseJwtAlReadme(md);
  for (const linia of estranyes) errors.push(`grafia no reconeguda a config.toml: ${linia}`);
  for (const nom of publiques) {
    if (config.get(nom) !== false) errors.push(`${nom}: el README la desplega amb --no-verify-jwt i config.toml no diu verify_jwt = false`);
  }
  for (const [nom, valor] of config) {
    if (!dirs.has(nom)) errors.push(`${nom}: declarada a config.toml sense supabase/functions/${nom}`);
    if (valor === false && !publiques.has(nom)) errors.push(`${nom}: config.toml l'obri al gateway (verify_jwt = false) i el README no la desplega amb --no-verify-jwt`);
    if (valor === true && nom !== 'notifica-xat-desperta') errors.push(`${nom}: entrada verify_jwt = true no prevista (el valor per defecte ja és true)`);
  }
  if (config.get('notifica-xat-desperta') !== true) errors.push('notifica-xat-desperta: el relleu públic ha de conservar verify_jwt = true');
  return errors;
}

const TOML = llig('supabase/config.toml');
const README = llig('supabase/README.md');
const DIRS = new Set(fs.readdirSync(path.join(arrel, 'supabase/functions'), { withFileTypes: true })
  .filter((e) => e.isDirectory() && !e.name.startsWith('_')).map((e) => e.name));

test('r31 · config.toml declara verify_jwt = false per a cada funció que el README desplega amb --no-verify-jwt', () => {
  assert.ok(senseJwtAlReadme(README).has('notifica-xat'), 'el README ha de seguir desplegant notifica-xat amb --no-verify-jwt');
  assert.deepEqual(problemes(TOML, README, DIRS), []);
});

test('r31 · mutants: sense notifica-xat, amb verify_jwt = true o amb el relleu obert, la paritat cau', () => {
  const senseNotifica = TOML.replace(/\[functions\.notifica-xat\]\nverify_jwt = false\n/, '');
  assert.notEqual(senseNotifica, TOML);
  assert.match(problemes(senseNotifica, README, DIRS).join('\n'), /^notifica-xat: /m);
  const tancada = TOML.replace(/(\[functions\.notifica-xat\]\nverify_jwt = )false/, '$1true');
  assert.match(problemes(tancada, README, DIRS).join('\n'), /^notifica-xat: /m);
  const relleuObert = TOML.replace(/(\[functions\.notifica-xat-desperta\]\nverify_jwt = )true/, '$1false');
  assert.match(problemes(relleuObert, README, DIRS).join('\n'), /notifica-xat-desperta/);
  assert.match(problemes(`${TOML}\n[functions.fantasma]\nverify_jwt = false\n`, README, DIRS).join('\n'), /fantasma/);
});

test('r31 · mutants: config.toml no pot obrir al gateway una funció que el README no hi obri, ni amb una altra grafia', () => {
  /* La revisora hostil (r31): iaia no es desplega amb --no-verify-jwt; obrir-la ha de caure. */
  assert.match(problemes(`${TOML}\n[functions.iaia]\nverify_jwt = false\n`, README, DIRS).join('\n'), /^iaia: config\.toml l'obri al gateway/m);
  assert.match(problemes(`${TOML}\n[functions."iaia"]\nverify_jwt = false\n`, README, DIRS).join('\n'), /grafia no reconeguda/);
  assert.match(problemes(`${TOML}\nfunctions.iaia.verify_jwt = false\n`, README, DIRS).join('\n'), /grafia no reconeguda/);
  assert.match(problemes(`${TOML}\n[functions.iaia]\nverify_jwt = true\n`, README, DIRS).join('\n'), /^iaia: entrada verify_jwt = true no prevista/m);
});
