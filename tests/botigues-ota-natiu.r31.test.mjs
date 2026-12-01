import test from 'node:test';
import assert from 'node:assert/strict';
import { generateKeyPairSync } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { PAQUET_OTA, clauPublicaRsa, estatOtaNatiu, liniesOtaNatiu } from '../scripts/botigues/ota-natiu.mjs';
import { CANALS, EIXIDA } from '../scripts/botigues/entorn.mjs';
import { preflight } from '../scripts/botigues/preflight.mjs';

/* Onada IDEA-474 (r31) · La guarda de l'OTA autoallotjada (scripts/botigues/ota-natiu.mjs): amb el connector
   @capawesome/capacitor-live-update al projecte, cap pujada sense clau pública RSA ≥ 2048, sense temps
   d'espera, amb el núvol de Capawesome o amb el graf natiu desincronitzat. Claus generades a la prova. */
const arrelRepo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const RSA_2048 = generateKeyPairSync('rsa', { modulusLength: 2048, publicKeyEncoding: { type: 'spki', format: 'pem' }, privateKeyEncoding: { type: 'pkcs8', format: 'pem' } }).publicKey;
const RSA_3072 = generateKeyPairSync('rsa', { modulusLength: 3072, publicKeyEncoding: { type: 'spki', format: 'pem' }, privateKeyEncoding: { type: 'pkcs8', format: 'pem' } }).publicKey;
const RSA_1024 = generateKeyPairSync('rsa', { modulusLength: 1024, publicKeyEncoding: { type: 'spki', format: 'pem' }, privateKeyEncoding: { type: 'pkcs8', format: 'pem' } }).publicKey;
const EC_P256 = generateKeyPairSync('ec', { namedCurve: 'prime256v1', publicKeyEncoding: { type: 'spki', format: 'pem' }, privateKeyEncoding: { type: 'pkcs8', format: 'pem' } }).publicKey;

const SPM_AMB = `let package = Package(
 name: "CapApp-SPM",
 dependencies: [.package(name: "CapawesomeCapacitorLiveUpdate", path: "../../../node_modules/@capawesome/capacitor-live-update")],
 targets: [.target(name: "CapApp-SPM", dependencies: [.product(name: "CapawesomeCapacitorLiveUpdate", package: "CapawesomeCapacitorLiveUpdate")])]
);
`;
const SETTINGS_AMB = "include ':capawesome-capacitor-live-update'\nproject(':capawesome-capacitor-live-update').projectDir = new File('../node_modules/@capawesome/capacitor-live-update/android')\n";
const BUILD_AMB = "dependencies {\n    implementation project(':capawesome-capacitor-live-update')\n}\n";

function arbre(t, { dependencia = true, spm = SPM_AMB, settings = SETTINGS_AMB, build = BUILD_AMB, liveUpdate } = {}) {
  const root = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), 'sdp-ota-natiu-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const escriu = (rel, text) => { fs.mkdirSync(path.dirname(path.join(root, rel)), { recursive: true }); fs.writeFileSync(path.join(root, rel), text); };
  escriu('package.json', JSON.stringify({ dependencies: dependencia ? { [PAQUET_OTA]: '8.10.0' } : {} }));
  escriu('ios/App/CapApp-SPM/Package.swift', spm);
  escriu('android/capacitor.settings.gradle', settings);
  escriu('android/app/capacitor.build.gradle', build);
  const plugins = liveUpdate === undefined ? {} : { LiveUpdate: liveUpdate };
  escriu('capacitor.config.json', JSON.stringify({ appId: 'org.socdepoble.app', plugins }));
  return root;
}
const BONA = Object.freeze({ autoUpdateStrategy: 'none', readyTimeout: 10000, autoDeleteBundles: true, publicKey: RSA_2048 });
const plataformes = ['android', 'ios'];

test('r31 · sense el connector la guarda calla (cap línia, cap error)', (t) => {
  const root = arbre(t, { dependencia: false, spm: '', settings: '', build: '' });
  assert.deepEqual(estatOtaNatiu(root), { actiu: false });
  assert.deepEqual(liniesOtaNatiu(estatOtaNatiu(root), { plataformes }), { linies: [], mal: [] });
});

test('r31 · connector, graf natiu, estratègia none, temps d\'espera i clau RSA 2048: tot verd', (t) => {
  const r = liniesOtaNatiu(estatOtaNatiu(arbre(t, { liveUpdate: BONA })), { plataformes });
  assert.deepEqual(r.mal, []);
  assert.ok(r.linies.some((l) => l.includes('publicKey RSA de 2048 bits')));
  assert.ok(r.linies.every((l) => !l.includes(RSA_2048.split('\n')[1])), 'mai imprimix la clau');
});

for (const [nom, liveUpdate, patro] of [
  ['sense publicKey', { ...BONA, publicKey: undefined }, /publicKey: cal una clau pública RSA/],
  ['clau RSA de 1024 bits', { ...BONA, publicKey: RSA_1024 }, /\(curta\)/],
  ['clau EC P-256', { ...BONA, publicKey: EC_P256 }, /\(no-rsa\)/],
  ['text que no és PEM', { ...BONA, publicKey: 'clau' }, /\(sense-pem-spki\)/],
  ['PEM amb CRLF (el lector natiu d\'iOS la refusa)', { ...BONA, publicKey: RSA_2048.replace(/\n/g, '\r\n') }, /\(crlf\)/],
  /* Gauntlet r31 (OTA-GUARD-PEM-01, R31-REL-04): el que el connector natiu no sap llegir també cau. */
  ['clau RSA de 3072 bits (iOS la crea amb kSecAttrKeySizeInBits 2048)', { ...BONA, publicKey: RSA_3072 }, /\(no-2048\)/],
  ['text abans de la capçalera', { ...BONA, publicKey: `clau del Mestre\n${RSA_2048}` }, /\(base64-no-estricte\)/],
  ['espais al final de les línies', { ...BONA, publicKey: RSA_2048.replace(/\n/g, ' \n') }, /\(base64-no-estricte\)/],
  ['tabulador després de la capçalera', { ...BONA, publicKey: RSA_2048.replace('-----\n', '-----\t\n') }, /\(base64-no-estricte\)/],
  ['estratègia background', { ...BONA, autoUpdateStrategy: 'background' }, /autoUpdateStrategy ha de ser 'none'/],
  ['opcions del núvol', { ...BONA, serverDomain: 'api.cloud.capawesome.eu', appId: 'x' }, /núvol de Capawesome a plugins\.LiveUpdate \(serverDomain, appId\)/],
  ['sense temps d\'espera', { ...BONA, readyTimeout: 0 }, /readyTimeout ha de ser un enter/],
  ['temps d\'espera no enter', { ...BONA, readyTimeout: '10000' }, /readyTimeout ha de ser un enter/]
]) test(`r31 · cau: ${nom}`, (t) => {
  const r = liniesOtaNatiu(estatOtaNatiu(arbre(t, { liveUpdate })), { plataformes });
  assert.match(r.mal.join('\n'), patro);
});

test('r31 · cau sense plugins.LiveUpdate i amb el graf natiu desincronitzat', (t) => {
  assert.match(liniesOtaNatiu(estatOtaNatiu(arbre(t)), { plataformes }).mal.join('\n'), /no porta plugins\.LiveUpdate/);
  const senseIos = liniesOtaNatiu(estatOtaNatiu(arbre(t, { spm: '// res', liveUpdate: BONA })), { plataformes });
  assert.match(senseIos.mal.join('\n'), /^ios: /m);
  const senseBuild = liniesOtaNatiu(estatOtaNatiu(arbre(t, { build: 'dependencies {}', liveUpdate: BONA })), { plataformes: ['android'] });
  assert.match(senseBuild.mal.join('\n'), /^android: /m);
  const natiuSensePaquet = liniesOtaNatiu(estatOtaNatiu(arbre(t, { dependencia: false, liveUpdate: BONA })), { plataformes });
  assert.match(natiuSensePaquet.mal.join('\n'), /package\.json no: graf desincronitzat/);
});

test('r31 · clauPublicaRsa com el connector natiu: PKCS#1 cau, una SPKI d\'una sola línia val, i mai llança', () => {
  const pkcs1 = generateKeyPairSync('rsa', { modulusLength: 2048, publicKeyEncoding: { type: 'pkcs1', format: 'pem' }, privateKeyEncoding: { type: 'pkcs1', format: 'pem' } }).publicKey;
  assert.deepEqual(clauPublicaRsa(pkcs1), { valida: false, motiu: 'sense-pem-spki' });
  const unaLinia = `-----BEGIN PUBLIC KEY-----${RSA_2048.split('\n').slice(1, -2).join('')}-----END PUBLIC KEY-----`;
  assert.deepEqual(clauPublicaRsa(unaLinia), { valida: true, bits: 2048 });
  assert.equal(clauPublicaRsa('-----BEGIN PUBLIC KEY-----\nAAAA\n-----END PUBLIC KEY-----').valida, false);
  assert.equal(clauPublicaRsa(null).valida, false);
});

test('r31 · un capacitor.config.ts o .js (que Capacitor llig abans) fa caure la guarda', (t) => {
  for (const nom of ['capacitor.config.ts', 'capacitor.config.js']) {
    const root = arbre(t, { liveUpdate: BONA });
    fs.writeFileSync(path.join(root, nom), 'export default {};\n');
    assert.match(liniesOtaNatiu(estatOtaNatiu(root), { plataformes: ['android'] }).mal.join('\n'), new RegExp(nom.replace('.', '\\.')));
  }
});

test('r31 · el repositori real: el connector és al graf natiu, amb estratègia none i temps d\'espera; la clau la posa el Mestre', () => {
  const estat = estatOtaNatiu(arrelRepo);
  assert.equal(estat.actiu, true);
  assert.deepEqual(estat.natiu, { ios: true, android: true });
  assert.equal(estat.estrategia, 'none');
  assert.equal(estat.readyTimeout, 10000);
  assert.deepEqual(estat.nuvol, []);
  /* Mentre la clau pública del Mestre no hi siga, el preflight no deixa pujar cap build amb el connector. */
  if (!estat.clau.valida) assert.match(liniesOtaNatiu(estat, { plataformes }).mal.join('\n'), /publicKey/);
});

/* Onada 261201 · Seguretat T5-F01 (seguretat_spec §1 punt 9) · Amb el connector OTA i sense una publicKey vàlida,
   preflight() torna l'eixida 7 per a iOS i per a Android en tots els canals, i l'únic ✗ és el de la clau: un
   repositori de mostra que, amb la clau, passa net (0). Sense eines (consultes fingides) ni xarxa; git només dins
   de la carpeta temporal, amb el sostre GIT_CEILING_DIRECTORIES com a tests/botigues.test.mjs. */
test('T5-F01 · sense publicKey vàlida, el preflight sencer ix amb 7 a iOS (intern i producció) i a Android (intern, alpha i producció); amb la clau, 0', (t) => {
  const deGit = Object.fromEntries(Object.entries(process.env).filter(([nom]) => nom.startsWith('GIT_')));
  for (const nom of Object.keys(deGit)) delete process.env[nom];
  const carpeta = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), 'sdp-ota-t5f01-'));
  process.env.GIT_CEILING_DIRECTORIES = path.dirname(carpeta);
  t.after(() => {
    fs.rmSync(carpeta, { recursive: true, force: true });
    delete process.env.GIT_CEILING_DIRECTORIES;
    Object.assign(process.env, deGit);
  });
  const arrel = path.join(carpeta, 'arrel');
  fs.mkdirSync(arrel);
  const git = (...args) => {
    const r = spawnSync('git', ['-c', 'core.hooksPath=/dev/null', '-c', 'commit.gpgsign=false', '-c', 'user.name=prova', '-c', 'user.email=prova@example.invalid', ...args], { cwd: arrel, encoding: 'utf8' });
    assert.equal(r.status, 0, r.stderr);
    return r.stdout.trim();
  };
  const escriu = (rel, text) => { fs.mkdirSync(path.dirname(path.join(arrel, rel)), { recursive: true }); fs.writeFileSync(path.join(arrel, rel), text); };
  const COPIES = ['android/app/src/main/assets/public', 'ios/App/App/public'];
  escriu('.gitignore', ['/dist-natiu/', ...COPIES.map((c) => `/${c}/`)].join('\n') + '\n');
  escriu('package.json', JSON.stringify({ dependencies: { [PAQUET_OTA]: '8.10.0' } }));
  escriu('android/gradlew', '#!/bin/sh\n');
  escriu('android/capacitor.settings.gradle', SETTINGS_AMB);
  escriu('android/app/capacitor.build.gradle', BUILD_AMB);
  escriu('ios/App/CapApp-SPM/Package.swift', SPM_AMB);
  escriu('ios/App/App.xcodeproj/project.pbxproj', '// projecte de mostra\n');
  escriu('node_modules/@capawesome/capacitor-live-update/Package.swift', 'let package = Package(\n  name: "CapawesomeCapacitorLiveUpdate",\n  dependencies: [.package(url: "https://github.com/ionic-team/capacitor-swift-pm.git", from: "8.0.0")],\n  targets: [.target(name: "LiveUpdatePlugin", dependencies: [.product(name: "Capacitor", package: "capacitor-swift-pm")])]\n)\n');
  escriu('ios/App/App.xcodeproj/project.xcworkspace/xcshareddata/swiftpm/Package.resolved', JSON.stringify({ pins: [{ identity: 'capacitor-swift-pm', kind: 'remoteSourceControl', location: 'https://github.com/ionic-team/capacitor-swift-pm.git', state: { version: '8.5.3' } }], version: 3 }));
  /* Un fitxer d'entorn bo per a iOS, Android i producció, fora del repositori de mostra. */
  const fora = (nom, text, mode = 0o600) => { const cami = path.join(carpeta, nom); fs.writeFileSync(cami, text, { mode }); fs.chmodSync(cami, mode); return cami; };
  const builds = path.join(carpeta, 'builds');
  fs.mkdirSync(builds);
  const env = { SDP_BOTIGUES_ENV: fora('botigues.env', [
    'SDP_APP_ID=org.socdepoble.app', 'SDP_APPLE_TEAM_ID=ABCDE12345', 'SDP_ASC_KEY_ID=ABC123DEFG', 'SDP_ASC_ISSUER_ID=69a6de70-0000-0000-0000-000000000000',
    `SDP_ASC_KEY_PATH=${fora('AuthKey_ABC123DEFG.p8', 'no és una clau')}`, `SDP_BUILDS_DIR=${builds}`, `SDP_PLAY_JSON_KEY_PATH=${fora('play.json', 'fals')}`,
    `SDP_ANDROID_UPLOAD_CERT_SHA256=${'AB'.repeat(32)}`, ''].join('\n')) };
  const consultes = { llegixAjuda: () => 'ajuda fingida', jdkPerAGradle: () => ({ home: '/jdk/fals', major: 21 }) };
  /* Un build de dist-natiu/ des del HEAD net i la còpia de cap sync a les dues plataformes. */
  const publica = (liveUpdate) => {
    escriu('capacitor.config.json', JSON.stringify({ appId: 'org.socdepoble.app', plugins: { LiveUpdate: liveUpdate } }));
    git('add', '-A');
    git('commit', '-q', '--no-verify', '-m', 'mostra');
    escriu('dist-natiu/index.html', '<html>app</html>\n');
    escriu('dist-natiu/segell.json', `${JSON.stringify({ commit: git('rev-parse', 'HEAD'), arbreNet: true, data: '2026-12-01T10:00:00.000Z' })}\n`);
    for (const copia of COPIES) {
      fs.rmSync(path.join(arrel, copia), { recursive: true, force: true });
      fs.cpSync(path.join(arrel, 'dist-natiu'), path.join(arrel, copia), { recursive: true });
    }
  };
  const casos = [[['ios'], CANALS.INTERN], [['ios'], CANALS.PRODUCCIO], [['android'], CANALS.INTERN], [['android'], CANALS.ALPHA], [['android'], CANALS.PRODUCCIO]];
  git('init', '-q');

  for (const [nom, liveUpdate] of [['sense publicKey', { ...BONA, publicKey: undefined }], ['amb una clau de 1024 bits', { ...BONA, publicKey: RSA_1024 }]]) {
    publica(liveUpdate);
    for (const [plataformes, canal] of casos) {
      const r = preflight({ arrel, plataformes, canal, env, consultes });
      const text = r.linies.join('\n');
      assert.equal(r.codi, EIXIDA.ARBRE, `${nom} · ${plataformes} ${canal}\n${text}`);
      const errades = r.linies.filter((l) => l.startsWith('  ✗ '));
      assert.equal(errades.length, 1, `${nom} · ${plataformes} ${canal}: l'únic ✗ és el de la clau\n${text}`);
      assert.match(errades[0], /plugins\.LiveUpdate\.publicKey: cal una clau pública RSA de 2048 bits/);
      assert.match(text, /^Actualització OTA autoallotjada \(IDEA-474\)$/m);
    }
  }

  publica(BONA);
  for (const [plataformes, canal] of casos) {
    const r = preflight({ arrel, plataformes, canal, env, consultes });
    assert.equal(r.codi, EIXIDA.BE, `${plataformes} ${canal}\n${r.linies.join('\n')}`);
    assert.match(r.linies.join('\n'), /✓ publicKey RSA de 2048 bits en SPKI/);
  }
});
