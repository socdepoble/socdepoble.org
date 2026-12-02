/* tests/botigues-portes-t4.test.mjs — Onada 261201 (build 33, Carril 1) · Les portes de botigues noves de
   scripts/botigues/preflight.mjs: FCM i Analytics apagats amb un lector d'atributs que no depén de l'ordre,
   Capacitor sense mode de desenvolupament, App Links d'Android en la forma exacta de l'àlies .EnllacWeb,
   Universal Links d'iOS coherents quan App.entitlements declara dominis associats, la porta pura del manifest
   fusionat de l'AAB (amb el del build 32 de Google Play com a fixture i mutacions) i la /legal 2.7 per al
   push natiu. Arbres sintètics a mkdtemp amb els fitxers reals del repositori; cap eina, cap xarxa, cap git.
   PORTES-01 (Gauntlet C1) · L'arbre integrat ja porta l'àlies .EnllacWeb adormit (amb
   android/app/associacio-apps.gradle aplicat), un associacio-apps.json sense /auth ni /registre i un
   ControladorSdp.swift que registra EnllacEntrantPlugin. Els casos «sense» parteixen del fitxer
   real menys la peça (MANIFEST_SENSE_ALIES, CONTROLADOR_SENSE_REGISTRE, DRETS_REALS_SENSE_DOMINIS), i una
   prova de fixtures comprova que cada derivació lleva exactament eixa peça.
   Carril 1 (r31, T19, 02-12-2026) · Amb la conformitat del Mestre (pegats humans
   activa_app_links_play_empremta i activa_associated_domains; Associated Domains actiu a Apple Developer
   per a org.socdepoble.app), l'arbre real porta l'empremta vigent de Play App Signing (App Links
   «encesos») i App.entitlements declara applinks:socdepoble.org (Universal Links mirats i coherents).
   Les proves de l'arbre real ho exigixen; l'estat d'abans es prova amb derivacions explícites. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import * as p from '../scripts/botigues/preflight.mjs';

const ARREL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const MANIFEST = ['android', 'app', 'src', 'main', 'AndroidManifest.xml'];
const MANIFEST_REAL = fs.readFileSync(path.join(ARREL, ...MANIFEST), 'utf8');
const ASSOCIACIO_REAL = fs.readFileSync(path.join(ARREL, 'scripts', 'botigues', 'associacio-apps.json'), 'utf8');
const CONTROLADOR_REAL = fs.readFileSync(path.join(ARREL, 'ios', 'App', 'App', 'ControladorSdp.swift'), 'utf8');
const BUILD32 = fs.readFileSync(path.join(ARREL, 'tests', 'fixtures', 'android', 'manifest-fusionat-build32.xml'), 'utf8');
const GRADLE_APP_LINKS_REAL = fs.readFileSync(path.join(ARREL, 'android', 'app', 'associacio-apps.gradle'), 'utf8');
const DRETS_REALS = fs.readFileSync(path.join(ARREL, 'ios', 'App', 'App', 'App.entitlements'), 'utf8');
/* T19 · L'App.entitlements real sense el bloc dels dominis associats: l'estat d'abans de l'activació. */
const BLOC_DELS_DOMINIS = '\t<key>com.apple.developer.associated-domains</key>\n\t<array>\n\t\t<string>applinks:socdepoble.org</string>\n\t</array>\n';
const DRETS_REALS_SENSE_DOMINIS = DRETS_REALS.replace(BLOC_DELS_DOMINIS, '');
/* Play App Signing (Play Console › Integritat de l'app › Signatura de l'app): pública, va a assetlinks.json. */
const EMPREMTA_VIGENT = '40:2C:1A:7F:CC:69:F1:60:BF:45:F6:DA:A8:5A:3F:42:5B:F1:A3:AB:0A:15:46:87:2B:88:E1:9C:30:61:F6:1D';
const PH = '${sdpAppLinks}';
/* El manifest real sense el bloc de l'àlies .EnllacWeb: el comentari que el precedix (hui «Carril 1 … App Links
   adormits»), l'<activity-alias> i el seu final. */
const BLOC_DE_L_ALIES = /\n[ \t]*<!--(?:(?!-->)[\s\S])*-->\s*<activity-alias\b[\s\S]*?<\/activity-alias>\n/g;
const BLOCS_DE_L_ALIES = MANIFEST_REAL.match(BLOC_DE_L_ALIES) ?? [];
const MANIFEST_SENSE_ALIES = MANIFEST_REAL.replace(BLOC_DE_L_ALIES, '');
/* El ControladorSdp.swift real sense el registre del connector (la classe EnllacEntrantPlugin hi continua). */
const REGISTRE_DEL_CONNECTOR = 'bridge?.registerPluginInstance(EnllacEntrantPlugin())';
const CONTROLADOR_SENSE_REGISTRE = CONTROLADOR_REAL.replace(/\n[ \t]*bridge\?\.registerPluginInstance\(EnllacEntrantPlugin\(\)\)[ \t]*(?=\n)/, '');
/* L'arbre d'Android que aplica associacio-apps.gradle, com el real: sense ell, ${sdpAppLinks} no té valor. */
const GRADLE_AMB = "apply plugin: 'com.android.application'\n\napply from: 'capacitor.build.gradle'\napply from: 'associacio-apps.gradle'\n";
const arbreAndroid = (manifest) => ({ [MANIFEST.join('/')]: manifest, 'android/app/build.gradle': GRADLE_AMB, 'android/app/associacio-apps.gradle': GRADLE_APP_LINKS_REAL });
const EMPREMTA = Array.from({ length: 32 }, (_, i) => i.toString(16).toUpperCase().padStart(2, '0')).join(':');
const fingides = () => ({ llegixAjuda: () => 'ajuda fingida', jdkPerAGradle: () => null });

function arbre(t, fitxers) {
  const carpeta = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), 'sdp-portes-t4-'));
  t.after(() => fs.rmSync(carpeta, { recursive: true, force: true }));
  for (const [rel, text] of Object.entries(fitxers)) {
    if (text === null) continue;
    fs.mkdirSync(path.dirname(path.join(carpeta, rel)), { recursive: true });
    fs.writeFileSync(path.join(carpeta, rel), text);
  }
  return carpeta;
}
const associacio = (canvi) => { const cfg = JSON.parse(ASSOCIACIO_REAL); canvi(cfg); return JSON.stringify(cfg, null, 2); };
const ambEmpremta = associacio((cfg) => { cfg.android.sha256_cert_fingerprints = [EMPREMTA]; });
const senseEmpremta = associacio((cfg) => { cfg.android.sha256_cert_fingerprints = []; });

test('PORTES-01 · fixtures: cada derivació «sense» és el fitxer real menys exactament la peça que diu', () => {
  assert.equal(BLOCS_DE_L_ALIES.length, 1, 'el manifest real porta un sol bloc de l\'àlies adormit');
  assert.equal((MANIFEST_REAL.match(/<activity-alias\b/g) ?? []).length, 1);
  assert.match(BLOCS_DE_L_ALIES[0], /^\n {8}<!-- Carril 1 \(r31, 261201\) · App Links adormits[\s\S]*android:enabled="\$\{sdpAppLinks\}"[\s\S]*android:autoVerify="\$\{sdpAppLinks\}"/);
  assert.equal(MANIFEST_SENSE_ALIES.length, MANIFEST_REAL.length - BLOCS_DE_L_ALIES[0].length);
  assert.doesNotMatch(MANIFEST_SENSE_ALIES, /activity-alias|EnllacWeb|autoVerify|sdpAppLinks/);
  assert.match(MANIFEST_SENSE_ALIES, /<\/activity>\n\n {8}<provider\n/, 'la resta del manifest queda intacta');
  assert.equal(CONTROLADOR_REAL.split(REGISTRE_DEL_CONNECTOR).length, 2, 'el ControladorSdp.swift real registra el connector una volta');
  assert.equal(CONTROLADOR_SENSE_REGISTRE.length, CONTROLADOR_REAL.length - REGISTRE_DEL_CONNECTOR.length - '\n        '.length);
  assert.ok(!CONTROLADOR_SENSE_REGISTRE.includes(REGISTRE_DEL_CONNECTOR));
  assert.match(CONTROLADOR_SENSE_REGISTRE, /public class EnllacEntrantPlugin: CAPPlugin/);
  assert.deepEqual(JSON.parse(ASSOCIACIO_REAL).ios.camins.filter((cami) => p.CAMI_D_AUTENTICACIO.test(cami)), [], 'el JSON real no reclama /auth ni /registre');
  assert.match(GRADLE_APP_LINKS_REAL, /manifestPlaceholders\.put\('sdpAppLinks'/);
  /* T19 · L'empremta vigent i els dominis associats reals; la derivació «sense dominis» lleva exactament el bloc. */
  assert.deepEqual(JSON.parse(ASSOCIACIO_REAL).android.sha256_cert_fingerprints, [EMPREMTA_VIGENT]);
  assert.equal(DRETS_REALS.split(BLOC_DELS_DOMINIS).length, 2, 'l\'App.entitlements real declara applinks:socdepoble.org una volta');
  assert.equal(DRETS_REALS_SENSE_DOMINIS.length, DRETS_REALS.length - BLOC_DELS_DOMINIS.length);
  assert.doesNotMatch(DRETS_REALS_SENSE_DOMINIS, /associated-domains|applinks:/);
  assert.match(DRETS_REALS_SENSE_DOMINIS, /<key>com\.apple\.developer\.applesignin<\/key>[\s\S]*<key>com\.apple\.security\.application-groups<\/key>/, 'la resta dels drets queda intacta');
});

/* ─────────────── FCM i Analytics (R54), amb el lector d'atributs ─────────────── */

test('T4 · FCM: el manifest real té les dues meta-data a "false", i el lector no depén de l\'ordre ni de les cometes', (t) => {
  const real = p.seguretatBotigues(ARREL).android.fcm;
  assert.deepEqual(real, { firebase_messaging_auto_init_enabled: true, firebase_analytics_collection_enabled: true });
  const girat = MANIFEST_REAL.replace(
    '<meta-data android:name="firebase_messaging_auto_init_enabled" android:value="false" />',
    "<meta-data\n            android:value = 'false'\n            android:name='firebase_messaging_auto_init_enabled'/>");
  assert.notEqual(girat, MANIFEST_REAL);
  const estat = p.seguretatBotigues(arbre(t, arbreAndroid(girat))).android;
  assert.deepEqual(estat.fcm, real);
  assert.ok(estat.appLinks.alies, 'sobre el manifest real, amb l\'àlies adormit');
  assert.deepEqual(p.liniesAndroidT4(estat).mal, []);
  assert.ok(p.liniesAndroidT4(estat).linies.includes('  ✓ Android: firebase_messaging_auto_init_enabled i firebase_analytics_collection_enabled a "false" (R54: cap registre FCM ni Analytics abans de l\'opt-in)'));
});

for (const [nom, muta, clau] of [
  ['auto-init a "true"', (m) => m.replace(/(firebase_messaging_auto_init_enabled" android:value=)"false"/, '$1"true"'), 'firebase_messaging_auto_init_enabled'],
  ['Analytics absent', (m) => m.replace(/\s*<meta-data android:name="firebase_analytics_collection_enabled"[^>]*\/>/, ''), 'firebase_analytics_collection_enabled'],
  ['auto-init llevat amb tools:node', (m) => m.replace('android:name="firebase_messaging_auto_init_enabled" android:value="false"', 'android:name="firebase_messaging_auto_init_enabled" android:value="false" tools:node="remove"'), 'firebase_messaging_auto_init_enabled'],
  ['auto-init declarat dues voltes, una a "true"', (m) => m.replace('<meta-data android:name="firebase_analytics_collection_enabled"', '<meta-data android:name="firebase_messaging_auto_init_enabled" android:value="true" />\n        <meta-data android:name="firebase_analytics_collection_enabled"'), 'firebase_messaging_auto_init_enabled'],
  ['auto-init comentat', (m) => m.replace(/(<meta-data android:name="firebase_messaging_auto_init_enabled"[^>]*\/>)/, '<!-- $1 -->'), 'firebase_messaging_auto_init_enabled']
]) test(`T4 · FCM cau: ${nom}`, (t) => {
  const manifest = muta(MANIFEST_REAL);
  assert.notEqual(manifest, MANIFEST_REAL, nom);
  const estat = p.seguretatBotigues(arbre(t, arbreAndroid(manifest)));
  assert.equal(estat.android.fcm[clau], false);
  assert.deepEqual(p.liniesAndroidT4(estat.android).mal.filter((text) => !text.includes('R54')), [], 'només cau FCM');
  const linies = p.liniesSeguretatBotigues(estat, { plataformes: ['android'], produccio: false });
  assert.ok(linies.mal.some((text) => text.includes(`${clau}="false"`) && text.includes('R54')), linies.mal.join('\n'));
});

/* ─────────────── Capacitor de publicació (AND-08) ─────────────── */

test('T4 · Capacitor: la config real és de publicació; cada clau de desenvolupament, un .ts o un JSON trencat són ✗', (t) => {
  const real = JSON.parse(fs.readFileSync(path.join(ARREL, 'capacitor.config.json'), 'utf8'));
  assert.deepEqual(p.capacitorDePublicacio(ARREL), { llegible: true, configsDavant: [], claus: [] });
  const amb = (canvi, extra = {}) => {
    const cfg = structuredClone(real);
    canvi(cfg);
    return p.capacitorDePublicacio(arbre(t, { 'capacitor.config.json': JSON.stringify(cfg), ...extra }));
  };
  const casos = [
    [(c) => { c.server.url = 'http://servidor-de-proves.invalid:5173'; }, ['server.url']],
    [(c) => { c.server.cleartext = true; }, ['server.cleartext']],
    [(c) => { c.android.webContentsDebuggingEnabled = true; }, ['android.webContentsDebuggingEnabled']],
    [(c) => { c.android.allowMixedContent = true; }, ['android.allowMixedContent']],
    [(c) => { c.server.url = ''; c.android.webContentsDebuggingEnabled = 'true'; }, ['server.url', 'android.webContentsDebuggingEnabled']]
  ];
  for (const [canvi, claus] of casos) {
    const estat = amb(canvi);
    assert.deepEqual(estat.claus, claus);
    const r = p.liniesAndroidT4({ capacitor: estat });
    assert.equal(r.mal.length, 1);
    assert.match(r.mal[0], new RegExp(`^Capacitor en mode de desenvolupament a capacitor\\.config\\.json \\(${claus.join(', ').replace(/\./g, '\\.')}\\)`));
  }
  const ambTs = amb(() => {}, { 'capacitor.config.ts': 'export default { server: { url: "http://x" } };\n' });
  assert.deepEqual(ambTs.configsDavant, ['capacitor.config.ts']);
  assert.match(p.liniesAndroidT4({ capacitor: ambTs }).mal.join('\n'), /capacitor\.config\.ts: Capacitor el llig abans/);
  const trencat = p.capacitorDePublicacio(arbre(t, { 'capacitor.config.json': '{ trencat' }));
  assert.equal(trencat.llegible, false);
  assert.match(p.liniesAndroidT4({ capacitor: trencat }).mal.join('\n'), /no és un objecte JSON llegible/);
  assert.equal(p.capacitorDePublicacio(arbre(t, {})), null, 'sense cap config de Capacitor, cap línia');
  assert.deepEqual(p.liniesAndroidT4({ capacitor: amb(() => {}) }).mal, []);
});

/* ─────────────── App Links d'Android: la forma exacta de l'àlies .EnllacWeb ─────────────── */

const ALIES = (dades = ARRELS_DADES, { enabled = PH, autoVerify = PH, nom = '.EnllacWeb' } = {}) => `
        <activity-alias android:name="${nom}" android:targetActivity=".MainActivity"
            android:enabled="${enabled}" android:exported="true">
            <intent-filter android:autoVerify="${autoVerify}">
                <action android:name="android.intent.action.VIEW" />
                <category android:name="android.intent.category.DEFAULT" />
                <category android:name="android.intent.category.BROWSABLE" />
                <data android:scheme="https" />
                <data android:host="socdepoble.org" />
${dades}
            </intent-filter>
        </activity-alias>
`;
const ARRELS_DADES = ['/mur', '/notes', '/pobles', '/mercat'].map((arrel) => `                <data android:path="${arrel}" /> <data android:pathPrefix="${arrel}/" />`).join('\n');
const ambAlies = (alies) => MANIFEST_SENSE_ALIES.replace('        </activity>\n', `        </activity>\n${alies}`);
const appLinks = (t, { manifest = ambAlies(ALIES()), gradle = GRADLE_AMB, gradleApp = '// App Links\n', json = senseEmpremta } = {}) => {
  const carpeta = arbre(t, {
    [MANIFEST.join('/')]: manifest,
    'android/app/build.gradle': gradle,
    'android/app/associacio-apps.gradle': gradleApp,
    'scripts/botigues/associacio-apps.json': json
  });
  return p.seguretatBotigues(carpeta).android;
};

test('T4 · App Links: sense àlies ni empremtes, «apagats»; amb l\'àlies exacte, «apagats» sense empremta i «encesos» amb; l\'arbre real, «encesos» amb l\'empremta vigent', (t) => {
  const sense = appLinks(t, { manifest: MANIFEST_SENSE_ALIES, gradle: "apply plugin: 'com.android.application'\n", gradleApp: null });
  assert.equal(sense.appLinks.alies, null);
  assert.deepEqual(p.problemesAppLinks(sense.appLinks), { estat: 'apagats', problemes: [] });
  assert.ok(p.liniesAndroidT4(sense).linies.includes('  ✓ Android App Links apagats (cap empremta de Play): ni àlies .EnllacWeb ni cap filtre amb autoVerify'));

  /* El manifest real (l'àlies adormit) i l'àlies sintètic d'estes proves tenen la mateixa forma. */
  const real = appLinks(t, { manifest: MANIFEST_REAL });
  assert.deepEqual(p.problemesAppLinks(real.appLinks), { estat: 'apagats', problemes: [] });
  assert.ok(p.liniesAndroidT4(real).linies.includes(`  ✓ Android App Links apagats (cap empremta de Play): l'àlies .EnllacWeb queda desactivat amb ${PH}`));
  assert.deepEqual(real.appLinks, appLinks(t).appLinks);
  /* T19 · L'arbre real, sencer: l'empremta vigent de Play encén l'àlies .EnllacWeb (una empremta, els quatre eixos). */
  const arbreReal = p.seguretatBotigues(ARREL).android;
  assert.deepEqual(p.problemesAppLinks(arbreReal.appLinks), { estat: 'encesos', problemes: [] }, 'l\'arbre real');
  assert.equal(arbreReal.appLinks.empremtes, 1);
  assert.ok(p.liniesAndroidT4(arbreReal).linies.includes(`  ✓ Android App Links encesos: 1 empremta(es) de Play i l'àlies .EnllacWeb (https://socdepoble.org a /mur, /notes, /pobles, /mercat) amb ${PH}`));
  assert.deepEqual(appLinks(t, { manifest: MANIFEST_REAL, gradle: GRADLE_AMB, gradleApp: GRADLE_APP_LINKS_REAL, json: ASSOCIACIO_REAL }).appLinks, arbreReal.appLinks,
    'els fitxers reals en un arbre sintètic donen el mateix estat');

  const adormit = appLinks(t);
  assert.equal(adormit.appLinks.alies.camins.length, 8);
  assert.deepEqual(p.problemesAppLinks(adormit.appLinks), { estat: 'apagats', problemes: [] });
  assert.match(p.liniesAndroidT4(adormit).linies.join('\n'), /✓ Android App Links apagats \(cap empremta de Play\): l'àlies \.EnllacWeb queda desactivat amb \$\{sdpAppLinks\}/);

  const encesos = appLinks(t, { json: ambEmpremta });
  assert.deepEqual(p.problemesAppLinks(encesos.appLinks), { estat: 'encesos', problemes: [] });
  assert.match(p.liniesAndroidT4(encesos).linies.join('\n'), /✓ Android App Links encesos: 1 empremta\(es\) de Play i l'àlies \.EnllacWeb/);
  /* El nom complet de l'àlies i de l'activitat també és la forma exacta. */
  const complet = appLinks(t, { manifest: ambAlies(ALIES(ARRELS_DADES, { nom: 'org.socdepoble.app.EnllacWeb' }).replace('".MainActivity"', '"org.socdepoble.app.MainActivity"')) });
  assert.equal(p.problemesAppLinks(complet.appLinks).estat, 'apagats');
});

for (const [nom, opcions, patro] of [
  ['enabled literal "true"', { manifest: ambAlies(ALIES(ARRELS_DADES, { enabled: 'true' })) }, /android:enabled="true" \(literal "true": s'encendria sense cap empremta de Play\): ha de ser "\$\{sdpAppLinks\}"/],
  ['autoVerify literal "true"', { manifest: ambAlies(ALIES(ARRELS_DADES, { autoVerify: 'true' })) }, /android:autoVerify="true" \(literal "true"/],
  ['enabled literal "false"', { manifest: ambAlies(ALIES(ARRELS_DADES, { enabled: 'false' })) }, /android:enabled="false": ha de ser/],
  ['autoVerify a la MainActivity (fora de l\'àlies)', { manifest: MANIFEST_REAL.replace('<intent-filter>\n                <action android:name="android.intent.action.MAIN" />', '<intent-filter android:autoVerify="true">\n                <action android:name="android.intent.action.MAIN" />') }, /1 intent-filter amb android:autoVerify fora de l'àlies \.EnllacWeb/],
  ['un camí d\'autenticació (pathPrefix /auth/)', { manifest: ambAlies(ALIES(`${ARRELS_DADES}\n                <data android:pathPrefix="/auth/" />`)) }, /reclama camins d'autenticació \(pathPrefix=\/auth\/\)/],
  ['un camí de recuperació (path /registre)', { manifest: ambAlies(ALIES(`${ARRELS_DADES}\n                <data android:path="/registre" />`)) }, /reclama camins d'autenticació \(path=\/registre\)/],
  ['un camí fora de les quatre arrels (/xat)', { manifest: ambAlies(ALIES(`${ARRELS_DADES}\n                <data android:pathPattern="/xat/.*" />`)) }, /camins fora de path i pathPrefix .* \(pathPattern=\/xat\/\.\*\)/],
  ['un pathAdvancedPattern', { manifest: ambAlies(ALIES(`${ARRELS_DADES}\n                <data android:pathAdvancedPattern="/mur/[a-z]+" />`)) }, /camins fora de path i pathPrefix .* \(pathAdvancedPattern=\/mur\/\[a-z\]\+\)/],
  ['un pathSuffix', { manifest: ambAlies(ALIES(`${ARRELS_DADES}\n                <data android:pathSuffix=".html" />`)) }, /camins fora de path i pathPrefix .* \(pathSuffix=\.html\)/],
  /* PORTES-08 · Cap altre atribut de <data>: un sspPrefix que casa se salta l'autoritat i el camí (IntentFilter.matchData). */
  ['un sspPrefix a l\'àlies real (reclamaria /auth/callback.html)', { manifest: MANIFEST_REAL.replace('<data android:pathPrefix="/mercat/" />', '$&\n                <data android:sspPrefix="//socdepoble.org/auth" />') }, /porta a <data> atributs fora de scheme, host, path i pathPrefix \(android:sspPrefix=\/\/socdepoble\.org\/auth\)/],
  ['un ssp al mateix <data> que l\'esquema', { manifest: MANIFEST_REAL.replace('<data android:scheme="https" />', '<data android:scheme="https" android:ssp="//socdepoble.org/auth/callback.html" />') }, /atributs fora de scheme, host, path i pathPrefix \(android:ssp=\/\/socdepoble\.org\/auth\/callback\.html\)/],
  ...['android:sspPattern', 'android:sspAdvancedPattern', 'android:sspSuffix', 'android:port', 'android:mimeType', 'android:mimeGroup', 'tools:ignore'].map((nom) => [
    `l'atribut ${nom} a <data>`, { manifest: ambAlies(ALIES(`${ARRELS_DADES}\n                <data ${nom}="x" />`)) }, new RegExp(`atributs fora de scheme, host, path i pathPrefix \\(${nom}=x\\)`)]),
  ['cap camí (tot el domini)', { manifest: ambAlies(ALIES('')) }, /no porta cap path ni pathPrefix: reclamaria tot el domini/],
  ['build.gradle no aplica associacio-apps.gradle', { gradle: "apply plugin: 'com.android.application'\n" }, /android\/app\/build\.gradle no aplica associacio-apps\.gradle/],
  ['l\'apply només en un comentari', { gradle: "apply plugin: 'com.android.application'\n// apply from: 'associacio-apps.gradle'\n" }, /no aplica associacio-apps\.gradle/],
  ['android/app/associacio-apps.gradle absent', { gradleApp: null }, /android\/app\/associacio-apps\.gradle no hi és/],
  ['una empremta de Play sense àlies', { manifest: MANIFEST_SENSE_ALIES, json: ambEmpremta }, /porta 1 empremta\(es\) de Play, però el manifest no té l'àlies \.EnllacWeb/],
  ['dos àlies .EnllacWeb', { manifest: ambAlies(ALIES() + ALIES()) }, /hi ha més d'un àlies \.EnllacWeb/]
]) test(`T4 · App Links cau: ${nom}`, (t) => {
  const android = appLinks(t, opcions);
  const { estat, problemes } = p.problemesAppLinks(android.appLinks);
  assert.equal(estat, null);
  assert.match(problemes.join('\n'), patro);
  const linies = p.liniesSeguretatBotigues({ android: { ...android, present: true } }, { plataformes: ['android'] });
  assert.ok(linies.mal.some((text) => text.startsWith('Android App Links: ')), 'dins de la família de seguretat (7)');
  assert.ok(!linies.linies.some((l) => l.startsWith('  ✓ Android App Links')), 'cap ✓ amb un ✗');
});

/* ─────────────── El manifest fusionat de l'AAB (AND-01) ─────────────── */

const RECEPTOR_D_ARRANCADA = /\s*<receiver\s+android:name="com\.capacitorjs\.plugins\.localnotifications\.LocalNotificationRestoreReceiver"[\s\S]*?<\/receiver>/;
const NET = BUILD32.replace(RECEPTOR_D_ARRANCADA, '');
const abansDelProveidor = (text, afegit) => text.replace('        <provider\n            android:name="androidx.core.content.FileProvider"', `${afegit}\n        <provider\n            android:name="androidx.core.content.FileProvider"`);
const ALIES_FUSIONAT = ({ enabled, autoVerify }) => `        <activity-alias android:name="org.socdepoble.app.EnllacWeb" android:enabled="${enabled}" android:exported="true" android:targetActivity="org.socdepoble.app.MainActivity">
            <intent-filter android:autoVerify="${autoVerify}"><action android:name="android.intent.action.VIEW" /><category android:name="android.intent.category.DEFAULT" /><category android:name="android.intent.category.BROWSABLE" /><data android:scheme="https" /><data android:host="socdepoble.org" /><data android:path="/mur" /></intent-filter>
        </activity-alias>`;

test('T4 · verificaManifestFusionat: el del build 32 de Google Play només cau pel receptor d\'arrencada; sense ell, tot verd', () => {
  const real = p.verificaManifestFusionat(BUILD32, { build: 32 });
  assert.deepEqual(real.mal, ['manifest fusionat: com.capacitorjs.plugins.localnotifications.LocalNotificationRestoreReceiver escolta android.intent.action.LOCKED_BOOT_COMPLETED, android.intent.action.BOOT_COMPLETED, android.intent.action.QUICKBOOT_POWERON (cap arrencada automàtica; lleva el receptor amb tools:node="remove")']);
  const net = p.verificaManifestFusionat(NET, { build: 32 });
  assert.deepEqual(net.mal, []);
  assert.deepEqual(net.permisos, p.PERMISOS_ANDROID_ADMESOS);
  assert.deepEqual(net.exportats.sort(), Object.keys(p.EXPORTATS_ADMESOS).sort());
  assert.match(net.linies[0], /^ {2}✓ manifest fusionat de l'AAB \(versionCode 32\): 8 permisos de la llista blanca, 4 components exportats admesos amb el seu permís.*App Links apagats$/);
  assert.equal(p.RUTA_MANIFEST_DEL_BUNDLE.join('/'), 'android/app/build/intermediates/bundle_manifest/release/processApplicationManifestReleaseForBundle/AndroidManifest.xml');
  /* L'ordre dels atributs no compta. */
  const girat = NET.replace('<receiver\n            android:name="com.google.firebase.iid.FirebaseInstanceIdReceiver"\n            android:exported="true"\n            android:permission="com.google.android.c2dm.permission.SEND" >',
    "<receiver android:permission='com.google.android.c2dm.permission.SEND' android:exported='true' android:name='com.google.firebase.iid.FirebaseInstanceIdReceiver'>");
  assert.notEqual(girat, NET);
  assert.deepEqual(p.verificaManifestFusionat(girat, { build: 32 }).mal, []);
});

for (const [nom, muta, patro, opcions = {}] of [
  ['+USE_BIOMETRIC', (t) => t.replace('<uses-permission android:name="android.permission.INTERNET" />', '$&\n    <uses-permission android:name="android.permission.USE_BIOMETRIC" />'), /porta android\.permission\.USE_BIOMETRIC, prohibit/],
  ['+USE_CREDENTIALS (sdk-23)', (t) => t.replace('<uses-permission android:name="android.permission.INTERNET" />', '$&\n    <uses-permission-sdk-23 android:name="android.permission.USE_CREDENTIALS" />'), /USE_CREDENTIALS, prohibit/],
  ['+SCHEDULE_EXACT_ALARM', (t) => t.replace('<uses-permission android:name="android.permission.INTERNET" />', '$&\n    <uses-permission android:name="android.permission.SCHEDULE_EXACT_ALARM" />'), /SCHEDULE_EXACT_ALARM, prohibit/],
  ['+USE_EXACT_ALARM', (t) => t.replace('<uses-permission android:name="android.permission.INTERNET" />', '$&\n    <uses-permission android:name="android.permission.USE_EXACT_ALARM" />'), /USE_EXACT_ALARM, prohibit/],
  ['+RECEIVE_BOOT_COMPLETED', (t) => t.replace('<uses-permission android:name="android.permission.INTERNET" />', '$&\n    <uses-permission android:name="android.permission.RECEIVE_BOOT_COMPLETED" />'), /RECEIVE_BOOT_COMPLETED, prohibit/],
  ['+CAMERA (fora de la llista blanca)', (t) => t.replace('<uses-permission android:name="android.permission.INTERNET" />', '$&\n    <uses-permission android:name="android.permission.CAMERA" />'), /porta android\.permission\.CAMERA, fora de la llista blanca del build 32/],
  ['un servei exportat sense permís', (t) => abansDelProveidor(t, '        <service android:name="com.exemple.Fuga" android:exported="true" />'), /com\.exemple\.Fuga és exportat i no és a la llista blanca/],
  ['un receptor amb intent-filter i sense android:exported (exportat implícit)', (t) => abansDelProveidor(t, '        <receiver android:name="com.exemple.Implicit"><intent-filter><action android:name="com.exemple.ACCIO" /></intent-filter></receiver>'), /com\.exemple\.Implicit és exportat/],
  ['ProfileInstallReceiver sense el permís DUMP', (t) => t.replace('android:permission="android.permission.DUMP"', ''), /ProfileInstallReceiver és exportat amb el permís cap, no android\.permission\.DUMP/],
  ['l\'auto-init de FCM a "true"', (t) => t.replace(/(firebase_messaging_auto_init_enabled"\s+android:value=)"false"/, '$1"true"'), /firebase_messaging_auto_init_enabled no és "false"/],
  ['sense la meta-data d\'Analytics', (t) => t.replace(/\s*<meta-data\s+android:name="firebase_analytics_collection_enabled"\s+android:value="false" \/>/, ''), /firebase_analytics_collection_enabled no és "false"/],
  ['android:debuggable="true"', (t) => t.replace('android:allowBackup="false"', 'android:allowBackup="false"\n        android:debuggable="true"'), /android:debuggable="true"/],
  ['usesCleartextTraffic="true"', (t) => t.replace('android:usesCleartextTraffic="false"', 'android:usesCleartextTraffic="true"'), /no diu android:usesCleartextTraffic="false"/],
  ['BOOT_COMPLETED en un altre receptor', (t) => t.replace('<action android:name="com.google.android.c2dm.intent.RECEIVE" />', '$&\n                <action android:name="android.intent.action.BOOT_COMPLETED" />'), /FirebaseInstanceIdReceiver escolta android\.intent\.action\.BOOT_COMPLETED/],
  ['autoVerify a la MainActivity', (t) => t.replace('<intent-filter>\n                <action android:name="android.intent.action.MAIN" />', '<intent-filter android:autoVerify="true">\n                <action android:name="android.intent.action.MAIN" />'), /MainActivity porta android:autoVerify fora de l'àlies/],
  ['l\'àlies actiu sense empremtes', (t) => abansDelProveidor(t, ALIES_FUSIONAT({ enabled: 'true', autoVerify: 'true' })), /l'àlies \.EnllacWeb és actiu sense empremtes de Play/],
  ['App Links encesos sense àlies', (t) => t, /App Links encesos a associacio-apps\.json, però no hi ha l'àlies \.EnllacWeb/, { appLinksActius: true }],
  ['App Links encesos amb l\'àlies apagat', (t) => abansDelProveidor(t, ALIES_FUSIONAT({ enabled: 'false', autoVerify: 'false' })), /però l'àlies \.EnllacWeb no és actiu, exportat i amb un intent-filter autoVerify="true"/, { appLinksActius: true }],
  ['un versionCode que no és el --build', (t) => t, /versionCode 32, no 33/, { build: 33 }]
]) test(`T4 · verificaManifestFusionat cau: ${nom}`, () => {
  const text = muta(NET);
  const r = p.verificaManifestFusionat(text, { build: 32, ...opcions });
  assert.match(r.mal.join('\n'), patro);
  assert.ok(!r.linies.some((l) => l.startsWith('  ✓ ')), 'cap ✓ amb un ✗');
});

/* PORTES-05 · Els booleans fallen tancats: aapt2 llig "TRUE", "True", " true" i @bool/… com a true; la porta
   compta com a exportat tot android:exported que no és exactament "false", i com a depurable tot
   android:debuggable present que no ho és. usesCleartextTraffic i les meta-data de FCM, exactament "false". */
const FUGA = (exported, element = 'service') => `        <${element} android:name="com.exemple.Fuga"${element === 'provider' ? ' android:authorities="com.exemple.fuga"' : ''} android:exported="${exported}" />`;
const DESPRES_DEL_BACKUP = (t, afegit) => t.replace('android:allowBackup="false"', `android:allowBackup="false"\n        ${afegit}`);
for (const [nom, muta, patro] of [
  ...['TRUE', 'True', ' true', '@bool/obert', '${obert}', 'si'].map((valor) => [`un servei amb android:exported="${valor}"`, (t) => abansDelProveidor(t, FUGA(valor)), /com\.exemple\.Fuga és exportat i no és a la llista blanca/]),
  ['un proveïdor amb android:exported="@bool/obert"', (t) => abansDelProveidor(t, FUGA('@bool/obert', 'provider')), /com\.exemple\.Fuga és exportat i no és a la llista blanca/],
  ['un receptor amb intent-filter i android:exported="TRUE"', (t) => abansDelProveidor(t, '        <receiver android:name="com.exemple.Fuga" android:exported="TRUE"><intent-filter><action android:name="com.exemple.ACCIO" /></intent-filter></receiver>'), /com\.exemple\.Fuga és exportat/],
  ['android:exported repetit (val null)', (t) => abansDelProveidor(t, '        <service android:name="com.exemple.Fuga" android:exported="false" android:exported="true" />'), /com\.exemple\.Fuga és exportat/],
  ...['True', 'TRUE', ' true', '@bool/dbg', 'qualsevol'].map((valor) => [`android:debuggable="${valor}"`, (t) => DESPRES_DEL_BACKUP(t, `android:debuggable="${valor}"`), /android:debuggable=".*", no exactament "false"/]),
  ...['TRUE', '@bool/clar', ' false'].map((valor) => [`usesCleartextTraffic="${valor}"`, (t) => t.replace('android:usesCleartextTraffic="false"', `android:usesCleartextTraffic="${valor}"`), /no diu android:usesCleartextTraffic="false"/]),
  ['sense usesCleartextTraffic', (t) => t.replace('android:usesCleartextTraffic="false"', ''), /no diu android:usesCleartextTraffic="false"/],
  ...['FALSE', 'False', ' false', '@bool/fals'].map((valor) => [`l'auto-init de FCM a "${valor}"`, (t) => t.replace(/(firebase_messaging_auto_init_enabled"\s+android:value=)"false"/, `$1"${valor}"`), /firebase_messaging_auto_init_enabled no és "false"/]),
  ['Analytics a "@bool/fals"', (t) => t.replace(/(firebase_analytics_collection_enabled"\s+android:value=)"false"/, '$1"@bool/fals"'), /firebase_analytics_collection_enabled no és "false"/],
  ['l\'àlies apagat amb android:autoVerify="TRUE"', (t) => abansDelProveidor(t, ALIES_FUSIONAT({ enabled: 'false', autoVerify: 'TRUE' })), /l'àlies \.EnllacWeb porta un android:autoVerify que no és "false" sense empremtes de Play/]
]) test(`PORTES-05 · verificaManifestFusionat cau: ${nom}`, () => {
  const text = muta(NET);
  assert.notEqual(text, NET, nom);
  const r = p.verificaManifestFusionat(text, { build: 32 });
  assert.match(r.mal.join('\n'), patro);
  assert.ok(!r.linies.some((l) => l.startsWith('  ✓ ')), 'cap ✓ amb un ✗');
});

test('PORTES-05 · verificaManifestFusionat: exactament "false" no és exportat ni depurable; un proveïdor sense android:exported continua tancat', () => {
  const tancat = p.verificaManifestFusionat(abansDelProveidor(NET, FUGA('false')), { build: 32 });
  assert.deepEqual(tancat.mal, []);
  assert.ok(!tancat.exportats.includes('com.exemple.Fuga'));
  assert.deepEqual(p.verificaManifestFusionat(DESPRES_DEL_BACKUP(NET, 'android:debuggable="false"'), { build: 32 }).mal, []);
  const proveidor = p.verificaManifestFusionat(abansDelProveidor(NET, '        <provider android:name="com.exemple.Proveidor" android:authorities="com.exemple.p" />'), { build: 32 });
  assert.deepEqual(proveidor.mal, []);
  assert.equal(proveidor.exportats.length, 4);
});

/* PORTES-07 · El lector salta comentaris, CDATA, instruccions de procés i DOCTYPE pel seu propi final, sense
   mirar-ne les cometes; el que no pot llegir sencer, un DOCTYPE o un altre prefix per a l'espai d'Android, ✗. */
const ABANS_D_INTERNET = (t, afegit) => t.replace('<uses-permission android:name="android.permission.INTERNET" />', `${afegit}\n    $&`);
/* Cada «]>» del subconjunt intern (dins d'unes cometes, d'un comentari o d'una instrucció) tancaria el DOCTYPE
   a un lector que no els saltara, i el <manifest> buit de darrere passaria davant del real: es perdria tot. */
const FUGA_DEL_DOCTYPE = ']> <manifest><application></application></manifest>';
const DOCTYPE_TRAMPA = `<!DOCTYPE manifest [\n  <!ENTITY obert "true">\n  <!ENTITY falsa "${FUGA_DEL_DOCTYPE}">\n  <!-- ${FUGA_DEL_DOCTYPE} -->\n  <?pi ${FUGA_DEL_DOCTYPE} ?>\n]>`;
for (const [nom, muta, patrons, { sencer = true } = {}] of [
  ['una instrucció de procés amb una cometa, abans d\'un permís prohibit', (t) => ABANS_D_INTERNET(t, '<?x "?><uses-permission android:name="android.permission.USE_BIOMETRIC" /><?y "?>'), [/porta android\.permission\.USE_BIOMETRIC, prohibit/]],
  ['un CDATA amb una cometa, abans d\'un servei exportat', (t) => abansDelProveidor(t, '        <service android:name="com.exemple.A"><![CDATA["]]></service><service android:name="com.exemple.Fuga" android:exported="true" /><service android:name="com.exemple.B"><![CDATA["]]></service>'), [/com\.exemple\.Fuga és exportat/]],
  ['un CDATA amb una cometa dins d\'un element desconegut', (t) => abansDelProveidor(t, '        <x><![CDATA["]]></x><service android:name="com.exemple.Fuga" android:exported="true" /><y><![CDATA["]]></y>'), [/com\.exemple\.Fuga és exportat/]],
  ['«<!--» i «-->» dins de CDATA, al voltant d\'un element', (t) => abansDelProveidor(t, '        <x><![CDATA[<!--]]></x><service android:name="com.exemple.Fuga" android:exported="true" /><y><![CDATA[-->]]></y>'), [/com\.exemple\.Fuga és exportat/]],
  ['un comentari amb cometes', (t) => abansDelProveidor(t, '        <!-- " \' --><service android:name="com.exemple.Fuga" android:exported="true" />'), [/com\.exemple\.Fuga és exportat/]],
  ['un DOCTYPE amb entitats, comentaris i instruccions al subconjunt intern', (t) => t.replace('?>', `?>\n${DOCTYPE_TRAMPA}`), [/porta un DOCTYPE o una declaració «<!…»/]],
  ['un doctype en minúscula', (t) => t.replace('?>', '?>\n<!doctype manifest>'), [/porta un DOCTYPE o una declaració «<!…»/]],
  ['un comentari sense tancar al final', (t) => `${t}\n<!-- sense tancar`, [/el lector s'ha aturat abans del final/]],
  ['un CDATA sense tancar abans del proveïdor', (t) => abansDelProveidor(t, '        <x><![CDATA[ sense tancar'), [/el lector s'ha aturat abans del final/], { sencer: false }],
  ['unes cometes sense tancar en una etiqueta', (t) => abansDelProveidor(t, '        <service android:name="com.exemple.Fuga'), [/el lector s'ha aturat abans del final/], { sencer: false }],
  ['l\'espai de noms d\'Android amb un altre prefix', (t) => abansDelProveidor(t, '        <service xmlns:a="http://schemas.android.com/apk/res/android" a:name="com.exemple.Fuga" a:exported="true" />'), [/l'espai de noms d'Android no és el prefix «android:» \(xmlns:a="http:\/\/schemas\.android\.com\/apk\/res\/android"\)/]],
  ['xmlns:android lligat a un altre espai', (t) => abansDelProveidor(t, '        <service xmlns:android="http://exemple.invalid/ns" android:name="com.exemple.Fuga" android:exported="false" />'), [/l'espai de noms d'Android no és el prefix «android:» \(xmlns:android="http:\/\/exemple\.invalid\/ns"\)/]]
]) test(`PORTES-07 · verificaManifestFusionat cau: ${nom}`, () => {
  const text = muta(NET);
  assert.notEqual(text, NET, nom);
  const r = p.verificaManifestFusionat(text, { build: 32 });
  for (const patro of patrons) assert.match(r.mal.join('\n'), patro);
  assert.ok(!r.linies.some((l) => l.startsWith('  ✓ ')), 'cap ✓ amb un ✗');
  if (sencer) {
    /* Cap element legítim no es perd: els 8 permisos i els 4 exportats del build 32 continuen vistos. */
    for (const permis of p.PERMISOS_ANDROID_ADMESOS) assert.ok(r.permisos.includes(permis), `${nom}: ${permis}`);
    for (const exportat of Object.keys(p.EXPORTATS_ADMESOS)) assert.ok(r.exportats.includes(exportat), `${nom}: ${exportat}`);
  }
});

test('PORTES-07 · verificaManifestFusionat: comentaris, CDATA i instruccions ben tancats no canvien res', () => {
  const net = abansDelProveidor(NET, '        <!-- res --><?pi res ?><x><![CDATA[ <service android:name="com.exemple.Dins" android:exported="true" /> ]]></x>');
  const r = p.verificaManifestFusionat(net, { build: 32 });
  assert.deepEqual(r.mal, []);
  assert.deepEqual(r.permisos, p.PERMISOS_ANDROID_ADMESOS);
  assert.deepEqual(r.exportats.sort(), Object.keys(p.EXPORTATS_ADMESOS).sort());
});

test('T4 · verificaManifestFusionat: l\'àlies adormit passa sense App Links; encés, només amb appLinksActius (i compta com a exportat)', () => {
  const adormit = abansDelProveidor(NET, ALIES_FUSIONAT({ enabled: 'false', autoVerify: 'false' }));
  assert.deepEqual(p.verificaManifestFusionat(adormit, { build: 32 }).mal, []);
  const encés = abansDelProveidor(NET, ALIES_FUSIONAT({ enabled: 'true', autoVerify: 'true' }));
  const r = p.verificaManifestFusionat(encés, { build: 32, appLinksActius: true });
  assert.deepEqual(r.mal, []);
  assert.ok(r.exportats.includes(p.ALIES_APP_LINKS_FUSIONAT));
  assert.match(r.linies[0], /5 components exportats .*App Links encesos$/);
});

test('T4 · verificaManifestFusionat: un text que no és un manifest, o massa gran, cau sense llançar', () => {
  assert.match(p.verificaManifestFusionat('no és XML', { build: 32 }).mal[0], /no hi ha <manifest> amb <application>/);
  assert.match(p.verificaManifestFusionat(null, { build: 32 }).mal[0], /no és un text/);
  assert.match(p.verificaManifestFusionat('x'.repeat(4 * 1024 * 1024 + 1), { build: 32 }).mal[0], /fa més de 4 MB/);
  assert.match(p.verificaManifestFusionat('<manifest><application', { build: 32 }).mal[0], /no hi ha <manifest>/);
});

test('T4 · appLinksActiusAndroid: només amb empremtes vàlides a associacio-apps.json', (t) => {
  /* T19 · L'arbre real porta l'empremta vigent de Play App Signing; el mateix fitxer sense empremtes, no. */
  assert.equal(p.appLinksActiusAndroid(ARREL), true, 'l\'arbre real porta l\'empremta vigent de Play');
  assert.equal(p.appLinksActiusAndroid(arbre(t, { 'scripts/botigues/associacio-apps.json': ASSOCIACIO_REAL })), true);
  assert.equal(p.appLinksActiusAndroid(arbre(t, { 'scripts/botigues/associacio-apps.json': senseEmpremta })), false);
  assert.equal(p.appLinksActiusAndroid(arbre(t, { 'scripts/botigues/associacio-apps.json': ambEmpremta })), true);
  assert.equal(p.appLinksActiusAndroid(arbre(t, { 'scripts/botigues/associacio-apps.json': '{ trencat' })), false);
  assert.equal(p.appLinksActiusAndroid(arbre(t, {})), false);
});

/* ─────────────── Universal Links d'iOS (ios_spec pas 6b) ─────────────── */

const DRETS = (ambDominis) => `<?xml version="1.0" encoding="UTF-8"?>\n<plist version="1.0">\n<dict>\n\t<key>aps-environment</key>\n\t<string>development</string>\n${
  ambDominis ? '\t<key>com.apple.developer.associated-domains</key>\n\t<array>\n\t\t<string>applinks:socdepoble.org</string>\n\t</array>\n' : ''}</dict>\n</plist>\n`;
const FIREBASE = (capcalera = { key: 'Content-Type', value: 'application/json' }) => JSON.stringify({ hosting: { public: 'dist', appAssociation: 'NONE',
  headers: [{ source: '/.well-known/nodeinfo', headers: [{ key: 'Content-Type', value: 'application/json; charset=utf-8' }] },
    ...(capcalera ? [{ source: p.AASA_DEL_HOSTING, headers: [capcalera] }] : [])] } });
/* Per defecte, els fitxers reals (JSON sense /auth, el connector registrat) amb un App.entitlements que ja
   declara dominis associats: l'estat de després del pegat d'activació. */
const universal = (t, { drets = DRETS(true), json = ASSOCIACIO_REAL, controlador = CONTROLADOR_REAL, firebase = FIREBASE() } = {}) => p.seguretatBotigues(arbre(t, {
  'ios/App/App/App.entitlements': drets, 'scripts/botigues/associacio-apps.json': json, 'ios/App/App/ControladorSdp.swift': controlador, 'firebase.json': firebase
}));

test('T3 · Universal Links: sense el dret no es miren; amb el dret i tot coherent, ✓; l\'arbre real ja els declara i són coherents', (t) => {
  /* T19 · L'App.entitlements real declara applinks:socdepoble.org (conformitat del Mestre, Associated
     Domains actiu a Apple Developer): la porta els mira i els troba coherents. Sense el bloc, no es miren. */
  const arbreReal = p.seguretatBotigues(ARREL);
  assert.deepEqual(arbreReal.ios.universalLinks, { teamIds: 1, caminsAutenticacio: [], connector: true, aasaJson: true }, 'l\'arbre real');
  const liniesReals = p.liniesSeguretatBotigues(arbreReal, { plataformes: ['ios'], produccio: false });
  assert.deepEqual(liniesReals.mal, []);
  assert.ok(liniesReals.linies.includes('  ✓ iOS: Universal Links coherents (Team ID, camins sense /auth ni /registre, EnllacEntrantPlugin registrat i AASA amb Content-Type application/json)'));
  assert.deepEqual(universal(t, { drets: DRETS_REALS }).ios.universalLinks, arbreReal.ios.universalLinks);
  assert.equal(universal(t, { drets: DRETS_REALS_SENSE_DOMINIS }).ios.universalLinks, null);
  assert.equal(universal(t, { drets: DRETS(false), json: ASSOCIACIO_REAL, controlador: CONTROLADOR_REAL }).ios.universalLinks, null);
  const bo = universal(t);
  assert.deepEqual(bo.ios.universalLinks, { teamIds: 1, caminsAutenticacio: [], connector: true, aasaJson: true });
  const linies = p.liniesSeguretatBotigues(bo, { plataformes: ['ios'], produccio: false });
  assert.deepEqual(linies.mal, []);
  assert.ok(linies.linies.includes('  ✓ iOS: Universal Links coherents (Team ID, camins sense /auth ni /registre, EnllacEntrantPlugin registrat i AASA amb Content-Type application/json)'));
  assert.deepEqual(p.liniesSeguretatBotigues(bo, { plataformes: ['android'], produccio: false }).linies.filter((l) => l.includes('Universal')), [], 'només amb iOS');
});

const IOS_INVALID = /no porta un bloc ios vàlid/;
const SENSE_CONNECTOR = /no fa registerPluginInstance\(EnllacEntrantPlugin\(\)\): .*\(IOS-02\)/;
for (const [nom, opcions, patrons] of [
  ['ios.team_ids buit', { json: associacio((cfg) => { cfg.ios.team_ids = []; cfg.ios.camins = ['/mur/*']; }) }, [/ios\.team_ids .* és buit/]],
  /* PORTES-09 · validaCamiIos rebutja el camí (bloc ios invàlid) i el JSON cru diu quin és (IOS-01). */
  ['un camí /auth/* afegit als reals', { json: associacio((cfg) => { cfg.ios.camins = [...cfg.ios.camins, '/auth/*']; }) }, [IOS_INVALID, /reclama camins d'autenticació \(\/auth\/\*\).*\(IOS-01\)/]],
  ['un camí /registre', { json: associacio((cfg) => { cfg.ios.camins = ['/mur/*', '/registre']; }) }, [IOS_INVALID, /reclama camins d'autenticació \(\/registre\).*\(IOS-01\)/]],
  ['un comodí que cobrix /registre (/r*): només el validador, sense IOS-01', { json: associacio((cfg) => { cfg.ios.camins = ['/mur/*', '/r*']; }) }, [IOS_INVALID]],
  ['sense bloc ios a associacio-apps.json', { json: associacio((cfg) => { delete cfg.ios; }) }, [IOS_INVALID]],
  ['ControladorSdp.swift real sense el registre d\'EnllacEntrantPlugin', { controlador: CONTROLADOR_SENSE_REGISTRE }, [SENSE_CONNECTOR]],
  ['el registre del connector comentat amb //', { controlador: CONTROLADOR_REAL.replace(REGISTRE_DEL_CONNECTOR, `// ${REGISTRE_DEL_CONNECTOR}`) }, [SENSE_CONNECTOR]],
  ['el registre del connector dins d\'un comentari de bloc', { controlador: CONTROLADOR_REAL.replace(REGISTRE_DEL_CONNECTOR, `/* ${REGISTRE_DEL_CONNECTOR} */`) }, [SENSE_CONNECTOR]],
  ['firebase.json sense capçalera per a l\'AASA', { firebase: FIREBASE(null) }, [/firebase\.json no servix \/\.well-known\/apple-app-site-association amb Content-Type application\/json/]],
  ['l\'AASA amb un altre Content-Type', { firebase: FIREBASE({ key: 'content-type', value: 'text/plain' }) }, [/firebase\.json no servix/]]
]) test(`T3 · Universal Links cau: ${nom}`, (t) => {
  const estat = universal(t, opcions);
  const linies = p.liniesSeguretatBotigues(estat, { plataformes: ['ios'], produccio: false });
  for (const patro of patrons) assert.match(linies.mal.join('\n'), patro);
  if (!patrons.some((patro) => patro.source.includes('IOS-01'))) assert.doesNotMatch(linies.mal.join('\n'), /IOS-01/);
  assert.ok(!linies.linies.some((l) => l.includes('Universal Links coherents')));
});

test('PORTES-09 · IOS-01 és viu: els ios.camins crus d\'autenticació, encara que el validador ja haja rebutjat el bloc', (t) => {
  const estat = universal(t, { json: associacio((cfg) => { cfg.ios.camins = ['/mur/*', '/registre', '/AUTH/callback.html', 7]; }) });
  assert.deepEqual(estat.ios.universalLinks, { teamIds: null, caminsAutenticacio: ['/registre', '/AUTH/callback.html'], connector: true, aasaJson: true });
  assert.equal(estat.ios.associacioValida, false);
  /* Pura, amb els camins injectats: el ✗ IOS-01 sense cap altre. */
  assert.deepEqual(p.liniesUniversalLinks({ teamIds: 1, caminsAutenticacio: ['/auth/*'], connector: true, aasaJson: true }).mal,
    ['ios/App/App/App.entitlements declara com.apple.developer.associated-domains, i ios.camins reclama camins d\'autenticació (/auth/*): l\'App capturaria els retorns d\'OAuth (/auth) i de recuperació (/registre), que s\'han de quedar al navegador (IOS-01)']);
  assert.deepEqual(universal(t, { json: '{ trencat' }).ios.universalLinks.caminsAutenticacio, [], 'un JSON trencat: cap camí, i el ✗ és el del bloc ios');
});

/* ─────────────── /legal 2.7 per al push natiu (IOS-09) ─────────────── */

const LEGAL = (versio, apns = true) => `export const legal = \`<p><em><strong>Versió ${versio}</strong> · En vigor</em></p>\n<p>${
  apns ? 'A l\'iPhone, els avisos passen per l\'<strong>Apple Push Notification service (APNs)</strong>.' : 'Els avisos passen pel servei de push del navegador.'}</p>\`;\n`;
const legal = (t, text) => p.legalCobrixPushNatiu(arbre(t, { 'src/sections/text/legalContent.js': text }));

test('IOS-09 · legalCobrixPushNatiu: la 2.5 no cobrix; la 2.7 amb APNs sí; sense APNs, o sense versió, no', (t) => {
  assert.deepEqual(legal(t, LEGAL('2.5')), { cobrix: false, versio: '2.5', apns: true });
  assert.deepEqual(legal(t, LEGAL('2.7')), { cobrix: true, versio: '2.7', apns: true });
  assert.deepEqual(legal(t, LEGAL('3.0')), { cobrix: true, versio: '3.0', apns: true });
  assert.deepEqual(legal(t, LEGAL('2.10')), { cobrix: true, versio: '2.10', apns: true });
  assert.deepEqual(legal(t, LEGAL('2.7', false)), { cobrix: false, versio: '2.7', apns: false });
  assert.deepEqual(legal(t, '<p>Text sense versió, amb APNs</p>'), { cobrix: false, versio: null, apns: true });
  assert.deepEqual(p.legalCobrixPushNatiu(arbre(t, {})), { cobrix: false, versio: null, apns: false });
  /* L'arbre real (hui la /legal 2.5): no cobrix el push natiu. */
  assert.equal(p.legalCobrixPushNatiu(ARREL).cobrix, false);
});

test('IOS-09 · liniesLegalPushNatiu: sense push anunciat no s\'avalua; amb push, la 2.5 és ✗ i la 2.7 amb APNs ✓', () => {
  assert.deepEqual(p.liniesLegalPushNatiu({ cobrix: false, versio: '2.5', apns: true }, { anuncia: false }), { linies: [], mal: [] });
  const vella = p.liniesLegalPushNatiu({ cobrix: false, versio: '2.5', apns: true }, { anuncia: true });
  assert.deepEqual(vella.mal, ['src/sections/text/legalContent.js diu «Versió 2.5»: cal la /legal 2.7 o posterior, que descriga el push natiu, abans d\'anunciar-lo (IOS-09)']);
  assert.match(p.liniesLegalPushNatiu({ cobrix: false, versio: '2.7', apns: false }, { anuncia: true }).mal[0], /i no nomena APNs/);
  assert.deepEqual(p.liniesLegalPushNatiu({ cobrix: true, versio: '2.7', apns: true }, { anuncia: true }), { linies: ['  ✓ /legal 2.7: descriu el push natiu (APNs) que anuncia esta pujada'], mal: [] });
});

test('IOS-09 · preflight: amb --push i la /legal 2.5, ✗ a «Avisos push»; sense push, ni es nomena', (t) => {
  const carpeta = arbre(t, { 'src/sections/text/legalContent.js': LEGAL('2.5') });
  const env = { SDP_BOTIGUES_ENV: path.join(carpeta, 'no-hi-es.env') };
  const amb = p.preflight({ arrel: carpeta, plataformes: ['android'], push: true, env, consultes: fingides() }).linies.join('\n');
  assert.match(amb, /✗ src\/sections\/text\/legalContent\.js diu «Versió 2\.5»: cal la \/legal 2\.7/);
  const sense = p.preflight({ arrel: carpeta, plataformes: ['android'], push: false, env, consultes: fingides() }).linies.join('\n');
  assert.doesNotMatch(sense, /legalContent|\/legal/);
  fs.writeFileSync(path.join(carpeta, 'src', 'sections', 'text', 'legalContent.js'), LEGAL('2.7'));
  assert.match(p.preflight({ arrel: carpeta, plataformes: ['ios'], push: true, env, consultes: fingides() }).linies.join('\n'), /✓ \/legal 2\.7: descriu el push natiu/);
});
