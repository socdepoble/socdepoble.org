import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import configNatiu, {
  DIRECTORI_NATIU,
  ENLLAC_FONTS_LOCALS,
  ENTRADA_NATIVA,
  ESQUEMA_GOOGLE_PENDENT,
  FONTS_LOCALS,
  MODE_NATIU,
  CARES_DEL_XAT_LOCALS,
  CARPETES_NATIVES_SOTA_DEMANDA,
  MITJANS_NATIUS_SOTA_DEMANDA,
  ORIGINALS_CITATS_SENSE_RESOLUTOR,
  RECURSOS_NOMES_DEL_HEAD,
  RECURSOS_QUE_L_APP_NO_LLIG,
  SUBSTITUCIONS_NATIVES,
  cspNativa,
  errorsEntornNatiu,
  errorsGoogleIos,
  heretadesDelLloc,
  indexNatiuPlugin,
  nomsDeclarats,
  politicaDeMitjansNativa,
  politicaDeMitjansNativaDelReceptari,
  segellNatiuPlugin,
  transformaIndexNatiu,
  ORIGEN_MANIFEST_VERSIO
} from '../vite.natiu.config.js';
import { PROPIS_DEL_LLOC, esHostLocal, politicaDeMitjans, recursosDelPlugin } from '../vite.standalone.config.js';
import { MITJANS_EXTERNS_DEL_DIRECTORI, bessonaDe } from '../src/config/politicaDeMitjans.js';
import { esquemaInvertitDeGoogleIos } from '../src/config/publicCredentials.js';
import { SEGELL } from '../scripts/botigues/entorn.mjs';
import { trossDArrencada } from '../tooling/vite/trossos-arrencada.mjs';
import { mesura } from '../tooling/gates/pressupost-paquet.mjs';
import { ORIGEN_PUBLIC_PER_DEFECTE } from '../src/config/origenPublic.js';
import { URL_MANIFEST_VERSIO } from '../src/natiu/actualitzacioAppNativa.js';

/* El build de l'app nativa (ARQUITECTURA.txt §4.4 i §5, 261003) es prova amb
   FIXTURES, com tests/standalone-build.test.mjs: les peces pures sobre
   l'index.html REAL del repositori i entorns sintètics. Les eixides reals
   (dist-natiu/ i wordpress-plugin/dist/) només es miren si existixen; si no,
   la prova diu per què se l'ha saltat. Mai passen en silenci. Fase D (261020,
   revisió) · Tampoc no passen sobre una eixida més vella que el que proven:
   se salten dient quin fitxer és més nou. */

const ARREL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const INDEX = fs.readFileSync(path.join(ARREL, 'index.html'), 'utf8');
const PUBLIC = path.join(ARREL, 'public');
const CLAU_POLITICA = 'import.meta.env.SDP_POLITICA_DE_MITJANS';
const ORIGEN = 'https://abcdefghijklmnop.supabase.co';
const WSS = 'wss://abcdefghijklmnop.supabase.co';
const CLAU = 'sb_publishable_' + 'fixturesintetica';
const TENANT = '11111111-2222-3333-4444-555555555555';
// Compost a trossos: cap porta que llija tests/ no ha de prendre això per un import.
const CAP = ['@capa', 'citor'].join('');

/** Les directives d'una CSP: { nom: [fonts] }. */
function directives(csp) {
  return Object.fromEntries(csp.split(';').map((d) => d.trim()).filter(Boolean)
    .map((d) => { const [nom, ...fonts] = d.split(/\s+/); return [nom, fonts]; }));
}

/** El contingut de l'única meta CSP d'un HTML. */
function cspDe(html) {
  const metes = [...html.matchAll(/<meta http-equiv="Content-Security-Policy" content="([^"]*)">/g)];
  assert.equal(metes.length, 1, 'una sola meta CSP');
  return metes[0][1];
}

/* Gauntlet v1.2.30 DIETA-04 · Cert si `rel` (relatiu a public/) no viatja a l'app perquè és sota demanda: penja
   d'una carpeta externa i no és cap dels fitxers locals de la política (les cares del Xat). */
const esSotaDemanda = (rel, politica) => politica.externs.some((prefix) => rel.startsWith(prefix)) && !(politica.locals ?? []).includes(rel);

/** Camins absoluts de tots els fitxers de `directori` amb una extensió de `extensions`. */
function fitxersAmb(directori, extensions) {
  const eixida = [];
  const recorre = (abs) => {
    for (const entrada of fs.readdirSync(abs, { withFileTypes: true })) {
      const fill = path.join(abs, entrada.name);
      if (entrada.isDirectory()) recorre(fill);
      else if (extensions.some((ext) => entrada.name.endsWith(ext))) eixida.push(fill);
    }
  };
  recorre(directori);
  return eixida.sort();
}

/* Fase D (261020, L10) · Una eixida més vella que la config o que els recursos de
   public/ que viatgen no diu res de l'arbre d'ara: es salta, dient per què.
   Fase D (261020, revisió) · «Viatgen» amb les mateixes regles que el connector
   natiu (vite.natiu.config.js): sense els índexs que l'app no llig
   (RECURSOS_QUE_L_APP_NO_LLIG, que `npm run build` reescriu sempre) ni els
   originals que la política nativa substituïx per la bessona. Abans, un build
   web darrere de build:natiu saltava totes les proves de dist-natiu/. */
function distNatiuVigent(t, arrel = ARREL) {
  const index = path.join(arrel, DIRECTORI_NATIU, 'index.html');
  if (!fs.existsSync(index)) { t.skip('cal npm run build:natiu: dist-natiu/ no existix en este arbre'); return false; }
  const quan = fs.statSync(index).mtimeMs;
  const publicDir = path.join(arrel, 'public');
  let viatgen = [];
  if (fs.existsSync(publicDir)) {
    const politica = politicaDeMitjansNativaDelReceptari(politicaDeMitjans('autonom', { directori: publicDir }));
    const substituits = new Set(politica.bessones);
    viatgen = recursosDelPlugin(publicDir)
      .filter((rel) => !RECURSOS_QUE_L_APP_NO_LLIG.includes(rel) && !RECURSOS_NOMES_DEL_HEAD.includes(rel) && !substituits.has(rel) && !esSotaDemanda(rel, politica))
      .map((rel) => path.join(publicDir, rel));
  }
  const mesNou = mesNouQue(quan, [path.join(arrel, 'vite.natiu.config.js'), ...viatgen]);
  if (mesNou) { t.skip(`dist-natiu/ és anterior a ${path.relative(arrel, mesNou)}: torna a compilar`); return false; }
  return true;
}

/** El primer camí d'`entrades` modificat després de `quan` (mtimeMs), o null. */
function mesNouQue(quan, entrades) {
  return entrades.find((f) => fs.statSync(f).mtimeMs > quan) ?? null;
}

/* Fase D (261020, revisió) · Una eixida web (dist/, wordpress-plugin/dist/) més
   vella que la frontera nativa no en pot dir res: les dependències
   (package-lock.json, d'on ve el connector d'entrada social) i el codi de
   src/natiu/ sense les proves. */
function fronteraNativa(arrel = ARREL) {
  const natiu = path.join(arrel, 'src', 'natiu');
  const codi = fs.existsSync(natiu)
    ? fs.readdirSync(natiu).filter((nom) => /\.jsx?$/.test(nom) && !nom.includes('.test.')).sort().map((nom) => path.join(natiu, nom))
    : [];
  return [path.join(arrel, 'package-lock.json'), ...codi].filter((f) => fs.existsSync(f));
}

/** El .js més recent d'una eixida: quan es va compilar per última vegada. */
const compilatAl = (js) => Math.max(...js.map((f) => fs.statSync(f).mtimeMs));

/* ─────────────────────── transformaIndexNatiu ─────────────────────── */

test('index.html real: cada text que el build natiu substituïx hi és, i una sola vegada', () => {
  // 9 des del 261004: el lloc ja porta les fonts de casa i no hi ha Google Fonts a substituir.
  // 10 des de K24-ARB-NAT-02: el full del cos pre-renderitzat (ssr-body.css) tampoc no hi va.
  assert.equal(SUBSTITUCIONS_NATIVES.length, 10);
  assert.ok(SUBSTITUCIONS_NATIVES.every(({ cerca }) => !cerca.includes('fonts.g')), 'cap substitució de Google Fonts');
  assert.ok(Object.isFrozen(SUBSTITUCIONS_NATIVES) && SUBSTITUCIONS_NATIVES.every(Object.isFrozen));
  for (const { que, cerca, fins } of SUBSTITUCIONS_NATIVES) {
    assert.equal(INDEX.split(cerca).length, 2, `${que}: «${cerca}»`);
    if (fins) assert.ok(INDEX.indexOf(fins, INDEX.indexOf(cerca)) > -1, `${que} es tanca amb «${fins}»`);
  }
});

test('transformaIndexNatiu sobre l\'index.html real: entrada nativa, CSP del §4.4, fonts locals i cap rastre de la PWA', () => {
  const html = transformaIndexNatiu(INDEX, { origenBackend: ORIGEN });
  assert.equal(ENTRADA_NATIVA, '/src/natiu/entrada.jsx');
  assert.equal(html.split('<script type="module" src="/src/natiu/entrada.jsx"></script>').length, 2);
  assert.ok(!html.includes('/src/main.jsx'));

  const d = directives(cspDe(html));
  assert.deepEqual(Object.keys(d).sort(), ['base-uri', 'connect-src', 'default-src', 'font-src', 'frame-src', 'img-src', 'media-src', 'object-src', 'script-src', 'style-src', 'worker-src']);
  assert.deepEqual(d['connect-src'], ["'self'", 'data:', ORIGEN, WSS, ORIGEN_MANIFEST_VERSIO],
    'data: per a les tres pujades amb fetch(dataUrl), el backend i (R32.3) el manifest de versió de socdepoble.org');
  // R32.3 · L'origen del manifest és l'origen públic i és on el detector de l'App el llig.
  assert.equal(ORIGEN_MANIFEST_VERSIO, ORIGEN_PUBLIC_PER_DEFECTE);
  assert.equal(new URL(URL_MANIFEST_VERSIO).origin, ORIGEN_MANIFEST_VERSIO);
  assert.deepEqual(d['worker-src'], ["'none'"]);
  assert.deepEqual(d['script-src'], ["'self'"]);
  assert.deepEqual(d['style-src'], ["'self'", "'unsafe-inline'"]);
  assert.deepEqual(d['default-src'], ["'self'", 'data:', 'blob:']);
  assert.deepEqual(d['img-src'], ["'self'", 'data:', 'blob:', 'https:']);
  // Gauntlet 261022_0225 (crítica Claude, MEDIA-2) · Les notes de veu i els vídeos del xat (URL signades del Storage).
  assert.deepEqual(d['media-src'], ["'self'", 'data:', 'blob:', 'https:']);
  assert.deepEqual(d['font-src'], ["'self'", 'data:']);
  assert.deepEqual(d['frame-src'], ["'self'", 'https://www.youtube-nocookie.com', 'https://www.openstreetmap.org']);
  assert.deepEqual(d['object-src'], ["'none'"]);
  assert.deepEqual(d['base-uri'], ["'self'"]);

  for (const vetat of ['fonts.googleapis.com', 'fonts.gstatic.com', 'rel="manifest"', 'manifest.webmanifest', 'apple-mobile-web-app',
    'mobile-web-app-capable', 'display-mode: standalone', 'Fase 0', 'localhost', '127.0.0.1', "'unsafe-eval'"]) {
    assert.ok(!html.includes(vetat), vetat);
  }
  assert.equal(FONTS_LOCALS, '/fonts/noto-sans.css');
  assert.equal(ENLLAC_FONTS_LOCALS, '<link rel="stylesheet" href="/fonts/noto-sans.css" />');
  assert.equal(html.split('<link rel="stylesheet" href="/fonts/noto-sans.css" />').length, 2);

  // La resta queda intacta, també les fonts de casa i el seu preload: només es
  // lleven 10 línies i en canvien 2 (entrada i CSP).
  // v1.2.29 · IDEA-466 (Mestre, 30-11-2026) · El <title> és el títol base canònic (CAP_SOCIAL_BASE), també a l'app nativa.
  for (const intacte of ['<meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />',
    '<meta name="theme-color" content="#fff4ef" />', '<link rel="apple-touch-icon" href="/apple-touch-icon.png" />',
    '<link rel="icon" type="image/png" sizes="192x192" href="/icona-app-192.png" />', '<title>Sóc de Poble · Portal de Pobles Connectats</title>', '<div id="root"></div>',
    ENLLAC_FONTS_LOCALS, '<link rel="preload" href="/fonts/o-0bIpQlx3QUlC5A4PNB6Ryti20_6n1iPHjc5a7duw.woff2" as="font" type="font/woff2" crossorigin />']) {
    assert.ok(html.includes(intacte), intacte);
  }
  const abans = new Set(INDEX.split('\n'));
  const noves = html.split('\n').filter((linia) => !abans.has(linia));
  assert.equal(noves.length, 2, noves.join('\n'));
  assert.equal(INDEX.split('\n').length - html.split('\n').length, 10);
});

test('si index.html canvia, transformaIndexNatiu llança: res de substitucions a cegues', () => {
  // Sense cada un dels textos esperats.
  for (const { que, cerca } of SUBSTITUCIONS_NATIVES) {
    assert.throws(() => transformaIndexNatiu(INDEX.replace(cerca, ''), { origenBackend: ORIGEN }),
      (error) => /index\.html ja no porta/.test(error.message) && error.message.includes(que), que);
  }
  // Un text repetit: la substitució seria ambigua.
  const manifest = '<link rel="manifest" href="/manifest.webmanifest" />';
  assert.throws(() => transformaIndexNatiu(INDEX.replace('</head>', `${manifest}\n</head>`), { origenBackend: ORIGEN }), /més d'una vegada/);
  // Una línia que també porta una altra cosa no es lleva a mitges.
  assert.throws(() => transformaIndexNatiu(INDEX.replace(manifest, `${manifest}<meta name="x" content="y" />`), { origenBackend: ORIGEN }), /no és sol a la seua línia/);
  // Un comentari de la PWA que perd el tancament: no s'empassa el comentari següent.
  const obertura = SUBSTITUCIONS_NATIVES.find((s) => s.fins).cerca;
  const tancament = INDEX.indexOf('-->', INDEX.indexOf(obertura));
  const senseTancar = INDEX.slice(0, tancament) + INDEX.slice(tancament + 3);
  assert.ok(senseTancar.indexOf('<!--', INDEX.indexOf(obertura) + 1) > -1, 'la fixture té un altre comentari després');
  assert.throws(() => transformaIndexNatiu(senseTancar, { origenBackend: ORIGEN }), /no es tanca/);
  // Un altre enllaç a Google Fonts que algú afig: l'eixida el delata.
  assert.throws(() => transformaIndexNatiu(INDEX.replace('</head>', '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Altra">\n</head>'), { origenBackend: ORIGEN }),
    /encara porta Google Fonts/);
  assert.throws(() => transformaIndexNatiu(INDEX.replace('</head>', '<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />\n</head>'), { origenBackend: ORIGEN }),
    /encara porta Google Fonts/);
  // Les fonts de casa: si algú les lleva d'index.html, o les repetix, l'app no es compila.
  assert.throws(() => transformaIndexNatiu(INDEX.replace(ENLLAC_FONTS_LOCALS, ''), { origenBackend: ORIGEN }), /fonts de casa exactament una vegada/);
  assert.throws(() => transformaIndexNatiu(INDEX.replace('</head>', `${ENLLAC_FONTS_LOCALS}\n</head>`), { origenBackend: ORIGEN }), /fonts de casa exactament una vegada/);
  // L'eixida no es pot tornar a transformar: ja no és l'index.html del lloc.
  const natiu = transformaIndexNatiu(INDEX, { origenBackend: ORIGEN });
  assert.throws(() => transformaIndexNatiu(natiu, { origenBackend: ORIGEN }), /ja no porta l'entrada del lloc/);
  assert.throws(() => transformaIndexNatiu(undefined, { origenBackend: ORIGEN }), TypeError);
});

test('origenBackend: només un origen https públic i exacte', () => {
  for (const dolent of [undefined, '', 'no és una URL', 'http://abcdefghijklmnop.supabase.co', `${ORIGEN}/`, `${ORIGEN}/rest/v1`,
    'https://localhost', 'https://127.0.0.1:54321', 'https://192.168.1.10', 'https://node.local', WSS,
    'https://usuari:secret@abcdefghijklmnop.supabase.co']) {
    assert.throws(() => cspNativa(dolent), /origenBackend/, String(dolent));
    assert.throws(() => transformaIndexNatiu(INDEX, { origenBackend: dolent }), /origenBackend/, String(dolent));
    assert.throws(() => indexNatiuPlugin({ origenBackend: dolent }), /origenBackend/, String(dolent));
  }
  assert.throws(() => transformaIndexNatiu(INDEX), /origenBackend/);
  // Amb port: el wss porta el mateix host i port.
  assert.deepEqual(directives(cspNativa('https://node.example.org:8443'))['connect-src'],
    ["'self'", 'data:', 'https://node.example.org:8443', 'wss://node.example.org:8443', ORIGEN_MANIFEST_VERSIO]);
});

/* ─────────────────────────── errorsEntornNatiu ─────────────────────────── */

test('errorsEntornNatiu: un entorn net no dona cap error, amb o sense tenant', () => {
  const net = { VITE_SUPABASE_URL: ORIGEN, VITE_SUPABASE_ANON_KEY: CLAU };
  assert.deepEqual(errorsEntornNatiu(net), []);
  assert.deepEqual(errorsEntornNatiu({ ...net, VITE_SUPABASE_URL: `${ORIGEN}/` }), []);
  assert.deepEqual(errorsEntornNatiu({ ...net, VITE_TENANT_ID: TENANT }), []);
  assert.deepEqual(errorsEntornNatiu({ ...net, VITE_TENANT_ID: TENANT.toUpperCase() }), []);
  assert.deepEqual(errorsEntornNatiu({ ...net, VITE_TENANT_ID: '  ' }), [], 'un tenant buit és «sense tenant»');
  assert.deepEqual(errorsEntornNatiu({ ...net, VITE_UMAMI_HOST: '', VITE_UMAMI_WEBSITE_ID: ' ', VITE_GOOGLE_OAUTH_CLIENT_ID: '' }), [], 'buides valen');
  assert.deepEqual(errorsEntornNatiu({ ...net, VITE_GCAL_FONTS: '[]', VITE_DATA_MODE: 'remote' }), [], 'el que no vigila, no ho jutja');
});

test('errorsEntornNatiu: una URL local, http, absent o invàlida dona error', () => {
  const casos = [
    ['http://localhost:54321', /ha de ser https/],
    ['http://abcdefghijklmnop.supabase.co', /ha de ser https/],
    ['https://localhost', /és local/],
    ['https://127.0.0.1:54321', /és local/],
    ['https://192.168.1.5', /és local/],
    ['https://[::1]:54321', /és local/],
    ['https://node.local', /és local/],
    [undefined, /no és una URL vàlida/],
    ['', /no és una URL vàlida/],
    ['supabase', /no és una URL vàlida/]
  ];
  for (const [url, motiu] of casos) {
    const errors = errorsEntornNatiu({ VITE_SUPABASE_URL: url, VITE_SUPABASE_ANON_KEY: CLAU });
    assert.equal(errors.length, 1, String(url));
    assert.match(errors[0], motiu, String(url));
  }
});

test('errorsEntornNatiu: VITE_UMAMI_* i VITE_GOOGLE_OAUTH_CLIENT_ID plens, o un tenant que no és UUID, donen error; tots s\'acumulen', () => {
  const net = { VITE_SUPABASE_URL: ORIGEN, VITE_SUPABASE_ANON_KEY: CLAU };
  const umami = errorsEntornNatiu({ ...net, VITE_UMAMI_WEBSITE_ID: 'abc', VITE_UMAMI_HOST: 'https://umami.example.org', VITE_UMAMI_SHARE_URL: '' });
  assert.equal(umami.length, 2);
  assert.match(umami[0], /^VITE_UMAMI_HOST /);
  assert.match(umami[1], /^VITE_UMAMI_WEBSITE_ID /);
  assert.deepEqual(errorsEntornNatiu({ ...net, VITE_UMAMI_QUALSEVOL: 'x' }).length, 1, 'qualsevol VITE_UMAMI_*');
  const google = errorsEntornNatiu({ ...net, VITE_GOOGLE_OAUTH_CLIENT_ID: '1234-abc.apps.googleusercontent.com' });
  assert.equal(google.length, 1);
  assert.match(google[0], /VITE_GOOGLE_OAUTH_CLIENT_ID/);
  for (const tenant of ['default-tenant', '1234', `${TENANT}x`]) {
    const errors = errorsEntornNatiu({ ...net, VITE_TENANT_ID: tenant });
    assert.equal(errors.length, 1, tenant);
    assert.match(errors[0], /VITE_TENANT_ID/);
  }
  const tot = errorsEntornNatiu({ VITE_SUPABASE_URL: 'http://localhost:54321', VITE_UMAMI_HOST: 'https://u.example.org', VITE_GOOGLE_OAUTH_CLIENT_ID: 'x', VITE_TENANT_ID: 'x' });
  assert.equal(tot.length, 4);
  assert.deepEqual(errorsEntornNatiu(), [errorsEntornNatiu({})[0]]);
});

/* Fase D (261020, tasques 1 i 5) · Els clients OAuth de Google de l'entrada nativa:
   públics, opcionals i mai a VITE_GOOGLE_OAUTH_CLIENT_ID (que continua buida). */
const GOOGLE_WEB = '123-webabc.apps.googleusercontent.com';
const GOOGLE_IOS = '123-iosabc.apps.googleusercontent.com';

test('errorsEntornNatiu: els clients natius de Google, si hi són, amb la forma d\'un client, l\'iOS amb el web i diferents', () => {
  const net = { VITE_SUPABASE_URL: ORIGEN, VITE_SUPABASE_ANON_KEY: CLAU };
  assert.deepEqual(errorsEntornNatiu({ ...net, VITE_NATIU_GOOGLE_WEB_CLIENT_ID: GOOGLE_WEB, VITE_NATIU_GOOGLE_IOS_CLIENT_ID: GOOGLE_IOS }), [], 'els dos, bons');
  assert.deepEqual(errorsEntornNatiu({ ...net, VITE_NATIU_GOOGLE_WEB_CLIENT_ID: GOOGLE_WEB }), [], 'només el web (Android)');
  assert.deepEqual(errorsEntornNatiu({ ...net, VITE_NATIU_GOOGLE_WEB_CLIENT_ID: '', VITE_NATIU_GOOGLE_IOS_CLIENT_ID: '  ' }), [], 'buides');
  for (const [clau, dolent] of [['VITE_NATIU_GOOGLE_WEB_CLIENT_ID', 'web.apps.googleusercontent.com'], ['VITE_NATIU_GOOGLE_IOS_CLIENT_ID', '123-ABC.apps.googleusercontent.com']]) {
    const errors = errorsEntornNatiu({ ...net, VITE_NATIU_GOOGLE_WEB_CLIENT_ID: GOOGLE_WEB, VITE_NATIU_GOOGLE_IOS_CLIENT_ID: GOOGLE_IOS, [clau]: dolent });
    assert.equal(errors.length, 1, clau);
    assert.match(errors[0], new RegExp(`^${clau} no té la forma`));
    assert.ok(!errors[0].includes(dolent), 'l\'error no porta el valor');
  }
  const senseWeb = errorsEntornNatiu({ ...net, VITE_NATIU_GOOGLE_IOS_CLIENT_ID: GOOGLE_IOS });
  assert.equal(senseWeb.length, 1);
  assert.match(senseWeb[0], /VITE_NATIU_GOOGLE_IOS_CLIENT_ID sense VITE_NATIU_GOOGLE_WEB_CLIENT_ID/);
  const mateix = errorsEntornNatiu({ ...net, VITE_NATIU_GOOGLE_WEB_CLIENT_ID: GOOGLE_WEB, VITE_NATIU_GOOGLE_IOS_CLIENT_ID: ` ${GOOGLE_WEB} ` });
  assert.equal(mateix.length, 1);
  assert.match(mateix[0], /dos clients diferents/);
});

/* D-10 (pla 261101_1246, BOT-A3) · src/natiu/entrada.jsx només encén «Continua amb Apple»
   amb VITE_APPLE_OAUTH_ACTIU exactament 'true'. Un valor ambigu l'amagaria sense avís:
   el build el rebutja abans de compilar. Absent, buit o 'false': apagat i sense error. */
test('errorsEntornNatiu: VITE_APPLE_OAUTH_ACTIU, si hi és, només true o false', () => {
  const net = { VITE_SUPABASE_URL: ORIGEN, VITE_SUPABASE_ANON_KEY: CLAU };
  for (const valor of [undefined, '', 'true', 'false']) {
    assert.deepEqual(errorsEntornNatiu({ ...net, VITE_APPLE_OAUTH_ACTIU: valor }), [], String(valor));
  }
  for (const valor of ['1', 'yes', 'TRUE', 'True', ' true', 'true ', 'sí', '0']) {
    const errors = errorsEntornNatiu({ ...net, VITE_APPLE_OAUTH_ACTIU: valor });
    assert.deepEqual(errors, ['VITE_APPLE_OAUTH_ACTIU només admet true o false: amb qualsevol altre valor el botó d’Apple quedaria amagat sense avís.'], JSON.stringify(valor));
  }
  ambEntornNatiu({ ...net, VITE_APPLE_OAUTH_ACTIU: 'TRUE' }, () => {
    assert.throws(() => configNatiu({ mode: MODE_NATIU, command: 'build' }), /VITE_APPLE_OAUTH_ACTIU només admet true o false/);
  });
  ambEntornNatiu({ ...net, VITE_APPLE_OAUTH_ACTIU: 'true' }, () => {
    assert.equal(configNatiu({ mode: MODE_NATIU, command: 'build' }).build.outDir, DIRECTORI_NATIU);
  });
  // El flag tampoc s'hereta d'un .env.local de desenvolupament: o el declara .env.natiu*, o el procés.
  ambEntornNatiu({ VITE_APPLE_OAUTH_ACTIU: undefined }, () => {
    assert.throws(() => configNatiu({ mode: MODE_NATIU, command: 'build' }), /de \.env o \.env\.local: VITE_APPLE_OAUTH_ACTIU\./);
  }, { '.env.local': 'VITE_APPLE_OAUTH_ACTIU=true\n', '.env.natiu.local': `VITE_SUPABASE_URL=${ORIGEN}\nVITE_SUPABASE_ANON_KEY=${CLAU}\n` });
});

test('esquemaInvertitDeGoogleIos: l\'esquema d\'un client d\'iOS ben format, o null', () => {
  assert.equal(esquemaInvertitDeGoogleIos(GOOGLE_IOS), 'com.googleusercontent.apps.123-iosabc');
  assert.equal(esquemaInvertitDeGoogleIos(`  ${GOOGLE_IOS}\n`), 'com.googleusercontent.apps.123-iosabc', 'sense espais');
  for (const dolent of ['123-ABC.apps.googleusercontent.com', '123-abc', '123-abc.apps.googleusercontent.com/x', 'abc.apps.googleusercontent.com',
    'x123-abc.apps.googleusercontent.com', '', null, undefined, 123, {}]) {
    assert.equal(esquemaInvertitDeGoogleIos(dolent), null, String(dolent));
  }
});

test('errorsGoogleIos: sense client o sense projecte d\'iOS, res; un client dolent o un Info.plist sense el seu esquema, error sense el valor', () => {
  const ambEsquema = (esquema) => `<plist><dict><key>CFBundleURLSchemes</key><array><string>${esquema}</string></array></dict></plist>`;
  assert.equal(ESQUEMA_GOOGLE_PENDENT, 'com.googleusercontent.apps.pendent');
  assert.equal(esquemaInvertitDeGoogleIos(ESQUEMA_GOOGLE_PENDENT), null, 'la reserva no és cap client');
  assert.deepEqual(errorsGoogleIos(), []);
  assert.deepEqual(errorsGoogleIos({ clientId: '', infoPlist: ambEsquema(ESQUEMA_GOOGLE_PENDENT) }), [], 'sense client, Google no s\'oferix a iOS');
  assert.deepEqual(errorsGoogleIos({ clientId: GOOGLE_IOS, infoPlist: null }), [], 'sense ios/');
  assert.deepEqual(errorsGoogleIos({ clientId: GOOGLE_IOS }), []);
  assert.deepEqual(errorsGoogleIos({ clientId: GOOGLE_IOS, infoPlist: ambEsquema('com.googleusercontent.apps.123-iosabc') }), []);
  const malFormat = errorsGoogleIos({ clientId: 'client-dolent', infoPlist: ambEsquema(ESQUEMA_GOOGLE_PENDENT) });
  assert.equal(malFormat.length, 1);
  assert.match(malFormat[0], /^VITE_NATIU_GOOGLE_IOS_CLIENT_ID no té la forma/);
  for (const infoPlist of [ambEsquema(ESQUEMA_GOOGLE_PENDENT), ambEsquema('com.googleusercontent.apps.999-altre'), '']) {
    const errors = errorsGoogleIos({ clientId: GOOGLE_IOS, infoPlist });
    assert.equal(errors.length, 1);
    assert.match(errors[0], /Info\.plist no registra a CFBundleURLTypes/);
    assert.ok(!errors[0].includes('123-iosabc'), 'l\'error no porta el client');
  }
});

test('nomsDeclarats i heretadesDelLloc: només noms, i només les VITE_* amb valor que cap fitxer natiu ni el procés declara', () => {
  assert.deepEqual(nomsDeclarats('# VITE_COMENTADA=1\nVITE_A=1\n  export VITE_B = "x"\nVITE_C: y\nNO_ES_VITE=2\n\nsense igual\n'),
    ['VITE_A', 'VITE_B', 'VITE_C', 'NO_ES_VITE']);
  assert.deepEqual(nomsDeclarats(''), []);
  assert.deepEqual(nomsDeclarats(), []);
  const base = { VITE_A: '1', VITE_B: 'x', VITE_C: 'local', VITE_D: '', VITE_F: '  ', PATH: '/bin' };
  const natiu = { ...base, VITE_C: 'remot', VITE_E: 'nova' };
  // VITE_C la canvia un fitxer natiu, VITE_E només hi és en natiu, VITE_D i VITE_F són buides, PATH no és VITE_*.
  assert.deepEqual(heretadesDelLloc({ natiu, base }), ['VITE_A', 'VITE_B']);
  assert.deepEqual(heretadesDelLloc({ natiu, base, declarades: ['VITE_A'] }), ['VITE_B'], 'declarada amb el mateix valor');
  assert.deepEqual(heretadesDelLloc({ natiu, base, delProces: { VITE_B: 'x' } }), ['VITE_A'], 'del procés');
  assert.deepEqual(heretadesDelLloc(), []);
});

/* ─────────────────────────── La config sencera ─────────────────────────── */

/* D-10 · VITE_APPLE_OAUTH_ACTIU també: el flag pot anar al procés del build, i un valor
   exportat al shell que llança les proves no ha de fer caure les de la config. */
const CLAUS_VIGILADES = ['VITE_SUPABASE_URL', 'VITE_SUPABASE_ANON_KEY', 'VITE_TENANT_ID', 'VITE_GOOGLE_OAUTH_CLIENT_ID',
  'VITE_NATIU_GOOGLE_WEB_CLIENT_ID', 'VITE_NATIU_GOOGLE_IOS_CLIENT_ID', 'VITE_APPLE_OAUTH_ACTIU'];

/**
 * Avalua `funcio` amb un entorn controlat: process.env només porta les claus
 * de `valors` (de les que el build vigila), i el directori de treball és una
 * carpeta temporal amb els fitxers .env de `fitxers`. Així la prova no depén
 * dels .env del disc de qui l'executa (Vite llig .env i .env.local en
 * qualsevol mode).
 */
function ambEntornNatiu(valors, funcio, fitxers = {}) {
  const claus = [...new Set([...CLAUS_VIGILADES, ...Object.keys(process.env).filter((k) => k.startsWith('VITE_UMAMI_')), ...Object.keys(valors)])];
  const abans = Object.fromEntries(claus.map((k) => [k, process.env[k]]));
  const carpeta = fs.mkdtempSync(path.join(os.tmpdir(), 'sdp-natiu-'));
  const cwd = process.cwd();
  for (const k of claus) {
    if (valors[k] === undefined) delete process.env[k];
    else process.env[k] = valors[k];
  }
  for (const [nom, contingut] of Object.entries(fitxers)) {
    fs.mkdirSync(path.dirname(path.join(carpeta, nom)), { recursive: true });
    fs.writeFileSync(path.join(carpeta, nom), contingut);
  }
  process.chdir(carpeta);
  try { return funcio(); } finally {
    process.chdir(cwd);
    for (const [k, v] of Object.entries(abans)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
    fs.rmSync(carpeta, { recursive: true, force: true });
  }
}

test('la config: dist-natiu buidat, es2022, mode natiu, base /, sense copyPublicDir, amb els recursos del connector i l\'índex natiu', () => {
  ambEntornNatiu({ VITE_SUPABASE_URL: ORIGEN, VITE_SUPABASE_ANON_KEY: CLAU }, () => {
    const cfg = configNatiu({ mode: MODE_NATIU, command: 'build' });
    assert.equal(MODE_NATIU, 'natiu');
    assert.equal(cfg.mode, 'natiu');
    assert.equal(cfg.base, '/');
    assert.equal(DIRECTORI_NATIU, 'dist-natiu');
    assert.equal(cfg.build.outDir, 'dist-natiu');
    assert.equal(cfg.build.emptyOutDir, true);
    assert.equal(cfg.build.target, 'es2022');
    assert.equal(cfg.build.copyPublicDir, false);
    assert.equal(cfg.build.rollupOptions.output.manualChunks, trossDArrencada, 'mateixa funció pura que el web, a la configuració real');
    for (const [id, expected] of [['/x/node_modules/react/index.js', 'react'], ['/x/src/css/index.css?inline', 'estils'], ['/x/src/config/idiomes/ca.js', 'ca'], ['/x/node_modules/lucide-react/dist/esm/icons/house.mjs', undefined], ['/x/node_modules/react-dom/server.browser.js', undefined], ['/x/src/data/wikiManifest.js', undefined], ['/x/src/natiu/entradaSocial.js', 'entrada-nativa'], ['/x/src/natiu/entrada.jsx', undefined], ['/x/src/natiu/avisosPushNatius.js', undefined], ['/x/node_modules/@capacitor/core/dist/index.js', undefined], ['/x/node_modules/@capacitor/push-notifications/dist/esm/index.js', undefined], ['/x/node_modules/@capgo/capacitor-social-login/dist/esm/index.js', undefined]]) {
      assert.equal(cfg.build.rollupOptions.output.manualChunks(id), expected, id);
    }
    assert.ok(!('publicDir' in cfg), 'publicDir no s\'apaga');
    assert.ok(!('lib' in cfg.build), 'és una app, no una llibreria');
    const plugins = cfg.plugins.flat(Infinity).filter(Boolean);
    const recursos = plugins.filter((p) => p.name === 'sdp-recursos-publics');
    assert.equal(recursos.length, 1);
    assert.equal(recursos[0].apply, 'build');
    const index = plugins.filter((p) => p.name === 'sdp-index-natiu');
    assert.equal(index.length, 1);
    assert.equal(index[0].apply, 'build');
    assert.equal(index[0].transformIndexHtml.order, 'pre', 'abans que Vite busque l\'entrada a l\'HTML');
    const segell = plugins.filter((p) => p.name === 'sdp-segell-natiu');
    assert.equal(segell.length, 1, 'BOT-A4: el build segella dist-natiu/');
    assert.equal(segell[0].apply, 'build');
    const html = index[0].transformIndexHtml.handler(INDEX);
    assert.deepEqual(directives(cspDe(html))['connect-src'], ["'self'", 'data:', ORIGEN, WSS, ORIGEN_MANIFEST_VERSIO], 'el backend de VITE_SUPABASE_URL');
    // La previsualització de dist-natiu/ també val.
    assert.equal(configNatiu({ mode: MODE_NATIU, command: 'serve', isPreview: true }).build.outDir, 'dist-natiu');
  });
});

test('la config falla abans de compilar: entorn de desenvolupament, telemetria, mode o ordre equivocats', () => {
  ambEntornNatiu({ VITE_SUPABASE_URL: 'http://localhost:54321', VITE_SUPABASE_ANON_KEY: CLAU }, () => {
    assert.throws(() => configNatiu({ mode: MODE_NATIU, command: 'build' }), /no es pot fer[\s\S]*ha de ser https/);
  });
  ambEntornNatiu({ VITE_SUPABASE_URL: ORIGEN, VITE_SUPABASE_ANON_KEY: CLAU, VITE_UMAMI_HOST: 'https://umami.example.org' }, () => {
    assert.throws(() => configNatiu({ mode: MODE_NATIU, command: 'build' }), /VITE_UMAMI_HOST/);
  });
  ambEntornNatiu({ VITE_SUPABASE_URL: ORIGEN, VITE_SUPABASE_ANON_KEY: undefined }, () => {
    assert.throws(() => configNatiu({ mode: MODE_NATIU, command: 'build' }), /clau pública/);
  });
  ambEntornNatiu({ VITE_SUPABASE_URL: ORIGEN, VITE_SUPABASE_ANON_KEY: CLAU }, () => {
    assert.throws(() => configNatiu({ mode: 'production', command: 'build' }), /--mode natiu/);
    assert.throws(() => configNatiu({ mode: MODE_NATIU, command: 'serve' }), /només compila/);
  });
});

test('la config llig els .env com Vite: un .env.local de desenvolupament fa fallar el build, i .env.natiu.local mana sobre ell', () => {
  const desenvolupament = { '.env.local': `VITE_SUPABASE_URL=http://localhost:54321\nVITE_SUPABASE_ANON_KEY=${CLAU}\n` };
  ambEntornNatiu({}, () => {
    assert.throws(() => configNatiu({ mode: MODE_NATIU, command: 'build' }), /no es pot fer[\s\S]*ha de ser https/);
  }, desenvolupament);
  ambEntornNatiu({}, () => {
    const cfg = configNatiu({ mode: MODE_NATIU, command: 'build' });
    const index = cfg.plugins.flat(Infinity).find((p) => p && p.name === 'sdp-index-natiu');
    assert.deepEqual(directives(cspDe(index.transformIndexHtml.handler(INDEX)))['connect-src'], ["'self'", 'data:', ORIGEN, WSS, ORIGEN_MANIFEST_VERSIO]);
  }, { ...desenvolupament, '.env.natiu.local': `VITE_SUPABASE_URL=${ORIGEN}\nVITE_SUPABASE_ANON_KEY=${CLAU}\nVITE_TENANT_ID=${TENANT}\n` });
});

test('la config contrasta el client d\'iOS de Google amb ios/App/App/Info.plist: sense el seu esquema no compila; amb ell, o sense ios/, sí', () => {
  const PLIST = 'ios/App/App/Info.plist';
  const plist = (esquema) => `<?xml version="1.0" encoding="UTF-8"?>\n<plist version="1.0"><dict><key>CFBundleURLTypes</key><array><dict><key>CFBundleURLSchemes</key><array><string>${esquema}</string></array></dict></array></dict></plist>\n`;
  const entorn = { VITE_SUPABASE_URL: ORIGEN, VITE_SUPABASE_ANON_KEY: CLAU, VITE_NATIU_GOOGLE_WEB_CLIENT_ID: GOOGLE_WEB, VITE_NATIU_GOOGLE_IOS_CLIENT_ID: GOOGLE_IOS };
  ambEntornNatiu(entorn, () => {
    assert.throws(() => configNatiu({ mode: MODE_NATIU, command: 'build' }), (error) => {
      assert.match(error.message, /no es pot fer[\s\S]*CFBundleURLTypes/);
      assert.ok(!error.message.includes('123-iosabc'), 'l\'error no porta el client');
      return true;
    });
  }, { [PLIST]: plist(ESQUEMA_GOOGLE_PENDENT) });
  ambEntornNatiu(entorn, () => {
    assert.equal(configNatiu({ mode: MODE_NATIU, command: 'build' }).build.outDir, DIRECTORI_NATIU);
  }, { [PLIST]: plist(esquemaInvertitDeGoogleIos(GOOGLE_IOS)) });
  ambEntornNatiu(entorn, () => {
    assert.equal(configNatiu({ mode: MODE_NATIU, command: 'build' }).build.outDir, DIRECTORI_NATIU, 'sense ios/');
  });
  // Sense client d'iOS, la reserva no impedix res; un client mal format es diu una sola vegada.
  ambEntornNatiu({ ...entorn, VITE_NATIU_GOOGLE_IOS_CLIENT_ID: undefined }, () => {
    assert.equal(configNatiu({ mode: MODE_NATIU, command: 'build' }).build.outDir, DIRECTORI_NATIU);
  }, { [PLIST]: plist(ESQUEMA_GOOGLE_PENDENT) });
  ambEntornNatiu({ ...entorn, VITE_NATIU_GOOGLE_IOS_CLIENT_ID: 'client-dolent' }, () => {
    assert.throws(() => configNatiu({ mode: MODE_NATIU, command: 'build' }), (error) => {
      assert.equal(error.message.split('VITE_NATIU_GOOGLE_IOS_CLIENT_ID no té la forma').length, 2);
      return true;
    });
  }, { [PLIST]: plist(ESQUEMA_GOOGLE_PENDENT) });
});

/* Revisió adversarial (261003). Vite segella al binari TOTES les VITE_* de
   l'entorn, no només les que es lligen una a una: telemetria.js i
   configFonts.js reben import.meta.env sencer, i el build el substituïx per un
   objecte amb totes (vite/dist/node/chunks/config.js, definePlugin). Abans
   d'esta prova, un .env.natiu.local que només canviava la URL deixava passar
   la clau, el tenant i qualsevol URL local de .env.local. */
test('la config no hereta cap VITE_* de .env ni de .env.local: el binari només segella el que declaren .env.natiu* o el procés', () => {
  const ALTRE = '99999999-8888-4777-8666-555555555555';
  const BOT = 'http://localhost:3001';
  const desenvolupament = { '.env.local': `VITE_SUPABASE_URL=http://localhost:54321\nVITE_SUPABASE_ANON_KEY=${CLAU}\nVITE_TENANT_ID=${ALTRE}\nVITE_BOT_API_URL=${BOT}\n` };
  const vigilades = { VITE_BOT_API_URL: undefined };
  // .env.natiu.local només canvia la URL: la clau, el tenant i el bot de desenvolupament es quedarien dins.
  ambEntornNatiu(vigilades, () => {
    assert.throws(() => configNatiu({ mode: MODE_NATIU, command: 'build' }), (error) => {
      assert.match(error.message, /de \.env o \.env\.local: VITE_BOT_API_URL, VITE_SUPABASE_ANON_KEY, VITE_TENANT_ID\. .*\.env\.natiu\.local/);
      for (const valor of [CLAU, ALTRE, BOT]) assert.ok(!error.message.includes(valor), 'l\'error no porta cap valor');
      return true;
    });
  }, { ...desenvolupament, '.env.natiu.local': `VITE_SUPABASE_URL=${ORIGEN}\n` });
  // Declarades a .env.natiu.local, amb el mateix valor o buides: val.
  ambEntornNatiu(vigilades, () => {
    assert.equal(configNatiu({ mode: MODE_NATIU, command: 'build' }).build.outDir, DIRECTORI_NATIU);
  }, { ...desenvolupament, '.env.natiu.local': `VITE_SUPABASE_URL=${ORIGEN}\nVITE_SUPABASE_ANON_KEY=${CLAU}\nVITE_TENANT_ID=\nexport VITE_BOT_API_URL=\n` });
  // .env.natiu també compta, i el procés també (les variables del procés guanyen a tots els fitxers, com a Vite).
  ambEntornNatiu({ ...vigilades, VITE_SUPABASE_ANON_KEY: CLAU, VITE_TENANT_ID: TENANT }, () => {
    assert.equal(configNatiu({ mode: MODE_NATIU, command: 'build' }).build.outDir, DIRECTORI_NATIU);
  }, { ...desenvolupament, '.env.natiu': `VITE_SUPABASE_URL=${ORIGEN}\nVITE_BOT_API_URL=\n` });
});

test('els recursos de public/ que viatgen a l\'app: els del connector, sense worker, manifest ni servidor del lloc', (t) => {
  for (const rel of ['sw.js', 'manifest.webmanifest', 'auth', 'robots.txt', 'sitemap.xml', 'enxufe']) {
    assert.ok(PROPIS_DEL_LLOC.arrel.includes(rel), rel);
  }
  const publicReal = path.join(ARREL, 'public');
  if (!fs.existsSync(publicReal)) { t.skip('sense public/ en este arbre'); return; }
  const rels = recursosDelPlugin(publicReal);
  for (const rel of ['sw.js', 'manifest.webmanifest']) assert.ok(!rels.includes(rel), rel);
  assert.ok(rels.every((rel) => !rel.startsWith('auth/') && !rel.split('/').some((s) => s.startsWith('.'))));
  if (fs.existsSync(path.join(publicReal, 'fonts', 'noto-sans.css'))) assert.ok(rels.includes('fonts/noto-sans.css'), 'les fonts locals hi van');
  /* P1-67 (261028) · Tot public/fonts viatja: els dos woff2, el full i
     OFL.txt (la SIL OFL 1.1 demana la llicència amb cada còpia de la font). */
  const fonts = path.join(publicReal, 'fonts');
  if (fs.existsSync(fonts)) {
    const quedenFora = fs.readdirSync(fonts).filter((nom) => !nom.startsWith('.')).map((nom) => `fonts/${nom}`).filter((rel) => !rels.includes(rel));
    assert.deepEqual(quedenFora, [], 'cada fitxer de public/fonts hi va');
  }
});

/* K24-ARB-NAT-02 · Vite deixa intacte un href de public/ i, sense copyPublicDir, l'únic que en
   copia és recursosPublicsDelPlugin: un full d'estil de public/ que l'index natiu enllaça i que no
   viatja és una petició fallida a cada arrencada d'iOS i d'Android. Amb les regles reals de
   l'emissor natiu (PROPIS_DEL_LLOC, els exclosos i la política de mitjans). */
test('cada full d\'estil de public/ que enllaça l\'index natiu viatja al paquet natiu', (t) => {
  if (!fs.existsSync(PUBLIC)) { t.skip('sense public/ en este arbre'); return; }
  const html = transformaIndexNatiu(INDEX, { origenBackend: ORIGEN });
  const fulls = [...html.matchAll(/<link\b[^>]*\brel="stylesheet"[^>]*>/g)].map(([etiqueta]) => /\bhref="([^"]*)"/.exec(etiqueta)?.[1] ?? etiqueta);
  assert.ok(fulls.includes(FONTS_LOCALS), 'les fonts de casa: la prova no mira una llista buida');
  const politica = politicaDeMitjansNativaDelReceptari(politicaDeMitjans('autonom', { directori: PUBLIC }));
  const substituits = new Set(politica.bessones);
  const viatgen = new Set(recursosDelPlugin(PUBLIC).filter((rel) => !RECURSOS_QUE_L_APP_NO_LLIG.includes(rel)
    && !RECURSOS_NOMES_DEL_HEAD.includes(rel) && !substituits.has(rel) && !esSotaDemanda(rel, politica)));
  const dePublic = fulls.filter((href) => href.startsWith('/') && fs.existsSync(path.join(PUBLIC, href)));
  assert.deepEqual(dePublic.filter((href) => !viatgen.has(href.slice(1))), [], 'enllaçats per l\'index natiu però fora del paquet');
});

/* ─────────────────── La política de mitjans de l'app ───────────────────
   Fase C (261019_2115, tasca 2) · la de l'autònom (D3), sense origen extern
   i sense els originals que l'app cita sense resolutor. */

test('politicaDeMitjansNativa: la de l\'autònom, sense origen ni carpetes externes i sense els exclosos; pura', () => {
  /* Expectativa actualitzada a propòsit (261021, pla 261021_0015 §13, P1-05):
     ORIGINALS_CITATS_SENSE_RESOLUTOR ja és buida, i l'exclòs és de mostra i es
     dona com a `excloses`. De sèrie, cap bessona no es deixa fora. */
  const exclos = 'assets/c/cita-crua.jpg';
  const autonom = Object.freeze({ origen: null, externs: Object.freeze([]), bessones: Object.freeze(['assets/a/u.jpg', exclos, 'assets/b/d.PNG']) });
  assert.deepEqual(politicaDeMitjansNativa(autonom).bessones, autonom.bessones);
  const nativa = politicaDeMitjansNativa(autonom, [exclos]);
  assert.deepEqual(nativa, { origen: null, externs: [], bessones: ['assets/a/u.jpg', 'assets/b/d.PNG'] });
  assert.ok(Object.isFrozen(nativa) && Object.isFrozen(nativa.externs) && Object.isFrozen(nativa.bessones));
  assert.deepEqual(autonom.bessones, ['assets/a/u.jpg', exclos, 'assets/b/d.PNG'], 'no toca la rebuda');
  // Dins de l'app tot és local: una política amb origen extern (la del directori) hi arriba sense ell.
  const directori = { origen: 'https://socdepoble.org', externs: ['assets/uploads/'], bessones: ['assets/uploads/x.jpg'] };
  assert.deepEqual(politicaDeMitjansNativa(directori), { origen: null, externs: [], bessones: ['assets/uploads/x.jpg'] });
  // Sense cap bessona que quede, null, com politicaDeMitjans; `excloses` es pot donar.
  assert.equal(politicaDeMitjansNativa({ origen: null, externs: [], bessones: [exclos] }, [exclos]), null);
  assert.equal(politicaDeMitjansNativa(null), null);
  assert.equal(politicaDeMitjansNativa(undefined), null);
  assert.equal(politicaDeMitjansNativa({}), null);
  assert.deepEqual(politicaDeMitjansNativa(autonom, []).bessones, autonom.bessones);
  assert.deepEqual(politicaDeMitjansNativa(autonom, new Set(['assets/a/u.jpg'])).bessones, [exclos, 'assets/b/d.PNG']);
});

/* Ordre del Mestre (261021, pla 261021_0015 §13, P1-05) · Les dues cites
   crues d'abans (el fons del Xat i la foto de mostra de l'Enquadrament) ja
   citen la bessona .webp: la llista queda buida i els originals (1,2 MB i
   764 KB) se substituïxen com tots. */
const CITES_DE_LA_BESSONA = Object.freeze([
  Object.freeze({ fitxer: 'src/css/tokens.css', cita: "url('/assets/system/ui/xat-bg-map-v2.webp')", bessona: 'assets/system/ui/xat-bg-map-v2.webp' }),
  Object.freeze({ fitxer: 'src/PedraSecaEmbed.jsx', cita: "resolveAsset('assets/system/ui/xat-bg-map-v2.webp')", bessona: 'assets/system/ui/xat-bg-map-v2.webp' }),
  Object.freeze({ fitxer: 'src/sections/disseny/cataleg/detalls/EspecimenEnquadrament.jsx', cita: "const MOSTRA = '/assets/notes/bloc_notes_vintage.webp';", bessona: 'assets/notes/bloc_notes_vintage.webp' })
]);

test('ORIGINALS_CITATS_SENSE_RESOLUTOR: cada cita continua on diu, i cada original té bessona a public/ (si no, l\'excepció sobra)', (t) => {
  assert.ok(Object.isFrozen(ORIGINALS_CITATS_SENSE_RESOLUTOR) && ORIGINALS_CITATS_SENSE_RESOLUTOR.every(Object.isFrozen));
  /* Expectativa actualitzada a propòsit (261021, pla 261021_0015 §13, P1-05):
     abans, ['assets/system/ui/xat-bg-map-v2.jpg', 'assets/notes/bloc_notes_vintage.jpg']. */
  assert.deepEqual(ORIGINALS_CITATS_SENSE_RESOLUTOR.map(({ original }) => original), []);
  for (const { fitxer, cita, bessona } of CITES_DE_LA_BESSONA) {
    const text = fs.readFileSync(path.join(ARREL, fitxer), 'utf8');
    assert.ok(text.includes(cita), `${fitxer} ja no porta «${cita}»`);
    assert.ok(!text.includes(bessona.replace(/\.webp$/, '.jpg')), `${fitxer} torna a citar l'original de ${bessona}`);
    if (fs.existsSync(PUBLIC)) assert.ok(fs.existsSync(path.join(PUBLIC, bessona)), `${bessona} no és a public/`);
  }
  for (const { original, que, fitxer, cites } of ORIGINALS_CITATS_SENSE_RESOLUTOR) {
    assert.match(original, /^assets\/(?:[^/]+\/)*[^/]+\.(?:jpe?g|png)$/i, original);
    assert.ok(que && cites.length, original);
    const text = fs.readFileSync(path.join(ARREL, fitxer), 'utf8');
    for (const cita of cites) {
      assert.ok(text.includes(cita), `${fitxer} ja no porta «${cita}»: si la cita passa pel resolutor, lleva ${original} de ORIGINALS_CITATS_SENSE_RESOLUTOR`);
    }
  }
  if (!fs.existsSync(PUBLIC)) { t.skip('sense public/ en este arbre'); return; }
  const autonom = politicaDeMitjans('autonom', { directori: PUBLIC });
  for (const { original } of ORIGINALS_CITATS_SENSE_RESOLUTOR) {
    assert.ok(autonom?.bessones.includes(original), `${original} ja no té bessona a public/: l'excepció sobra`);
  }
});

test('cap url() dels CSS de src/ no cita un original amb bessona que l\'app substituïsca', (t) => {
  if (!fs.existsSync(PUBLIC)) { t.skip('sense public/ en este arbre'); return; }
  const ambBessona = new Set(politicaDeMitjans('autonom', { directori: PUBLIC })?.bessones ?? []);
  const exclosos = new Set(ORIGINALS_CITATS_SENSE_RESOLUTOR.map(({ original }) => original));
  /* Expectativa actualitzada a propòsit (261021, pla 261021_0015 §13, P1-05):
     el fons del Xat de tokens.css ja cita la bessona .webp; la prova continua
     veient-lo (també mira els .webp), i cap .webp no té bessona. */
  const citats = fitxersAmb(path.join(ARREL, 'src'), ['.css']).flatMap((f) =>
    [...fs.readFileSync(f, 'utf8').matchAll(/url\(\s*(['"]?)\/?(assets\/[^'")\s]+?\.(?:jpe?g|png|webp))\1\s*\)/gi)]
      .map((m) => ({ fitxer: path.relative(ARREL, f), original: m[2] })));
  assert.ok(citats.some(({ fitxer, original }) => fitxer === path.join('src', 'css', 'tokens.css') && original === 'assets/system/ui/xat-bg-map-v2.webp'),
    'la prova veu el fons del Xat de tokens.css');
  const perduts = citats.filter(({ original }) => ambBessona.has(original) && !exclosos.has(original));
  assert.deepEqual(perduts, [], 'dins de l\'app, eixos url() demanarien un original que no hi viatja: afig-los a ORIGINALS_CITATS_SENSE_RESOLUTOR');
});

test('la config porta la política nativa als dos llocs: el connector de recursos no emet els substituïts i el define la segella', (t) => {
  ambEntornNatiu({ VITE_SUPABASE_URL: ORIGEN, VITE_SUPABASE_ANON_KEY: CLAU }, () => {
    const cfg = configNatiu({ mode: MODE_NATIU, command: 'build' });
    const esperada = politicaDeMitjansNativaDelReceptari(politicaDeMitjans('autonom', { directori: PUBLIC }));
    if (!esperada) {
      /* P1-35 · En compilar, el define porta sempre el segell del build
         (import.meta.env.SDP_BUILD): sense bessones, cap altra clau. */
      assert.deepEqual(Object.keys(cfg.define).filter((clau) => clau !== 'import.meta.env.SDP_BUILD'), [], 'sense bessones a public/, cap política');
      t.skip('sense bessones a public/ en este arbre');
      return;
    }
    // El define i l’emissor compartixen també el receptari sota demanda.
    const segellada = JSON.parse(cfg.define[CLAU_POLITICA]);
    assert.deepEqual(segellada, esperada);
    assert.equal(segellada.origen, MITJANS_NATIUS_SOTA_DEMANDA.origen);
    assert.deepEqual(segellada.externs, MITJANS_NATIUS_SOTA_DEMANDA.externs);
    for (const { original } of ORIGINALS_CITATS_SENSE_RESOLUTOR) assert.ok(!segellada.bessones.includes(original), original);
    /* P1-05 (261021, pla 261021_0015 §13) · Els dos originals pesants que
       l'app citava crus ja se substituïxen: a l'app només hi va la bessona.
       Expectativa actualitzada a propòsit (ordre del Mestre, 261021, torn
       fase 2, Mòdul B, P0-14) · L'original del fons del Xat ja no és a
       public/ (evacuat a _multimedia_de_poble/originals_raster_public/): no hi
       ha res a substituir, i la .webp, que és la que citen tokens.css i
       PedraSecaEmbed.jsx, hi viatja com qualsevol fitxer. La foto de mostra de
       l'Enquadrament continua substituint-se. Abans: les dues dins de bessones. */
    assert.ok(segellada.bessones.includes('assets/notes/bloc_notes_vintage.jpg'), 'assets/notes/bloc_notes_vintage.jpg');
    const fonsDelXat = 'assets/system/ui/xat-bg-map-v2.webp';
    assert.ok(fs.existsSync(path.join(PUBLIC, fonsDelXat)), `${fonsDelXat} no és a public/`);
    assert.ok(!fs.existsSync(path.join(PUBLIC, fonsDelXat.replace(/\.webp$/, '.jpg'))), 'l\'original del fons del Xat torna a ser a public/');
    assert.ok(!segellada.bessones.some((original) => bessonaDe(original) === fonsDelXat), 'el fons del Xat no pot tornar a ser la bessona de ningú');
    /* El connector: sobre un public/ de mostra, la bessona en lloc d'un
       substituït. Expectativa actualitzada a propòsit (261021, pla
       261021_0015 §13, P1-05): el fons del Xat ja no és cap exclòs i hi viatja
       només la seua bessona; abans hi anava també l'original. Un exclòs
       viatjaria amb la seua: ho prova politicaDeMitjansNativa, dalt.
       Mòdul B (261021) · L'original del fons del Xat ja no és a public/: la
       mostra fa servir l'altre original que l'app citava cru, la foto de
       l'Enquadrament, que continua amb la seua bessona. */
    const fons = 'assets/notes/bloc_notes_vintage.jpg';
    /* Expectativa actualitzada a propòsit (Gauntlet v1.2.30 DIETA-03): les bessones ja inclouen les de les
       carpetes sota demanda, que no viatgen (ni l'original ni la bessona). La mostra en tria una de local. */
    const substituit = esperada.bessones.find((original) => original !== fons && !esSotaDemanda(original, esperada));
    const mostra = fs.mkdtempSync(path.join(os.tmpdir(), 'sdp-natiu-public-'));
    try {
      for (const rel of [substituit, bessonaDe(substituit), fons, bessonaDe(fons), 'assets/sense-bessona.jpg', 'favicon.svg']) {
        fs.mkdirSync(path.dirname(path.join(mostra, rel)), { recursive: true });
        fs.writeFileSync(path.join(mostra, rel), rel);
      }
      const connector = cfg.plugins.flat(Infinity).find((p) => p && p.name === 'sdp-recursos-publics');
      connector.configResolved({ publicDir: mostra });
      const emesos = [];
      connector.generateBundle.call({ emitFile: ({ fileName }) => emesos.push(fileName) });
      assert.deepEqual(emesos.sort(), [bessonaDe(substituit), bessonaDe(fons), 'assets/sense-bessona.jpg', 'favicon.svg'].sort());
    } finally {
      fs.rmSync(mostra, { recursive: true, force: true });
    }
  });
});

/* ─────────── L10 · Els índexs de la Wiki no viatgen a l'app (Fase D, 261020) ─────────── */

test('L10 · l\'app no porta rag-index.json ni slugIndex.json de l\'arrel; el connector sí', () => {
  assert.ok(Object.isFrozen(RECURSOS_QUE_L_APP_NO_LLIG));
  assert.deepEqual([...RECURSOS_QUE_L_APP_NO_LLIG].sort(), ['rag-index.json', 'slugIndex.json']);
  for (const nom of RECURSOS_QUE_L_APP_NO_LLIG) assert.ok(!PROPIS_DEL_LLOC.arrel.includes(nom), `${nom} viatja al connector`);
  ambEntornNatiu({ VITE_SUPABASE_URL: ORIGEN, VITE_SUPABASE_ANON_KEY: CLAU }, () => {
    const cfg = configNatiu({ mode: MODE_NATIU, command: 'build' });
    const mostra = fs.mkdtempSync(path.join(os.tmpdir(), 'sdp-natiu-l10-'));
    try {
      for (const rel of ['rag-index.json', 'slugIndex.json', 'docs/rag-index.json', 'favicon.svg']) {
        fs.mkdirSync(path.dirname(path.join(mostra, rel)), { recursive: true });
        fs.writeFileSync(path.join(mostra, rel), rel);
      }
      const connector = cfg.plugins.flat(Infinity).find((p) => p && p.name === 'sdp-recursos-publics');
      connector.configResolved({ publicDir: mostra });
      const emesos = [];
      connector.generateBundle.call({ emitFile: ({ fileName }) => emesos.push(fileName) });
      assert.deepEqual(emesos.sort(), ['docs/rag-index.json', 'favicon.svg']);
    } finally {
      fs.rmSync(mostra, { recursive: true, force: true });
    }
  });
});

test('L10 · cap codi de src/ demana els índexs de la Wiki', (t) => {
  if (!fs.existsSync(PUBLIC)) { t.skip('sense public/ en este arbre'); return; }
  for (const nom of RECURSOS_QUE_L_APP_NO_LLIG) assert.ok(fs.existsSync(path.join(PUBLIC, nom)), `${nom} ja no és a public/: L10 sobra`);
  const DEMANA = /(?:fetch\s*\(|import\s*\(|new URL\s*\()\s*[`'"][^`'"]*(?:rag-index|slugIndex)\.json/;
  // wikiManifest.js és prosa de la Wiki compilada: un exemple de codi d'un document no és cap consumidor.
  const generat = path.join(ARREL, 'src', 'data', 'wikiManifest.js');
  const consumidors = fitxersAmb(path.join(ARREL, 'src'), ['.js', '.jsx', '.mjs'])
    .filter((f) => f !== generat && !/\.test\.[cm]?jsx?$/.test(f))
    .filter((f) => DEMANA.test(fs.readFileSync(f, 'utf8')))
    .map((f) => path.relative(ARREL, f));
  assert.deepEqual(consumidors, [], 'si l\'app els demana, lleva\'ls de RECURSOS_QUE_L_APP_NO_LLIG');
});

test('vite.natiu.config.js no importa res de Capacitor ni de src/natiu/: es pot avaluar abans de la lease', () => {
  const codi = fs.readFileSync(path.join(ARREL, 'vite.natiu.config.js'), 'utf8');
  assert.ok(!codi.includes(CAP), 'cap Capacitor');
  const especificadors = [...codi.matchAll(/\bfrom\s*['"]([^'"]+)['"]/g)].map((m) => m[1]).sort();
  // Revisió final 261029 (OG-03) · imatgeSocial.js és una fulla sense imports (com publicCredentials.js): el mapa de variants socials exclou del paquet les imatges que només van al <head>.
  // BOT-A4 (261025, rebasat a l'assalt 261101) · entorn.mjs dona el segell de dist-natiu/ (SEGELL i segellDelArbre): només mòduls de Node.
  // Onada R14 (arreglos) · pageContent.patrimoniR14.js, una altra fulla sense imports: la portada social de /page/receptes (og_image) també és només del <head>.
  // Ordre del Mestre 261109 · R15a (PRIV-01) · fotos-parroquia-privades.mjs: el connector que deixa fora del build les fotos locals de La Parròquia; només importa node:fs, node:path i vite.
  // Sanejament R15 (B2/B3) · banderes-de-capacitat.mjs: el define literal de VITE_SDP_XAT_RITME, VITE_SDP_IAIA_SERVIDOR i VITE_SDP_PUSH_NATIU; només importa node:path i vite.
  assert.deepEqual(especificadors, ['./scripts/botigues/entorn.mjs', './src/config/imatgeSocial.js', './src/config/publicCredentials.js', './src/sections/text/pageContent.patrimoniR14.js', './tooling/vite/banderes-de-capacitat.mjs', './tooling/vite/fotos-parroquia-privades.mjs', './tooling/vite/trossos-arrencada.mjs', './vite.standalone.config.js', '@vitejs/plugin-react', 'fs', 'path', 'url', 'vite']);
  const trossos = fs.readFileSync(path.join(ARREL, 'tooling/vite/trossos-arrencada.mjs'), 'utf8');
  assert.equal([...trossos.matchAll(/\b(?:from|import)\s*['"]([^'"]+)['"]/g)].length, 0, 'la política compartida no importa connectors ni l’entorn del web');
  const connector = fs.readFileSync(path.join(ARREL, 'tooling/vite/fotos-parroquia-privades.mjs'), 'utf8');
  assert.deepEqual([...connector.matchAll(/\bfrom\s*['"]([^'"]+)['"]/g)].map((m) => m[1]).sort(), ['node:fs', 'node:path', 'vite'], 'el connector de les fotos continua sent una fulla de Node');
  const banderes = fs.readFileSync(path.join(ARREL, 'tooling/vite/banderes-de-capacitat.mjs'), 'utf8');
  assert.deepEqual([...banderes.matchAll(/\bfrom\s*['"]([^'"]+)['"]/g)].map((m) => m[1]).sort(), ['node:path', 'vite'], 'el connector de les banderes continua sent una fulla de Node');
  // P0-115 (R18) · pageContent.patrimoniR14.js importa la signatura compartida (COPYRIGHT_SDP) d'una altra fulla pura,
  // pageContent.dretsPatrimoni.js; eixe és l'únic import admés, i la fulla de drets no n'importa cap.
  const senseComentaris = (codi) => codi.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
  const importsDe = (rel) => [...senseComentaris(fs.readFileSync(path.join(ARREL, rel), 'utf8')).matchAll(/\bimport\b[^'"]*['"]([^'"]+)['"]/g)].map((m) => m[1]);
  assert.deepEqual(importsDe('src/sections/text/pageContent.patrimoniR14.js'), ['./pageContent.dretsPatrimoni.js'], 'pageContent.patrimoniR14.js només importa la fulla de drets');
  assert.deepEqual(importsDe('src/sections/text/pageContent.dretsPatrimoni.js'), [], 'pageContent.dretsPatrimoni.js continua sent una fulla sense imports');
});

// P0-117 (R18) · La portada social de /page/receptes és ara la de l'enciclopèdia (receptes-ibanez), no la làmina p090.
test('OG-03 · la portada social de /page/receptes (og_image, fora de VARIANTS_SOCIALS) tampoc no viatja a l’app', () => {
  assert.ok(RECURSOS_NOMES_DEL_HEAD.includes('assets/uploads/patrimoni/receptes-ibanez-social-1200x630.jpg'));
  assert.ok(fs.existsSync(path.join(ARREL, 'public/assets/uploads/patrimoni/receptes-ibanez-social-1200x630.jpg')));
});

/* BOT-A4 (261025) · El segell es pren en començar el build, de l'arrel de la config, i ix a
   dist-natiu/ amb el nom que llig el preflight de les botigues. En acabar es torna a mirar
   l'arbre: un commit o un canvi entremig el deixen brut. El contrast amb HEAD i el paquet
   caducat es proven a tests/botigues.test.mjs. */
test('segellNatiuPlugin: pren el segell en començar, el torna a mirar en acabar i l\'emet a dist-natiu/segell.json', () => {
  assert.deepEqual([...SEGELL], [DIRECTORI_NATIU, 'segell.json'], 'el preflight el busca on el deixa el build');
  const inici = { commit: 'a'.repeat(40), arbreNet: true, data: '2026-10-25T10:00:00.000Z' };
  const emet = (final) => {
    const arrels = [];
    const vistos = [inici, final];
    const connector = segellNatiuPlugin({ arrel: '/arrel/de/prova', segella: (arrel) => { arrels.push(arrel); return vistos.shift(); } });
    assert.equal(connector.name, 'sdp-segell-natiu');
    assert.equal(connector.apply, 'build');
    const emesos = [];
    connector.buildStart();
    assert.deepEqual(arrels, ['/arrel/de/prova'], 'en començar');
    connector.generateBundle.call({ emitFile: (fitxer) => emesos.push(fitxer) });
    assert.deepEqual(arrels, ['/arrel/de/prova', '/arrel/de/prova'], 'i en acabar');
    return emesos;
  };
  const asset = (segell) => [{ type: 'asset', fileName: 'segell.json', source: `${JSON.stringify(segell, null, 2)}\n` }];
  // La data és la de l'inici; el final diu si l'arbre ha continuat net i al mateix commit.
  assert.deepEqual(emet({ ...inici, data: '2026-10-25T10:05:00.000Z' }), asset(inici));
  assert.deepEqual(emet({ ...inici, arbreNet: false }), asset({ ...inici, arbreNet: false }), 'un canvi sense cometre mentre es compilava');
  assert.deepEqual(emet({ ...inici, commit: 'b'.repeat(40) }), asset({ ...inici, arbreNet: false }), 'un commit mentre es compilava');
  assert.deepEqual(emet({ ...inici, arbreNet: 'true' }), asset({ ...inici, arbreNet: false }), 'només un true de debò');
});

/* Fase D (261020, revisió) · La frescor de les eixides, sobre un arbre de mostra
   amb dates fixades: el que no viatja a l'app no fa vella dist-natiu/, i una
   eixida web es compara amb la frontera nativa sense les proves. */
test('distNatiuVigent: els índexs que l’app no llig i els originals substituïts no fan vella l’eixida; el que viatja, sí', () => {
  const arrel = fs.mkdtempSync(path.join(os.tmpdir(), 'sdp-natiu-vigent-'));
  const abans = new Date('2026-10-20T10:00:00Z');
  const compilat = new Date('2026-10-20T11:00:00Z');
  const despres = new Date('2026-10-20T12:00:00Z');
  const escriu = (rel, quan) => {
    const abs = path.join(arrel, rel);
    fs.mkdirSync(path.dirname(abs), { recursive: true });
    fs.writeFileSync(abs, 'x');
    fs.utimesSync(abs, quan, quan);
  };
  const motius = [];
  const t = { skip: (motiu) => motius.push(motiu) };
  try {
    escriu('vite.natiu.config.js', abans);
    escriu(`${DIRECTORI_NATIU}/index.html`, compilat);
    escriu('public/assets/foto.jpg', despres);
    escriu(`public/${bessonaDe('assets/foto.jpg')}`, abans);
    for (const nom of RECURSOS_QUE_L_APP_NO_LLIG) escriu(`public/${nom}`, despres);
    escriu('public/assets/uploads/patrimoni/que-dinem/p015.webp', despres);
    escriu('public/assets/uploads/patrimoni/que-dinem/llibre-que-dinem.pdf', despres);
    assert.equal(distNatiuVigent(t, arrel), true);
    assert.deepEqual(motius, []);

    escriu(`public/${bessonaDe('assets/foto.jpg')}`, despres);
    assert.equal(distNatiuVigent(t, arrel), false);
    assert.deepEqual(motius, [`dist-natiu/ és anterior a public/${bessonaDe('assets/foto.jpg')}: torna a compilar`]);
  } finally {
    fs.rmSync(arrel, { recursive: true, force: true });
  }
});

test('fronteraNativa: package-lock.json i el codi de src/natiu/, sense les proves', () => {
  const arrel = fs.mkdtempSync(path.join(os.tmpdir(), 'sdp-natiu-frontera-'));
  try {
    for (const rel of ['package-lock.json', 'src/natiu/entradaSocial.js', 'src/natiu/entrada.jsx', 'src/natiu/entradaSocial.test.js', 'src/natiu/nota.md']) {
      fs.mkdirSync(path.dirname(path.join(arrel, rel)), { recursive: true });
      fs.writeFileSync(path.join(arrel, rel), 'x');
    }
    assert.deepEqual(fronteraNativa(arrel).map((f) => path.relative(arrel, f).split(path.sep).join('/')),
      ['package-lock.json', 'src/natiu/entrada.jsx', 'src/natiu/entradaSocial.js']);
  } finally {
    fs.rmSync(arrel, { recursive: true, force: true });
  }
});

/* ─────────────────────── Eixides reals, si existixen ─────────────────────── */

test('eixida real de dist-natiu/: sense worker, manifest ni servidor del lloc, i el backend segellat no és local', (t) => {
  const dir = path.join(ARREL, DIRECTORI_NATIU);
  if (!distNatiuVigent(t)) return;
  for (const rel of ['sw.js', 'manifest.webmanifest', 'auth', 'robots.txt', 'sitemap.xml', '.htaccess', 'enxufe']) {
    assert.equal(fs.existsSync(path.join(dir, rel)), false, rel);
  }
  const html = fs.readFileSync(path.join(dir, 'index.html'), 'utf8');
  for (const vetat of ['localhost', '127.0.0.1', 'fonts.googleapis.com', 'rel="manifest"', '/src/']) {
    assert.ok(!html.includes(vetat), `index.html: ${vetat}`);
  }
  const d = directives(cspDe(html));
  assert.deepEqual(d['worker-src'], ["'none'"]);
  // R32.3 · A més del backend, només l'origen públic (el manifest de versió de l'App), l'últim.
  assert.equal(d['connect-src'].at(-1), ORIGEN_MANIFEST_VERSIO);
  const origens = d['connect-src'].filter((font) => font.startsWith('https://') && font !== ORIGEN_MANIFEST_VERSIO);
  assert.equal(origens.length, 1, 'un sol backend a connect-src');
  assert.equal(esHostLocal(new URL(origens[0]).hostname), false);
  // El backend de la CSP és el que el bundle porta segellat (les dues coses ixen de VITE_SUPABASE_URL).
  const js = fitxersAmb(dir, ['.js']);
  assert.ok(js.length > 0, 'el build ha emés JS');
  assert.ok(js.some((f) => fs.readFileSync(f, 'utf8').includes(origens[0])), `cap .js porta ${origens[0]}`);
});

test('eixida real de dist-natiu/: les bessones en lloc dels originals substituïts, els exclosos amb la seua, i la política segellada al JS', (t) => {
  const dir = path.join(ARREL, DIRECTORI_NATIU);
  if (!distNatiuVigent(t)) return;
  if (!fs.existsSync(PUBLIC)) { t.skip('sense public/ en este arbre'); return; }
  const politica = politicaDeMitjansNativaDelReceptari(politicaDeMitjans('autonom', { directori: PUBLIC }));
  if (!politica) { t.skip('sense bessones a public/ en este arbre'); return; }
  const presents = politica.bessones.filter((original) => fs.existsSync(path.join(dir, original)));
  assert.deepEqual(presents, [], 'cap original substituït viatja a l\'app');
  // DIETA-03 · Les bessones de les carpetes sota demanda tampoc no hi viatgen: les servix l'origen públic.
  const senseBessona = politica.bessones.filter((original) => !esSotaDemanda(bessonaDe(original), politica) && !fs.existsSync(path.join(dir, bessonaDe(original))));
  assert.deepEqual(senseBessona, [], 'cada substituït hi té la bessona');
  for (const { original } of ORIGINALS_CITATS_SENSE_RESOLUTOR) {
    assert.ok(fs.existsSync(path.join(dir, original)), `${original}: l'app el cita sense resolutor i hi ha de viatjar`);
  }
  // El define, dins del JS: l'objecte literal amb les mateixes bessones, en el mateix ordre.
  const segellades = fitxersAmb(dir, ['.js']).flatMap((f) =>
    [...fs.readFileSync(f, 'utf8').matchAll(new RegExp(`\\{origen:"https://socdepoble\\.org",externs:${JSON.stringify(MITJANS_NATIUS_SOTA_DEMANDA.externs).replace(/[[\]./]/g, '\\$&')},locals:${JSON.stringify(MITJANS_NATIUS_SOTA_DEMANDA.locals).replace(/[[\]./]/g, '\\$&')},bessones:(\\[[^\\]]*\\])\\}`, 'g'))].map((m) => JSON.parse(m[1])));
  assert.ok(segellades.length > 0, 'cap .js porta la política segellada');
  for (const bessones of segellades) assert.deepEqual(bessones, politica.bessones);
});

test('L10 · eixida real de dist-natiu/: sense els índexs de la Wiki', (t) => {
  if (!distNatiuVigent(t)) return;
  for (const nom of RECURSOS_QUE_L_APP_NO_LLIG) {
    assert.equal(fs.existsSync(path.join(ARREL, DIRECTORI_NATIU, nom)), false, `${nom} viatja a l'app`);
  }
});

/* Fase D (261020, tasca 1) · A més del nom, una marca pròpia del connector d'entrada
   social (la clau d'estat del seu OAuth web), composta a trossos. */
const MARQUES_NATIVES = [CAP, ['social', 'login', 'oauth'].join('_')];

test('eixida real del connector (wordpress-plugin/dist/): cap rastre de Capacitor', (t) => {
  const dirs = ['wordpress-plugin/dist', 'wordpress-plugin/builds/directori/dist']
    .map((rel) => path.join(ARREL, rel)).filter((abs) => fs.existsSync(abs));
  if (!dirs.length) { t.skip('cal npm run build:wp: wordpress-plugin/dist/ no existix en este arbre'); return; }
  const totes = dirs.map((dir) => ({ dir, js: fitxersAmb(dir, ['.js']) })).filter(({ js }) => js.length);
  if (!totes.length) { t.skip('cal npm run build:wp: wordpress-plugin/dist/ no porta cap .js'); return; }
  /* Fase D (261020, revisió) · Una eixida anterior a la frontera nativa no es
     compta com a verd: es diu, i si no en queda cap de vigent, se salta. */
  const frontera = fronteraNativa();
  const velles = totes.map((eixida) => ({ ...eixida, mesNou: mesNouQue(compilatAl(eixida.js), frontera) })).filter(({ mesNou }) => mesNou);
  for (const { dir, mesNou } of velles) t.diagnostic(`${path.relative(ARREL, dir)} és anterior a ${path.relative(ARREL, mesNou)}: no es mira`);
  const vigents = totes.filter(({ dir }) => !velles.some((vella) => vella.dir === dir));
  if (!vigents.length) {
    t.skip(`${path.relative(ARREL, velles[0].dir)} és anterior a ${path.relative(ARREL, velles[0].mesNou)}: torna a compilar (npm run build:wp)`);
    return;
  }
  const js = vigents.flatMap((eixida) => eixida.js);
  const amb = js.filter((f) => { const codi = fs.readFileSync(f, 'utf8'); return MARQUES_NATIVES.some((m) => codi.includes(m)); })
    .map((f) => path.relative(ARREL, f));
  assert.deepEqual(amb, []);
});

test('eixida real del web (dist/): cap rastre de Capacitor ni del connector d\'entrada social', (t) => {
  const dir = path.join(ARREL, 'dist');
  if (!fs.existsSync(dir)) { t.skip('cal npm run build: dist/ no existix en este arbre'); return; }
  const js = fitxersAmb(dir, ['.js']);
  if (!js.length) { t.skip('cal npm run build: dist/ no porta cap .js'); return; }
  /* Fase D (261020, revisió) · Un dist/ anterior a la frontera nativa no es compta com a verd. */
  const index = path.join(dir, 'index.html');
  const mesNou = mesNouQue(fs.existsSync(index) ? fs.statSync(index).mtimeMs : compilatAl(js), fronteraNativa());
  if (mesNou) { t.skip(`dist/ és anterior a ${path.relative(ARREL, mesNou)}: torna a compilar (npm run build)`); return; }
  const amb = js.filter((f) => { const codi = fs.readFileSync(f, 'utf8'); return MARQUES_NATIVES.some((m) => codi.includes(m)); })
    .map((f) => path.relative(ARREL, f));
  assert.deepEqual(amb, []);
});


test('C1-PUB-02 · les carpetes natives sota demanda són carpetes que la variant WordPress.org ja servix externes', () => {
  assert.deepEqual(MITJANS_NATIUS_SOTA_DEMANDA.externs, CARPETES_NATIVES_SOTA_DEMANDA);
  assert.deepEqual([...CARPETES_NATIVES_SOTA_DEMANDA].sort(), [...CARPETES_NATIVES_SOTA_DEMANDA], 'en ordre, sense duplicats');
  assert.equal(new Set(CARPETES_NATIVES_SOTA_DEMANDA).size, CARPETES_NATIVES_SOTA_DEMANDA.length);
  for (const carpeta of CARPETES_NATIVES_SOTA_DEMANDA) {
    assert.match(carpeta, /^assets\/(?:[a-z0-9_-]+\/)+$/, carpeta);
    assert.ok(MITJANS_EXTERNS_DEL_DIRECTORI.prefixos.some((prefix) => carpeta.startsWith(prefix)), `${carpeta}: el directori no la servix externa`);
  }
  // La closca, el Mur i les cares del Xat continuen dins del paquet (sense xarxa, o citades sense resolutor).
  for (const local of ['assets/system/', 'assets/img/', 'assets/mur/', 'assets/fotos/', 'assets/uploads/avatars/', 'assets/uploads/gent/', 'assets/audio/']) {
    assert.ok(!CARPETES_NATIVES_SOTA_DEMANDA.some((carpeta) => carpeta.startsWith(local) || local.startsWith(carpeta)), `${local} ha de viatjar dins del paquet`);
  }
});

test('C1-PUB-02 · el resolutor natiu porta cada carpeta sota demanda a l\'origen públic i deixa la closca local', async () => {
  const { fixaPoliticaDeMitjans, resolRecursPropi } = await import('../src/config/assetResolver.js');
  try {
    fixaPoliticaDeMitjans(politicaDeMitjansNativaDelReceptari(null));
    for (const carpeta of CARPETES_NATIVES_SOTA_DEMANDA) {
      assert.equal(resolRecursPropi(`/${carpeta}mostra.webp`), `https://socdepoble.org/${carpeta}mostra.webp`, carpeta);
    }
    for (const local of ['/assets/system/ui/logo.svg', '/assets/mur/mostra.webp', '/assets/fotos/mostra.webp', '/assets/uploads/avatars/mostra.webp']) {
      assert.equal(resolRecursPropi(local), local);
    }
  } finally { fixaPoliticaDeMitjans(null); }
});

test('C1-PUB-02 · l\'emissor natiu no copia cap fitxer de les carpetes sota demanda', () => {
  ambEntornNatiu({ VITE_SUPABASE_URL: ORIGEN, VITE_SUPABASE_ANON_KEY: CLAU }, () => {
    const cfg = configNatiu({ mode: MODE_NATIU, command: 'build' });
    const connector = cfg.plugins.flat(Infinity).find((p) => p?.name === 'sdp-recursos-publics');
    connector.configResolved({ publicDir: PUBLIC });
    const emitted = [];
    connector.generateBundle.call({ emitFile: ({ fileName }) => emitted.push(fileName) });
    /* Expectativa actualitzada a propòsit (Gauntlet v1.2.30 DIETA-04): de les carpetes sota demanda només
       viatgen les cares del Xat (MITJANS_NATIUS_SOTA_DEMANDA.locals). Abans, cap fitxer. */
    const deSotaDemanda = emitted.filter((name) => CARPETES_NATIVES_SOTA_DEMANDA.some((carpeta) => name.startsWith(carpeta)));
    assert.deepEqual(deSotaDemanda.filter((name) => !MITJANS_NATIUS_SOTA_DEMANDA.locals.includes(name)), []);
    assert.ok(deSotaDemanda.length > 0, 'les cares del Xat de les carpetes sota demanda hi viatgen');
    assert.ok(emitted.includes('assets/system/ui/xat-bg-map-v2.webp'));
    assert.ok(emitted.some((name) => name.startsWith('assets/uploads/avatars/')), 'les cares del Xat continuen dins');
  });
});

/** Els fitxers que l'emissor natiu de veres copia de public/ (sdp-recursos-publics, amb la política del build). */
function emesosPelNatiu() {
  let emesos = [];
  ambEntornNatiu({ VITE_SUPABASE_URL: ORIGEN, VITE_SUPABASE_ANON_KEY: CLAU }, () => {
    const cfg = configNatiu({ mode: MODE_NATIU, command: 'build' });
    const connector = cfg.plugins.flat(Infinity).find((p) => p?.name === 'sdp-recursos-publics');
    connector.configResolved({ publicDir: PUBLIC });
    const llista = [];
    connector.generateBundle.call({ emitFile: ({ fileName }) => llista.push(fileName) });
    emesos = llista;
  });
  return emesos;
}

/* Gauntlet v1.2.30 DIETA-03 · Les bessones de les carpetes sota demanda es filtraven de la política nativa:
   resolveAsset deixava l'original tal qual i l'app el baixava de socdepoble.org (mur_nano_card.jpg, 1,44 MB en
   lloc de 249 KB; DSC00410.JPG, 6,88 MB en lloc de 298 KB). La prova d'eixida de dist-natiu/ ho comparava amb
   la mateixa funció i no ho veia: ací es compara amb la política de l'autònom, que llig public/. */
test('DIETA-03 · un original sota demanda amb bessona es demana com a .webp a l\'origen públic, mai l\'original pesant', async (t) => {
  if (!fs.existsSync(PUBLIC)) { t.skip('sense public/ en este arbre'); return; }
  const autonom = politicaDeMitjans('autonom', { directori: PUBLIC });
  const nativa = politicaDeMitjansNativaDelReceptari(autonom);
  // Els originals que l'app demana a l'origen públic: la seua bessona és sota demanda (la d'una cara del Xat, no).
  const sotaDemanda = autonom.bessones.filter((original) => esSotaDemanda(bessonaDe(original), nativa));
  assert.ok(sotaDemanda.length > 100, `la prova mira originals sota demanda de veres (${sotaDemanda.length})`);
  assert.ok(sotaDemanda.includes('assets/nano_cards/mur_nano_card.jpg'), 'el Mur cita mur_nano_card.jpg (pageContent.js)');
  assert.deepEqual(nativa.bessones, politicaDeMitjansNativa(autonom).bessones, 'cap bessona no es queda fora de la política nativa');
  const { fixaPoliticaDeMitjans, resolveAsset } = await import('../src/config/assetResolver.js');
  try {
    fixaPoliticaDeMitjans(nativa);
    const pesants = sotaDemanda.filter((original) => resolveAsset(`/${original}`) !== `${MITJANS_NATIUS_SOTA_DEMANDA.origen}/${bessonaDe(original)}`);
    assert.deepEqual(pesants, [], 'l\'app els demanaria sencers per 4G');
  } finally { fixaPoliticaDeMitjans(null); }
  const emesos = new Set(emesosPelNatiu());
  assert.deepEqual(sotaDemanda.flatMap((original) => [original, bessonaDe(original)]).filter((rel) => emesos.has(rel)), [], 'ni l\'original ni la bessona viatgen al paquet');
});

/* Gauntlet v1.2.30 DIETA-04 · «Es queden dins la closca, el Mur, les cares del Xat i les veus» (68b0dca0f). La prova
   de C1-PUB-02 només mirava prefixos (fotos/, uploads/avatars/, uploads/gent/), i les cares que el Xat cita de veres
   eren a uploads/brain/ i towns/: sense xarxa, la IAIA eixia amb «IM» i Gent de la Torre amb «GD». Ara s'iteren
   les cites reals del Xat. */
test('DIETA-04 · les cares que el Xat cita de veres es resolen locals i l\'emissor natiu les copia', async (t) => {
  if (!fs.existsSync(PUBLIC)) { t.skip('sense public/ en este arbre'); return; }
  const { AJUDA, CARA_DE_LA_IAIA, CONTACTE_HUMA } = await import('../src/data/xatsPerDefecte.js');
  const { AGENTS_MAP } = await import('../src/data/agentsSeed.js');
  const { POBLE_PER_DEFECTE } = await import('../src/sections/xat/pobleAmfitrio.js');
  const cares = [...new Set([CARA_DE_LA_IAIA.src, ...AJUDA.map(({ avatar }) => avatar), CONTACTE_HUMA.avatar, AGENTS_MAP.IAIA.avatar_url, POBLE_PER_DEFECTE.avatar])];
  const deCarpetesSotaDemanda = cares.filter((cara) => CARPETES_NATIVES_SOTA_DEMANDA.some((carpeta) => cara.startsWith(`/${carpeta}`)));
  assert.ok(deCarpetesSotaDemanda.length >= 3, 'la prova mira cares de carpetes sota demanda');
  assert.deepEqual(deCarpetesSotaDemanda.map((cara) => cara.slice(1)).sort(), [...CARES_DEL_XAT_LOCALS].sort(), 'CARES_DEL_XAT_LOCALS diu les mateixes cares que el Xat');
  const politica = politicaDeMitjansNativaDelReceptari(politicaDeMitjans('autonom', { directori: PUBLIC }));
  const emesos = new Set(emesosPelNatiu());
  const { fixaPoliticaDeMitjans, resolRecursPropi } = await import('../src/config/assetResolver.js');
  try {
    fixaPoliticaDeMitjans(politica);
    for (const cara of cares) {
      const resolta = resolRecursPropi(cara);
      assert.match(resolta, /^\/assets\//, `${cara} → ${resolta}: sense xarxa, el Xat pintaria les inicials`);
      assert.ok(emesos.has(resolta.slice(1)), `${resolta}: el Xat la cita i no viatja al paquet`);
    }
  } finally { fixaPoliticaDeMitjans(null); }
});

/* Gauntlet v1.2.30 DIETA-05 · Una <img> amb una cita literal d'una carpeta sota demanda no passa pel resolutor: dins
   de l'app demana un fitxer que el paquet ja no porta. Les cites que viatgen en dades les vigilen les proves de
   render de src/natiu/mitjansSotaDemanda.dieta.test.jsx (els embornals de veres, amb l'origen natiu).
   Els atributs d'abans del src se salten com a unitats: una cadena entre cometes o una expressió entre claus amb
   fins a dos nivells (onError={() => null}, style={{ … }}), perquè el «>» de «=>» o d'un text no tanque l'etiqueta
   abans d'hora. Límit declarat: una expressió amb tres nivells de claus o més abans del src s'escapa (fals negatiu),
   i també una cita que no és literal (una variable o una dada): eixa forma és la de les proves de render. */
test('DIETA-05 · cap <img> de JSX ni cap img.src de src/ cita crua una carpeta sota demanda', () => {
  const carpetes = CARPETES_NATIVES_SOTA_DEMANDA.map((carpeta) => carpeta.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')).join('|');
  const atribut = String.raw`(?:"[^"]*"|'[^']*'|\{(?:[^{}]|\{[^{}]*\})*\}|[^>{"'])`;
  const formes = [
    { extensions: ['.jsx'], patro: new RegExp(`<img\\b${atribut}*?\\bsrc\\s*=\\s*\\{?\\s*(["'\`])/(?:${carpetes})`, 'g') },
    { extensions: ['.js', '.jsx', '.mjs'], patro: new RegExp(`\\.src\\s*=\\s*(["'\`])/(?:${carpetes})`, 'g') }
  ];
  // La forma es prova a si mateixa: si no veu els casos, no mira res.
  assert.equal('<img className="x" src="/assets/uploads/brain/a.webp" />'.match(formes[0].patro)?.length, 1);
  assert.equal('img.src = `/assets/towns/${poble}/1.jpg`;'.match(formes[1].patro)?.length, 1);
  assert.equal('<img src={resolveAsset(\'/assets/uploads/brain/a.webp\')} />'.match(formes[0].patro), null);
  // Una expressió entre claus (amb «=>») o un text amb «>» abans del src no tanquen l'etiqueta.
  assert.equal('<img onError={() => null} src="/assets/uploads/brain/sonda.webp" />'.match(formes[0].patro)?.length, 1);
  assert.equal('<img\n  style={{ width: 1 }}\n  alt="a > b"\n  src={\'/assets/towns/x/1.jpg\'}\n/>'.match(formes[0].patro)?.length, 1);
  // Una cita dins del valor d'un altre atribut no és el src.
  assert.equal('<img alt="src=\'/assets/uploads/brain/a.webp\'" src={foto} />'.match(formes[0].patro), null);
  const crues = formes.flatMap(({ extensions, patro }) => fitxersAmb(path.join(ARREL, 'src'), extensions)
    .filter((f) => !/\.test\.[cm]?jsx?$/.test(f))
    .flatMap((f) => [...fs.readFileSync(f, 'utf8').matchAll(patro)].map((m) => `${path.relative(ARREL, f)}: ${m[0]}`)));
  assert.deepEqual(crues, [], 'passa la cita per resolveAsset o resolRecursPropi');
});

test('P0-69 · native recipe media is remote on demand, unrelated resources stay local', async () => {
  const { fixaPoliticaDeMitjans, resolRecursPropi } = await import('../src/config/assetResolver.js');
  const politica = politicaDeMitjansNativaDelReceptari(null);
  try {
    fixaPoliticaDeMitjans(politica);
    for (const name of ['p015.webp', 'future.webp', 'llibre-que-dinem.pdf']) {
      const relative = `assets/uploads/patrimoni/que-dinem/${name}`;
      assert.equal(resolRecursPropi('/' + relative), 'https://socdepoble.org/' + relative);
    }
    // Comparació exacta de carpeta: una germana amb el mateix començament continua local (C1-PUB-02: tota patrimoni/ és externa).
    assert.equal(resolRecursPropi('/assets/uploads/patrimoni-extra/example.webp'), '/assets/uploads/patrimoni-extra/example.webp');
    assert.equal(resolRecursPropi('/assets/system/ui/logo.svg'), '/assets/system/ui/logo.svg');
  } finally { fixaPoliticaDeMitjans(null); }
});

test('P0-69 · native emitter omits the entire recipe media folder while web source keeps all plates', () => {
  ambEntornNatiu({ VITE_SUPABASE_URL: ORIGEN, VITE_SUPABASE_ANON_KEY: CLAU }, () => {
    const cfg = configNatiu({ mode: MODE_NATIU, command: 'build' });
    const connector = cfg.plugins.flat(Infinity).find((p) => p?.name === 'sdp-recursos-publics');
    connector.configResolved({ publicDir: PUBLIC });
    const emitted = [];
    connector.generateBundle.call({ emitFile: ({ fileName }) => emitted.push(fileName) });
    assert.deepEqual(emitted.filter((name) => name.startsWith('assets/uploads/patrimoni/que-dinem/')), []);
    const web = recursosDelPlugin(PUBLIC).filter((name) => /^assets\/uploads\/patrimoni\/que-dinem\/p\d+\.webp$/.test(name));
    assert.equal(web.length, 148, 'all literal source plates remain available for the web');
    assert.ok(emitted.includes('assets/system/ui/xat-bg-map-v2.webp'));
  });
});

test('P0-69 · real native output contains no recipe media', (t) => {
  if (!distNatiuVigent(t)) return;
  assert.equal(fs.existsSync(path.join(ARREL, DIRECTORI_NATIU, 'assets/uploads/patrimoni/que-dinem')), false);
});


test('R15.2 · real native entry fits250000B gzip9 and every initial chunk is accounted for', (t) => {
  if (!distNatiuVigent(t)) return;
  const report = mesura(path.join(ARREL, DIRECTORI_NATIU));
  assert.equal(report.dinsDelSostre, true, `native entry ${report.entrada.gzip}B exceeds250000B gzip9`);
  assert.ok(report.precarregues.some(item => /entrada-nativa-/.test(item.recurs)), 'the existing Native bootstrap is statically preloaded, never hidden behind a new lazy import');
  assert.equal(report.arrencada.gzip, report.entrada.gzip + report.precarregues.reduce((sum, item) => sum + item.gzip, 0), 'report includes all static startup bytes');
  t.diagnostic(JSON.stringify({ entryGzip9: report.entrada.gzip, staticStartupGzip9: report.arrencada.gzip, files: report.arrencada.fitxers }));
});
