/* Onada 261201_1533 (build 33 OTA) · La cerimònia de claus (tooling/ota/cerimonia-claus.mjs), en carpetes temporals
   d'os.tmpdir(). La frase de pas arriba per un flux injectat (només des del codi): main no l'accepta mai d'argv, de
   l'entorn ni d'un stdin que no siga un terminal. Es comprova que les privades són PKCS#8 xifrades en 0600 dins d'una
   carpeta 0700, que l'eixida només porta material públic, que cap sortida va dins d'un arbre git ni sobreescriu res,
   i que signa-zip i signa-manifest interoperen amb verifyNativeReleaseArtifact i verifyNativeManifest. El repositori
   no canvia (git status igual abans i després). Cap xarxa. */
import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { PassThrough } from 'node:stream';
import { fileURLToPath } from 'node:url';
import { FITXERS_CLAUS, MINIM_FRASE, idDeClau, lectorDeLinies, main, publicaCrua } from './cerimonia-claus.mjs';
import { buildNativeZipReference } from './build-native-zip-reference.mjs';
import { parseNativeManifest, verifyNativeManifest } from './ota-capawesome.mjs';
import { canonicalJson } from './ota-manifest.mjs';
import { verifyNativeReleaseArtifact } from './verify-native-release-artifact.mjs';
import { clauPublicaRsa } from '../../scripts/botigues/ota-natiu.mjs';
import { EIXIDA } from '../../scripts/botigues/entorn.mjs';
import { CAMPS_ESBORRANY, ESQUEMA_REBUT_PREPARA, FITXERS_LOT, SOSTRES_ZIP, liniaSums } from '../../scripts/botigues/ota-publica.mjs';

const AW = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const senseGit = Object.fromEntries(Object.entries(process.env).filter(([nom]) => !nom.startsWith('GIT_')));
const estatGit = () => {
  const r = spawnSync('git', ['--no-optional-locks', 'status', '--porcelain', '--untracked-files=all'], { cwd: AW, encoding: 'utf8', env: senseGit });
  assert.equal(r.status, 0, r.stderr);
  return r.stdout;
};
const ESTAT_INICIAL = estatGit();

const TMP = fs.realpathSync(os.tmpdir());
const DIA = 86_400_000;
const T0 = Date.parse('2026-12-01T10:00:00.000Z');
const FRASE = 'una frase de pas llarga i nomes de prova';
const sha256 = (b) => crypto.createHash('sha256').update(b).digest('hex');
const sha512 = (b) => crypto.createHash('sha512').update(b).digest('hex');
const temporal = (t, prefix = 'sdp-cerimonia-') => {
  const carpeta = fs.mkdtempSync(path.join(TMP, prefix));
  t.after(() => fs.rmSync(carpeta, { recursive: true, force: true }));
  return carpeta;
};
const entradaAmb = (...linies) => {
  const flux = new PassThrough();
  flux.end(linies.map((l) => `${l}\n`).join(''));
  return flux;
};
const pica = () => ({ text: '', write(tros) { this.text += tros; return true; } });
async function cerimonia(args, { entrada = entradaAmb(FRASE, FRASE), ara = T0 } = {}) {
  const eixida = pica();
  const errors = pica();
  const codi = await main(args, { entrada, eixida, errors, ara: () => ara });
  return { codi, eixida: eixida.text, errors: errors.text };
}
const mode = (cami) => fs.statSync(cami).mode & 0o777;

/** Les claus de la cerimònia en una carpeta 0700: RSA, P-256 i Ed25519, generades un dia abans de T0. */
async function claus(t) {
  const carpeta = path.join(temporal(t), 'claus');
  for (const args of [['genera-rsa'], ['genera-manifest', '--alg', 'ecdsa-p256-sha256'], ['genera-manifest', '--alg', 'ed25519']]) {
    const r = await cerimonia([...args, '--sortida', carpeta], { ara: T0 - DIA });
    assert.equal(r.codi, EIXIDA.BE, r.errors);
  }
  const publicaRsa = fs.readFileSync(path.join(carpeta, FITXERS_CLAUS.rsaPublica), 'utf8');
  return { carpeta, publicaRsa, empremta: sha256(crypto.createPublicKey(publicaRsa).export({ type: 'spki', format: 'der' })) };
}

/** Un lot com el que deixa prepara (scripts/botigues/ota-publica.mjs), fet a mà amb el productor segellat del zip. */
function lot(t, { empremta, publicaRsa, dins = null }) {
  const carpeta = dins ?? path.join(temporal(t, 'sdp-cerimonia-lot-'), 'lot');
  fs.mkdirSync(carpeta, { recursive: true });
  const esborrany = {
    app_id: 'org.socdepoble.app', build_seq: 33001, bundle_id: 'sdp-1.2.30-33001', bundle_url: 'https://socdepoble.org/ota/v2/g1/prod/33001/bundle.zip',
    channel: 'prod', max_native_build: 33, max_native_version: '1.2.30', min_native_build: 33, min_native_version: '0.0.0',
    native_key_spki_sha256: empremta, native_profile: 'capawesome.8.10.0.scheduled.v1', not_after: '2027-06-01T00:00:00.000Z',
    released_at: new Date(T0).toISOString(), resource_type: 'dist-natiu-web', rollback_to: 'builtin', schema: 'sdp.ota-manifest.v2', version: '1.2.30'
  };
  const zip = buildNativeZipReference({ files: [{ path: 'index.html', bytes: Buffer.from('<!doctype html><title>mostra</title>\n') }], manifest: esborrany, limits: { maxArchiveBytes: 134_217_728, ...SOSTRES_ZIP } });
  Object.assign(esborrany, { bundle_sha256: sha256(zip), size_bytes: zip.length });
  assert.deepEqual(Object.keys(esborrany).sort(), [...CAMPS_ESBORRANY]);
  fs.writeFileSync(path.join(carpeta, FITXERS_LOT.zip), zip);
  fs.writeFileSync(path.join(carpeta, FITXERS_LOT.esborrany), canonicalJson(esborrany));
  fs.writeFileSync(path.join(carpeta, FITXERS_LOT.sha256), liniaSums(sha256(zip)));
  fs.writeFileSync(path.join(carpeta, FITXERS_LOT.sha512), liniaSums(sha512(zip)));
  fs.writeFileSync(path.join(carpeta, FITXERS_LOT.clauRsa), publicaRsa);
  fs.writeFileSync(path.join(carpeta, FITXERS_LOT.rebutPrepara), JSON.stringify({ schema: ESQUEMA_REBUT_PREPARA, bundle_sha256: sha256(zip), bundle_sha512: sha512(zip), size_bytes: zip.length }));
  return { carpeta, zip, esborrany };
}

test('r31 cerimònia · genera-rsa: RSA-2048 e=65537, privada PKCS#8 xifrada en 0600 dins de 0700, empremta del DER i només material públic a l\'eixida', async (t) => {
  const carpeta = path.join(temporal(t), 'claus');
  const r = await cerimonia(['genera-rsa', '--sortida', carpeta]);
  assert.equal(r.codi, EIXIDA.BE, r.errors);
  assert.equal(mode(carpeta), 0o700);
  const privada = path.join(carpeta, FITXERS_CLAUS.rsaPrivada);
  assert.equal(mode(privada), 0o600);
  const pemPrivat = fs.readFileSync(privada, 'utf8');
  assert.match(pemPrivat, /^-----BEGIN ENCRYPTED PRIVATE KEY-----\n/);
  assert.throws(() => crypto.createPrivateKey({ key: pemPrivat, passphrase: `${FRASE}x` }));
  const clau = crypto.createPrivateKey({ key: pemPrivat, passphrase: FRASE });
  assert.equal(clau.asymmetricKeyDetails.modulusLength, 2048);
  assert.equal(clau.asymmetricKeyDetails.publicExponent, 65537n);
  const publica = fs.readFileSync(path.join(carpeta, FITXERS_CLAUS.rsaPublica), 'utf8');
  assert.deepEqual(clauPublicaRsa(publica), { valida: true, bits: 2048 });
  assert.equal(publica, crypto.createPublicKey(clau).export({ type: 'spki', format: 'pem' }));
  const empremta = sha256(crypto.createPublicKey(publica).export({ type: 'spki', format: 'der' }));
  assert.equal(JSON.parse(fs.readFileSync(path.join(carpeta, FITXERS_CLAUS.empremta), 'utf8')).spki_sha256, empremta);
  assert.ok(r.eixida.includes(`"publicKey": ${JSON.stringify(publica)}`));
  assert.ok(r.eixida.includes(`export const EMPREMTA_SPKI_RSA = '${empremta}';`));
  const cosPrivat = clau.export({ type: 'pkcs8', format: 'pem' }).split('\n').slice(1, -2);
  for (const text of [r.eixida, r.errors]) {
    assert.ok(!text.includes(FRASE), 'cap frase de pas a cap eixida');
    assert.ok(!text.includes('PRIVATE KEY'), 'cap privada a cap eixida');
    for (const linia of cosPrivat) assert.ok(!text.includes(linia));
    for (const linia of pemPrivat.split('\n').slice(1, -2)) assert.ok(!text.includes(linia));
  }
});

test('r31 cerimònia · la frase de pas: com a mínim 20 caràcters, repetida igual, mai d\'una canonada, d\'argv ni de l\'entorn; si no, res escrit', async (t) => {
  const base = temporal(t);
  const carpeta = path.join(base, 'claus');
  assert.equal(MINIM_FRASE, 20);
  assert.equal((await cerimonia(['genera-rsa', '--sortida', carpeta], { entrada: entradaAmb('curta19caracters...', 'curta19caracters...') })).codi, EIXIDA.US);
  assert.equal((await cerimonia(['genera-rsa', '--sortida', carpeta], { entrada: entradaAmb(FRASE, `${FRASE}!`) })).codi, EIXIDA.US);
  assert.equal((await cerimonia(['genera-rsa', '--sortida', carpeta], { entrada: entradaAmb(FRASE) })).codi, EIXIDA.US, 'l\'entrada es tanca abans de la repetició');
  assert.equal((await cerimonia(['genera-rsa', '--sortida', carpeta, '--frase', FRASE])).codi, EIXIDA.US, 'cap frase per argv');
  process.env.SDP_OTA_FRASE = FRASE;
  try {
    const r = await cerimonia(['genera-rsa', '--sortida', carpeta], { entrada: null });
    assert.equal(r.codi, EIXIDA.US, 'stdin de la prova no és un terminal, i l\'entorn no compta');
    assert.match(r.errors, /terminal \(TTY\)/);
  } finally {
    delete process.env.SDP_OTA_FRASE;
  }
  assert.deepEqual(fs.readdirSync(base), [], 'cap carpeta ni cap clau');
});

test('r31 cerimònia · en un terminal el lector posa el mode cru (sense eco), Retrocés esborra i Ctrl-C cancel·la', async () => {
  const tty = new PassThrough();
  const modes = [];
  tty.isTTY = true;
  tty.setRawMode = (cru) => { modes.push(cru); return tty; };
  const lector = lectorDeLinies(tty);
  assert.deepEqual(modes, [true]);
  tty.write('una frasx\u007fe de pas\r\n');
  assert.equal(await lector.seguent(), 'una frase de pas');
  tty.write('\u0003');
  await assert.rejects(lector.seguent(), /cancel·lada/);
  lector.tanca();
  assert.deepEqual(modes, [true, false]);
});

test('r31 cerimònia · cap sortida dins d\'un arbre git (el repositori i un de mostra), cap sobreescriptura i cap carpeta oberta al grup', async (t) => {
  const repo = temporal(t);
  assert.equal(spawnSync('git', ['init', '-q'], { cwd: repo, env: senseGit }).status, 0);
  for (const dins of [path.join(repo, 'claus'), path.join(AW, `.sdp-cerimonia-prova-${process.pid}`, 'claus')]) {
    const r = await cerimonia(['genera-rsa', '--sortida', dins]);
    assert.equal(r.codi, EIXIDA.US, dins);
    assert.match(r.errors, /arbre git/);
    assert.equal(fs.existsSync(path.dirname(dins)) && fs.existsSync(dins), false);
  }
  assert.equal(fs.existsSync(path.join(AW, `.sdp-cerimonia-prova-${process.pid}`)), false);

  const carpeta = path.join(temporal(t), 'claus');
  assert.equal((await cerimonia(['genera-rsa', '--sortida', carpeta])).codi, EIXIDA.BE);
  const abans = Object.fromEntries(fs.readdirSync(carpeta).map((nom) => [nom, sha256(fs.readFileSync(path.join(carpeta, nom)))]));
  const r = await cerimonia(['genera-rsa', '--sortida', carpeta]);
  assert.equal(r.codi, EIXIDA.ARBRE);
  assert.match(r.errors, /no se sobreescriu/);
  assert.deepEqual(Object.fromEntries(fs.readdirSync(carpeta).map((nom) => [nom, sha256(fs.readFileSync(path.join(carpeta, nom)))])), abans);

  const oberta = path.join(temporal(t), 'oberta');
  fs.mkdirSync(oberta);
  fs.chmodSync(oberta, 0o755);
  assert.equal((await cerimonia(['genera-manifest', '--alg', 'ed25519', '--sortida', oberta])).codi, EIXIDA.ARBRE);
  assert.deepEqual(fs.readdirSync(oberta), []);
});

test('r31 cerimònia · genera-manifest: P-256 (04‖x‖y) i Ed25519 en brut base64url, key_id derivat, registre per a CONFIANCA i opcions refusades', async (t) => {
  const carpeta = path.join(temporal(t), 'claus');
  for (const [alg, octets] of [['ecdsa-p256-sha256', 65], ['ed25519', 32]]) {
    const r = await cerimonia(['genera-manifest', '--alg', alg, '--sortida', carpeta]);
    assert.equal(r.codi, EIXIDA.BE, r.errors);
    const registre = JSON.parse(fs.readFileSync(path.join(carpeta, FITXERS_CLAUS.manifestClau(alg)), 'utf8'));
    const crua = Buffer.from(registre.public_key, 'base64url');
    assert.equal(crua.length, octets);
    if (alg !== 'ed25519') assert.equal(crua[0], 4);
    assert.equal(registre.key_id, idDeClau(alg, registre.public_key));
    assert.deepEqual(registre.channels, ['alpha', 'prod']);
    assert.equal(registre.status, 'active');
    assert.equal(registre.notBeforeMs, T0);
    assert.equal(registre.notAfterMs, T0 + 5 * 365 * DIA);
    const privada = path.join(carpeta, FITXERS_CLAUS.manifestPrivada(alg));
    assert.equal(mode(privada), 0o600);
    const clau = crypto.createPrivateKey({ key: fs.readFileSync(privada, 'utf8'), passphrase: FRASE });
    assert.equal(publicaCrua(crypto.createPublicKey(clau), alg), registre.public_key);
    assert.ok(r.eixida.includes(`export const CONFIANCA_MANIFEST = Object.freeze({ keys: [${JSON.stringify(registre)}], revokedKeyIds: [] });`));
    assert.ok(!r.eixida.includes('PRIVATE KEY') && !r.eixida.includes(FRASE));
  }
  for (const extra of [['--fins', '2027-01-01T00:00:00.000Z'], ['--fins', '2030-01-01'], ['--canals', 'beta'], ['--canals', 'prod,prod']]) {
    assert.equal((await cerimonia(['genera-manifest', '--alg', 'ed25519', '--sortida', path.join(carpeta, 'no'), ...extra])).codi, EIXIDA.US, extra.join(' '));
  }
  assert.equal((await cerimonia(['genera-manifest', '--alg', 'rsa', '--sortida', carpeta])).codi, EIXIDA.US);
  assert.equal(fs.existsSync(path.join(carpeta, 'no')), false);
});

test('r31 cerimònia · signa-zip i signa-manifest interoperen amb verifyNativeReleaseArtifact i verifyNativeManifest, i tornen a calcular SHA-256 i SHA-512', async (t) => {
  const k = await claus(t);
  const { carpeta, zip, esborrany } = lot(t, k);
  const ara = T0 + 60_000;
  const rz = await cerimonia(['signa-zip', '--lot', carpeta, '--clau', path.join(k.carpeta, FITXERS_CLAUS.rsaPrivada)], { entrada: entradaAmb(FRASE), ara });
  assert.equal(rz.codi, EIXIDA.BE, rz.errors);
  const signatura = fs.readFileSync(path.join(carpeta, FITXERS_LOT.signaturaZip), 'utf8');
  assert.match(signatura, /^[A-Za-z0-9+/]{342}==$/);
  const lligam = verifyNativeReleaseArtifact({ manifest: { ...esborrany, native_sig_rsa_sha256: signatura }, archiveBytes: zip, nativePublicKeyPem: k.publicaRsa, maxArchiveBytes: 134_217_728 });
  assert.equal(lligam.rsa_modulus_bits, 2048);
  const rebutZip = JSON.parse(fs.readFileSync(path.join(carpeta, 'rebut-signa-zip.json'), 'utf8'));
  assert.equal(rebutZip.bundle_sha512, sha512(zip));
  assert.equal(rebutZip.bundle_sha256, sha256(zip));

  for (const [alg, fitxer] of [['ecdsa-p256-sha256', FITXERS_LOT.p256], ['ed25519', FITXERS_LOT.ed25519]]) {
    const rm = await cerimonia(['signa-manifest', '--lot', carpeta, '--clau', path.join(k.carpeta, FITXERS_CLAUS.manifestPrivada(alg)), '--alg', alg], { entrada: entradaAmb(FRASE), ara });
    assert.equal(rm.codi, EIXIDA.BE, rm.errors);
    const wire = fs.readFileSync(path.join(carpeta, fitxer), 'utf8');
    const m = parseNativeManifest(wire);
    assert.match(m.signature, /^[A-Za-z0-9_-]{86}$/);
    assert.equal(m.native_sig_rsa_sha256, signatura);
    const registre = JSON.parse(fs.readFileSync(path.join(k.carpeta, FITXERS_CLAUS.manifestClau(alg)), 'utf8'));
    assert.equal(m.key_id, registre.key_id);
    const resultat = await verifyNativeManifest(wire, {
      expectedSchema: 'sdp.ota-manifest.v2', nativeProfile: 'capawesome.8.10.0.scheduled.v1', expectedAlg: alg, nativeKeySpkiSha256: k.empremta,
      nativeRsaSignatureBytes: 256, nativeBuild: 33, nativeVersion: '1.2.29', highestBuildSeq: 33000, nowMs: ara,
      maxBundleBytes: 134_217_728, allowedOrigins: ['https://socdepoble.org'], channel: 'prod'
    }, { keys: [registre], revokedKeyIds: [] });
    assert.equal(resultat.build_seq, 33001);
    assert.equal(JSON.parse(fs.readFileSync(path.join(carpeta, `rebut-signa-manifest-${alg === 'ed25519' ? 'ed25519' : 'p256'}.json`), 'utf8')).bundle_sha512, sha512(zip));
    assert.ok(!rm.eixida.includes(FRASE) && !rm.errors.includes(FRASE));
  }
  /* Ja signat: no se sobreescriu. */
  assert.equal((await cerimonia(['signa-zip', '--lot', carpeta, '--clau', path.join(k.carpeta, FITXERS_CLAUS.rsaPrivada)], { entrada: entradaAmb(FRASE), ara })).codi, EIXIDA.ARBRE);
});

test('r31 cerimònia · signa-zip refusa la frase errònia, una privada en clar o oberta, una altra clau, un zip alterat i un lot dins de git, sense escriure res', async (t) => {
  const k = await claus(t);
  const rsaPrivada = path.join(k.carpeta, FITXERS_CLAUS.rsaPrivada);
  const signa = (carpeta, clau = rsaPrivada, frase = FRASE) => cerimonia(['signa-zip', '--lot', carpeta, '--clau', clau], { entrada: entradaAmb(frase), ara: T0 + 60_000 });
  const res = (carpeta) => fs.existsSync(path.join(carpeta, FITXERS_LOT.signaturaZip));

  const l1 = lot(t, k);
  assert.equal((await signa(l1.carpeta, rsaPrivada, `${FRASE}?`)).codi, EIXIDA.VERIFICACIO);
  assert.equal(res(l1.carpeta), false);

  const clar = path.join(temporal(t), 'clar.pem');
  fs.writeFileSync(clar, crypto.generateKeyPairSync('rsa', { modulusLength: 2048 }).privateKey.export({ type: 'pkcs8', format: 'pem' }), { mode: 0o600 });
  const rc = await signa(l1.carpeta, clar);
  assert.equal(rc.codi, EIXIDA.ARBRE);
  assert.match(rc.errors, /xifrada/);
  fs.chmodSync(rsaPrivada, 0o644);
  assert.equal((await signa(l1.carpeta)).codi, EIXIDA.ARBRE, 'una privada llegible per al grup no s\'obri');
  fs.chmodSync(rsaPrivada, 0o600);
  assert.equal(res(l1.carpeta), false);

  const altres = path.join(temporal(t), 'altres');
  assert.equal((await cerimonia(['genera-rsa', '--sortida', altres])).codi, EIXIDA.BE);
  const ra = await signa(l1.carpeta, path.join(altres, FITXERS_CLAUS.rsaPrivada));
  assert.equal(ra.codi, EIXIDA.VERIFICACIO);
  assert.match(ra.errors, /parella/);
  assert.equal(res(l1.carpeta), false);

  const l2 = lot(t, k);
  const zip = fs.readFileSync(path.join(l2.carpeta, FITXERS_LOT.zip));
  zip[10] ^= 1;
  fs.writeFileSync(path.join(l2.carpeta, FITXERS_LOT.zip), zip);
  const rz = await signa(l2.carpeta);
  assert.equal(rz.codi, EIXIDA.VERIFICACIO);
  assert.match(rz.errors, /SHA-512/);
  assert.equal(res(l2.carpeta), false);

  const repo = temporal(t);
  assert.equal(spawnSync('git', ['init', '-q'], { cwd: repo, env: senseGit }).status, 0);
  const l3 = lot(t, { ...k, dins: path.join(repo, 'lot') });
  assert.equal((await signa(l3.carpeta)).codi, EIXIDA.US);
  assert.equal(res(l3.carpeta), false);

  const l4 = lot(t, k);
  const rm = await cerimonia(['signa-manifest', '--lot', l4.carpeta, '--clau', path.join(k.carpeta, FITXERS_CLAUS.manifestPrivada('ed25519')), '--alg', 'ed25519'], { entrada: entradaAmb(FRASE), ara: T0 + 60_000 });
  assert.equal(rm.codi, EIXIDA.FALTA, 'signa-manifest necessita primer la signatura del zip');
  assert.equal(fs.existsSync(path.join(l4.carpeta, FITXERS_LOT.ed25519)), false);
});

test('r31 cerimònia · empremta: el sha256 del DER d\'una pública RSA-2048; una privada no es processa', async (t) => {
  const carpeta = temporal(t);
  const parell = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
  const publica = path.join(carpeta, 'publica.pem');
  fs.writeFileSync(publica, parell.publicKey.export({ type: 'spki', format: 'pem' }));
  const r = await cerimonia(['empremta', '--pem', publica], { entrada: null });
  assert.equal(r.codi, EIXIDA.BE, r.errors);
  assert.equal(r.eixida.split('\n')[0], sha256(parell.publicKey.export({ type: 'spki', format: 'der' })));
  const privada = path.join(carpeta, 'privada.pem');
  fs.writeFileSync(privada, parell.privateKey.export({ type: 'pkcs8', format: 'pem' }), { mode: 0o600 });
  const rp = await cerimonia(['empremta', '--pem', privada], { entrada: null });
  assert.equal(rp.codi, EIXIDA.US);
  assert.equal(rp.eixida, '');
});

test('r31 cerimònia · el repositori no canvia: git status igual abans i després de tota la cerimònia', () => {
  assert.equal(estatGit(), ESTAT_INICIAL);
});
