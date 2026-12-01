/* Onada 261201_1533 (build 33 OTA, §7 de l'especificació) · La clau RSA del binari i la política del client van
   juntes. capacitor.config.json (plugins.LiveUpdate.publicKey, la que verifica el natiu de Capawesome 8.10.0) i
   src/natiu/otaPolitica.js (EMPREMTA_SPKI_RSA i CONFIANCA_MANIFEST) només poden estar en un d'estos dos estats:
     · sense claus: empremta null, publicKey absent i confiança null (l'OTA és inert, com la build 32);
     · amb claus: empremta = sha256 del DER SPKI de la publicKey (RSA-2048 que el natiu sàpiga llegir) i una
       confiança vàlida segons el kit X2 (tooling/ota/ota-capawesome.mjs), amb una clau activa P-256 i una Ed25519
       per al canal del binari: el client tria Ed25519 si en té i P-256 si no, i el publicador exigix els dos perfils.
   Qualsevol barreja (una clau sense empremta, una empremta d'una altra clau, una confiança sense clau…) faria un
   binari que no accepta mai cap paquet o un client que en verifica amb una clau que el natiu no té. A més, la
   configuració del connector és la de l'OTA autoallotjada: readyTimeout enter, autoUpdateStrategy 'none' i cap
   opció del núvol de Capawesome. Cap xarxa: les claus de les proves sintètiques es generen ací. */
import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as politica from '../src/natiu/otaPolitica.js';
import { clauPublicaRsa } from '../scripts/botigues/ota-natiu.mjs';
import { verifyNativeManifest } from '../tooling/ota/ota-capawesome.mjs';
import { canonicalJson } from '../tooling/ota/ota-manifest.mjs';

const AW = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CONFIG = JSON.parse(fs.readFileSync(path.join(AW, 'capacitor.config.json'), 'utf8'));
const OPCIONS_DEL_NUVOL = ['serverDomain', 'appId', 'defaultChannel'];
const ALGS = ['ecdsa-p256-sha256', 'ed25519'];
const sha256 = (b) => crypto.createHash('sha256').update(b).digest('hex');

/* Un manifest v2 ben format però sense cap clau que el signe: verifyNativeManifest valida TOT el registre de
   confiança (snapshotNativeTrust) abans de buscar-hi la clau, de manera que un registre invàlid dona ota_ca_trust i
   un de vàlid arriba fins a ota_ca_key_untrusted. Així la prova usa el mateix validador que el client. */
const SONDA = canonicalJson({
  alg: 'ed25519', app_id: 'org.socdepoble.app', build_seq: 2, bundle_id: 'sonda', bundle_sha256: 'a'.repeat(64),
  bundle_url: 'https://socdepoble.org/ota/v2/g1/prod/2/bundle.zip', channel: 'prod', key_id: 'sonda-sense-clau',
  max_native_build: 1, max_native_version: '1.0.0', min_native_build: 1, min_native_version: '0.0.0',
  native_key_spki_sha256: 'b'.repeat(64), native_profile: 'capawesome.8.10.0.scheduled.v1', native_sig_rsa_sha256: `${'A'.repeat(342)}==`,
  not_after: '2100-01-01T00:00:00.000Z', released_at: '2000-01-01T00:00:00.000Z', resource_type: 'dist-natiu-web',
  rollback_to: 'builtin', schema: 'sdp.ota-manifest.v2', signature: 'A'.repeat(86), size_bytes: 1, version: '1.0.0'
});
async function codiDeConfianca(confianca) {
  try {
    await verifyNativeManifest(SONDA, {
      expectedSchema: 'sdp.ota-manifest.v2', nativeProfile: 'capawesome.8.10.0.scheduled.v1', expectedAlg: 'ed25519',
      nativeKeySpkiSha256: 'b'.repeat(64), nativeRsaSignatureBytes: 256, nativeBuild: 1, nativeVersion: '1.0.0', highestBuildSeq: 1,
      nowMs: Date.parse('2050-01-01T00:00:00.000Z'), maxBundleBytes: 1, allowedOrigins: ['https://socdepoble.org'], channel: 'prod'
    }, confianca);
    return 'sense-error';
  } catch (error) {
    return error?.code ?? 'desconegut';
  }
}

/** 'sense-claus', 'amb-claus' o null (amb els problemes). */
async function estatDelPin({ liveUpdate, empremta, confianca, canal = politica.CANAL_OTA }) {
  const problemes = [];
  if (!liveUpdate || typeof liveUpdate !== 'object' || Array.isArray(liveUpdate)) return { estat: null, problemes: ['capacitor.config.json no porta plugins.LiveUpdate'] };
  if (!Number.isInteger(liveUpdate.readyTimeout)) problemes.push('readyTimeout no és un enter');
  if (liveUpdate.autoUpdateStrategy !== 'none') problemes.push('autoUpdateStrategy no és none');
  const nuvol = OPCIONS_DEL_NUVOL.filter((clau) => Object.hasOwn(liveUpdate, clau));
  if (nuvol.length) problemes.push(`opcions del núvol: ${nuvol.join(', ')}`);
  const teClau = Object.hasOwn(liveUpdate, 'publicKey');
  if (empremta === null && confianca === null && !teClau) return { estat: problemes.length ? null : 'sense-claus', problemes };

  if (!teClau) problemes.push('hi ha empremta o confiança però capacitor.config.json no porta publicKey');
  else {
    const clau = clauPublicaRsa(liveUpdate.publicKey);
    if (!clau.valida) problemes.push(`publicKey no és una RSA-2048 SPKI que el natiu llegisca (${clau.motiu})`);
    else if (sha256(crypto.createPublicKey(liveUpdate.publicKey).export({ type: 'spki', format: 'der' })) !== empremta) problemes.push('EMPREMTA_SPKI_RSA no és el sha256 del DER SPKI de publicKey');
  }
  if (!politica.politicaOtaCompleta({ empremta, confianca })) problemes.push('la política no és completa (empremta hex64 i confiança amb claus)');
  else {
    const codi = await codiDeConfianca(confianca);
    if (codi === 'ota_ca_trust') problemes.push('CONFIANCA_MANIFEST no passa el validador del kit X2');
    else if (codi !== 'ota_ca_key_untrusted') problemes.push(`la sonda no ha arribat a la clau (${codi})`);
    for (const alg of ALGS) {
      if (!confianca.keys.some((k) => k.alg === alg && k.status === 'active' && k.channels.includes(canal) && !confianca.revokedKeyIds.includes(k.key_id))) problemes.push(`cap clau ${alg} activa per al canal ${canal}`);
    }
  }
  return { estat: problemes.length ? null : 'amb-claus', problemes };
}

test('r31 pin · capacitor.config.json i src/natiu/otaPolitica.js són en un dels dos estats coherents', async () => {
  const { estat, problemes } = await estatDelPin({ liveUpdate: CONFIG.plugins?.LiveUpdate, empremta: politica.EMPREMTA_SPKI_RSA, confianca: politica.CONFIANCA_MANIFEST });
  assert.deepEqual(problemes, []);
  assert.ok(['sense-claus', 'amb-claus'].includes(estat), String(estat));
  assert.equal(politica.politicaOtaCompleta(), estat === 'amb-claus', 'l\'OTA és inert exactament quan no hi ha claus');
});

test('r31 pin · la prova només accepta els dos estats: cada barreja de clau, empremta i confiança cau', async () => {
  const rsa = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 }).publicKey.export({ type: 'spki', format: 'pem' });
  const altra = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 }).publicKey.export({ type: 'spki', format: 'pem' });
  const gran = crypto.generateKeyPairSync('rsa', { modulusLength: 3072 }).publicKey.export({ type: 'spki', format: 'pem' });
  const empremta = sha256(crypto.createPublicKey(rsa).export({ type: 'spki', format: 'der' }));
  const crua = (alg) => {
    const jwk = (alg === 'ed25519' ? crypto.generateKeyPairSync('ed25519') : crypto.generateKeyPairSync('ec', { namedCurve: 'P-256' })).publicKey.export({ format: 'jwk' });
    return alg === 'ed25519' ? jwk.x : Buffer.concat([Buffer.from([4]), Buffer.from(jwk.x, 'base64url'), Buffer.from(jwk.y, 'base64url')]).toString('base64url');
  };
  const clau = (alg, extra = {}) => ({ key_id: `prova-${alg}`, alg, public_key: crua(alg), status: 'active', channels: ['alpha', 'prod'], notBeforeMs: 0, notAfterMs: 4_102_444_800_000, ...extra });
  const confianca = { keys: [clau('ecdsa-p256-sha256'), clau('ed25519')], revokedKeyIds: [] };
  const lu = (extra = {}) => ({ autoUpdateStrategy: 'none', readyTimeout: 10000, autoDeleteBundles: true, autoBlockRolledBackBundles: true, ...extra });

  for (const [nom, cas, esperat] of [
    ['sense claus', { liveUpdate: lu(), empremta: null, confianca: null }, 'sense-claus'],
    ['amb claus', { liveUpdate: lu({ publicKey: rsa }), empremta, confianca }, 'amb-claus'],
    ['empremta i confiança sense publicKey', { liveUpdate: lu(), empremta, confianca }, null],
    ['publicKey sense empremta ni confiança', { liveUpdate: lu({ publicKey: rsa }), empremta: null, confianca: null }, null],
    ['només confiança', { liveUpdate: lu(), empremta: null, confianca }, null],
    ['només empremta', { liveUpdate: lu(), empremta, confianca: null }, null],
    ['clau i empremta sense confiança', { liveUpdate: lu({ publicKey: rsa }), empremta, confianca: null }, null],
    ['empremta d\'una altra clau', { liveUpdate: lu({ publicKey: altra }), empremta, confianca }, null],
    ['clau de 3072 bits', { liveUpdate: lu({ publicKey: gran }), empremta: sha256(crypto.createPublicKey(gran).export({ type: 'spki', format: 'der' })), confianca }, null],
    ['publicKey amb CRLF', { liveUpdate: lu({ publicKey: rsa.replace(/\n/g, '\r\n') }), empremta, confianca }, null],
    ['confiança amb una clau il·legible', { liveUpdate: lu({ publicKey: rsa }), empremta, confianca: { keys: [clau('ed25519', { public_key: 'curta' }), clau('ecdsa-p256-sha256')], revokedKeyIds: [] } }, null],
    ['confiança sense revokedKeyIds', { liveUpdate: lu({ publicKey: rsa }), empremta, confianca: { keys: confianca.keys } }, null],
    ['confiança buida', { liveUpdate: lu({ publicKey: rsa }), empremta, confianca: { keys: [], revokedKeyIds: [] } }, null],
    ['només P-256', { liveUpdate: lu({ publicKey: rsa }), empremta, confianca: { keys: [clau('ecdsa-p256-sha256')], revokedKeyIds: [] } }, null],
    ['Ed25519 revocada', { liveUpdate: lu({ publicKey: rsa }), empremta, confianca: { ...confianca, revokedKeyIds: ['prova-ed25519'] } }, null],
    ['Ed25519 retirada', { liveUpdate: lu({ publicKey: rsa }), empremta, confianca: { keys: [clau('ecdsa-p256-sha256'), clau('ed25519', { status: 'retired' })], revokedKeyIds: [] } }, null],
    ['claus només d\'alpha', { liveUpdate: lu({ publicKey: rsa }), empremta, confianca: { keys: [clau('ecdsa-p256-sha256', { channels: ['alpha'] }), clau('ed25519', { channels: ['alpha'] })], revokedKeyIds: [] } }, null],
    ['empremta en majúscules', { liveUpdate: lu({ publicKey: rsa }), empremta: empremta.toUpperCase(), confianca }, null],
    ['readyTimeout en text', { liveUpdate: lu({ readyTimeout: '10000' }), empremta: null, confianca: null }, null],
    ['estratègia del núvol', { liveUpdate: lu({ autoUpdateStrategy: 'background' }), empremta: null, confianca: null }, null],
    ['opció del núvol', { liveUpdate: lu({ serverDomain: 'api.cloud.capawesome.io' }), empremta: null, confianca: null }, null],
    ['sense LiveUpdate', { liveUpdate: undefined, empremta: null, confianca: null }, null]
  ]) {
    const { estat, problemes } = await estatDelPin({ ...cas, canal: 'prod' });
    assert.equal(estat, esperat, `${nom}: ${problemes.join('; ')}`);
    if (esperat === null) assert.ok(problemes.length > 0, nom);
  }
});
