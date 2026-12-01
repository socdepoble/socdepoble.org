import test from 'node:test';
import assert from 'node:assert/strict';
import { generateKeyPairSync } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PAQUET_OTA, clauPublicaRsa, estatOtaNatiu, liniesOtaNatiu } from '../scripts/botigues/ota-natiu.mjs';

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
