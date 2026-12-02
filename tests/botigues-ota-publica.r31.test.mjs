/* Onada 261201_1533 (mòbils al 100 %, build 33 OTA) · El publicador de l'OTA autoallotjada
   (scripts/botigues/ota-publica.mjs, «publica-tot --ota prepara|verifica|instal·la»), contra un repositori de mostra
   en una carpeta temporal: arbre git, dist-natiu/ segellat, dist/ web, capacitor.config.json i una còpia de
   src/natiu/otaPolitica.js amb les claus d'esta prova. Les claus són d'un sol ús i viuen en memòria; la «cerimònia»
   la fan les peces pures de tooling/ota/cerimonia-claus.mjs, sense frase de pas. Cap xarxa: fetch llança i es
   comprova que ningú no el crida, i l'únic procés fill que es permet és git. */
import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire, syncBuiltinESMExports } from 'node:module';
import { fileURLToPath } from 'node:url';

const AW = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

/* Abans d'importar cap mòdul: cada procés fill es registra, i fetch llança. */
const ordresFilles = [];
const cridesXarxa = [];
const child = createRequire(import.meta.url)('node:child_process');
for (const nom of ['spawn', 'spawnSync', 'execFile', 'execFileSync', 'exec', 'execSync', 'fork']) {
  const original = child[nom];
  child[nom] = function registrat(ordre, ...resta) {
    ordresFilles.push(String(ordre));
    return original.call(this, ordre, ...resta);
  };
}
syncBuiltinESMExports();
const fetchOriginal = globalThis.fetch;
globalThis.fetch = (...args) => { cridesXarxa.push(args.length); throw new Error('cap xarxa a les proves del publicador OTA'); };

/* Dins d'un hook de git, GIT_DIR i GIT_INDEX_FILE apuntarien al repositori de debò. */
const gitDeFora = Object.fromEntries(Object.entries(process.env).filter(([nom]) => nom.startsWith('GIT_')));
for (const nom of Object.keys(gitDeFora)) delete process.env[nom];
const TMP = fs.realpathSync(os.tmpdir());
process.env.GIT_CEILING_DIRECTORIES = TMP;

const { main, ORDRE_WEB, ARXIU_RETENCIO_PROPOSAT } = await import('../scripts/botigues/publica-tot.mjs');
const ota = await import('../scripts/botigues/ota-publica.mjs');
const cerimonia = await import('../tooling/ota/cerimonia-claus.mjs');
const { EIXIDA } = await import('../scripts/botigues/entorn.mjs');
const { verifyNativeZipLayout } = await import('../tooling/ota/verify-native-zip-layout.mjs');
const { inspeccionaEgress } = await import('../tooling/gates/tractor-anti-factura-egress.mjs');
const { canonicalJson } = await import('../tooling/ota/ota-manifest.mjs');

test.after(() => {
  globalThis.fetch = fetchOriginal;
  delete process.env.GIT_CEILING_DIRECTORIES;
  Object.assign(process.env, gitDeFora);
});

const DIA = 86_400_000;
const T0 = Date.parse('2026-12-01T10:00:00.000Z');
const CADUCA = '2027-06-01T00:00:00.000Z';
const VERSIO = '1.2.30';
const SEQ = 33001;
const sha256 = (b) => crypto.createHash('sha256').update(b).digest('hex');
const derDe = (pem) => crypto.createPublicKey(pem).export({ type: 'spki', format: 'der' });

const rsa = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
const RSA_PEM = rsa.publicKey.export({ type: 'spki', format: 'pem' });
const EMPREMTA = sha256(derDe(RSA_PEM));
const altraRsa = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
const RSA_3072_PEM = crypto.generateKeyPairSync('rsa', { modulusLength: 3072 }).publicKey.export({ type: 'spki', format: 'pem' });
const p256 = crypto.generateKeyPairSync('ec', { namedCurve: 'P-256' });
const ed = crypto.generateKeyPairSync('ed25519');
const registreDe = (alg, parell, extra = {}) => {
  const crua = cerimonia.publicaCrua(parell.publicKey, alg);
  return { key_id: cerimonia.idDeClau(alg, crua), alg, public_key: crua, status: 'active', channels: ['alpha', 'prod'], notBeforeMs: T0 - DIA, notAfterMs: T0 + 400 * DIA, ...extra };
};
const CONFIANCA = { keys: [registreDe('ecdsa-p256-sha256', p256), registreDe('ed25519', ed)], revokedKeyIds: [] };

const POLITICA_REAL = fs.readFileSync(path.join(AW, 'src', 'natiu', 'otaPolitica.js'), 'utf8');
const substituix = (text, de, a) => {
  assert.equal(text.split(de).length, 2, `otaPolitica.js ha de portar exactament una vegada «${de}»`);
  return text.replace(de, a);
};
/* v1.2.30 · tall build 33 · Des de la cerimònia del Mestre (Guió e_1ed2f5f1), otaPolitica.js porta l'empremta i
   l'anell reals en lloc de null: la mostra substituïx la declaració sencera (null o el valor de la cerimònia),
   que ha d'aparéixer exactament una vegada, i les proves continuen amb les seues claus sintètiques. */
const DECLARACIO_EMPREMTA = /export const EMPREMTA_SPKI_RSA = (?:null|'[a-f0-9]{64}');/;
const DECLARACIO_CONFIANCA = /export const CONFIANCA_MANIFEST = (?:null|Object\.freeze\(\{\n[\s\S]*?\n\}\));/;
const substituixDeclaracio = (text, re, a) => {
  assert.equal((text.match(new RegExp(re.source, 'g')) ?? []).length, 1, `otaPolitica.js ha de portar exactament una vegada ${re}`);
  return text.replace(re, () => a);
};
function politicaDeMostra({ empremta = EMPREMTA, confianca = CONFIANCA, ordinal = 1 } = {}) {
  let text = substituixDeclaracio(POLITICA_REAL, DECLARACIO_EMPREMTA, `export const EMPREMTA_SPKI_RSA = ${empremta === null ? 'null' : `'${empremta}'`};`);
  text = substituixDeclaracio(text, DECLARACIO_CONFIANCA, `export const CONFIANCA_MANIFEST = ${confianca === null ? 'null' : JSON.stringify(confianca)};`);
  return substituix(text, 'export const ORDINAL_OTA = 0;', `export const ORDINAL_OTA = ${ordinal};`);
}

const LOGO = Buffer.concat(Array.from({ length: 40 }, (_, i) => crypto.createHash('sha512').update(`logo-${i}`).digest()));
function mostra(t, { publicKey = RSA_PEM, politica = {}, distNatiu = {}, gitignore = '/dist-natiu/\n/dist/\n' } = {}) {
  const tmp = fs.mkdtempSync(path.join(TMP, 'sdp-ota-publica-'));
  t.after(() => fs.rmSync(tmp, { recursive: true, force: true }));
  const arrel = path.join(tmp, 'arrel');
  const builds = path.join(tmp, 'builds', 'ota');
  const git = (...args) => {
    const r = child.spawnSync('git', ['-c', 'core.hooksPath=/dev/null', '-c', 'commit.gpgsign=false', '-c', 'user.name=prova', '-c', 'user.email=prova@example.invalid', ...args], { cwd: arrel, encoding: 'utf8' });
    assert.equal(r.status, 0, r.stderr);
    return r.stdout.trim();
  };
  const escriu = (rel, dades) => {
    fs.mkdirSync(path.dirname(path.join(arrel, rel)), { recursive: true });
    fs.writeFileSync(path.join(arrel, rel), dades);
  };
  fs.mkdirSync(arrel);
  git('init', '-q');
  escriu('.gitignore', gitignore);
  escriu('package.json', `${JSON.stringify({ name: 'mostra', version: VERSIO, type: 'module' }, null, 2)}\n`);
  escriu('src/data/contracte.js', 'export const VERSIO_CLIENT_NATIU = 33;\n');
  escriu('src/natiu/otaPolitica.js', politicaDeMostra(politica));
  const liveUpdate = { autoUpdateStrategy: 'none', readyTimeout: 10000, autoDeleteBundles: true, autoBlockRolledBackBundles: true };
  if (publicKey !== null) liveUpdate.publicKey = publicKey;
  escriu('capacitor.config.json', `${JSON.stringify({ appId: 'org.socdepoble.app', plugins: { LiveUpdate: liveUpdate } }, null, 2)}\n`);
  git('add', '-A');
  git('commit', '-q', '--no-verify', '-m', 'mostra');
  const compila = () => {
    fs.rmSync(path.join(arrel, 'dist-natiu'), { recursive: true, force: true });
    fs.rmSync(path.join(arrel, 'dist'), { recursive: true, force: true });
    const fitxers = {
      'index.html': '<!doctype html><title>Sóc de Poble</title><script type="module" src="/assets/app.js"></script>\n',
      'assets/app.js': 'export const versio = "1.2.30";\n'.repeat(80),
      'assets/app.css': 'body{margin:0}\n'.repeat(40),
      'img/logo.png': LOGO,
      ...distNatiu
    };
    for (const [rel, dades] of Object.entries(fitxers)) escriu(`dist-natiu/${rel}`, dades);
    escriu('dist-natiu/segell.json', `${JSON.stringify({ commit: git('rev-parse', 'HEAD'), arbreNet: git('status', '--porcelain') === '', data: '2026-12-01T09:00:00.000Z' }, null, 2)}\n`);
    escriu('dist/index.html', '<!doctype html><title>web</title>\n');
    escriu('dist/versio-viva.json', JSON.stringify({ versioSistema: VERSIO }));
  };
  compila();
  return { tmp, arrel, builds, git, escriu, compila };
}

const pica = () => ({ text: '', write(tros) { this.text += tros; return true; } });
async function publica(m, args, { ara = T0 } = {}) {
  const eixida = pica();
  const errors = pica();
  const codi = await main(args, { ota: { arrel: m.arrel, carpetaOta: m.builds, ara: () => ara, eixida, errors } });
  return { codi, eixida: eixida.text, errors: errors.text };
}
const argsPrepara = ({ seq = SEQ, min = 33, max = 33, caduca = CADUCA, canal = 'prod', extra = [] } = {}) => [
  '--ota', 'prepara', '--versio', VERSIO, '--seq', String(seq), '--canal', canal, '--min-build', String(min), '--max-build', String(max), '--caduca', caduca, ...extra
];
const lotPerDefecte = (m, seq = SEQ) => path.join(m.builds, 'prod', `${VERSIO}-${seq}`);
const capLot = (m) => assert.equal(fs.existsSync(path.join(m.builds, 'prod')), false, 'no s\'ha escrit cap lot');

/** La cerimònia, amb les peces pures i les claus en memòria (cap frase de pas). */
async function signa(lot, { clauRsa = rsa.privateKey, zipSignat = null, esborrany = {}, perfil = {}, ara = T0 + 60_000 } = {}) {
  const custodia = ota.custodiaDelLot(lot, { maximZip: 134_217_728 });
  const signaturaZip = cerimonia.signaturaZipRsa(zipSignat ?? custodia.zip, clauRsa);
  fs.writeFileSync(path.join(lot, ota.FITXERS_LOT.signaturaZip), signaturaZip);
  for (const [alg, parell, fitxer] of [['ecdsa-p256-sha256', p256, ota.FITXERS_LOT.p256], ['ed25519', ed, ota.FITXERS_LOT.ed25519]]) {
    const { wire } = await cerimonia.manifestSignat({ esborrany: { ...custodia.esborrany, ...esborrany, ...(perfil[alg] ?? {}) }, signaturaZip, clauPrivada: parell.privateKey, alg, araMs: ara });
    fs.writeFileSync(path.join(lot, fitxer), wire);
  }
  return custodia;
}
const confirma = (custodia, seq = SEQ) => `--confirma=ota:prod:${VERSIO}+${seq}@${custodia.sha256.slice(0, 12)}`;

test('r31 OTA · ús: --ota sense subordre, subordre desconeguda, opcions barrejades o que falten; i les opcions OTA fora de --ota', async (t) => {
  const m = mostra(t);
  for (const args of [
    ['--ota'],
    ['--ota', 'publica'],
    ['--ota', 'prepara'],
    [...argsPrepara(), '--sec'],
    [...argsPrepara(), '--build', '33'],
    ['--ota', 'verifica', '--lot', 'x', '--versio', VERSIO],
    ['--ota', 'instal·la', '--lot', 'x'],
    ['--ota', 'instal·la', '--lot', 'x', '--confirma=ota:prod:1.2.30+33001@abcdefabcdef', '--desplega'],
    ['--ota=prepara', '--notes', 'mescla'],
    ['--seq', String(SEQ)],
    ['--versio', VERSIO, '--build', '33', '--lot', 'x'],
    ['--notes', 'x', '--caduca', CADUCA]
  ]) {
    const r = await publica(m, args);
    assert.equal(r.codi, EIXIDA.US, args.join(' '));
  }
  capLot(m);
  assert.equal(fs.existsSync(m.builds), false);
});

test('r31 OTA · prepara refusa l\'arbre brut, un segell d\'un altre commit, la política inert i les opcions incoherents, sense escriure res', async (t) => {
  const brut = mostra(t);
  brut.escriu('brossa.txt', 'sense cometre\n');
  assert.equal((await publica(brut, argsPrepara())).codi, EIXIDA.ARBRE);
  capLot(brut);

  const segellAltre = mostra(t);
  segellAltre.escriu('dist-natiu/segell.json', JSON.stringify({ commit: 'a'.repeat(40), arbreNet: true, data: '2026-12-01T09:00:00.000Z' }));
  assert.equal((await publica(segellAltre, argsPrepara())).codi, EIXIDA.ARBRE);
  capLot(segellAltre);

  const inert = mostra(t, { politica: { empremta: null, confianca: null } });
  const r = await publica(inert, argsPrepara());
  assert.equal(r.codi, EIXIDA.ARBRE);
  assert.match(r.errors, /inert/);
  capLot(inert);

  const m = mostra(t);
  for (const [args, codi, patro] of [
    [argsPrepara({ seq: SEQ + 1 }), EIXIDA.ARBRE, /SEQ_DEL_CODI/],
    [argsPrepara({ max: 34 }), EIXIDA.ARBRE, /VERSIO_CLIENT_NATIU/],
    [argsPrepara({ min: 34, max: 33 }), EIXIDA.US, /min-build/],
    [argsPrepara({ caduca: '2027-01-01T00:00:00.000Z' }), EIXIDA.US, /90 dies/],
    [argsPrepara({ caduca: '2027-06-01' }), EIXIDA.US, /ISO canònica/],
    [argsPrepara({ canal: 'produccio' }), EIXIDA.US, /canal/],
    [argsPrepara().map((a) => (a === VERSIO ? '1.02.30' : a)), EIXIDA.US, /zeros/],
    [argsPrepara({ extra: [] }).map((a) => (a === VERSIO ? '1.2.31' : a)), EIXIDA.ARBRE, /package\.json/]
  ]) {
    const res = await publica(m, args);
    assert.equal(res.codi, codi, args.join(' '));
    assert.match(res.errors, patro);
  }
  capLot(m);
});

test('r31 OTA · prepara refusa la clau del binari absent, de 3072 bits o amb una empremta que no és la de la política', async (t) => {
  const sense = mostra(t, { publicKey: null });
  assert.equal((await publica(sense, argsPrepara())).codi, EIXIDA.FALTA);
  capLot(sense);
  const gran = mostra(t, { publicKey: RSA_3072_PEM });
  const r = await publica(gran, argsPrepara());
  assert.equal(r.codi, EIXIDA.VERIFICACIO);
  assert.match(r.errors, /no-2048/);
  capLot(gran);
  const aliena = mostra(t, { politica: { empremta: sha256(derDe(altraRsa.publicKey.export({ type: 'spki', format: 'pem' }))) } });
  assert.equal((await publica(aliena, argsPrepara())).codi, EIXIDA.VERIFICACIO);
  capLot(aliena);
});

test('r31 OTA · una clau privada dins de dist-natiu (RSA PKCS#1 o OPENSSH) no s\'empaqueta, i el diagnòstic no la porta', async (t) => {
  const pkcs1 = altraRsa.privateKey.export({ type: 'pkcs1', format: 'pem' });
  const openssh = `-----BEGIN OPENSSH PRIVATE KEY-----\n${Buffer.concat([Buffer.from('openssh-key-v1\0'), Buffer.alloc(200, 9)]).toString('base64').match(/.{1,70}/g).join('\n')}\n-----END OPENSSH PRIVATE KEY-----\n`;
  for (const clau of [pkcs1, openssh]) {
    const m = mostra(t, { distNatiu: { 'assets/oblit.js': `const k=${JSON.stringify(clau)};\n` } });
    const r = await publica(m, argsPrepara());
    assert.equal(r.codi, EIXIDA.ARBRE);
    assert.match(r.errors, /assets\/oblit\.js/);
    assert.ok(!r.errors.includes(clau.split('\n')[1].slice(0, 30)) && !r.eixida.includes(clau.split('\n')[1].slice(0, 30)), 'cap tros de la clau al diagnòstic');
    capLot(m);
  }
});

test('r31 OTA · la sortida mai dins d\'un arbre git ni sobre un lot que ja hi és', async (t) => {
  const m = mostra(t);
  const dins = path.join(m.arrel, 'lots', 'ota');
  const r = await publica(m, argsPrepara({ extra: ['--sortida', dins] }));
  assert.equal(r.codi, EIXIDA.US);
  assert.match(r.errors, /arbre git/);
  assert.equal(fs.existsSync(path.join(m.arrel, 'lots')), false);
  const existent = path.join(m.tmp, 'ja-hi-es');
  fs.mkdirSync(existent);
  assert.equal((await publica(m, argsPrepara({ extra: ['--sortida', existent] }))).codi, EIXIDA.ARBRE);
  assert.deepEqual(fs.readdirSync(existent), []);
});

test('r31 OTA · prepara és determinista: dos lots del mateix commit porten el mateix bundle.zip, amb la identitat a l\'arrel i sense cap signatura', async (t) => {
  const m = mostra(t);
  const a = path.join(m.tmp, 'lot-a');
  const b = path.join(m.tmp, 'lot-b');
  const ra = await publica(m, argsPrepara({ extra: ['--sortida', a] }));
  assert.equal(ra.codi, EIXIDA.BE, ra.errors);
  assert.equal((await publica(m, argsPrepara({ extra: ['--sortida', b] }), { ara: T0 + 3_600_000 })).codi, EIXIDA.BE);
  const zipA = fs.readFileSync(path.join(a, 'bundle.zip'));
  assert.deepEqual(zipA, fs.readFileSync(path.join(b, 'bundle.zip')));
  assert.equal(fs.readFileSync(path.join(a, 'SHA512SUMS'), 'utf8'), `${crypto.createHash('sha512').update(zipA).digest('hex')}  bundle.zip\n`);
  assert.equal(fs.readFileSync(path.join(a, 'SHA256SUMS'), 'utf8'), `${sha256(zipA)}  bundle.zip\n`);
  const esborrany = JSON.parse(fs.readFileSync(path.join(a, 'manifest.esborrany.json'), 'utf8'));
  for (const camp of ['signature', 'native_sig_rsa_sha256', 'alg', 'key_id']) assert.equal(Object.hasOwn(esborrany, camp), false, camp);
  assert.equal(esborrany.build_seq, SEQ);
  assert.equal(esborrany.bundle_url, `https://socdepoble.org/ota/v2/g1/prod/${SEQ}/bundle.zip`);
  assert.equal(esborrany.native_key_spki_sha256, EMPREMTA);
  const disposicio = verifyNativeZipLayout({ archiveBytes: zipA, manifest: esborrany, limits: { maxArchiveBytes: 134_217_728, ...ota.SOSTRES_ZIP } });
  assert.deepEqual({ ...disposicio.identity }, { app_id: 'org.socdepoble.app', build_seq: SEQ, bundle_id: `sdp-${VERSIO}-${SEQ}`, not_after: CADUCA, schema: 'sdp.ota-bundle-identity.v1' });
  assert.ok(disposicio.files.some((f) => f.path === 'sdp-ota-identity.json') && disposicio.files.some((f) => f.path === 'img/logo.png' && f.method === 0));
  const rebut = JSON.parse(fs.readFileSync(path.join(a, 'rebut-prepara.json'), 'utf8'));
  assert.equal(rebut.bundle_sha512, crypto.createHash('sha512').update(zipA).digest('hex'));
  assert.equal(rebut.commit, m.git('rev-parse', 'HEAD'));
  assert.equal(fs.readFileSync(path.join(a, 'clau-publica-rsa.pem'), 'utf8'), RSA_PEM);
  assert.ok(!fs.readdirSync(a).some((nom) => /privad|\.key$/i.test(nom)));
  assert.match(ra.eixida, /cerimonia-claus\.mjs signa-zip/);
});

test('r31 OTA · prepara → cerimònia → verifica → instal·la: dist/ota segons la política, registre, rebuts i l\'ordre web sense «npm run build»', async (t) => {
  const m = mostra(t);
  assert.equal((await publica(m, argsPrepara())).codi, EIXIDA.BE);
  const lot = lotPerDefecte(m);
  const custodia = await signa(lot);
  const v = await publica(m, ['--ota', 'verifica', '--lot', lot], { ara: T0 + 120_000 });
  assert.equal(v.codi, EIXIDA.BE, v.errors);
  assert.ok(v.eixida.includes(confirma(custodia).slice(2)));
  const rebutsVerifica = fs.readdirSync(lot).filter((nom) => nom.startsWith('rebut-verifica-'));
  assert.equal(rebutsVerifica.length, 1);
  const rebut = JSON.parse(fs.readFileSync(path.join(lot, rebutsVerifica[0]), 'utf8'));
  assert.equal(rebut.bundle_sha512, custodia.sha512);
  assert.deepEqual(rebut.perfils.map((p) => p.alg), ['ecdsa-p256-sha256', 'ed25519']);

  const dist = path.join(m.arrel, 'dist', 'ota');
  const mala = await publica(m, ['--ota', 'instal·la', '--lot', lot, `--confirma=ota:prod:${VERSIO}+${SEQ}@000000000000`], { ara: T0 + 180_000 });
  assert.equal(mala.codi, EIXIDA.CONFIRMACIO);
  assert.equal(fs.existsSync(dist), false, 'una confirmació que no casa no escriu res');
  assert.equal(fs.existsSync(path.join(m.builds, 'registre.jsonl')), false);

  const r = await publica(m, ['--ota', 'instal·la', '--lot', lot, confirma(custodia)], { ara: T0 + 180_000 });
  assert.equal(r.codi, EIXIDA.BE, r.errors);
  const canal = path.join(dist, 'v2', 'g1', 'prod');
  assert.deepEqual(fs.readdirSync(canal).sort(), [String(SEQ), 'manifest.ed25519.json', 'manifest.p256.json']);
  assert.deepEqual(fs.readFileSync(path.join(canal, String(SEQ), 'bundle.zip')), custodia.zip);
  assert.equal(fs.readFileSync(path.join(canal, String(SEQ), 'SHA512SUMS'), 'utf8'), `${custodia.sha512}  bundle.zip\n`);
  assert.equal(fs.readFileSync(path.join(canal, 'manifest.p256.json'), 'utf8'), fs.readFileSync(path.join(lot, 'manifest.p256.json'), 'utf8'));
  const registre = fs.readFileSync(path.join(m.builds, 'registre.jsonl'), 'utf8').trim().split('\n').map((l) => JSON.parse(l));
  assert.equal(registre.length, 1);
  assert.equal(registre[0].seq, SEQ);
  assert.equal(registre[0].bundle_sha512, custodia.sha512);
  assert.equal((fs.statSync(path.join(m.builds, 'registre.jsonl')).mode & 0o777), 0o600);
  const rebutInstalla = JSON.parse(fs.readFileSync(path.join(lot, 'rebut-installa.json'), 'utf8'));
  assert.equal(rebutInstalla.schema, 'sdp.ota-rebut-installa.v1');
  assert.equal(rebutInstalla.bundle_sha512, custodia.sha512);
  assert.equal(rebutInstalla.desplegat, false);
  assert.ok(r.eixida.includes(ota.ORDRE_WEB_OTA));
  assert.ok(!r.eixida.includes('npm run build &&'), 'l\'ordre web no torna a buidar dist/');
  assert.equal(ORDRE_WEB, `npm run build && ${ota.ORDRE_WEB_OTA}`, 'la recepta OTA és la web sense el build');
  assert.ok(ota.ORDRE_WEB_OTA.includes(ARXIU_RETENCIO_PROPOSAT));

  /* Una segona instal·lació del mateix lot: ja és al registre (i dist/ota ja hi és). */
  assert.equal((await publica(m, ['--ota', 'instal·la', '--lot', lot, confirma(custodia)], { ara: T0 + 240_000 })).codi, EIXIDA.VERIFICACIO);
});

test('r31 OTA · instal·la refusa un registre dins d\'un arbre git i un dist/ota que git no ignora, sense escriure res', async (t) => {
  const m = mostra(t, { gitignore: '/dist-natiu/\n/dist/*\n!/dist/ota/\n' });
  assert.equal((await publica(m, argsPrepara())).codi, EIXIDA.BE);
  const lot = lotPerDefecte(m);
  const custodia = await signa(lot);
  const dins = await main(['--ota', 'instal·la', '--lot', lot, confirma(custodia)], { ota: { arrel: m.arrel, carpetaOta: path.join(m.arrel, 'registre'), ara: () => T0 + 180_000, eixida: pica(), errors: pica() } });
  assert.equal(dins, EIXIDA.US);
  assert.equal(fs.existsSync(path.join(m.arrel, 'registre')), false);
  const r = await publica(m, ['--ota', 'instal·la', '--lot', lot, confirma(custodia)], { ara: T0 + 180_000 });
  assert.equal(r.codi, EIXIDA.ARBRE);
  assert.match(r.errors, /git no ignora/);
  assert.equal(fs.existsSync(path.join(m.arrel, 'dist', 'ota')), false);
  assert.equal(fs.existsSync(path.join(m.builds, 'registre.jsonl')), false);
});

test('r31 OTA · verifica refusa el zip alterat (SHA-256 i SHA-512), una signatura RSA d\'un altre zip, una empremta aliena, perfils diferents i una caducitat a prop', async (t) => {
  const m = mostra(t);
  const prepara = async (nom) => {
    const lot = path.join(m.tmp, nom);
    assert.equal((await publica(m, argsPrepara({ extra: ['--sortida', lot] }))).codi, EIXIDA.BE);
    return lot;
  };
  const verifica = (lot, ara = T0 + 120_000) => publica(m, ['--ota', 'verifica', '--lot', lot], { ara });

  const bo = await prepara('bo');
  await signa(bo);
  assert.equal((await verifica(bo)).codi, EIXIDA.BE);
  const caducitat = await verifica(bo, Date.parse(CADUCA) - 89 * DIA);
  assert.equal(caducitat.codi, EIXIDA.VERIFICACIO);
  assert.match(caducitat.errors, /90 dies/);

  const alterat = await prepara('alterat');
  await signa(alterat);
  const zip = fs.readFileSync(path.join(alterat, 'bundle.zip'));
  zip[zip.length - 30] ^= 1;
  fs.writeFileSync(path.join(alterat, 'bundle.zip'), zip);
  const ra = await verifica(alterat);
  assert.equal(ra.codi, EIXIDA.VERIFICACIO);
  assert.match(ra.errors, /SHA-256/);
  assert.match(ra.errors, /SHA-512/);

  const sums512 = await prepara('sums512');
  await signa(sums512);
  fs.writeFileSync(path.join(sums512, 'SHA512SUMS'), `${'0'.repeat(128)}  bundle.zip\n`);
  const r512 = await verifica(sums512);
  assert.equal(r512.codi, EIXIDA.VERIFICACIO);
  assert.match(r512.errors, /SHA-512/);
  assert.doesNotMatch(r512.errors, /SHA-256 de bundle/);

  const altreZip = await prepara('altre-zip');
  await signa(altreZip, { zipSignat: Buffer.from('un altre zip') });
  assert.match((await verifica(altreZip)).errors, /signatura RSA nativa/);

  const altraClau = await prepara('altra-clau');
  await signa(altraClau, { clauRsa: altraRsa.privateKey });
  assert.equal((await verifica(altraClau)).codi, EIXIDA.VERIFICACIO);

  const empremtaAliena = await prepara('empremta-aliena');
  await signa(empremtaAliena, { esborrany: { native_key_spki_sha256: 'b'.repeat(64) } });
  assert.match((await verifica(empremtaAliena)).errors, /native_key_spki_sha256/);

  const perfils = await prepara('perfils');
  await signa(perfils, { perfil: { ed25519: { bundle_id: 'sdp-un-altre' } } });
  assert.match((await verifica(perfils)).errors, /bundle_id/);
});

test('r31 OTA · verifica refusa una seqüència que no passa de l\'última instal·lada del canal; instal·la conserva N-1 des del lot durable', async (t) => {
  const m = mostra(t);
  assert.equal((await publica(m, argsPrepara())).codi, EIXIDA.BE);
  const lot1 = lotPerDefecte(m);
  const c1 = await signa(lot1);
  assert.equal((await publica(m, ['--ota', 'instal·la', '--lot', lot1, confirma(c1)], { ara: T0 + 180_000 })).codi, EIXIDA.BE);

  /* La OTA següent: ORDINAL_OTA 2 al codi, un commit, «npm run build» i build:natiu (dist/ i dist-natiu/ nous). */
  m.escriu('src/natiu/otaPolitica.js', politicaDeMostra({ ordinal: 2 }));
  m.git('commit', '-q', '--no-verify', '-am', 'ordinal 2');
  m.compila();
  assert.equal((await publica(m, argsPrepara({ seq: SEQ }))).codi, EIXIDA.ARBRE, 'la seqüència vella ja no és la del codi');
  assert.equal((await publica(m, argsPrepara({ seq: SEQ + 1 }), { ara: T0 + DIA })).codi, EIXIDA.BE);
  const lot2 = lotPerDefecte(m, SEQ + 1);
  const c2 = await signa(lot2, { ara: T0 + DIA + 60_000 });
  assert.equal((await publica(m, ['--ota', 'instal·la', '--lot', lot2, confirma(c2, SEQ + 1)], { ara: T0 + DIA + 120_000 })).codi, EIXIDA.BE);
  const canal = path.join(m.arrel, 'dist', 'ota', 'v2', 'g1', 'prod');
  assert.deepEqual(fs.readFileSync(path.join(canal, String(SEQ), 'bundle.zip')), c1.zip, 'N-1 és byte a byte la del registre');
  assert.deepEqual(fs.readFileSync(path.join(canal, String(SEQ + 1), 'bundle.zip')), c2.zip);
  assert.equal(fs.readFileSync(path.join(m.builds, 'registre.jsonl'), 'utf8').trim().split('\n').length, 2);

  /* Un registre amb una seqüència més alta (una altra màquina, a mà): el lot 2 ja no és publicable. */
  fs.appendFileSync(path.join(m.builds, 'registre.jsonl'), `${JSON.stringify({ schema: 'sdp.ota-registre.v1', canal: 'prod', versio: VERSIO, seq: SEQ + 5, bundle_id: 'x', bundle_sha256: c2.sha256, bundle_sha512: c2.sha512, size_bytes: c2.zip.length, commit: 'c', lot: lot2, data: 'd' })}\n`);
  const r = await publica(m, ['--ota', 'verifica', '--lot', lot2], { ara: T0 + DIA + 180_000 });
  assert.equal(r.codi, EIXIDA.VERIFICACIO);
  assert.match(r.errors, /última OTA instal·lada/);
});

/* Onada v1.2.30 (C1-PUB-04) · Un desplegament web posterior no retira mai N i N-1: restaura els torna des dels lots
   durables (sense tocar el registre) i comprova, la porta de predeploy, ho exigix. C1-PUB-02: la porta d'egress admet
   eixos zips custodiats. */
const fitxersArbre = (dir) => fs.readdirSync(dir, { recursive: true }).filter((rel) => fs.statSync(path.join(dir, rel)).isFile()).sort()
  .map((rel) => [rel, sha256(fs.readFileSync(path.join(dir, rel)))]);
async function instalAmbOta(m, seq, { ara = T0, ordinal = 1 } = {}) {
  if (ordinal !== 1) {
    m.escriu('src/natiu/otaPolitica.js', politicaDeMostra({ ordinal }));
    m.git('commit', '-q', '--no-verify', '-am', `ordinal ${ordinal}`);
    m.compila();
  }
  assert.equal((await publica(m, argsPrepara({ seq }), { ara })).codi, EIXIDA.BE);
  const lot = lotPerDefecte(m, seq);
  const c = await signa(lot, { ara: ara + 60_000 });
  const r = await publica(m, ['--ota', 'instal·la', '--lot', lot, confirma(c, seq)], { ara: ara + 120_000 });
  assert.equal(r.codi, EIXIDA.BE, r.errors);
  return { lot, c };
}
test('C1-PUB-04 · un build web nou retira dist/ota; comprova ho para, restaura torna N des del lot sense tocar el registre, i l\'egress l\'admet', async (t) => {
  const m = mostra(t);
  /* Gauntlet v1.2.30 OTA-EGR-01 · Amb la política completa, «cap OTA» és un registre buit, no un registre absent. */
  fs.mkdirSync(m.builds, { recursive: true });
  fs.writeFileSync(path.join(m.builds, 'registre.jsonl'), '');
  const buit = await publica(m, ['--ota', 'comprova']);
  assert.equal(buit.codi, EIXIDA.BE, 'registre buit, res a exigir');
  assert.equal((await publica(m, ['--ota', 'restaura'])).codi, EIXIDA.BE);
  assert.equal(fs.existsSync(path.join(m.arrel, 'dist', 'ota')), false, 'registre buit, restaura no escriu res');

  const { lot, c } = await instalAmbOta(m, SEQ);
  const canal = path.join(m.arrel, 'dist', 'ota', 'v2', 'g1', 'prod');
  const installat = fitxersArbre(canal);
  assert.equal((await publica(m, ['--ota', 'comprova'], { ara: T0 + 200_000 })).codi, EIXIDA.BE);

  /* L'endemà, un desplegament web rutinari: «npm run build» buida dist/. */
  m.compila();
  assert.equal(fs.existsSync(canal), false);
  const registre = fs.readFileSync(path.join(m.builds, 'registre.jsonl'));
  const parat = await publica(m, ['--ota', 'comprova'], { ara: T0 + DIA });
  assert.equal(parat.codi, EIXIDA.VERIFICACIO);
  assert.match(parat.errors, /--ota restaura/);
  const r = await publica(m, ['--ota', 'restaura'], { ara: T0 + DIA });
  assert.equal(r.codi, EIXIDA.BE, r.errors);
  assert.match(r.eixida, /prod: restaurada 33001/);
  assert.deepEqual(fitxersArbre(canal), installat, 'byte a byte el que va instal·lar instal·la');
  assert.deepEqual(fs.readFileSync(path.join(m.builds, 'registre.jsonl')), registre, 'el registre no canvia');
  const otra = await publica(m, ['--ota', 'restaura'], { ara: T0 + DIA });
  assert.equal(otra.codi, EIXIDA.BE, 'idempotent'); assert.match(otra.eixida, /prod: ja hi era/);
  assert.equal((await publica(m, ['--ota', 'comprova'], { ara: T0 + DIA })).codi, EIXIDA.BE);

  /* C1-PUB-02 · La porta d'egress, sobre este mateix dist/, admet el zip custodiat. */
  fs.mkdirSync(path.join(m.arrel, 'public'), { recursive: true });
  fs.writeFileSync(path.join(m.arrel, 'firebase.json'), JSON.stringify({ hosting: { public: 'dist', headers: [{ source: '/assets/**', headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }] }] } }));
  const egress = inspeccionaEgress(m.arrel, { requireBuild: true });
  assert.deepEqual(egress.incidencies, []);

  /* Un zip retocat a dist/ota: comprova ho para i restaura no el sobreescriu. */
  const zip = path.join(canal, String(SEQ), 'bundle.zip');
  const bytes = fs.readFileSync(zip); bytes[bytes.length - 1] ^= 1; fs.writeFileSync(zip, bytes);
  assert.equal((await publica(m, ['--ota', 'comprova'], { ara: T0 + DIA })).codi, EIXIDA.VERIFICACIO);
  assert.equal((await publica(m, ['--ota', 'restaura'], { ara: T0 + DIA })).codi, EIXIDA.ARBRE);
  assert.equal(inspeccionaEgress(m.arrel, { requireBuild: true }).valid, false, 'la custòdia del SHA512SUMS ja no casa');

  /* Un lot durable alterat no es restaura mai. */
  m.compila();
  const zipLot = path.join(lot, 'bundle.zip'); const deLot = fs.readFileSync(zipLot); deLot[10] ^= 1; fs.writeFileSync(zipLot, deLot);
  const alterat = await publica(m, ['--ota', 'restaura'], { ara: T0 + DIA });
  /* Gauntlet v1.2.30 OTA-EGR-03 · El missatge exacte de custodiaDelLot: «/custòdia/» casava també el del registre. */
  assert.equal(alterat.codi, EIXIDA.VERIFICACIO); assert.match(alterat.errors, /la cadena de custòdia del lot està trencada/);
  fs.writeFileSync(zipLot, c.zip);
  assert.equal(fs.existsSync(canal), false, 'res escrit');
});

test('C1-PUB-04 · restaura porta N i N-1, i no restaura una OTA caducada (cal una de nova)', async (t) => {
  const m = mostra(t);
  const u = await instalAmbOta(m, SEQ);
  const d = await instalAmbOta(m, SEQ + 1, { ara: T0 + DIA, ordinal: 2 });
  m.compila();
  const r = await publica(m, ['--ota', 'restaura'], { ara: T0 + 2 * DIA });
  assert.equal(r.codi, EIXIDA.BE, r.errors);
  const canal = path.join(m.arrel, 'dist', 'ota', 'v2', 'g1', 'prod');
  assert.deepEqual(fs.readdirSync(canal).sort(), [String(SEQ), String(SEQ + 1), 'manifest.ed25519.json', 'manifest.p256.json']);
  assert.deepEqual(fs.readFileSync(path.join(canal, String(SEQ), 'bundle.zip')), u.c.zip);
  assert.deepEqual(fs.readFileSync(path.join(canal, String(SEQ + 1), 'bundle.zip')), d.c.zip);
  assert.equal(fs.readFileSync(path.join(canal, 'manifest.p256.json'), 'utf8'), fs.readFileSync(path.join(d.lot, 'manifest.p256.json'), 'utf8'), 'els manifests són els de N');
  m.compila();
  /* Gauntlet v1.2.30 OTA-EGR-02 · Caducada, el canal es retira amb un avís: no es restaura i no bloqueja el desplegament. */
  const caducada = await publica(m, ['--ota', 'restaura'], { ara: Date.parse(CADUCA) + DIA });
  assert.equal(caducada.codi, EIXIDA.BE, caducada.errors); assert.match(caducada.eixida, /prod: canal retirat.*cal una OTA nova/);
  assert.equal(fs.existsSync(canal), false);
});

test('r31 OTA · cap xarxa: el graf del publicador no importa http, https, net, tls ni dgram, ningú no ha cridat fetch i l\'únic procés fill ha sigut git', () => {
  const vist = new Set();
  const externs = new Set();
  const pendents = [path.join(AW, 'scripts', 'botigues', 'ota-publica.mjs')];
  while (pendents.length) {
    const fitxer = pendents.pop();
    if (vist.has(fitxer)) continue;
    vist.add(fitxer);
    const codi = fs.readFileSync(fitxer, 'utf8');
    for (const m of codi.matchAll(/\b(?:import|export)\s[^'";]*?from\s*['"]([^'"]+)['"]|\bimport\s*\(\s*['"]([^'"]+)['"]\s*\)|^\s*import\s*['"]([^'"]+)['"]/gm)) {
      const especificador = m[1] ?? m[2] ?? m[3];
      if (especificador.startsWith('.')) pendents.push(path.resolve(path.dirname(fitxer), especificador));
      else externs.add(especificador);
    }
    const senseComentaris = codi.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:\\])\/\/.*$/gm, '$1');
    assert.doesNotMatch(senseComentaris, /\bfetch\s*\(|XMLHttpRequest|WebSocket|EventSource|sendBeacon/, path.relative(AW, fitxer));
  }
  assert.ok(vist.size > 5);
  for (const extern of externs) {
    assert.match(extern, /^node:/, `${extern}: cap paquet npm al publicador`);
    assert.doesNotMatch(extern, /^node:(?:http|https|http2|net|tls|dgram|dns|inspector)$/, extern);
  }
  assert.deepEqual(cridesXarxa, [], 'ningú no ha cridat fetch');
  assert.ok(ordresFilles.length > 0);
  assert.deepEqual([...new Set(ordresFilles)], ['git']);
});

/* Prova pesada opcional: SDP_OTA_FIXTURE_REAL=<carpeta dist-natiu> mesura el zip OTA d'un dist-natiu real (en memòria). */
test('r31 OTA · (opcional) el zip d\'un dist-natiu real cap dins dels sostres i no porta cap secret', { skip: !process.env.SDP_OTA_FIXTURE_REAL }, async () => {
  const carpeta = path.resolve(process.env.SDP_OTA_FIXTURE_REAL);
  const limits = Object.freeze({ maxArchiveBytes: 134_217_728, ...ota.SOSTRES_ZIP });
  const fitxers = ota.recullDistNatiu(carpeta, limits);
  assert.deepEqual(await ota.secretsDelPaquet(fitxers), []);
  const esborrany = { app_id: 'org.socdepoble.app', build_seq: SEQ, bundle_id: `sdp-${VERSIO}-${SEQ}`, not_after: CADUCA, native_profile: 'capawesome.8.10.0.scheduled.v1', schema: 'sdp.ota-manifest.v2' };
  const { zip, disposicio } = ota.empaquetaOta({ fitxers, esborrany, limits });
  assert.ok(zip.length <= limits.maxArchiveBytes);
  process.stdout.write(`# dist-natiu real: ${fitxers.length} fitxers, ${disposicio.uncompressed_bytes} octets; bundle.zip ${zip.length} octets (sha256 ${sha256(zip).slice(0, 12)}…)\n`);
});

/* Gauntlet c1 (C1-PUB-05 i C1-PUB-08) · El registre OTA és el del checkout principal també des d'un worktree, i les
   ordres que el Mestre copia porten els camins amb espais entre cometes. Només git com a procés fill. */
test('r31 OTA · el registre ve del checkout principal (també des d\'un worktree) i els camins de les ordres van entre cometes', () => {
  const pare = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'sdp ota registre ')));
  try {
    const principal = path.join(pare, 'socdepoble.org');
    fs.mkdirSync(principal);
    const g = (...a) => child.execFileSync('git', a, { cwd: principal, stdio: ['ignore', 'pipe', 'ignore'], env: { ...Object.fromEntries(Object.entries(process.env).filter(([nom]) => !nom.startsWith('GIT_'))), GIT_AUTHOR_NAME: 'p', GIT_AUTHOR_EMAIL: 'p@example.invalid', GIT_COMMITTER_NAME: 'p', GIT_COMMITTER_EMAIL: 'p@example.invalid' } });
    g('init', '-q'); fs.writeFileSync(path.join(principal, 'a.txt'), 'a\n'); g('add', 'a.txt'); g('commit', '-q', '--no-verify', '-m', 'a');
    const arbreTreball = path.join(pare, 'sandboxes', 'wt');
    g('worktree', 'add', '-q', arbreTreball);
    const esperat = path.join(pare, '_builds_de_poble', 'ota');
    assert.equal(path.resolve(ota.carpetaOtaDelCheckout(principal)), esperat);
    assert.equal(path.resolve(ota.carpetaOtaDelCheckout(arbreTreball)), esperat);
    assert.equal(ota.cometesShell('/x/lot-1'), '/x/lot-1');
    assert.equal(ota.cometesShell('/Som de Poble/lot'), "'/Som de Poble/lot'");
    assert.equal(ota.cometesShell("/a'b c"), "'/a'\\''b c'");
  } finally {
    fs.rmSync(pare, { recursive: true, force: true });
  }
});


/* KIT_S9 packaging: inventari complet de dist/ota i absència d'efectes fora del destí. */
function s9Zip(m, relative, bytes) {
 const file=path.join(m.arrel,'dist','ota',relative,'bundle.zip');fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file,bytes);
 fs.writeFileSync(path.join(path.dirname(file),'SHA512SUMS'),`${crypto.createHash('sha512').update(bytes).digest('hex')}  bundle.zip\n`);
}
test('S9 · registre buit no autoritza paquets OTA orfes encara que el SHA512SUMS case', async t=>{
 const m=mostra(t);s9Zip(m,`v2/g1/prod/${SEQ}`,Buffer.alloc(64,7));
 fs.mkdirSync(path.join(m.arrel,'public'),{recursive:true});fs.writeFileSync(path.join(m.arrel,'firebase.json'),JSON.stringify({hosting:{public:'dist',headers:[{source:'/assets/**',headers:[{key:'Cache-Control',value:'public, max-age=31536000, immutable'}]}]}}));
 const r=await publica(m,['--ota','comprova']);const e=inspeccionaEgress(m.arrel,{requireBuild:true});t.diagnostic(JSON.stringify({comprova:r.codi,egress:e.valid}));
 assert.equal(r.codi,EIXIDA.VERIFICACIO,'Cap registre no significa permís per publicar OTA orfes.');
});
test('S9 · N conegut no autoritza paquets d’una generació aliena',async t=>{
 const m=mostra(t);const {c}=await instalAmbOta(m,SEQ);s9Zip(m,`v2/g2/prod/${SEQ+1}`,c.zip);
 const r=await publica(m,['--ota','comprova'],{ara:T0+DIA});assert.equal(r.codi,EIXIDA.VERIFICACIO,'La porta ha de mirar tot dist/ota, incloent generacions sense registre.');
});
test('S9 · restaura refusa ancestre symlink abans de crear cap carpeta externa',async t=>{
 const m=mostra(t);await instalAmbOta(m,SEQ);m.compila();const external=path.join(m.tmp,'external');fs.mkdirSync(external);fs.symlinkSync(external,path.join(m.arrel,'dist','ota'),'dir');
 const r=await publica(m,['--ota','restaura'],{ara:T0+DIA});assert.equal(r.codi,EIXIDA.ARBRE);assert.deepEqual(fs.readdirSync(external),[],'No s’ha de crear ni v2 fora de dist.');
});
test('S9 · comprova no valida un arbre extern amb symlink encara que els bytes siguen correctes',async t=>{
 const m=mostra(t);await instalAmbOta(m,SEQ);const external=path.join(m.tmp,'external');fs.renameSync(path.join(m.arrel,'dist','ota'),external);fs.symlinkSync(external,path.join(m.arrel,'dist','ota'),'dir');
 const r=await publica(m,['--ota','comprova'],{ara:T0+DIA});assert.notEqual(r.codi,EIXIDA.BE);
});

test('S9 · restauració multicanal de N/N-1 i recuperació després d’un build net',async t=>{
 const m=mostra(t);const zips=new Map();
 for(const ordinal of [1,2]){
  if(ordinal===2){m.escriu('src/natiu/otaPolitica.js',politicaDeMostra({ordinal}));m.git('commit','-q','--no-verify','-am','ordinal two for both channels');m.compila();}
  for(const canal of ['alpha','prod']){
   const seq=33000+ordinal;const prepared=await publica(m,argsPrepara({seq,canal}),{ara:T0+(ordinal-1)*DIA});assert.equal(prepared.codi,EIXIDA.BE,prepared.errors);
   const lot=path.join(m.builds,canal,`${VERSIO}-${seq}`);const c=await signa(lot,{ara:T0+(ordinal-1)*DIA+60000});zips.set(`${canal}/${seq}`,c.zip);
   const result=await publica(m,['--ota','instal·la','--lot',lot,`--confirma=${ota.confirmacioOta({canal,versio:VERSIO,seq,bundle_sha256:c.sha256})}`],{ara:T0+(ordinal-1)*DIA+120000});assert.equal(result.codi,EIXIDA.BE,result.errors);
  }
 }
 const registry=fs.readFileSync(path.join(m.builds,'registre.jsonl'));m.compila();
 const restored=await publica(m,['--ota','restaura'],{ara:T0+2*DIA});assert.equal(restored.codi,EIXIDA.BE,restored.errors);
 for(const canal of ['alpha','prod'])for(const seq of [33001,33002])assert.deepEqual(fs.readFileSync(path.join(m.arrel,'dist','ota','v2','g1',canal,String(seq),'bundle.zip')),zips.get(`${canal}/${seq}`));
 assert.equal(fitxersArbre(path.join(m.arrel,'dist','ota')).length,12);assert.deepEqual(fs.readFileSync(path.join(m.builds,'registre.jsonl')),registry);
 assert.equal((await publica(m,['--ota','comprova'],{ara:T0+2*DIA})).codi,EIXIDA.BE);
 // Una còpia parcial no s'anuncia com a bona ni se sobreescriu; el build net és la recuperació documentada.
 const one=path.join(m.arrel,'dist','ota','v2','g1','alpha','33002','bundle.zip');fs.unlinkSync(one);assert.equal((await publica(m,['--ota','comprova'],{ara:T0+2*DIA})).codi,EIXIDA.VERIFICACIO);
 assert.equal((await publica(m,['--ota','restaura'],{ara:T0+2*DIA})).codi,EIXIDA.ARBRE);m.compila();assert.equal((await publica(m,['--ota','restaura'],{ara:T0+2*DIA})).codi,EIXIDA.BE);
});

test('S9 · inventari refusa orfe gran i mida divergent abans d’obrir-ne els bytes',async t=>{
 const m=mostra(t);m.escriu('dist/ota/orfe.bin','');const orphan=path.join(m.arrel,'dist','ota','orfe.bin');fs.truncateSync(orphan,512*1024*1024);
 const original=fs.openSync;let opens=0;let watched=orphan;fs.openSync=function(p,...args){if(typeof p==='string'&&path.resolve(p)===watched)opens++;return original.call(this,p,...args);};
 try{
  assert.equal((await publica(m,['--ota','comprova'])).codi,EIXIDA.VERIFICACIO);assert.equal(opens,0);
  m.compila();await instalAmbOta(m,SEQ);watched=path.join(m.arrel,'dist','ota','v2','g1','prod',String(SEQ),'bundle.zip');fs.truncateSync(watched,32*1024*1024);opens=0;
  assert.equal((await publica(m,['--ota','comprova'],{ara:T0+DIA})).codi,EIXIDA.VERIFICACIO);assert.equal(opens,0,'La mida no coincideix amb el registre: cap lectura del payload.');
 }finally{fs.openSync=original;}
});

/* Gauntlet v1.2.30 OTA-EGR-01 · La recepta de desplegament exporta el commit (git archive, git init, alternates cap als
   objectes del checkout principal i update-ref): restaura i comprova lligen el registre del checkout principal, no un de
   veí que no existix. (esmena) prepara, verifica i instal·la, que escriuen als lots i al registre, no seguixen mai les
   alternates: des d'una exportació (o d'una còpia d'agent feta amb la mateixa recepta) aturen sense escriure res. */
test('Gauntlet v1.2.30 OTA-EGR-01 · des d\'una exportació neta amb alternates, restaura i comprova lligen el registre del checkout principal; prepara, verifica i instal·la aturen sense escriure-hi', async () => {
  const pare = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'sdp ota exportacio ')));
  try {
    const env = { ...Object.fromEntries(Object.entries(process.env).filter(([nom]) => !nom.startsWith('GIT_'))), GIT_AUTHOR_NAME: 'p', GIT_AUTHOR_EMAIL: 'p@example.invalid', GIT_COMMITTER_NAME: 'p', GIT_COMMITTER_EMAIL: 'p@example.invalid' };
    const g = (cwd, ...a) => child.execFileSync('git', a, { cwd, stdio: ['ignore', 'pipe', 'ignore'], env, encoding: 'utf8' }).trim();
    const principal = path.join(pare, 'socdepoble.org');
    fs.mkdirSync(principal);
    g(principal, 'init', '-q'); fs.writeFileSync(path.join(principal, 'a.txt'), 'a\n'); g(principal, 'add', 'a.txt'); g(principal, 'commit', '-q', '--no-verify', '-m', 'a');
    const exportacio = path.join(pare, '_builds_de_poble', 'sandboxes_r31', 'deploy_vX');
    fs.mkdirSync(exportacio, { recursive: true });
    g(exportacio, 'init', '-q');
    fs.writeFileSync(path.join(exportacio, '.git', 'objects', 'info', 'alternates'), `${path.join(principal, '.git', 'objects')}\n`);
    g(exportacio, 'update-ref', 'HEAD', g(principal, 'rev-parse', 'HEAD'));
    const registrePrincipal = path.join(pare, '_builds_de_poble', 'ota');
    assert.equal(path.resolve(ota.carpetaOtaDeLectura(exportacio)), registrePrincipal);
    assert.equal(path.resolve(ota.carpetaOtaDeLectura(principal)), registrePrincipal);
    assert.equal(path.resolve(ota.carpetaOtaDelCheckout(principal)), registrePrincipal, 'el checkout principal és propi');
    assert.throws(() => ota.carpetaOtaDelCheckout(exportacio), (e) => e instanceof ota.ErrorOta && e.codi === EIXIDA.ARBRE && /no és un checkout propi/.test(e.message));

    /* Per mainOta, sense carpetaOta injectada: cada subordre deriva el seu registre. */
    fs.mkdirSync(registrePrincipal, { recursive: true });
    fs.writeFileSync(path.join(registrePrincipal, 'registre.jsonl'), '');
    const lot = path.join(registrePrincipal, 'prod', `${VERSIO}-${SEQ}`);
    for (const args of [argsPrepara(), ['--ota', 'verifica', '--lot', lot], ['--ota', 'instal·la', '--lot', lot, `--confirma=ota:prod:${VERSIO}+${SEQ}@abcdefabcdef`]]) {
      const errors = pica();
      const codi = await main(args, { ota: { arrel: exportacio, ara: () => T0, eixida: pica(), errors } });
      assert.equal(codi, EIXIDA.ARBRE, `${args[1]}: ${errors.text}`);
      assert.match(errors.text, /no és un checkout propi/);
    }
    assert.deepEqual(fs.readdirSync(registrePrincipal), ['registre.jsonl'], 'cap lot escrit al checkout principal');
    assert.equal(fs.readFileSync(path.join(registrePrincipal, 'registre.jsonl'), 'utf8'), '', 'cap apunt al registre del checkout principal');
    assert.equal(fs.existsSync(path.join(pare, '_builds_de_poble', 'sandboxes_r31', '_builds_de_poble')), false, 'cap registre de veí');
    for (const subordre of ['restaura', 'comprova']) {
      const eixida = pica();
      const errors = pica();
      const codi = await main(['--ota', subordre], { ota: { arrel: exportacio, ara: () => T0, eixida, errors } });
      assert.equal(codi, EIXIDA.BE, `${subordre}: ${errors.text}`);
      assert.ok(eixida.text.includes(`registre OTA: ${registrePrincipal}\n`), `${subordre} llig el registre del checkout principal: ${eixida.text}`);
    }

    /* Una alternate que no és la carpeta .git d'un checkout (un magatzem nu) no canvia res, ni és un checkout aliè. */
    const nu = path.join(pare, 'magatzem.git');
    g(pare, 'init', '-q', '--bare', nu);
    const altre = path.join(pare, 'x', 'altre');
    fs.mkdirSync(altre, { recursive: true });
    g(altre, 'init', '-q');
    fs.writeFileSync(path.join(altre, '.git', 'objects', 'info', 'alternates'), `${path.join(nu, 'objects')}\n`);
    assert.equal(path.resolve(ota.carpetaOtaDeLectura(altre)), path.join(pare, 'x', '_builds_de_poble', 'ota'));
    assert.equal(path.resolve(ota.carpetaOtaDelCheckout(altre)), path.join(pare, 'x', '_builds_de_poble', 'ota'));
  } finally {
    fs.rmSync(pare, { recursive: true, force: true });
  }
});

test('Gauntlet v1.2.30 OTA-EGR-01 · amb la política completa, restaura i comprova fallen tancats si no troben el registre; un registre buit vol dir cap OTA', async (t) => {
  const m = mostra(t);
  await instalAmbOta(m, SEQ);
  m.compila();
  /* El que derivaria una còpia que no arriba al checkout principal: un registre que no hi és, amb dist/ota buit. */
  const absent = path.join(m.tmp, 'sandboxes', '_builds_de_poble', 'ota');
  for (const subordre of ['restaura', 'comprova']) {
    const errors = pica();
    const codi = await main(['--ota', subordre], { ota: { arrel: m.arrel, carpetaOta: absent, ara: () => T0 + DIA, eixida: pica(), errors } });
    assert.equal(codi, EIXIDA.FALTA, `${subordre}: ${errors.text}`);
    assert.match(errors.text, /no trobe el registre OTA/);
  }
  assert.equal(fs.existsSync(path.join(m.arrel, 'dist', 'ota')), false, 'res restaurat');
  assert.equal(fs.existsSync(absent), false, 'cap registre de veí creat');
  assert.equal((await publica(m, ['--ota', 'comprova'], { ara: T0 + DIA })).codi, EIXIDA.VERIFICACIO, 'amb el registre de debò, comprova demana restaura');

  const buit = mostra(t);
  fs.mkdirSync(buit.builds, { recursive: true });
  fs.writeFileSync(path.join(buit.builds, 'registre.jsonl'), '');
  assert.equal((await publica(buit, ['--ota', 'comprova'])).codi, EIXIDA.BE, 'registre buit: cap OTA');
  assert.equal((await publica(buit, ['--ota', 'restaura'])).codi, EIXIDA.BE);
  const inert = mostra(t, { politica: { empremta: null, confianca: null } });
  assert.equal((await publica(inert, ['--ota', 'comprova'])).codi, EIXIDA.BE, 'política inert: encara no es pot publicar cap OTA');
  assert.equal((await publica(inert, ['--ota', 'restaura'])).codi, EIXIDA.BE);
});

/* Gauntlet v1.2.30 OTA-EGR-02 · La custòdia continua aturant; la vigència (N caducada o clau revocada) retira el canal. */
test('Gauntlet v1.2.30 OTA-EGR-02 · una N caducada o amb la clau revocada retira el canal amb un avís i no bloqueja el desplegament; la custòdia continua aturant', async (t) => {
  const m = mostra(t);
  const { lot } = await instalAmbOta(m, SEQ);
  const alpha = path.join(m.builds, 'alpha', `${VERSIO}-${SEQ}`);
  assert.equal((await publica(m, argsPrepara({ canal: 'alpha', caduca: '2027-09-01T00:00:00.000Z' }))).codi, EIXIDA.BE);
  const ca = await signa(alpha);
  assert.equal((await publica(m, ['--ota', 'instal·la', '--lot', alpha, `--confirma=${ota.confirmacioOta({ canal: 'alpha', versio: VERSIO, seq: SEQ, bundle_sha256: ca.sha256 })}`], { ara: T0 + 120_000 })).codi, EIXIDA.BE);
  const canalProd = path.join(m.arrel, 'dist', 'ota', 'v2', 'g1', 'prod');
  const canalAlpha = path.join(m.arrel, 'dist', 'ota', 'v2', 'g1', 'alpha');
  const caducat = Date.parse(CADUCA) + DIA;

  const vell = await publica(m, ['--ota', 'comprova'], { ara: caducat });
  assert.equal(vell.codi, EIXIDA.VERIFICACIO, 'el dist/ota vell encara porta el canal retirat');
  assert.match(vell.errors, /prod està retirat/);
  m.compila();
  const r = await publica(m, ['--ota', 'restaura'], { ara: caducat });
  assert.equal(r.codi, EIXIDA.BE, r.errors);
  assert.match(r.eixida, /alpha: restaurada 33001/);
  assert.match(r.eixida, /prod: canal retirat.*caducat.*cal una OTA nova/);
  assert.equal(fs.existsSync(canalProd), false);
  assert.deepEqual(fs.readFileSync(path.join(canalAlpha, String(SEQ), 'bundle.zip')), ca.zip);
  const c = await publica(m, ['--ota', 'comprova'], { ara: caducat });
  assert.equal(c.codi, EIXIDA.BE, c.errors);
  assert.match(c.eixida, /prod: canal retirat/);

  m.compila();
  const zipLot = path.join(lot, 'bundle.zip'); const bo = fs.readFileSync(zipLot); const dolent = Buffer.from(bo); dolent[10] ^= 1; fs.writeFileSync(zipLot, dolent);
  for (const subordre of ['restaura', 'comprova']) {
    const a = await publica(m, ['--ota', subordre], { ara: caducat });
    assert.equal(a.codi, EIXIDA.VERIFICACIO, `${subordre}: un lot retirat alterat continua aturant`);
    assert.match(a.errors, /la cadena de custòdia del lot està trencada/);
  }
  fs.writeFileSync(zipLot, bo);

  /* La revocació, amb la làpida de revokedKeyIds o amb status 'revoked' a l'anell (esmena: el manifest de debò, signat
     amb eixa clau quan era activa, verifica a la seua data de publicació i el canal es retira). */
  for (const [nom, confianca] of [
    ['revokedKeyIds', { ...CONFIANCA, revokedKeyIds: [CONFIANCA.keys[0].key_id] }],
    ['status revoked', { ...CONFIANCA, keys: [{ ...CONFIANCA.keys[0], status: 'revoked' }, CONFIANCA.keys[1]] }]
  ]) {
    const rev = mostra(t);
    await instalAmbOta(rev, SEQ);
    rev.escriu('src/natiu/otaPolitica.js', politicaDeMostra({ confianca }));
    rev.git('commit', '-q', '--no-verify', '-am', 'revoca la P-256');
    rev.compila();
    const rr = await publica(rev, ['--ota', 'restaura'], { ara: T0 + DIA });
    assert.equal(rr.codi, EIXIDA.BE, `${nom}: ${rr.errors}`);
    assert.match(rr.eixida, /prod: canal retirat.*revocada/);
    assert.equal(fs.existsSync(path.join(rev.arrel, 'dist', 'ota')), false);
    assert.equal((await publica(rev, ['--ota', 'comprova'], { ara: T0 + DIA })).codi, EIXIDA.BE, nom);
  }
});

/* Gauntlet v1.2.30 OTA-EGR-02 (esmena) · not_after i key_id són camps signats: un manifest reescrit al lot en JSON canònic
   sense tornar-lo a signar (un not_after curt o el key_id d'una clau revocada) no retira cap canal. Atura, i N i N-1 no
   desapareixen dels telèfons per un fitxer forjat. */
test('Gauntlet v1.2.30 OTA-EGR-02 · un manifest.p256.json reescrit sense tornar-lo a signar (not_after curt o key_id revocat) atura restaura i comprova, mai retira el canal', async (t) => {
  const revocada = registreDe('ecdsa-p256-sha256', crypto.generateKeyPairSync('ec', { namedCurve: 'P-256' }), { status: 'revoked' });
  const confianca = { keys: [...CONFIANCA.keys, revocada], revokedKeyIds: [revocada.key_id] };
  for (const [nom, canvi] of [
    ['not_after curt', { not_after: new Date(T0 + 3_600_000).toISOString() }],
    ['key_id revocat', { key_id: revocada.key_id }]
  ]) {
    const m = mostra(t, { politica: { confianca } });
    const { lot } = await instalAmbOta(m, SEQ);
    const cami = path.join(lot, ota.FITXERS_LOT.p256);
    fs.writeFileSync(cami, canonicalJson({ ...JSON.parse(fs.readFileSync(cami, 'utf8')), ...canvi }));
    m.compila();
    for (const subordre of ['restaura', 'comprova']) {
      const r = await publica(m, ['--ota', subordre], { ara: T0 + DIA });
      assert.equal(r.codi, EIXIDA.VERIFICACIO, `${nom} ${subordre}: ${r.errors}`);
      assert.match(r.errors, /manifest\.p256\.json no verifica ni el dia que es va publicar \(ota_ca_signature_invalid\): un manifest sense signatura vàlida no retira cap canal/);
      assert.doesNotMatch(r.eixida, /canal retirat/);
    }
    assert.equal(fs.existsSync(path.join(m.arrel, 'dist', 'ota')), false, `${nom}: res restaurat`);
  }
});

/* Gauntlet v1.2.30 OTA-EGR-03 · Cada guarda de fitxersOtaEsperats, amb un cas que només ella para. */
test('Gauntlet v1.2.30 OTA-EGR-03 · restaura i comprova refusen un N-1 coherent que no és el del registre, un manifest N d\'una altra OTA i una signatura RSA d\'un altre zip', async (t) => {
  const m = mostra(t);
  const alternatiu = path.join(m.tmp, 'alternatiu');
  assert.equal((await publica(m, argsPrepara({ caduca: '2027-07-01T00:00:00.000Z', extra: ['--sortida', alternatiu] }))).codi, EIXIDA.BE);
  const u = await instalAmbOta(m, SEQ);
  await instalAmbOta(m, SEQ + 1, { ara: T0 + DIA, ordinal: 2 });
  m.compila();
  fs.renameSync(u.lot, `${u.lot}.bo`); fs.renameSync(alternatiu, u.lot);
  for (const subordre of ['restaura', 'comprova']) {
    const r = await publica(m, ['--ota', subordre], { ara: T0 + 2 * DIA });
    assert.equal(r.codi, EIXIDA.VERIFICACIO, `${subordre}: ${r.errors}`);
    assert.match(r.errors, /el lot de l'OTA prod 33001 no és el del registre/);
  }
  assert.equal(fs.existsSync(path.join(m.arrel, 'dist', 'ota')), false, 'res restaurat');
  fs.renameSync(u.lot, alternatiu); fs.renameSync(`${u.lot}.bo`, u.lot);
  assert.equal((await publica(m, ['--ota', 'restaura'], { ara: T0 + 2 * DIA })).codi, EIXIDA.BE, 'amb el lot del registre, sí');

  for (const [nom, signatura, patro] of [
    ['manifest', { esborrany: { bundle_id: 'sdp-un-altre' } }, /manifest\.p256\.json no és el manifest de l'OTA del registre/],
    ['rsa', { zipSignat: Buffer.from('un altre zip') }, /la signatura RSA nativa no verifica el zip/]
  ]) {
    const n = mostra(t);
    const { lot } = await instalAmbOta(n, SEQ);
    await signa(lot, signatura);
    n.compila();
    for (const subordre of ['restaura', 'comprova']) {
      const r = await publica(n, ['--ota', subordre], { ara: T0 + DIA });
      assert.equal(r.codi, EIXIDA.VERIFICACIO, `${nom} ${subordre}: ${r.errors}`);
      assert.match(r.errors, patro);
      /* Gauntlet v1.2.30 OTA-EGR-02 (esmena) · Caducada, igual: la retirada no salta el lligam amb el registre ni la RSA. */
      const caducada = await publica(n, ['--ota', subordre], { ara: Date.parse(CADUCA) + DIA });
      assert.equal(caducada.codi, EIXIDA.VERIFICACIO, `${nom} ${subordre} caducada: ${caducada.errors}`);
      assert.match(caducada.errors, patro);
    }
    assert.equal(fs.existsSync(path.join(n.arrel, 'dist', 'ota')), false, `${nom}: res restaurat`);
  }
});

/* Gauntlet v1.2.30 OTA-EGR-05 · L'inventari estricte del lot (S8) continua refusant, però diu quin fitxer, de quin lot i com llevar-lo. */
test('Gauntlet v1.2.30 OTA-EGR-05 · un .DS_Store o un ._* al lot: restaura i comprova diuen el fitxer, el lot i l\'ordre per a llevar-lo; un nom hostil va escapat', async (t) => {
  const m = mostra(t);
  const { lot } = await instalAmbOta(m, SEQ);
  for (const nom of ['.DS_Store', '._bundle.zip']) {
    fs.writeFileSync(path.join(lot, nom), 'metadades');
    for (const subordre of ['comprova', 'restaura']) {
      const r = await publica(m, ['--ota', subordre], { ara: T0 + DIA });
      assert.equal(r.codi, EIXIDA.ARBRE, subordre);
      assert.ok(r.errors.includes(JSON.stringify(nom)), `${subordre} nomena ${nom}: ${r.errors}`);
      assert.ok(r.errors.includes(lot), `${subordre} nomena el lot`);
      assert.ok(r.errors.includes(`rm -- ${ota.cometesShell(path.join(lot, nom))}`), `${subordre} dona l'ordre per a llevar-lo`);
    }
    fs.unlinkSync(path.join(lot, nom));
  }
  assert.equal((await publica(m, ['--ota', 'comprova'], { ara: T0 + DIA })).codi, EIXIDA.BE);
  const hostil = 'x\u001b[31m\u202e\u009b.bin';
  fs.writeFileSync(path.join(lot, hostil), 'x');
  let error = null;
  try { ota.lotExistent(lot); } catch (e) { error = e; }
  fs.unlinkSync(path.join(lot, hostil));
  assert.ok(error instanceof ota.ErrorOta);
  assert.match(error.message, /^unrecognized:/);
  assert.ok(!/[\u001b\u202e\u009b]/.test(error.message), 'cap caràcter de control cru al diagnòstic');
  assert.ok(error.message.includes('\\u001b') && error.message.includes('\\u202e') && error.message.includes('\\u009b'));
  assert.deepEqual(error.problemes, [], 'cap ordre per a un nom que no és del sistema');
});
