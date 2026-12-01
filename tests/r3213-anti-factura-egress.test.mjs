import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import crypto from 'node:crypto';
import { inspeccionaEgress, MAX_PAQUETS_OTA_PER_CANAL, MAX_VIDEO_BYTES, MAX_ZIP_OPENDATA_BYTES, MAX_ZIP_OTA_BYTES } from '../tooling/gates/tractor-anti-factura-egress.mjs';
import { MIDA_MAXIMA_PAQUET_OTA, rutaPaquetOta } from '../src/natiu/otaPolitica.js';
const immutable = { source: '/assets/**', headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }] };
function fixture(t, extra = {}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdp-r3213-egress-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  fs.mkdirSync(path.join(root, 'public')); fs.mkdirSync(path.join(root, 'dist/assets'), { recursive: true });
  const config = { hosting: { public: 'dist', headers: [immutable], ...extra } };
  fs.writeFileSync(path.join(root, 'firebase.json'), JSON.stringify(config)); fs.writeFileSync(path.join(root, 'package.json'), JSON.stringify({ scripts: {} }));
  fs.writeFileSync(path.join(root, 'dist/assets/index-AbCd1234.js'), 'export {}');
  return { root, config, put: (p, data = '') => { fs.mkdirSync(path.dirname(path.join(root, p)), { recursive: true }); fs.writeFileSync(path.join(root, p), data); },
    save: () => fs.writeFileSync(path.join(root, 'firebase.json'), JSON.stringify(config)) };
}
test('predeploy vàlid, lectura pura i resultat determinista', t => {
  const f = fixture(t), before = fs.readFileSync(path.join(f.root, 'firebase.json'));
  const a = inspeccionaEgress(f.root, { requireBuild: true });
  assert.equal(a.valid, true); assert.equal(a.assetsHash, 1); assert.deepEqual(a, inspeccionaEgress(f.root, { requireBuild: true }));
  assert.deepEqual(fs.readFileSync(path.join(f.root, 'firebase.json')), before);
});
for (const ext of ['apk', 'aab', 'ipa', 'zip', 'xcarchive']) test(`bloqueja ${ext} en Hosting i public, encara que siga menut`, t => {
  const f = fixture(t); f.put(`dist/descarregues/app.${ext}`);
  assert.equal(inspeccionaEgress(f.root).valid, false);
  fs.rmSync(path.join(f.root, 'dist/descarregues'), { recursive: true }); f.put(`public/app.${ext}`);
  assert.equal(inspeccionaEgress(f.root).valid, false);
});
test('directori xcarchive també bloquejat', t => { const f = fixture(t); f.put('dist/build.xcarchive/Info.plist'); assert.equal(inspeccionaEgress(f.root).valid, false); });
test('Hosting respecta ignore, la font Vite pública no el pot aprofitar', t => {
  const f = fixture(t, { ignore: ['**/*.apk'] }); f.put('dist/app.apk');
  assert.equal(inspeccionaEgress(f.root).valid, true); f.put('public/app.apk'); assert.equal(inspeccionaEgress(f.root).valid, false);
});
test('ignore negat restaura la prohibició', t => {
  const f = fixture(t, { ignore: ['**/*.apk', '!app.apk'] }); f.put('dist/app.apk'); assert.equal(inspeccionaEgress(f.root).valid, false);
});
test('vídeo superior a 15 MB sense llegir-ne el contingut', t => {
  const f = fixture(t); f.put('dist/raw.mov'); fs.truncateSync(path.join(f.root, 'dist/raw.mov'), MAX_VIDEO_BYTES + 1);
  assert.equal(inspeccionaEgress(f.root).valid, false);
  fs.truncateSync(path.join(f.root, 'dist/raw.mov'), MAX_VIDEO_BYTES); assert.equal(inspeccionaEgress(f.root).valid, true);
});
test('bloqueja symlink i ancestre symlink encara que ignore el nom', t => {
  const f = fixture(t, { ignore: ['**'] }); fs.symlinkSync('/tmp', path.join(f.root, 'dist/link')); assert.equal(inspeccionaEgress(f.root).valid, false);
  fs.unlinkSync(path.join(f.root, 'dist/link')); fs.symlinkSync('/tmp', path.join(f.root, 'alias')); f.config.hosting.public = 'alias/sub'; f.save();
  assert.equal(inspeccionaEgress(f.root).valid, false);
});
test('refusa hardlink a dades alienes', t => {
  const f = fixture(t); f.put('secret.txt', 'secret'); fs.linkSync(path.join(f.root, 'secret.txt'), path.join(f.root, 'dist/leak.txt'));
  assert.equal(inspeccionaEgress(f.root).valid, false);
});
test('refusa traversals i noms absoluts en cada target', t => {
  const f = fixture(t); for (const nom of ['../fora', '/tmp', 'dist/../public', 'dist\\public', './dist', 'dist//x']) {
    f.config.hosting.public = nom; f.save(); assert.equal(inspeccionaEgress(f.root).valid, false, nom);
  }
});
test('multi-hosting comprova tots els targets', t => {
  const f = fixture(t); f.put('segon/a.zip'); f.config.hosting = [f.config.hosting, { public: 'segon', headers: [immutable] }]; f.save();
  assert.equal(inspeccionaEgress(f.root).valid, false);
});
test('l’últim Cache-Control coincident mana; no-cache posterior revoca immutable', t => {
  const f = fixture(t); f.config.hosting.headers.push({ source: '**', headers: [{ key: 'Cache-Control', value: 'no-cache' }] }); f.save();
  assert.equal(inspeccionaEgress(f.root).valid, false);
});
test('regla immutable no és suficient si no coincidix amb asset real', t => {
  const f = fixture(t); f.put('dist/fonts/font-AbCd1234.woff2'); assert.equal(inspeccionaEgress(f.root).valid, false);
});
test('regex RE2 lineal de producció funciona i complement extglob també', t => {
  const f = fixture(t); f.config.hosting.headers = [
    { source: '!/@(assets|fonts)/**', headers: [{ key: 'Cache-Control', value: 'no-cache' }] },
    { regex: '^/assets/[^/]+-[A-Za-z0-9_-]{8}\\.(js|mjs|css|woff2?)$', headers: immutable.headers }
  ]; f.save(); assert.equal(inspeccionaEgress(f.root).valid, true);
});
test('regex adversarial i CRLF fallen tancades', t => {
  const f = fixture(t); for (const regex of ['^(a+)+$', '^(a|aa)+$', '^.*.*$', '(unanchored)', '^/assets/(?=x).*$']) {
    f.config.hosting.headers = [{ regex, headers: immutable.headers }]; f.save(); assert.equal(inspeccionaEgress(f.root).valid, false, regex);
  }
  f.config.hosting.headers = [{ ...immutable, headers: [{ key: 'Cache-Control', value: 'immutable\r\nX: 1' }] }]; f.save(); assert.equal(inspeccionaEgress(f.root).valid, false);
});
test('prebuild declara output absent i predeploy el rebutja', t => {
  const f = fixture(t); fs.rmSync(path.join(f.root, 'dist'), { recursive: true });
  const pre = inspeccionaEgress(f.root); assert.equal(pre.valid, true); assert.deepEqual(pre.absents, ['dist']);
  assert.equal(inspeccionaEgress(f.root, { requireBuild: true }).valid, false);
});
test('inspecciona scripts i regles declaratives sense executar-los', t => {
  const f = fixture(t); f.put('scripts/empaqueta.mjs', "// 'public/ignorat.zip'\nfs.writeFileSync('public/aplicacio.zip', bytes); throw new Error('NO EXECUTAR');\n");
  let r = inspeccionaEgress(f.root); assert.equal(r.valid, false); assert.equal(r.scriptsExaminats.length, 1);
  fs.rmSync(path.join(f.root, 'scripts/empaqueta.mjs'));
  f.put('package.json', JSON.stringify({ scripts: { build: 'cp build.apk dist/build.apk' }, sdpArtefactes: [{ destinacio: 'public/app.ipa' }] }));
  r = inspeccionaEgress(f.root); assert.equal(r.valid, false); assert.equal(r.incidencies.length, 2);
});
test('mutants: remove immutable, change hash route, exclude only APK cannot whitelist AAB', t => {
  const f = fixture(t, { ignore: ['**/*.apk'] });
  f.config.hosting.headers[0] = { source: '/assets/**', headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000' }] }; f.save(); assert.equal(inspeccionaEgress(f.root).valid, false);
  f.config.hosting.headers = [immutable]; f.put('dist/app.aab'); f.save(); assert.equal(inspeccionaEgress(f.root).valid, false);
});

test('noms públics humans i dimensions no són fingerprints de Vite', t => {
  const f = fixture(t);
  f.config.hosting.headers = [{ regex: '^/assets/[^/]+-[A-Za-z0-9_-]{8}\\.(js|mjs|css|woff2?)$', headers: immutable.headers }]; f.save();
  f.put('dist/assets/system/ui/logo-socdepoble-cuadrat-verd-256x256.png');
  f.put('dist/assets/system/ui/og-socdepoble-1200x630.webp');
  f.put('public/assets/system/ui/og-socdepoble-1200x630.webp');
  f.put('dist/assets/mur/copies_seguretat_farcellet_hero-social-1200x630.jpg');
  f.put('public/assets/mur/copies_seguretat_farcellet_hero-social-1200x630.jpg');
  assert.equal(inspeccionaEgress(f.root).valid, true);
  f.put('dist/assets/picture-CoTRNpyq.webp');
  assert.equal(inspeccionaEgress(f.root).valid, false);
});
test('reconeix hash Vite amb guió/underscore i digest hexadecimal llarg', t => {
  const f = fixture(t); f.put('dist/fonts/font-A_b-1234.woff2');
  assert.equal(inspeccionaEgress(f.root).valid, false);
  fs.rmSync(path.join(f.root, 'dist/fonts'), { recursive: true });
  f.put('dist/images/picture-0123456789abcdef0123456789abcdef.png');
  assert.equal(inspeccionaEgress(f.root).valid, false);
});
test('regex amb opcionals o alternances combinatòries falla abans d’avaluar-la', t => {
  const f = fixture(t);
  for (const regex of ['^' + 'a?'.repeat(120) + 'a'.repeat(120) + '$', '^' + '(a|aa)'.repeat(30) + '$', '^a{0,99}b{0,99}$']) {
    f.config.hosting.headers = [{ regex, headers: immutable.headers }]; f.save();
    const r = inspeccionaEgress(f.root); assert.equal(r.valid, false); assert.match(r.incidencies[0].motiu, /Regex|regex/);
  }
});

test('un hash que pareix dimensions exigix immutable si no té còpia pública idèntica', t => {
  const f = fixture(t); f.put('dist/imatges/photo-1200x630.webp', 'generated hash');
  assert.equal(inspeccionaEgress(f.root).valid, false);
  f.put('public/imatges/photo-1200x630.webp', 'different source');
  assert.equal(inspeccionaEgress(f.root).valid, false);
  f.put('public/imatges/photo-1200x630.webp', 'generated hash');
  assert.equal(inspeccionaEgress(f.root).valid, true);
});

test('paraula humana de 8 lletres i llicència només s’exempten amb font pública idèntica', t => {
  const f = fixture(t);
  f.config.hosting.headers = [{ regex: '^/assets/[^/]+-[A-Za-z0-9_-]{8}\\.(js|mjs|css|woff2?)$', headers: immutable.headers }]; f.save();
  for (const nom of ['assets/mur/el-viatjant.webp', 'assets/system/cc-by-nc-sa.svg']) {
    f.put('dist/' + nom, 'static human asset');
    assert.equal(inspeccionaEgress(f.root).valid, false);
    f.put('public/' + nom, 'static human asset');
    assert.equal(inspeccionaEgress(f.root).valid, true);
  }
});
test('digest hexadecimal d’imatge pública continua exigint immutable', t => {
  const f = fixture(t), nom = 'images/wp-public-01234567.webp';
  f.put('dist/' + nom, 'same'); f.put('public/' + nom, 'same');
  assert.equal(inspeccionaEgress(f.root).valid, false);
});

/* R32.14 (D07/D14) · L'única excepció: opendata/*.zip regular i <= 2 MB, a la font i a Hosting. */
test('R32.14 · el paquet OpenData lleuger passa, a la font i a Hosting', t => {
  const f = fixture(t); f.put('public/opendata/dades-obertes-poble.zip', Buffer.alloc(21_096)); f.put('dist/opendata/dades-obertes-poble.zip', Buffer.alloc(21_096));
  const r = inspeccionaEgress(f.root, { requireBuild: true });
  assert.equal(r.valid, true, JSON.stringify(r.incidencies));
  fs.truncateSync(path.join(f.root, 'dist/opendata/dades-obertes-poble.zip'), MAX_ZIP_OPENDATA_BYTES);
  assert.equal(inspeccionaEgress(f.root, { requireBuild: true }).valid, true);
});
test('R32.14 · un ZIP OpenData de més de 2 MB, niat, d’un altre format o fora d’opendata continua bloquejat', t => {
  for (const [cami, mida] of [['dist/opendata/gros.zip', MAX_ZIP_OPENDATA_BYTES + 1], ['public/opendata/gros.zip', MAX_ZIP_OPENDATA_BYTES + 1],
    ['dist/opendata/sub/a.zip', 10], ['dist/opendata/app.apk', 10], ['dist/opendata/app.aab', 10], ['dist/opendata/app.ipa', 10],
    ['dist/descarregues/opendata/a.zip', 10], ['dist/a.zip', 10], ['dist/opendatax/a.zip', 10]]) {
    const f = fixture(t); f.put(cami); fs.truncateSync(path.join(f.root, cami), mida);
    assert.equal(inspeccionaEgress(f.root, { requireBuild: true }).valid, false, cami);
  }
});
test('R32.14 · un directori amb nom de ZIP OpenData no és cap excepció', t => {
  const f = fixture(t); f.put('dist/opendata/paquet.zip/a.txt', 'x');
  assert.equal(inspeccionaEgress(f.root, { requireBuild: true }).valid, false);
});

/* v1.2.29 · KIT_M4-C (KIT_N3 #9) · Paritat multi-host HTTP-CACHE immutable a vercel.json */
function vercelValid() {
  return {
    headers: [
      { source: '/((?!assets/|fonts/).*)', headers: [{ key: 'Cache-Control', value: 'no-cache' }] },
      { source: '/assets/(.*)', headers: [{ key: 'Access-Control-Allow-Origin', value: '*' }] },
      {
        source: '/assets/((?!cc-by-nc-sa[.]svg$)[^/]+-(?![0-9]{8}[.])[A-Za-z0-9_-]{8}[.](?:js|mjs|css|woff2?|png|jpe?g|gif|webp|avif|svg|wasm))',
        headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }]
      },
      {
        source: '/assets/((?!og/).+-[a-f0-9]{16}[.](?:png|jpe?g|gif|webp|avif|svg|wasm))',
        headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }]
      },
      { source: '/assets/og/(.*)', headers: [{ key: 'Cache-Control', value: 'public, max-age=3600' }] }
    ]
  };
}

test('M4-C · quan vercel.json existix, valida immutable per a JS/WOFF2/imatges Vite Base64URL i digest hex-16, i no-cache per a /, /index.html, /sw.js i /manifest.webmanifest', t => {
  const f = fixture(t);
  f.put('dist/assets/picture-CoTRNpyq.webp', 'vite-webp');
  f.put('dist/assets/motor-CoTRNpyq.wasm', 'vite-wasm');
  f.put('dist/assets/foto-0123456789abcdef.webp', 'webp-hex16');
  f.put('vercel.json', JSON.stringify(vercelValid()));
  const ok = inspeccionaEgress(f.root, { requireBuild: true });
  assert.equal(ok.valid, true, JSON.stringify(ok.incidencies));
});

test('M4-C · vercel.json negatius: rebutja :param fora de grup, classes [] i [^], fals positiu -20261130.jpg, pèrdua de no-cache i imatges Base64URL sense immutable', t => {
  const mutacions = [
    ['sense regles immutable a vercel.json', v => { v.headers = v.headers.filter(r => !r.headers.some(h => h.value.includes('immutable'))); }],
    ['sense immutable per a imatges Vite Base64URL (/assets/picture-CoTRNpyq.webp)', v => {
      v.headers[2].source = '/assets/([^/]+-[A-Za-z0-9_-]{8}[.](?:js|mjs|css|woff2?))';
    }],
    ['sense immutable per a digest hex-16 a vercel.json', v => { v.headers = v.headers.filter(r => !r.source.includes('a-f0-9')); }],
    ['fals positiu -20261130.jpg amb hex {8,64} en lloc de {16}', v => {
      v.headers[3].source = '/assets/((?!og/).+-[a-f0-9]{8,64}[.](?:png|jpe?g|gif|webp|avif|svg|wasm))';
    }],
    ['fals positiu -20261130.jpg sense guarda de data a la regla Base64URL', v => {
      v.headers[2].source = '/assets/((?!cc-by-nc-sa[.]svg$)[^/]+-[A-Za-z0-9_-]{8}[.](?:js|mjs|css|woff2?|png|jpe?g|gif|webp|avif|svg|wasm))';
    }],
    ['fals positiu sobre llicència estàtica /assets/cc-by-nc-sa.svg', v => {
      v.headers[2].source = '/assets/([^/]+-(?![0-9]{8}[.])[A-Za-z0-9_-]{8}[.](?:js|mjs|css|woff2?|png|jpe?g|gif|webp|avif|svg|wasm))';
    }],
    ['sense no-cache global', v => { v.headers = v.headers.filter(r => r.headers[0]?.value !== 'no-cache'); }],
    ['arrel / sobreescrita sense no-cache', v => { v.headers.push({ source: '/', headers: [{ key: 'Cache-Control', value: 'public, max-age=600' }] }); }],
    ['manifest.webmanifest sobreescrit sense no-cache', v => { v.headers.push({ source: '/manifest.webmanifest', headers: [{ key: 'Cache-Control', value: 'public, max-age=86400' }] }); }],
    ['sw.js sobreescrit amb max-age llarg', v => { v.headers.push({ source: '/sw.js', headers: [{ key: 'Cache-Control', value: 'public, max-age=86400' }] }); }],
    ['immutable indiscriminat a tot /assets/(.*)', v => { v.headers.push({ source: '/assets/(.*)', headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }] }); }],
    ['bypass :param fora de parèntesis (/assets/:fitxer)', v => { v.headers.push({ source: '/assets/:fitxer', headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }] }); }],
    ['classe de caràcters buida [] a vercel.json', v => { v.headers.push({ source: '/assets/([]a)', headers: [{ key: 'Cache-Control', value: 'no-cache' }] }); }],
    ['classe negada buida [^] a vercel.json', v => { v.headers.push({ source: '/assets/([^]+)', headers: [{ key: 'Cache-Control', value: 'no-cache' }] }); }],
    ['immutable aplicat a /assets/og/(.*)', v => { v.headers.at(-1).headers = [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }]; }],
    ['claudàtors fora de grup path-to-regexp', v => { v.headers.push({ source: '/assets/[a-z]+.js', headers: [{ key: 'Cache-Control', value: 'no-cache' }] }); }],
    ['grup (? al nivell 1 de vercel.json', v => { v.headers.push({ source: '/(?:sw).js', headers: [{ key: 'Cache-Control', value: 'no-cache' }] }); }],
    ['regex adversarial ReDoS a vercel.json', v => { v.headers.push({ source: '/assets/((a+)+)', headers: [{ key: 'Cache-Control', value: 'no-cache' }] }); }],
    ['CRLF en valor Cache-Control de vercel.json', v => { v.headers[0].headers[0].value = 'no-cache\r\nX-Injected: 1'; }]
  ];

  for (const [nom, muta] of mutacions) {
    const f = fixture(t);
    const vc = vercelValid();
    muta(vc);
    f.put('vercel.json', JSON.stringify(vc));
    const r = inspeccionaEgress(f.root, { requireBuild: true });
    assert.equal(r.valid, false, `Havia de fallar: ${nom}`);
  }
});

test('M4-C · el repositori real passa inspeccionaEgress amb vercel.json immutable acotat i public/_headers sense splats immutable insegurs', () => {
  const arrelRepo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const r = inspeccionaEgress(arrelRepo);
  assert.equal(r.valid, true, JSON.stringify(r.incidencies));

  const headersTxt = fs.readFileSync(path.join(arrelRepo, 'public/_headers'), 'utf8');
  assert.doesNotMatch(headersTxt, /immutable/i, 'public/_headers no pot declarar splats immutable sense validació de hash');
});

/* Onada v1.2.30 (C1-PUB-02) · El paquet OTA que instal·la el publicador: camí de rutaPaquetOta, <= 32 MiB,
   SHA512SUMS de custòdia al costat i com a molt N i N-1 per canal. Res més no s'obri. */
const sumsDe = (bytes) => `${crypto.createHash('sha512').update(bytes).digest('hex')}  bundle.zip\n`;
const posaOta = (f, canal, seq, bytes = Buffer.from('PK\x05\x06' + '\0'.repeat(18), 'binary'), { sums = sumsDe(bytes) } = {}) => {
  const dir = `dist/ota/v2/g1/${canal}/${seq}`;
  f.put(`${dir}/bundle.zip`, bytes); if (sums !== null) f.put(`${dir}/SHA512SUMS`, sums);
  return dir;
};
test('C1-PUB-02 · el sostre de la porta és el del telèfon i el camí és el de rutaPaquetOta', () => {
  assert.equal(MAX_ZIP_OTA_BYTES, MIDA_MAXIMA_PAQUET_OTA);
  assert.equal(MAX_PAQUETS_OTA_PER_CANAL, 2);
  assert.equal(new URL(rutaPaquetOta('prod', 33001)).pathname, '/ota/v2/g1/prod/33001/bundle.zip');
});
test('C1-PUB-02 · admet N i N-1 custodiats a Hosting, en tots dos canals', t => {
  const f = fixture(t); posaOta(f, 'prod', 33001); posaOta(f, 'prod', 33002, Buffer.from('un altre zip')); posaOta(f, 'alpha', 33002);
  const r = inspeccionaEgress(f.root, { requireBuild: true });
  assert.deepEqual(r.incidencies, []); assert.equal(r.valid, true);
});
test('C1-PUB-02 · refusa un zip OTA sense SHA512SUMS, amb custòdia que no casa o amb un nom fora del camí', t => {
  const f = fixture(t); const dir = posaOta(f, 'prod', 33001, undefined, { sums: null });
  assert.equal(inspeccionaEgress(f.root).valid, false, 'sense SHA512SUMS');
  f.put(`${dir}/SHA512SUMS`, sumsDe(Buffer.from('uns altres octets'))); assert.equal(inspeccionaEgress(f.root).valid, false, 'custòdia que no casa');
  fs.rmSync(path.join(f.root, 'dist/ota'), { recursive: true });
  for (const cami of ['dist/ota/v2/g1/beta/33001', 'dist/ota/v2/g1/prod/033001', 'dist/ota/v1/g1/prod/33001', 'dist/ota/v2/g1/prod/33001/sub']) {
    const bytes = Buffer.from('zip'); f.put(`${cami}/bundle.zip`, bytes); f.put(`${cami}/SHA512SUMS`, sumsDe(bytes));
    assert.equal(inspeccionaEgress(f.root).valid, false, cami);
    fs.rmSync(path.join(f.root, 'dist/ota'), { recursive: true });
  }
});
test('C1-PUB-02 · refusa un zip OTA de més de 32 MiB encara que la custòdia case, i un tercer paquet al canal', t => {
  const f = fixture(t); const gros = Buffer.alloc(MAX_ZIP_OTA_BYTES + 1); posaOta(f, 'prod', 33001, gros);
  assert.match(JSON.stringify(inspeccionaEgress(f.root).incidencies), /Paquet OTA superior a 32 MiB/);
  fs.rmSync(path.join(f.root, 'dist/ota'), { recursive: true });
  for (const seq of [33001, 33002, 33003]) posaOta(f, 'prod', seq, Buffer.from(`zip ${seq}`));
  assert.match(JSON.stringify(inspeccionaEgress(f.root).incidencies), /Més de 2 paquets OTA al canal/);
});
test('C1-PUB-02 · la font pública mai no pot portar un paquet OTA, ni amb custòdia', t => {
  const f = fixture(t); const bytes = Buffer.from('zip'); f.put('public/ota/v2/g1/prod/33001/bundle.zip', bytes); f.put('public/ota/v2/g1/prod/33001/SHA512SUMS', sumsDe(bytes));
  assert.equal(inspeccionaEgress(f.root).valid, false);
});

test('S9 · el màxim N/N-1 per canal també compta generacions distintes',t=>{
 const f=fixture(t);const bytes=Buffer.from('zip de mostra');
 for(const [generation,seq] of [[1,33001],[2,33002],[3,33003]]){
  const dir=`dist/ota/v2/g${generation}/prod/${seq}`;f.put(`${dir}/bundle.zip`,bytes);f.put(`${dir}/SHA512SUMS`,sumsDe(bytes));
 }
 assert.equal(inspeccionaEgress(f.root,{requireBuild:true}).valid,false,'Canviar g1→g2 no ha de reiniciar el pressupost de paquets del mateix canal.');
});
