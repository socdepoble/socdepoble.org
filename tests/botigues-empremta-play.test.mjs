/* Carril 1 (r31, 261201) · scripts/botigues/empremta-play.mjs, l'únic pas del Mestre per a encendre els App
   Links d'Android. Arbres sintètics a mkdtemp (os.tmpdir()) amb còpies dels fitxers reals del repositori;
   cap xarxa (el fetch és injectat) i cap keytool real (el certificat és injectat). Les empremtes de les
   mutacions són sintètiques i evidents (00:01:…:1F), mai d'una clau.
   Carril 1 (r31, T19, 02-12-2026) · Amb la conformitat del Mestre (pegat humà
   activa_app_links_play_empremta), l'arbre real ja porta l'empremta vigent de Play App Signing
   (EMPREMTA_VIGENT, pública: és la que va a assetlinks.json). Les proves sobre l'arbre real n'exigixen
   exactament eixa, amb la forma de Play Console, l'assetlinks.json que en trau el build web i l'àlies
   .EnllacWeb encés al manifest fusionat; l'estat sense empremta (el d'abans) es prova escrivint-lo
   explícitament amb ambEmpremtes(arrel, []). */
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  AAB, AJUDA, DIST_ASSETLINKS, MANIFEST, MANIFEST_DEL_BUNDLE, URL_ASSETLINKS, URL_DECLARACIONS, afegixEmpremtes, assetLinksEsperat,
  comprova, empremtaCanonica, empremtesDeLEntrada, mainEmpremtaPlay
} from '../scripts/botigues/empremta-play.mjs';
import { CONFIGURACIO, MAXIM_EMPREMTES, llegixConfiguracio } from '../tooling/vite/associacio-apps.mjs';

const ARREL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const sintetica = (inici) => Array.from({ length: 32 }, (_, i) => ((inici + i) % 256).toString(16).toUpperCase().padStart(2, '0')).join(':');
const E1 = sintetica(0);
const E2 = sintetica(32);
/* Play Console › Integritat de l'app › Signatura de l'app › «Certificat de la clau de signatura de l'app»
   (Play App Signing, no la de PUJADA). Si Google la rota, este pin cau i s'escriu la nova amb el Mestre. */
const EMPREMTA_VIGENT = '40:2C:1A:7F:CC:69:F1:60:BF:45:F6:DA:A8:5A:3F:42:5B:F1:A3:AB:0A:15:46:87:2B:88:E1:9C:30:61:F6:1D';
const FITXERS_REALS = [CONFIGURACIO, 'firebase.json', MANIFEST.join('/'), 'android/app/build.gradle', 'android/app/associacio-apps.gradle'];

/* Un arbre amb còpies dels fitxers reals: el que llig el script, i res més. */
function arbre(t) {
  const arrel = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'sdp-empremta-play-')));
  t.after(() => fs.rmSync(arrel, { recursive: true, force: true }));
  for (const rel of FITXERS_REALS) {
    fs.mkdirSync(path.dirname(path.join(arrel, rel)), { recursive: true });
    fs.copyFileSync(path.join(ARREL, rel), path.join(arrel, rel));
  }
  return arrel;
}
const escriu = (arrel, trossos, text) => {
  const fitxer = path.join(arrel, ...trossos);
  fs.mkdirSync(path.dirname(fitxer), { recursive: true });
  fs.writeFileSync(fitxer, text);
};
const muta = (arrel, trossos, canvi) => {
  const fitxer = path.join(arrel, ...trossos);
  const abans = fs.readFileSync(fitxer, 'utf8');
  const despres = canvi(abans);
  assert.notEqual(despres, abans, `la mutació no ha canviat ${trossos.join('/')}`);
  fs.writeFileSync(fitxer, despres);
};
async function executa(arrel, argv, opcions = {}) {
  let eixida = '';
  let errada = '';
  const codi = await mainEmpremtaPlay(argv, { arrel, eixida: (text) => { eixida += text; }, errada: (text) => { errada += text; }, ...opcions });
  return { codi, eixida, errada };
}
const llegix = (arrel) => fs.readFileSync(path.join(arrel, CONFIGURACIO), 'utf8');
const ambEmpremtes = (arrel, empremtes) => {
  const cfg = JSON.parse(llegix(arrel));
  cfg.android.sha256_cert_fingerprints = empremtes;
  fs.writeFileSync(path.join(arrel, CONFIGURACIO), `${JSON.stringify(cfg, null, 2)}\n`);
};
const claus = (valor) => (valor && typeof valor === 'object' && !Array.isArray(valor)
  ? Object.entries(valor).map(([clau, fill]) => [clau, claus(fill)]) : null);

test('normalització: minúscules, sense dos punts, amb espais o amb «SHA256:» davant donen la forma de Play Console', () => {
  for (const entrada of [E1.toLowerCase(), E1.replace(/:/g, ''), E1.replace(/:/g, ' '), `  ${E1}\n`, `SHA256: ${E1}`, `SHA-256:${E1.toLowerCase()}`]) {
    assert.equal(empremtaCanonica(entrada), E1, entrada);
  }
});

test('rebuig: farciment, 31 octets, 33 octets, no hexadecimal, guions, buit i cap no-text', () => {
  for (const dolenta of [Array(32).fill('00').join(':'), Array(32).fill('ff').join(''), E1.slice(3), `${E1}:20`, E1.replace('0A', 'ZZ'),
    E1.replace(/:/g, '-'), '', '   ', null, undefined, 42]) {
    assert.throws(() => empremtaCanonica(dolenta), TypeError, String(dolenta));
  }
});

test('fragment «Digital Asset Links JSON»: només les d’org.socdepoble.app amb handle_all_urls; el d’un altre paquet s’ignora', () => {
  const declaracio = (paquet, empremtes, relation = ['delegate_permission/common.handle_all_urls']) => ({
    relation, target: { namespace: 'android_app', package_name: paquet, sha256_cert_fingerprints: empremtes }
  });
  const fragment = JSON.stringify([declaracio('org.altra.app', [E2]), declaracio('org.socdepoble.app', [E1.toLowerCase(), E1])]);
  assert.deepEqual(empremtesDeLEntrada(fragment), [E1]);
  assert.deepEqual(empremtesDeLEntrada(JSON.stringify(declaracio('org.socdepoble.app', [E2]))), [E2]);
  assert.throws(() => empremtesDeLEntrada(JSON.stringify([declaracio('org.altra.app', [E1])])), /cap empremta d'org\.socdepoble\.app/);
  assert.throws(() => empremtesDeLEntrada(JSON.stringify([declaracio('org.socdepoble.app', [E1], ['delegate_permission/common.get_login_creds'])])), TypeError);
  assert.throws(() => empremtesDeLEntrada('[{"relation":'), /JSON vàlid/);
  assert.throws(() => empremtesDeLEntrada(JSON.stringify([declaracio('org.socdepoble.app', ['00:00'])])), TypeError);
  assert.deepEqual(empremtesDeLEntrada(E2.toLowerCase()), [E2]);
});

test('afegixEmpremtes és pura, idempotent i respecta el màxim', () => {
  const base = JSON.parse(fs.readFileSync(path.join(ARREL, CONFIGURACIO), 'utf8'));
  base.android.sha256_cert_fingerprints = [];
  const congelada = JSON.stringify(base);
  const { configuracio, afegides } = afegixEmpremtes(base, [E1, E1]);
  assert.deepEqual(afegides, [E1]);
  assert.deepEqual(configuracio.android.sha256_cert_fingerprints, [E1]);
  assert.equal(JSON.stringify(base), congelada, 'l’entrada no es toca');
  assert.deepEqual(afegixEmpremtes(configuracio, [E1]).afegides, []);
  const quatre = { ...base, android: { ...base.android, sha256_cert_fingerprints: [1, 2, 3, 4].map((i) => sintetica(i * 40)) } };
  assert.throws(() => afegixEmpremtes(quatre, [E1]), new RegExp(`com a molt ${MAXIM_EMPREMTES}`));
  assert.equal(afegixEmpremtes(quatre, [quatre.android.sha256_cert_fingerprints[0]]).afegides.length, 0);
});

test('enganxar: escriu de forma atòmica, conserva $comentari i l’ordre de les claus, imprimix l’assetlinks.json esperat i és idempotent', async (t) => {
  const arrel = arbre(t);
  const abans = JSON.parse(llegix(arrel));
  ambEmpremtes(arrel, []);
  const primer = await executa(arrel, [E1.toLowerCase().replace(/:/g, '')]);
  assert.equal(primer.codi, 0, primer.errada);
  const text = llegix(arrel);
  const despres = JSON.parse(text);
  assert.equal(text, `${JSON.stringify(despres, null, 2)}\n`);
  assert.equal(despres.$comentari, abans.$comentari);
  assert.deepEqual(claus(despres), claus(abans));
  assert.deepEqual(despres.android.sha256_cert_fingerprints, [E1]);
  assert.deepEqual(despres.ios, abans.ios);
  assert.deepEqual(fs.readdirSync(path.join(arrel, 'scripts', 'botigues')), ['associacio-apps.json'], 'cap temporal oblidat');
  const esperat = assetLinksEsperat(llegixConfiguracio(arrel));
  assert.match(primer.eixida, new RegExp(`sha256 ${crypto.createHash('sha256').update(esperat).digest('hex')}`));
  assert.ok(primer.eixida.includes(esperat));
  assert.match(primer.eixida, /adb shell pm get-app-links org\.socdepoble\.app/);
  assert.match(primer.eixida, /ABANS del build d'Android N\+1/);

  const segon = await executa(arrel, [E1]);
  assert.equal(segon.codi, 0);
  assert.match(segon.eixida, /ja la porta; res a escriure/);
  assert.equal(llegix(arrel), text, 'idempotent: cap byte canviat');
  const tercer = await executa(arrel, [E2]);
  assert.equal(tercer.codi, 0);
  assert.deepEqual(JSON.parse(llegix(arrel)).android.sha256_cert_fingerprints, [E1, E2]);
});

test('enganxar: una entrada dolenta (US) o el màxim ple (ARBRE) no toquen el fitxer', async (t) => {
  const arrel = arbre(t);
  ambEmpremtes(arrel, [1, 2, 3, 4].map((i) => sintetica(i * 40)));
  const abans = llegix(arrel);
  const ple = await executa(arrel, [E1]);
  assert.equal(ple.codi, 7);
  assert.match(ple.errada, /com a molt 4/);
  for (const dolenta of ['00:00', Array(32).fill('AA').join(':'), 'no-es-cap-empremta']) {
    const resultat = await executa(arrel, [dolenta]);
    assert.equal(resultat.codi, 2, dolenta);
  }
  assert.equal(llegix(arrel), abans);
});

test('avís (sense parar) si l’empremta és la de la clau de PUJADA de l’AAB local; keytool només si hi ha AAB', async (t) => {
  const arrel = arbre(t);
  ambEmpremtes(arrel, []);
  const certificat = t.mock.fn(() => `Propietari: no s'imprimix\nEmpremtes del certificat:\n\t SHA1: 00:11\n\t SHA256: ${E1}\n`);
  const senseAab = await executa(arrel, [E2], { certificat });
  assert.equal(senseAab.codi, 0);
  assert.equal(certificat.mock.callCount(), 0);
  escriu(arrel, AAB, 'aab fals');
  const igual = await executa(arrel, [E1], { certificat });
  assert.equal(igual.codi, 0);
  assert.equal(certificat.mock.callCount(), 1);
  assert.equal(certificat.mock.calls[0].arguments[0], path.join(arrel, ...AAB));
  assert.match(igual.errada, /⚠ .*clau de PUJADA/);
  assert.doesNotMatch(igual.eixida + igual.errada, /Propietari/);
  assert.deepEqual(JSON.parse(llegix(arrel)).android.sha256_cert_fingerprints, [E2, E1], 'l’avís no para');
  const diferent = await executa(arrel, [sintetica(100)], { certificat });
  assert.equal(diferent.errada, '');
});

test('--comprova sobre una còpia de l’arbre real: coherent (0), amb l’empremta vigent de Play App Signing i el seu assetlinks.json', async (t) => {
  const arrel = arbre(t);
  /* T19 · L'arbre real porta exactament l'empremta vigent, en la forma de Play Console (32 octets en
     majúscula amb «:», 95 caràcters) i en la forma que escriuria el script (JSON amb dos espais i salt final). */
  const real = llegixConfiguracio(arrel);
  assert.deepEqual([...real.android.sha256_cert_fingerprints], [EMPREMTA_VIGENT]);
  assert.equal(EMPREMTA_VIGENT.length, 95);
  assert.equal(empremtaCanonica(EMPREMTA_VIGENT), EMPREMTA_VIGENT);
  assert.equal(empremtaCanonica(EMPREMTA_VIGENT.toLowerCase().replace(/:/g, '')), EMPREMTA_VIGENT);
  const text = llegix(arrel);
  assert.equal(text, `${JSON.stringify(JSON.parse(text), null, 2)}\n`);
  const resultat = await executa(arrel, ['--comprova']);
  assert.equal(resultat.codi, 0, resultat.errada);
  assert.match(resultat.eixida, /és vàlid \(1 empremta\/es de Play\)/);
  assert.deepEqual(comprova(arrel).problemes, []);
  /* L'assetlinks.json que n'emetria el build web: una sola declaració d'org.socdepoble.app amb la vigent. */
  assert.deepEqual(JSON.parse(assetLinksEsperat(real)), [{
    relation: ['delegate_permission/common.handle_all_urls'],
    target: { namespace: 'android_app', package_name: 'org.socdepoble.app', sha256_cert_fingerprints: [EMPREMTA_VIGENT] }
  }]);
  /* Tornar a enganxar-la (en minúscula i sense dos punts) no escriu res. */
  const enganxa = await executa(arrel, [EMPREMTA_VIGENT.toLowerCase().replace(/:/g, '')]);
  assert.equal(enganxa.codi, 0, enganxa.errada);
  assert.match(enganxa.eixida, /ja la porta; res a escriure/);
  assert.equal(llegix(arrel), text);
});

test('--comprova detecta un dist/.well-known/assetlinks.json divergent o sobrant', async (t) => {
  const arrel = arbre(t);
  /* T19 · Amb l'empremta vigent de l'arbre real: el dist que n'emet el build web és coherent; un altre, no. */
  const vigent = assetLinksEsperat(llegixConfiguracio(arrel));
  assert.ok(vigent.includes(EMPREMTA_VIGENT));
  escriu(arrel, DIST_ASSETLINKS, vigent);
  assert.equal((await executa(arrel, ['--comprova'])).codi, 0);
  escriu(arrel, DIST_ASSETLINKS, vigent.replace(EMPREMTA_VIGENT, E2));
  const altra = await executa(arrel, ['--comprova']);
  assert.equal(altra.codi, 7);
  assert.match(altra.errada, /no és l'esperat/);
  escriu(arrel, DIST_ASSETLINKS, '[]\n');
  assert.equal((await executa(arrel, ['--comprova'])).codi, 7);
  /* Sense cap empremta (l'estat d'abans, escrit explícitament), qualsevol assetlinks.json del dist sobra. */
  ambEmpremtes(arrel, []);
  const sobrant = await executa(arrel, ['--comprova']);
  assert.equal(sobrant.codi, 7);
  assert.match(sobrant.errada, /existix sense cap empremta/);
  ambEmpremtes(arrel, [E1]);
  const esperat = assetLinksEsperat(llegixConfiguracio(arrel));
  escriu(arrel, DIST_ASSETLINKS, esperat.replace(E1, E2));
  const divergent = await executa(arrel, ['--comprova']);
  assert.equal(divergent.codi, 7);
  assert.match(divergent.errada, /no és l'esperat/);
  escriu(arrel, DIST_ASSETLINKS, esperat);
  assert.equal((await executa(arrel, ['--comprova'])).codi, 0);
});

test('--comprova detecta un enabled o un autoVerify literal, un App Link fora de l’àlies, uns camins diferents i un apply absent', async (t) => {
  const casos = {
    'enabled literal': [MANIFEST, (x) => x.replace('android:enabled="${sdpAppLinks}"', 'android:enabled="true"'), /mai un valor literal/],
    'autoVerify literal': [MANIFEST, (x) => x.replace('android:autoVerify="${sdpAppLinks}"', 'android:autoVerify="true"'), /autoVerify/],
    'App Link a MainActivity': [MANIFEST, (x) => x.replace('<action android:name="android.intent.action.MAIN" />',
      '<action android:name="android.intent.action.MAIN" />\n                <data android:scheme="https" android:host="socdepoble.org" />'), /fora de l'àlies/],
    'camí /auth a l’àlies': [MANIFEST, (x) => x.replace('<data android:path="/mur" />', '<data android:path="/auth" />'), /no són els eixos/],
    'sense àlies': [MANIFEST, (x) => x.replace('android:name=".EnllacWeb"', 'android:name=".AltreAlies"'), /un sol <activity-alias/],
    'sense apply': [['android', 'app', 'build.gradle'], (x) => x.replace("apply from: 'associacio-apps.gradle'\n", ''), /aplicar una sola vegada/],
    'apply dos vegades': [['android', 'app', 'build.gradle'], (x) => `${x}apply from: 'associacio-apps.gradle'\n`, /aplicar una sola vegada/],
    'gradle sense marcador': [['android', 'app', 'associacio-apps.gradle'], (x) => x.replace("manifestPlaceholders.put('sdpAppLinks'", "manifestPlaceholders.put('altre'"), /fixar el marcador/],
    'firebase en AUTO': [['firebase.json'], (x) => x.replace('"appAssociation": "NONE"', '"appAssociation": "AUTO"'), /appAssociation/]
  };
  for (const [nom, [trossos, canvi, motiu]] of Object.entries(casos)) {
    const arrel = arbre(t);
    muta(arrel, trossos, canvi);
    const resultat = await executa(arrel, ['--comprova']);
    assert.equal(resultat.codi, 7, nom);
    assert.match(resultat.errada, motiu, nom);
  }
});

test('--comprova mira el manifest fusionat del bundle: l’àlies encés amb l’empremta vigent, apagat sense empremta, encés amb empremta', async (t) => {
  const fusionat = (enabled, autoVerify = enabled) => `<manifest><application>
    <activity android:name="org.socdepoble.app.MainActivity" android:exported="true"></activity>
    <activity-alias android:name="org.socdepoble.app.EnllacWeb" android:enabled="${enabled}" android:exported="true" android:targetActivity="org.socdepoble.app.MainActivity">
      <intent-filter android:autoVerify="${autoVerify}"><action android:name="android.intent.action.VIEW" /></intent-filter>
    </activity-alias></application></manifest>`;
  const arrel = arbre(t);
  /* T19 · Amb l'empremta vigent de l'arbre real, l'AAB ha de portar l'àlies encés i amb autoVerify;
     un bundle apagat (el del build d'abans de l'empremta) o a mitges cau. */
  escriu(arrel, MANIFEST_DEL_BUNDLE, fusionat('true'));
  assert.equal((await executa(arrel, ['--comprova'])).codi, 0);
  escriu(arrel, MANIFEST_DEL_BUNDLE, fusionat('false'));
  const apagatAmbEmpremta = await executa(arrel, ['--comprova']);
  assert.equal(apagatAmbEmpremta.codi, 7);
  assert.match(apagatAmbEmpremta.errada, /no està encés com diuen les empremtes/);
  escriu(arrel, MANIFEST_DEL_BUNDLE, fusionat('true', 'false'));
  assert.equal((await executa(arrel, ['--comprova'])).codi, 7);
  /* Sense cap empremta (l'estat d'abans, escrit explícitament). */
  ambEmpremtes(arrel, []);
  escriu(arrel, MANIFEST_DEL_BUNDLE, fusionat('false'));
  assert.equal((await executa(arrel, ['--comprova'])).codi, 0);
  escriu(arrel, MANIFEST_DEL_BUNDLE, fusionat('true'));
  const encesSenseEmpremta = await executa(arrel, ['--comprova']);
  assert.equal(encesSenseEmpremta.codi, 7);
  assert.match(encesSenseEmpremta.errada, /no està apagat/);
  ambEmpremtes(arrel, [E1]);
  assert.equal((await executa(arrel, ['--comprova'])).codi, 0);
  escriu(arrel, MANIFEST_DEL_BUNDLE, fusionat('true', 'false'));
  assert.equal((await executa(arrel, ['--comprova'])).codi, 7);
  escriu(arrel, MANIFEST_DEL_BUNDLE, '<manifest><application></application></manifest>');
  const vell = await executa(arrel, ['--comprova']);
  assert.equal(vell.codi, 7);
  assert.match(vell.errada, /torna a compilar l'AAB/);
});

/* Un fetch fals amb les respostes per URL; enregistra les crides. */
function fetchFals(respostes) {
  const crides = [];
  const obte = async (url, opcions) => {
    crides.push([url, opcions]);
    const resposta = respostes[url];
    if (resposta instanceof Error) throw resposta;
    if (!resposta) throw new Error(`URL inesperada: ${url}`);
    return {
      status: resposta.status ?? 200,
      type: resposta.type ?? 'basic',
      headers: { get: (nom) => (nom.toLowerCase() === 'content-type' ? resposta.tipus ?? 'application/json' : null) },
      text: async () => (typeof resposta.cos === 'string' ? resposta.cos : JSON.stringify(resposta.cos)),
      json: async () => (typeof resposta.cos === 'string' ? JSON.parse(resposta.cos) : resposta.cos)
    };
  };
  return { obte, crides };
}

test('--remot (fetch injectat): bé; redirecció, tipus, JSON, Google sense l’empremta i xarxa caiguda, ✗', async (t) => {
  const arrel = arbre(t);
  const declaracionsDeGoogle = (empremta) => ({ statements: [{ source: { web: { site: 'https://socdepoble.org.' } }, relation: 'delegate_permission/common.handle_all_urls',
    target: { androidApp: { packageName: 'org.socdepoble.app', certificate: { sha256Fingerprint: empremta } } } }] });
  /* T19 · L'arbre real porta l'empremta vigent: --remot exigix el seu assetlinks.json en directe i que Google la veja. */
  const vigent = assetLinksEsperat(llegixConfiguracio(arrel));
  const real = await executa(arrel, ['--remot'], { obte: fetchFals({ [URL_ASSETLINKS]: { cos: vigent }, [URL_DECLARACIONS]: { cos: declaracionsDeGoogle(EMPREMTA_VIGENT) } }).obte });
  assert.equal(real.codi, 0, real.errada);
  assert.match(real.eixida, /org\.socdepoble\.app amb 1 empremta\/es/);
  const unaAltra = await executa(arrel, ['--remot'], { obte: fetchFals({ [URL_ASSETLINKS]: { cos: vigent }, [URL_DECLARACIONS]: { cos: declaracionsDeGoogle(E1) } }).obte });
  assert.equal(unaAltra.codi, 9);
  assert.match(unaAltra.errada, /Google encara no veu 1 empremta/);
  /* Sense cap empremta (l'estat d'abans, escrit explícitament): ni es consulta la xarxa. */
  ambEmpremtes(arrel, []);
  const senseEmpremta = await executa(arrel, ['--remot'], { obte: fetchFals({}).obte });
  assert.equal(senseEmpremta.codi, 7);
  assert.match(senseEmpremta.errada, /no porta cap empremta/);
  ambEmpremtes(arrel, [E1]);
  const esperat = assetLinksEsperat(llegixConfiguracio(arrel));
  const google = declaracionsDeGoogle(E1);
  const bo = fetchFals({ [URL_ASSETLINKS]: { cos: esperat, tipus: 'application/json; charset=utf-8' }, [URL_DECLARACIONS]: { cos: google } });
  const resultat = await executa(arrel, ['--remot'], { obte: bo.obte });
  assert.equal(resultat.codi, 0, resultat.errada);
  assert.deepEqual(bo.crides.map(([url]) => url), [URL_ASSETLINKS, URL_DECLARACIONS]);
  for (const [, opcions] of bo.crides) {
    assert.equal(opcions.redirect, 'manual');
    assert.equal(opcions.method, 'GET');
    assert.equal(opcions.body, undefined);
  }
  assert.match(URL_DECLARACIONS, /^https:\/\/digitalassetlinks\.googleapis\.com\/v1\/statements:list\?source\.web\.site=https%3A%2F%2Fsocdepoble\.org&relation=delegate_permission%2Fcommon\.handle_all_urls$/);

  const dolents = {
    redirecció: [{ [URL_ASSETLINKS]: { status: 0, type: 'opaqueredirect', cos: '' }, [URL_DECLARACIONS]: { cos: google } }, 9, /redirecció/],
    '301': [{ [URL_ASSETLINKS]: { status: 301, cos: '' }, [URL_DECLARACIONS]: { cos: google } }, 9, /301/],
    'text/html': [{ [URL_ASSETLINKS]: { cos: esperat, tipus: 'text/html' }, [URL_DECLARACIONS]: { cos: google } }, 9, /application\/json/],
    'un altre JSON': [{ [URL_ASSETLINKS]: { cos: esperat.replace(E1, E2) }, [URL_DECLARACIONS]: { cos: google } }, 9, /JSON esperat/],
    'Google no la veu': [{ [URL_ASSETLINKS]: { cos: esperat }, [URL_DECLARACIONS]: { cos: { statements: [] } } }, 9, /Google encara no veu/],
    'Google d’un altre paquet': [{ [URL_ASSETLINKS]: { cos: esperat }, [URL_DECLARACIONS]: { cos: { statements: [{ ...google.statements[0], target: { androidApp: { packageName: 'org.altra.app', certificate: { sha256Fingerprint: E1 } } } }] } } }, 9, /Google encara no veu/],
    'xarxa caiguda': [{ [URL_ASSETLINKS]: new Error('sense xarxa'), [URL_DECLARACIONS]: { cos: google } }, 8, /xarxa/]
  };
  for (const [nom, [respostes, codi, motiu]] of Object.entries(dolents)) {
    const resposta = await executa(arrel, ['--remot'], { obte: fetchFals(respostes).obte });
    assert.equal(resposta.codi, codi, nom);
    assert.match(resposta.errada, motiu, nom);
  }
});

test('ús: --help (0), cap argument, massa arguments o una opció desconeguda (2); l’ajuda diu el camí de Play Console', async (t) => {
  const arrel = arbre(t);
  const ajuda = await executa(arrel, ['--help']);
  assert.equal(ajuda.codi, 0);
  assert.match(ajuda.eixida, /Integritat de l'app › Signatura de l'app/);
  assert.match(AJUDA, /no la de PUJADA/);
  for (const argv of [[], ['--comprova', '--remot'], ['--sec']]) {
    assert.equal((await executa(arrel, argv)).codi, 2, JSON.stringify(argv));
  }
});
