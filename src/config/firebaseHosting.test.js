// @vitest-environment node
/* Pla 261028_1526 (P1-61, Fase 2) · Els invariants de Firebase Hosting que
   fan servir les pàgines prerenderitzades (tooling/seo/prerender-social.mjs,
   dist/<ruta>/index.html). Decisió per defecte (261028, D1, opció A):
   «trailingSlash: false» servix dist/projecte/index.html a /projecte, sense
   cap 301 cap a /projecte/ (les rutes del router són exactes), i porta
   /projecte/ a /projecte. «cleanUrls» continua fals: amb ell, el retorn
   d'OAuth (/auth/calendari-google.html i /auth/callback.html) faria un 301.
   L'única reescriptura (la de l'SPA) continua sent l'última: Firebase només
   l'aplica quan no hi ha cap fitxer ni directori, i el contingut estàtic
   (cada directori prerenderitzat porta el seu index.html) va abans.
   Les capçaleres no canvien: el no-cache cobrix l'HTML prerenderitzat i la
   CSP (fixada també per AdjuntXat.porta.test.js) val a tot el lloc.
   M-01 (pla 261029_0216, Pas 9) · La regla global porta, a més de la CSP (que
   no canvia ni un byte), tres capçaleres de conformitat a tot el lloc, les
   mateixes a vercel.json: X-Content-Type-Options: nosniff (cap ensumada de
   tipus), Referrer-Policy: strict-origin-when-cross-origin (la mateixa
   política que ja porten els iframes del Mur i del Lector) i
   Permissions-Policy: camera=(self), microphone=(self), geolocation=(self).
   El perquè de cada permís:
     · microphone=(self): les notes de veu del xat criden
       navigator.mediaDevices.getUserMedia({ audio: true })
       (src/sections/xat/adjuntLocal.js · gravaVeu);
     · camera=(self): mateix àmbit propi que el micròfon, segons el Pla
       Variable. Hui la càmera entra per <input type="file"
       capture="environment"> (ControlsAdjunt.jsx); cap getUserMedia({ video }).
     · geolocation=(self): hui no es demana, però el mapa fotogràfic podrà
       demanar-la des del nostre origen;
     · cap origen de tercers a la llista: l'amfitrió de Sollutia incrusta el
       Web Component com a script del seu document, no com a iframe del nostre
       origen, i la política de capçalera només governa el nostre document i
       els iframes que ell incrusta.
   Onada v1.2.6 (ordre del Mestre del 17-11-2026: «verificant que cap descàrrega
   d'APK dispare costos en Firebase Hosting») · L'ignore deixa fora del paquet de
   Firebase tot .apk i tot .apk.sha256 (proves de l'APK, més avall).
   Onada v1.2.16 (ordres del Mestre del 21-11-2026, 01:32 i 01:55: ZERO APK fora de
   botiga) · Les dues redireccions de l'APK públic (302 cap al mirall del Node 0)
   es retiren: firebase.json no té cap redirecció, i l'adreça vella de l'APK cau a
   l'SPA, que hi diu «Element no trobat» (prova de l'APK, més avall).
   v1.2.29 · IDEA-466 (Mestre, 30-11-2026) · Una sola redirecció, i cap de l'APK: el 301 de l'adreça
   vella /el-projecte a /projecte (prova pròpia, més avall). */
import { expect, test } from 'vitest';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { urlDeCanal } from './canalsDeBotiga.js';

const hosting = JSON.parse(readFileSync(path.join(process.cwd(), 'firebase.json'), 'utf8')).hosting;
/* v1.2.29 · IDEA-466 (Mestre, 30-11-2026) · Inventari exacte de les redireccions de Firebase. */
/* v1.2.30 · I el 301 de /media (l'adreça del lloc anterior que Google encara indexa) a /multimedia. */
const REDIRECCIONS = [
  { source: '/el-projecte', destination: '/projecte', type: 301 },
  { source: '/media', destination: '/multimedia', type: 301 }
];

test('dist, sense barra final i sense URL netes', () => {
  expect(hosting.public).toBe('dist');
  expect(hosting.trailingSlash).toBe(false);
  expect(hosting.cleanUrls).toBe(false);
  /* Onada v1.2.16 (ZERO APK fora de botiga, ordre del Mestre 261121) · Les dues redireccions de l'APK
     (Onada v1.2.6) s'han retirat (contracte a la prova de l'APK, més avall).
     v1.2.29 · IDEA-466 (Mestre, 30-11-2026) · L'única redirecció és el 301 de /el-projecte a /projecte. */
  expect(hosting.redirects).toEqual(REDIRECCIONS);
  // Els fitxers amb punt no es despleguen (el prerender no n'escriu cap); .well-known/ sí (vegeu la prova de WebFinger).
  /* O4-CLAUDE-3 · O3-GEMINI-1 (261102) hi afig _headers i _redirects: són les
     regles del domini per a Netlify i Cloudflare Pages (public/, Vite les copia
     a dist/). Firebase no les llig: sense l'ignore es publicarien com a fitxers
     solts a /_headers i /_redirects (prova d'ignore, més avall).
     Onada v1.2.6 · I cap .apk ni .apk.sha256, de cap carpeta: els servix el
     Node 0 (prova de l'APK, més avall). */
  // R32.13 · Cap artefacte de distribució entra a Hosting. R32.14 (D07/D14) · El
  // paquet OpenData municipal lleuger (opendata/*.zip <= 2 MB) sí que es publica:
  // l'ignore deixa fora els ZIP de /descarregues i el preflight de Hosting
  // (tractor-anti-factura-egress.mjs --require-build) bloqueja qualsevol altre ZIP, llevat del paquet OTA signat i
  // custodiat (dist/ota/v2/…/<seq>/bundle.zip ≤ 32 MiB amb el seu SHA512SUMS, N i N-1 per canal; C1-PUB-02).
  expect(hosting.ignore).toEqual(['**/.*', '!.well-known', '**/node_modules/**', '_headers', '_redirects', '**/*.apk', '**/*.apk.sha256',
    '**/*.aab', '**/*.ipa', '**/*.xcarchive', '**/*.xcarchive/**', 'descarregues/**/*.zip']);
  // PWA-03b (v1.2.25, Guàrdia #6 de MarIA) · Primer, la porta del build fresc: cap dist/ d'una altra versió no es desplega.
  // Onada v1.2.30 (C1-PUB-04) · Després, la porta de l'OTA: si el registre té OTA publicades, dist/ota ha de portar N i N-1.
  expect(hosting.predeploy).toEqual(['node tooling/gates/porta-build-fresc.mjs --build dist',
    'node scripts/botigues/publica-tot.mjs --ota comprova',
    'node tooling/gates/tractor-anti-factura-egress.mjs --require-build']);
});

/* P1-23 (ordre del Mestre del 30-10-2026) · Les reescriptures de WebFinger van
   davant de la de l'SPA (Firebase aplica la primera que casa), i la de l'SPA
   continua l'última i ara deixa fora també /.well-known/ (vegeu la prova de
   WebFinger, més avall).
   O4-CLAUDE-3 · O3-GEMINI-1 (261102) hi afig /opendata/ i /nodeinfo/: com a
   /ap/, un fitxer que no és al build dona el 404 de Firebase, mai l'index.html
   amb 200 etiquetat de JSON per les capçaleres d'eixos camins (prova de
   /opendata/ i de /ap/, més avall).
   P0-CONSOLIDACIO-3-CATEDRES · I /md/, la còpia Markdown de la Wiki que enllaça
   llms.txt: un .md que no és al build dona 404, no l'index.html (prova de /md/, més avall). */
/* Onada 261201 (build 33 OTA) · I /ota/: un manifest o un zip OTA absent dona 404, mai l'index.html amb un 200. */
test('la reescriptura de l’SPA, l’última i sense assets, fonts, /ap/, /opendata/, /nodeinfo/, /.well-known/, /md/ ni /ota/; davant, les de WebFinger', () => {
  expect(hosting.rewrites.at(-1)).toEqual({ source: '!/@(assets|fonts|ap|opendata|nodeinfo|.well-known|md|ota)/**', destination: '/index.html' });
  /* Decisió del Mestre del 31-10-2026 (Ronda 2): només el projecte i La Torre
     (amb el seu àlies) es troben per WebFinger; cap poble de mostra. */
  expect(hosting.rewrites.slice(0, -1).map((r) => [Object.keys(r).sort(), r.destination])).toEqual([
    [['destination', 'regex'], '/.well-known/webfinger/socdepoble.json'],
    [['destination', 'regex'], '/.well-known/webfinger/la-torre-de-les-macanes.json'],
    [['destination', 'regex'], '/.well-known/webfinger/la-torre-de-les-macanes.json']
  ]);
});

/* Gauntlet 261030, cicle 2 (federacio) · Firebase casa reescriptures i
   capçaleres amb globs de minimatch (el motor de superstatic) contra el camí
   de la petició. path.matchesGlob de Node fa servir el mateix minimatch, però sense
   negació: el «!» inicial s'inverteix ací, com fa minimatch. Els camins de
   les proves van en minúscules (a macOS, Node casa sense caixa). */
const casaGlob = (glob, cami) => {
  let patro = glob;
  let negat = false;
  while (patro.startsWith('!')) { patro = patro.slice(1); negat = !negat; }
  return path.matchesGlob(cami, patro) !== negat;
};
/* Una regla amb «regex» (RE2 a Firebase) s'avalua ací amb RegExp i la
   bandera u, com fa superstatic (el motor de l'emulador de Firebase) quan no
   té l'enllaç natiu d'RE2; els modificadors (?i:…) són RE2 i també JavaScript
   (V8 12.5+, Node 23+). */
const casaRegla = (regla, cami) => (regla.regex ? new RegExp(regla.regex, 'u').test(cami) : casaGlob(regla.source, cami));
const reescritA = (cami) => hosting.rewrites.find((r) => casaRegla(r, cami))?.destination;

test('les capçaleres: CSP a tot el lloc, no-cache a l’HTML, CORS als assets i immutable als hashos', () => {
  const regla = (font) => hosting.headers.find((r) => r.source === font || r.regex === font);
  const csp = regla('**').headers.find((h) => h.key === 'Content-Security-Policy').value;
  expect(csp).toMatch(/script-src 'self';/);
  expect(csp).toMatch(/object-src 'none'/);
  // M-01 · La CSP continua sent la primera; les tres de conformitat, darrere, en este ordre.
  // Onada R26 (VIG-09 de la porta Tellado) · HSTS d'un any només per a l'apex, la mateixa política que
  // ja servix Firebase: includeSubDomains i preload afecten els subdominis de SiteGround i són decisió del Mestre.
  expect(regla('**').headers.map((h) => h.key)).toEqual([
    'Content-Security-Policy', 'X-Content-Type-Options', 'Referrer-Policy', 'Permissions-Policy', 'Strict-Transport-Security'
  ]);
  const hsts = regla('**').headers.find((h) => h.key === 'Strict-Transport-Security').value;
  expect(hsts).toBe('max-age=31536000');
  expect(hsts).not.toMatch(/includeSubDomains|preload/i);
  expect(regla('!/@(assets|fonts)/**').headers).toEqual([{ key: 'Cache-Control', value: 'no-cache' }]);
  expect(regla('/assets/**').headers.map((h) => h.key)).toEqual([
    'Access-Control-Allow-Origin', 'Access-Control-Expose-Headers', 'Access-Control-Allow-Headers'
  ]);
  expect(regla('^/assets/[^/]+-[A-Za-z0-9_-]{8}\\.(js|mjs|css|woff2?)$').headers)
    .toEqual([{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }]);
  // Cap no-store a l'HTML estàtic: només l'adaptador d'edge, adormit, el posa.
  expect(JSON.stringify(hosting.headers)).not.toMatch(/no-store/);
});

/* M-01 · Les tres capçaleres de conformitat, a tot el lloc i amb el mateix
   valor a firebase.json i a vercel.json. La CSP, byte a byte la de sempre, la
   fixa AdjuntXat.porta.test.js (paritat entre els dos fitxers i la meta). */
const vercel = JSON.parse(readFileSync(path.join(process.cwd(), 'vercel.json'), 'utf8'));
const CAPCALERES_GLOBALS = Object.freeze({
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(self), microphone=(self), geolocation=(self)'
});
const valors = (regla) => Object.fromEntries(regla.headers.map((h) => [h.key, h.value]));

test('M-01 · nosniff, Referrer-Policy i Permissions-Policy a la regla global, iguals a Firebase i a Vercel', () => {
  const firebase = valors(hosting.headers.find((r) => r.source === '**'));
  const vercelGlobal = valors(vercel.headers.find((r) => r.source === '/(.*)'));
  for (const [clau, valor] of Object.entries(CAPCALERES_GLOBALS)) {
    expect(firebase[clau], clau).toBe(valor);
    expect(vercelGlobal[clau], clau).toBe(valor);
  }
  // Una sola regla global a cada fitxer, i cap altra regla no repetix estes tres.
  expect(hosting.headers.filter((r) => r.source === '**')).toHaveLength(1);
  expect(vercel.headers.filter((r) => r.source === '/(.*)')).toHaveLength(1);
  for (const r of hosting.headers.filter((r) => r.source !== '**')) {
    for (const clau of Object.keys(CAPCALERES_GLOBALS)) expect(valors(r)[clau], `${r.source ?? r.regex} · ${clau}`).toBeUndefined();
  }
  // A Vercel, els tres fitxers estàtics ja portaven nosniff (recursosEstatics.test.js): el mateix valor, cap conflicte.
  for (const r of vercel.headers.filter((r) => r.source !== '/(.*)' && 'X-Content-Type-Options' in valors(r))) {
    expect(valors(r)['X-Content-Type-Options'], r.source).toBe('nosniff');
  }
  // Cap valor amb CR o LF ni amb caràcters de control: una capçalera trencada tomba la resposta.
  for (const valor of Object.values({ ...firebase, ...vercelGlobal })) expect(valor).not.toMatch(/[\u0000-\u001f\u007f]/u);
});

/* El perquè de cada permís, lligat al codi: si algú porta la càmera a
   getUserMedia, o la geolocalització a un iframe d'un altre origen, esta
   prova demana revisar la política abans de desplegar. */
test('M-01 · Permissions-Policy: el micròfon és de les notes de veu, la càmera no passa per getUserMedia i cap origen de tercers', () => {
  const politica = valors(hosting.headers.find((r) => r.source === '**'))['Permissions-Policy'];
  const directives = Object.fromEntries(politica.split(',').map((d) => d.trim()).map((d) => {
    const m = /^([a-z-]+)=\((.*)\)$/.exec(d);
    expect(m, d).not.toBeNull();
    return [m[1], m[2].split(/\s+/).filter(Boolean)];
  }));
  expect(directives).toEqual({ camera: ['self'], microphone: ['self'], geolocation: ['self'] });
  // Cap origen explícit: l'amfitrió de Sollutia incrusta un script, no un iframe del nostre origen.
  expect(politica).not.toMatch(/https?:/);
  const llig = (ruta) => readFileSync(path.join(process.cwd(), ruta), 'utf8');
  // microphone=(self): les notes de veu demanen només àudio.
  expect(llig('src/sections/xat/adjuntLocal.js')).toMatch(/mediaDevices\.getUserMedia\(\{ audio: true \}\)/);
  // La captura actual continua sent l'input natiu; camera=(self) conserva l'àmbit propi del Pla.
  expect(llig('src/sections/xat/components/ControlsAdjunt.jsx')).toMatch(/type="file"[^>]*capture="environment"/);
  // I cap getUserMedia amb vídeo a tot src/ (fora de les proves).
  const arrel = path.join(process.cwd(), 'src');
  const ambVideo = readdirSync(arrel, { recursive: true })
    .filter((f) => /\.jsx?$/.test(f) && !/\.test\.jsx?$/.test(f))
    .filter((f) => /getUserMedia\([^)]*video/.test(readFileSync(path.join(arrel, f), 'utf8')));
  expect(ambVideo).toEqual([]);
});

/* P1-23 (ordre del Mestre del 30-10-2026, NLnet NGI Fediversity) · Els JSON-LD
   estàtics de la federació (/ap/actors|outbox|followers|objectes/…, els emet
   el build web: tooling/vite/federacio-iaia.mjs) ixen com a ActivityStreams,
   amb CORS obert i una memòria cau curta. La regla és l'ÚLTIMA: Firebase
   recorre totes les regles de capçaleres i, per a la mateixa clau, aplica la
   darrera que casa (github.com/firebase/firebase-tools/issues/8917 i
   /issues/9467, resposta del mantenidor);
   així el seu Cache-Control mana sobre el no-cache de «!/@(assets|fonts)/**».
   Els fitxers estàtics van abans que la reescriptura de l'SPA. Cap JRD fix a
   /.well-known/webfinger (un fitxer estàtic no veu ?resource=): el WebFinger
   del lloc estàtic va per host-meta (prova de WebFinger, més avall).
   Gauntlet 261030, cicle 2 (federacio) · La reescriptura de l'SPA NO cobrix
   /ap/: un actor, objecte o outbox que no és al build (un slug esborrat, un
   objecte retirat, una errata d'un servidor remot) dona el 404 de Firebase,
   com el connector de dev (federacio-iaia.mjs) i l'nginx de flake.nix
   («try_files $uri =404»). Abans, el glob negat «!/@(assets|fonts)/**» hi
   casava: l'index.html eixia amb 200 i, com que les capçaleres casen pel
   camí de la petició, etiquetat application/activity+json, CORS * i 5 minuts
   de memòria cau pública. Ho avalua el glob, no la cadena del JSON. */
test('P1-23 · /ap/**: application/activity+json, CORS i Cache-Control curt, l’última regla i res més', () => {
  const regla = hosting.headers.at(-1);
  expect(regla).toEqual({
    source: '/ap/**',
    headers: [
      { key: 'Content-Type', value: 'application/activity+json; charset=utf-8' },
      { key: 'Access-Control-Allow-Origin', value: '*' },
      { key: 'Cache-Control', value: 'public, max-age=300' }
    ]
  });
  expect(hosting.headers.filter((r) => r.source === '/ap/**')).toHaveLength(1);
  // Cap altra regla posa Content-Type fora de la federació: /ap/**, el host-meta, els JRD de WebFinger i NodeInfo,
  // i (O4-CLAUDE-3) les dades obertes, davant de /ap/** (prova de /opendata/, més avall). Inventari exacte a propòsit:
  // G-D-01: la regla pròpia d'ActivityStreams és darrere de la de JSON.
  // R8-L2 (Onada R9, ordre del Mestre del 261106): les sumes .sha256, en text pla (prova pròpia, més avall).
  // P0-CONSOLIDACIO-3-CATEDRES: la còpia Markdown de la Wiki, en text/markdown (prova pròpia, més avall).
  // v1.2.26 (IDEA-364): i la subcarpeta de skills, amb el seu índex JSON (la mateixa prova pròpia).
  // Onada 261201 (build 33): el Content-Type JSON de l'AASA (IOS-04) i els tres de l'OTA autoallotjada (manifest, zip i
  // SHA512SUMS), amb «source» glob: la porta anti-factura només admet un subconjunt RE2 fitat de «regex» (Gauntlet C1-PUB-01).
  expect(hosting.headers.filter((r) => r.headers.some((h) => h.key === 'Content-Type')).map((r) => r.source ?? 'regex:webfinger'))
    .toEqual(['/.well-known/host-meta', 'regex:webfinger', '/.well-known/nodeinfo', '/.well-known/apple-app-site-association',
      '/ota/v2/*/*/manifest.*.json', '/ota/v2/*/*/*/bundle.zip', '/ota/v2/*/*/*/SHA512SUMS', '/.well-known/security.txt', '/nodeinfo/2.1.json',
      '/opendata/*.jsonld', '/opendata/*.json', '/opendata/activitystreams.json', '**/*.sha256', '/md/*.md',
      '/md/skills/*.md', '/md/skills/index.json', '/llms-full.txt', '/SECURITY.md', '/ap/**']);
  // Cap redirecció (Onada v1.2.16: ja no n'hi ha cap; les de l'APK s'han retirat) ni cap reescriptura casa amb /ap/:
  // ni els camins que el build publica ni els que no hi són (Firebase hi torna el seu 404).
  for (const cami of [
    '/ap/', '/ap/actors/socdepoble.json', '/ap/actors/ningu.json', '/ap/outbox/ningu.json',
    '/ap/followers/ningu.json', '/ap/inbox/ningu', '/ap/objectes/socdepoble/no-existix.json', '/ap/col-leccio-futura/x.json'
  ]) {
    expect((hosting.redirects ?? []).filter((r) => casaGlob(r.source, cami)), cami).toEqual([]);
    expect(reescritA(cami), cami).toBeUndefined();
    expect(casaGlob('/ap/**', cami), cami).toBe(true);
  }
  // Les rutes de l'app continuen a l'SPA, també les que comencen per «ap» sense ser /ap/ (RutaApps viu a /app/*).
  for (const cami of ['/', '/xat', '/fedivers', '/fediversity', '/pobles/la-torre', '/app', '/app/xat', '/app/bar/tpv', '/apps']) {
    expect(reescritA(cami), cami).toBe('/index.html');
  }
  for (const cami of ['/assets/index-abcdef12.js', '/fonts/x.woff2']) expect(reescritA(cami), cami).toBeUndefined();
  // I cap ruta del router no viu davall de /ap/: Firebase li tornaria 404.
  expect(readFileSync(path.join(process.cwd(), 'src/app/App.jsx'), 'utf8')).not.toMatch(/path="\/?ap(?:\/|")/);
});

/* IDEA-384 · El corpus pla té tipus explícit, sense canviar l'última regla ActivityPub. */
test('IDEA-384 · llms-full té text/plain UTF-8 només en la seua ruta i conserva la CSP', () => {
  const headersAt = cami => Object.fromEntries(hosting.headers.filter(r => casaRegla(r, cami))
    .flatMap(r => r.headers.map(h => [h.key, h.value])));
  const caps = headersAt('/llms-full.txt');
  expect(caps['Content-Type']).toBe('text/plain; charset=utf-8');
  expect(caps['X-Content-Type-Options']).toBe('nosniff');
  expect(caps['Content-Security-Policy']).toContain("script-src 'self';");
  for (const cami of ['/projecte', '/llms-full.txt.extra', '/carpeta/llms-full.txt'])
    expect(headersAt(cami)['Content-Type']).toBeUndefined();
  expect(headersAt('/ap/actors/socdepoble.json')['Content-Type']).toBe('application/activity+json; charset=utf-8');
});

/* O4-CLAUDE-3 · Les dades obertes del poble (O3-GEMINI-1, 261102: fitxers a
   public/opendata/, exportador src/data/exportaMunicipiOpenData.js). El
   JSON-LD ix com a application/ld+json i el JSON com a application/json, amb
   CORS obert i la mateixa memòria cau curta que /ap/**. Com que Firebase
   aplica, per a cada clau, la darrera regla que casa (prova de /ap/**), les
   dues regles van darrere de «!/@(assets|fonts)/**», perquè el seu
   Cache-Control mane sobre el no-cache, i davant de /ap/**, que continua sent
   l'última (/ap/ i /opendata/ no es trepitgen: l'ordre entre elles no canvia
   cap resposta). Els dos globs tampoc es trepitgen («*.json» no casa amb
   «x.jsonld») i «*» no travessa «/»: per això public/opendata/ ha de ser pla.
   Els .md (llicencies.md, memoria.md) no porten regla pròpia, només les
   globals. Com a /ap/, un camí que no és al build dona el 404 de Firebase. */
test('O4-CLAUDE-3 · /opendata/: JSON-LD i JSON amb tipus, CORS i memòria cau curta, darrere del no-cache i davant de /ap/**', () => {
  const posicio = (font) => hosting.headers.findIndex((r) => r.source === font);
  const DADES_OBERTES = { '/opendata/*.jsonld': 'application/ld+json; charset=utf-8', '/opendata/*.json': 'application/json; charset=utf-8' };
  for (const [font, tipus] of Object.entries(DADES_OBERTES)) {
    expect(hosting.headers.filter((r) => r.source === font), font).toEqual([{
      source: font,
      headers: [
        { key: 'Content-Type', value: tipus },
        { key: 'Access-Control-Allow-Origin', value: '*' },
        { key: 'Cache-Control', value: 'public, max-age=300' }
      ]
    }]);
    expect(posicio(font), font).toBeGreaterThan(posicio('!/@(assets|fonts)/**'));
    expect(posicio(font), font).toBeLessThan(posicio('/ap/**'));
  }
  // Les capçaleres efectives, com les aplica Firebase: per a cada clau, la darrera regla que casa.
  const efectives = (cami) => Object.fromEntries(hosting.headers.filter((r) => casaRegla(r, cami)).flatMap((r) => r.headers.map((h) => [h.key, h.value])));
  const fitxers = readdirSync(path.join(process.cwd(), 'public', 'opendata'), { withFileTypes: true });
  // Pla: cap subcarpeta, que els globs d'un sol nivell deixarien sense tipus ni CORS.
  expect(fitxers.filter((f) => !f.isFile()).map((f) => f.name)).toEqual([]);
  const ambRegla = fitxers.map((f) => f.name).filter((nom) => /\.json(?:ld)?$/.test(nom));
  expect(ambRegla).toEqual(expect.arrayContaining(['municipi.jsonld', 'manifest.json']));
  /* O6 · G-D-01 tancat: el tipus servit és exactament el mediatype declarat
     al manifest, també per a ActivityStreams. La regla específica passa
     després de la genèrica JSON i abans de /ap/**. */
  expect(posicio('/opendata/activitystreams.json')).toBeGreaterThan(posicio('/opendata/*.json'));
  expect(posicio('/opendata/activitystreams.json')).toBeLessThan(posicio('/ap/**'));
  expect(hosting.headers.filter(r => r.source === '/opendata/activitystreams.json')).toHaveLength(1);
  const manifest = JSON.parse(readFileSync(path.join(process.cwd(), 'public', 'opendata', 'manifest.json'), 'utf8'));
  const declarats = Object.fromEntries(manifest.resources.map((recurs) => [recurs.path, `${recurs.mediatype}; charset=utf-8`]));
  for (const nom of ambRegla) {
    const cami = `/opendata/${nom}`;
    const deLaRegla = DADES_OBERTES[nom.endsWith('.jsonld') ? '/opendata/*.jsonld' : '/opendata/*.json'];
    const tipus = declarats[nom] ?? deLaRegla;
    expect(efectives(cami), cami).toMatchObject({
      'Access-Control-Allow-Origin': '*',
      'Cache-Control': 'public, max-age=300'
    });
    expect(efectives(cami)['Content-Type'], cami).toBe(tipus);
    // La CSP i les tres de conformitat de la regla global continuen.
    expect(Object.keys(efectives(cami)), cami).toEqual(expect.arrayContaining(['Content-Security-Policy', ...Object.keys(CAPCALERES_GLOBALS)]));
    // Una sola regla de dades obertes per camí.
    expect(Object.keys(DADES_OBERTES).filter((font) => casaGlob(font, cami)), cami).toHaveLength(1);
  }
  // Cap camí de /opendata/ ni de /nodeinfo/ cau a l'SPA: el que no és al build, 404 de Firebase.
  for (const cami of ['/opendata/', '/opendata/municipi.jsonld', '/opendata/manifest.json', '/opendata/no-existix.json',
    '/opendata/no-existix.jsonld', '/opendata/llicencies.md', '/nodeinfo/2.1.json', '/nodeinfo/2.0.json']) {
    expect(reescritA(cami), cami).toBeUndefined();
  }
  // Les rutes de l'app que només comencen igual continuen a l'SPA.
  for (const cami of ['/opendatax', '/nodeinfox', '/descarregues', '/page/descarregues']) expect(reescritA(cami), cami).toBe('/index.html');
  // I cap ruta del router no viu davall de /opendata/ ni de /nodeinfo/: Firebase li tornaria 404.
  expect(readFileSync(path.join(process.cwd(), 'src/app/App.jsx'), 'utf8')).not.toMatch(/path="\/?(?:opendata|nodeinfo)(?:\/|")/);
});

/* R8-L2 (Onada R9, ordre del Mestre del 261106) · Firebase servia la suma
   /opendata/…20261103.zip.sha256 com a text/html quan el client negociava
   gzip, i com a text/plain sense compressió (lectures amb curl i fetch de
   l'informe del 261106, R8-L2, i de la verificadora de R9). La causa no s'ha
   comprovat.
   Una regla pròpia, «**\/*.sha256», hi posa
   text/plain; charset=utf-8 a qualsevol carpeta. Com les dades obertes, va
   davant de /ap/**, que continua sent l'última; cap altra regla no posa
   Content-Type a un .sha256, de manera que la darrera que casa és esta. */
test('R8-L2 · cada .sha256 publicat ix com a text/plain; charset=utf-8, sense tocar cap altre camí', () => {
  const regles = hosting.headers.filter((r) => r.source === '**/*.sha256');
  expect(regles).toEqual([{ source: '**/*.sha256', headers: [{ key: 'Content-Type', value: 'text/plain; charset=utf-8' }] }]);
  const posicio = (font) => hosting.headers.findIndex((r) => r.source === font);
  expect(posicio('**/*.sha256')).toBeGreaterThan(posicio('!/@(assets|fonts)/**'));
  expect(posicio('**/*.sha256')).toBeLessThan(posicio('/ap/**'));
  const efectives = (cami) => Object.fromEntries(hosting.headers.filter((r) => casaRegla(r, cami)).flatMap((r) => r.headers.map((h) => [h.key, h.value])));
  const publics = readdirSync(path.join(process.cwd(), 'public'), { recursive: true })
    .map((f) => `/${String(f).split(path.sep).join('/')}`)
    .filter((f) => f.endsWith('.sha256'));
  expect(publics).toContain('/opendata/dades-obertes-la-torre-de-les-macanes-20261103.zip.sha256');
  for (const cami of [...publics, '/opendata/a.zip.sha256', '/assets/x.sha256', '/x.sha256']) {
    expect(efectives(cami)['Content-Type'], cami).toBe('text/plain; charset=utf-8');
    // La CSP i les tres de conformitat de la regla global continuen.
    expect(Object.keys(efectives(cami)), cami).toEqual(expect.arrayContaining(['Content-Security-Policy', ...Object.keys(CAPCALERES_GLOBALS)]));
  }
  // El fitxer continua sent estàtic: /opendata/ no cau a l'SPA.
  expect(reescritA('/opendata/dades-obertes-la-torre-de-les-macanes-20261103.zip.sha256')).toBeUndefined();
  // Els altres tipus no canvien: el ZIP, el JSON, el JSON-LD i ActivityStreams.
  for (const cami of ['/opendata/dades-obertes-la-torre-de-les-macanes-20261103.zip', '/opendata/manifest.json',
    '/opendata/municipi.jsonld', '/opendata/activitystreams.json', '/ap/actors/socdepoble.json', '/index.html', '/assets/index-abcdef12.js']) {
    expect(hosting.headers.filter((r) => r.source === '**/*.sha256').some((r) => casaRegla(r, cami)), cami).toBe(false);
  }
});

/* P0-CONSOLIDACIO-3-CATEDRES (Emowe/Tellado) · public/md/<slug>.md, la còpia
   Markdown de la Wiki que enllaça llms.txt (tooling/seo/genera-llms.mjs), ix com
   a text/markdown en UTF-8 amb la CSP i les capçaleres globals, i un .md que no
   hi és dona el 404 de Firebase, mai l'index.html de l'SPA amb 200.
   v1.2.26 (IDEA-364, C26-4) · La subcarpeta public/md/skills/ (tooling/wiki/lib/public-skills.mjs) és
   part de la mateixa projecció: /md/skills/<nom>.md en text/markdown i /md/skills/index.json, el que
   llig useSkillsPubliques.js, en JSON UTF-8. Es recorre la carpeta sencera: un directori no és cap camí
   servit, i el glob «*» de Firebase no travessa la barra (/md/*.md no cobrix /md/skills/x.md). */
const MD_PUBLIC = path.join(process.cwd(), 'public/md');
function fitxersDeMd(dir = MD_PUBLIC, prefix = '/md') {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { withFileTypes: true }).filter((e) => !e.name.startsWith('.')).flatMap((e) => (
    e.isDirectory() ? fitxersDeMd(path.join(dir, e.name), `${prefix}/${e.name}`) : [`${prefix}/${e.name}`]));
}
test('P0-CONSOLIDACIO-3-CATEDRES · /md/*.md: text/markdown; charset=utf-8, sense SPA, davant de /ap/**', () => {
  const regles = hosting.headers.filter((r) => /^\/md\//.test(r.source ?? ''));
  expect(regles).toEqual([
    { source: '/md/*.md', headers: [{ key: 'Content-Type', value: 'text/markdown; charset=utf-8' }] },
    { source: '/md/skills/*.md', headers: [{ key: 'Content-Type', value: 'text/markdown; charset=utf-8' }] },
    { source: '/md/skills/index.json', headers: [{ key: 'Content-Type', value: 'application/json; charset=utf-8' }] }
  ]);
  const posicio = (font) => hosting.headers.findIndex((r) => r.source === font);
  for (const { source } of regles) expect(posicio(source), source).toBeLessThan(posicio('/ap/**'));
  const efectives = (cami) => Object.fromEntries(hosting.headers.filter((r) => casaRegla(r, cami)).flatMap((r) => r.headers.map((h) => [h.key, h.value])));
  const tipus = (cami) => (cami.endsWith('.json') ? 'application/json; charset=utf-8' : 'text/markdown; charset=utf-8');
  const publics = fitxersDeMd();
  expect(publics.length).toBeGreaterThan(0);
  expect(publics).toContain('/md/skills/index.json');
  for (const cami of [...publics, '/md/no-existix.md', '/md/skills/no-existix.md']) {
    // La projecció només escriu Markdown i l'índex de skills: cap altre tipus de fitxer a /md.
    expect(/^\/md\/(?:[^/]+\.md|skills\/[^/]+\.md|skills\/index\.json)$/.test(cami), cami).toBe(true);
    expect(efectives(cami)['Content-Type'], cami).toBe(tipus(cami));
    expect(Object.keys(efectives(cami)), cami).toEqual(expect.arrayContaining(['Content-Security-Policy', ...Object.keys(CAPCALERES_GLOBALS)]));
    expect(reescritA(cami), cami).toBeUndefined();
  }
  // Les rutes de l'app que només comencen igual continuen a l'SPA, i cap altre camí no pren text/markdown.
  for (const cami of ['/mdx', '/mur', '/llms.txt', '/opendata/llicencies.md', '/md/index.json', '/md/skills.json', '/md/skills/sub/x.md']) {
    expect(regles.some((r) => casaRegla(r, cami)), cami).toBe(false);
  }
  expect(reescritA('/mdx')).toBe('/index.html');
  expect(readFileSync(path.join(process.cwd(), 'src/app/App.jsx'), 'utf8')).not.toMatch(/path="\/?md(?:\/|")/);
});

/* v1.2.26 · D4 Opció B (C26-4, Gauntlet #2) · Un esborrany de la Wiki es llig a /wikidepoble amb el bàner i
   el noindex, però no té còpia a /md. Consumidors reals de public/md (grep a src, tooling i wordpress-plugin):
   l'llms.txt (que ja no enllaça cap esborrany), la porta de coherència editorial i les proves; el client pinta
   wikiManifest i el connector WordPress i l'app nativa no porten public/md. Una línia «Robots: noindex»
   dins del Markdown no és cap senyal HTTP: l'esborrany no té fitxer, i el que respon /md/<esborrany>.md depén
   de l'amfitrió, sense cap X-Robots-Tag en cap dels cinc:
     · Firebase (firebase.json): la reescriptura de l'SPA exclou /md/ (!/@(…|md)/**): el 404 de Firebase (esta prova);
     · Vercel (vercel.json): els fitxers que existixen van davant de les reescriptures, i la de l'SPA exclou md/ des de
       v1.2.26 (D5): el 404 de Vercel (prova següent). Abans, un /md/ absent rebia index.html amb un 200;
     · Apache (public/.htaccess, que viatja a dist): la reescriptura de l'SPA exclou ^/md/ (D5): el 404 d'Apache;
     · nginx de flake.nix: la location /md/ fa try_files $uri =404 (D5), i la prova de la VM ho assegura;
     · public/_headers i public/_redirects (amfitrions de tipus Netlify): cap regla de /md/ i cap reescriptura
       indiscriminada a index.html (opendata-fediversity.test.mjs); un fitxer absent rep la resposta per defecte de
       l'amfitrió, que cap prova d'este repositori no fixa.
   Les adreces que l'llms.txt anterior havia anunciat ixen de l'índex. */
/* Integrador C1-3 (D5, verificador R2-5/R2-6, P1) · Apache i nginx tampoc no reescriuen un /md/ absent a la
   closca: el text de la configuració ho fixa (la VM de flake.nix no s'executa en esta bateria). */
test('D5 · Apache (public/.htaccess) i nginx (flake.nix) no reescriuen cap /md/ absent a index.html', () => {
  const htaccess = readFileSync(path.join(process.cwd(), 'public/.htaccess'), 'utf8');
  const iExclusio = htaccess.indexOf('RewriteCond %{REQUEST_URI} !^/md/');
  expect(iExclusio).toBeGreaterThan(-1);
  expect(htaccess.indexOf('RewriteRule . /index.html [L]')).toBeGreaterThan(iExclusio);
  const flake = readFileSync(path.join(process.cwd(), 'flake.nix'), 'utf8');
  expect(flake).toMatch(/"\/md\/" = \{\s*tryFiles = "\$uri =404";/);
  expect(flake).toContain('assert codi("/md/no-existix.md") == "404"');
  expect(flake).toContain('assert codi("/mdx") == "200"');
});

test('D4 Opció B · cap esborrany de la Wiki té còpia a /md, i cada /md/*.md és un document indexable de l’llms.txt', async () => {
  const { wikiManifest } = await import('../data/wikiManifest.js');
  const esborranys = wikiManifest.items.filter((i) => i.noindex === true || i.attributes?.status === 'esborrany').map((i) => i.id);
  expect(esborranys.length).toBeGreaterThan(0);
  const documents = readdirSync(MD_PUBLIC).filter((nom) => nom.endsWith('.md'));
  const textos = documents.map((nom) => readFileSync(path.join(MD_PUBLIC, nom), 'utf8'));
  for (const id of esborranys) {
    expect(textos.some((text) => text.includes(`- Document a la Wiki de Poble: https://socdepoble.org/wikidepoble?item=${id}\n`)), id).toBe(false);
  }
  expect(textos.some((text) => /^- (?:Robots: noindex|Estat: esborrany)/m.test(text))).toBe(false);
  const llms = readFileSync(path.join(process.cwd(), 'public/llms.txt'), 'utf8');
  const enllacats = [...llms.matchAll(/\]\(https:\/\/socdepoble\.org\/md\/([^)/]+\.md)\)/g)].map((m) => m[1]).sort();
  expect(documents.sort()).toEqual(enllacats);
  for (const nom of documents) expect(reescritA(`/md/${nom}`), nom).toBeUndefined();
});

/* v1.2.26 · D5 · El mateix a Vercel: cap camí /md/… casa amb la reescriptura de l'SPA, ni un document publicat, ni
   l'adreça que tindria cada esborrany de slugIndex.json, ni un .md absent, ni la subcarpeta de skills. Amb un sol
   grup sense nom, el patró de path-to-regexp és la mateixa expressió ancorada (useSEO.test.jsx, Bloc 3.5.5). Les
   rutes de l'app que només comencen igual continuen a l'SPA, com a Firebase. */
test('D5 · Vercel: cap camí /md/… cau a la reescriptura de l’SPA; /mdx i /mur, sí', () => {
  expect(vercel.rewrites.slice(0, -1).map((r) => r.destination)).toEqual([
    '/.well-known/webfinger/socdepoble.json',
    '/.well-known/webfinger/la-torre-de-les-macanes.json'
  ]);
  const spa = vercel.rewrites.at(-1);
  expect(spa.destination).toBe('/index.html');
  const casaVercel = (cami) => new RegExp(`^${spa.source}$`).test(cami);
  const slugIndex = JSON.parse(readFileSync(path.join(process.cwd(), 'public/slugIndex.json'), 'utf8'));
  expect(slugIndex.length).toBeGreaterThan(fitxersDeMd().filter((cami) => /^\/md\/[^/]+\.md$/.test(cami)).length);
  const camins = [...fitxersDeMd(), ...slugIndex.map(({ slug }) => `/md/${slug}.md`),
    '/md/', '/md/no-existix.md', '/md/skills/', '/md/skills/no-existix.md', '/md/skills/sub/x.md', '/md/index.json'];
  for (const cami of camins) {
    expect(cami.startsWith('/md/'), cami).toBe(true);
    expect(casaVercel(cami), cami).toBe(false);
  }
  for (const cami of ['/mdx', '/mur', '/md', '/mur/md/x.md', '/page/md']) expect(casaVercel(cami), cami).toBe(true);
});

/* P1-23 · WebFinger al lloc estàtic (ordre del Mestre del 30-10-2026:
   @socdepoble@socdepoble.org i @latorredelesmacanes@socdepoble.org s'han de
   poder trobar des de Mastodon quan es desplegue). Fonts primàries:
   · Firebase Hosting (firebase.google.com/docs/hosting/full-config): ordre de
     resposta redireccions → contingut estàtic exacte → reescriptures (la
     primera que casa) → 404; «source» és un glob amb extglob i «regex», RE2;
     les capçaleres casen amb el camí de la petició ORIGINAL, abans de les
     reescriptures. No encamina per la consulta.
   · Mastodon (app/lib/webfinger.rb, branca main): si
     /.well-known/webfinger?resource=… torna 404, llig /.well-known/host-meta,
     pren el primer //xmlns:Link[@rel="lrdd"] i substituïx {uri} per
     acct:usuari@domini SENSE codificar-lo; un 200 que no és JSON (l'SPA) és
     un error i no hi ha alternativa. resolve_account_service.rb: si el subject
     no és el demanat (sense caixa), torna a preguntar UNA volta pel subject.
   Per això: /.well-known/webfinger (amb consulta o sense) NO cau a l'SPA i
   torna 404; host-meta i els JRD són estàtics (genera-federacio.mjs,
   fitxersWebFingerEstatic, emesos pel build); una reescriptura RE2 per compte
   porta el camí de la plantilla al JRD del seu actor, i un compte sense
   reescriptura dona 404, mai el JRD d'un altre. Glob amb un punt dins d'un
   extglob: el minimatch de superstatic 10 (l'emulador de firebase-tools
   15.34.1, minimatch 6.2.3) i el de Node l'exclouen; el minimatch 3 no. La
   simulació completa de l'algorisme de Mastodon és a
   src/config/firebaseHosting.webfinger.seguretat.test.js (pre-commit).
   Gauntlet 261030, cicle 4 (webfinger-404-sense-cors-a-firebase) · RFC 7033
   §5: el servidor MUST posar Access-Control-Allow-Origin a les respostes de
   WebFinger, i el 404 també n'és una. Abans només el portaven el host-meta i
   els JRD: el 404 de Firebase (la consulta per paràmetre, un compte que no hi
   és) eixia sense CORS i un client del navegador veia un error opac en lloc
   del 404; el servidor de desenvolupament (federacio-iaia.mjs) sí que el
   posava. Ara una regla sense Content-Type el posa a tot
   /.well-known/webfinger, i és l'única que el posa en eixos camins. */
test('P1-23 · WebFinger: /.well-known/webfinger torna 404 amb CORS, host-meta i els JRD amb tipus i CORS, i cada compte al seu JRD', () => {
  // Cap camí de /.well-known/ no cau a l'SPA (Firebase hi torna el seu 404); la resta de l'app, sí.
  for (const cami of ['/.well-known/webfinger', '/.well-known/webfinger/', '/.well-known/host-meta', '/.well-known/change-password',
    '/.well-known/webfinger/acct:ningu@socdepoble.org', '/.well-known/webfinger/acct:penaguila@socdepoble.org', '/.well-known/nodeinfo']) {
    expect(reescritA(cami), cami).toBeUndefined();
  }
  for (const cami of ['/', '/xat', '/fediversity', '/pobles/la-torre-de-les-macanes', '/well-known/webfinger', '/x.well-known']) {
    expect(reescritA(cami), cami).toBe('/index.html');
  }
  // Cada compte, en la forma de Mastodon («:» i «@» tal qual), codificada (%3A, %40, hex en qualsevol caixa) i en qualsevol caixa.
  const comptes = {
    socdepoble: '/.well-known/webfinger/socdepoble.json',
    'la-torre-de-les-macanes': '/.well-known/webfinger/la-torre-de-les-macanes.json',
    latorredelesmacanes: '/.well-known/webfinger/la-torre-de-les-macanes.json'
  };
  for (const [usuari, jrd] of Object.entries(comptes)) {
    for (const forma of [`acct:${usuari}@socdepoble.org`, `acct%3A${usuari}%40socdepoble.org`, `acct%3a${usuari}%40socdepoble.org`,
      `ACCT:${usuari.toUpperCase()}@SocDePoble.org`]) {
      expect(reescritA(`/.well-known/webfinger/${forma}`), forma).toBe(jrd);
    }
    // Cap variant que no siga eixe compte: ni un altre host, ni un sufix, ni la consulta.
    for (const dolenta of [`acct:${usuari}@socdepoble.org.example`, `acct:${usuari}@socdepoblexorg`, `acct:${usuari}x@socdepoble.org`,
      `acct:x${usuari}@socdepoble.org`, `acct:${usuari}@socdepoble.org/`, `${usuari}@socdepoble.org`, `acct:${usuari}`]) {
      expect(reescritA(`/.well-known/webfinger/${dolenta}`), dolenta).toBeUndefined();
    }
  }
  // Les capçaleres casen pel camí original: el JRD i el host-meta amb el seu tipus i CORS; un 404 no s'etiqueta com a JRD.
  const capcaleres = (cami) => Object.fromEntries(hosting.headers.filter((r) => casaRegla(r, cami)).flatMap((r) => r.headers.map((h) => [h.key, h.value])));
  const reglesAmbCors = (cami) => hosting.headers.filter((r) => casaRegla(r, cami) && r.headers.some((h) => h.key === 'Access-Control-Allow-Origin'));
  expect(capcaleres('/.well-known/host-meta')).toMatchObject({ 'Content-Type': 'application/xrd+xml; charset=utf-8', 'Access-Control-Allow-Origin': '*' });
  const jrds = [...Object.values(comptes), '/.well-known/webfinger/acct:latorredelesmacanes@socdepoble.org',
    '/.well-known/webfinger/acct%3ASocDePoble%40socdepoble.org'];
  for (const cami of jrds) {
    expect(capcaleres(cami), cami).toMatchObject({ 'Content-Type': 'application/jrd+json; charset=utf-8', 'Access-Control-Allow-Origin': '*' });
  }
  // Els 404 de WebFinger (la consulta per paràmetre, un compte que no hi és, un poble de mostra): CORS * (RFC 7033 §5) i cap tipus JRD.
  const nos = ['/.well-known/webfinger', '/.well-known/webfinger/', '/.well-known/webfinger/acct:ningu@socdepoble.org',
    '/.well-known/webfinger/acct%3Aningu%40socdepoble.org', '/.well-known/webfinger/acct:penaguila@socdepoble.org', '/.well-known/webfinger/penaguila.json',
    '/.well-known/webfinger/acct:sella@socdepoble.org', '/.well-known/webfinger/poble-desconegut.json'];
  for (const cami of nos) {
    expect(capcaleres(cami)['Content-Type'], cami).toBeUndefined();
    expect(capcaleres(cami)['Access-Control-Allow-Origin'], cami).toBe('*');
  }
  // Una sola regla posa el CORS a cada camí de WebFinger (cap clau repetida); fora de WebFinger i del host-meta, cap CORS a /.well-known/.
  for (const cami of [...jrds, ...nos]) expect(reglesAmbCors(cami), cami).toHaveLength(1);
  for (const cami of ['/.well-known/change-password', '/.well-known/webfingerx', '/.well-known/webfinger.json']) {
    expect(capcaleres(cami), cami).not.toHaveProperty('Content-Type');
    expect(capcaleres(cami), cami).not.toHaveProperty('Access-Control-Allow-Origin');
  }
  // flake.nix pren la regla dels actius immutables amb «lib.findFirst (r: r ? regex)»: la dels JRD (també regex) va després.
  expect(hosting.headers.find((r) => typeof r.regex === 'string').headers).toEqual([{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }]);
});

/* P1-23 · «ignore» no deixa fora .well-known/. Dues lectures, i les dues el
   publiquen:
   · la de firebase-tools 15.34.1 (la fixada per a desplegar), lib/listFiles.js:
     glob 10 sync('**', { dot: true, nodir: true, ignore }), amb el «nonegate»
     de glob als patrons d'ignore. Un fitxer queda fora si un patró casa amb el
     seu camí: «**\/.*» només casa si l'ÚLTIM segment comença per punt, i
     «!.well-known» és literal (cap fitxer comença per «!»). Comprovat amb el
     listFiles de veres: .well-known/host-meta i els JRD hi són; .DS_Store no.
   · la de la documentació («same way that Git handles .gitignore»): «**\/.*»
     trauria el directori .well-known sencer, i «!.well-known», darrere, el
     torna a incloure (l'últim patró que casa mana).
   O4-CLAUDE-3 · I _headers i _redirects de l'arrel (O3-GEMINI-1), que són de
   Netlify i Cloudflare Pages, tampoc: casen literalment amb les dues lectures.
   Les dades obertes i NodeInfo sí que es publiquen. */
// Lectura de glob (nonegate): un patró sense «!» que casa amb el camí; «**\/.*» exigix un punt a l'inici de l'últim segment.
const ignoratGlob = (fitxer) => hosting.ignore.filter((p) => !p.startsWith('!')).some((p) => (p === '**/.*'
  ? fitxer.split('/').at(-1).startsWith('.') : path.matchesGlob(fitxer, p)));
// Lectura de .gitignore: per a cada directori del camí i el fitxer, l'últim patró que hi casa mana; un directori fora treu el que conté.
const ignoratGit = (fitxer) => {
  const trossos = fitxer.split('/');
  return trossos.some((_, i) => {
    const cami = trossos.slice(0, i + 1).join('/');
    let fora = false;
    for (const patro of hosting.ignore) {
      const negat = patro.startsWith('!');
      const net = negat ? patro.slice(1) : patro;
      if (path.matchesGlob(cami, net) || path.matchesGlob(cami, `**/${net}`)) fora = !negat;
    }
    return fora;
  });
};

test('P1-23 · ignore: .well-known/ es desplega amb les dues lectures (glob de firebase-tools i .gitignore); la resta de fitxers amb punt, _headers i _redirects, no', () => {
  const publicats = ['.well-known/host-meta', '.well-known/webfinger/socdepoble.json', '.well-known/webfinger/la-torre-de-les-macanes.json', 'index.html', 'ap/actors/socdepoble.json',
    'opendata/municipi.jsonld', 'opendata/manifest.json', 'nodeinfo/2.1.json'];
  const amagats = ['.DS_Store', 'ap/.DS_Store', '.env', '_headers', '_redirects'];
  // Les dues entrades no són mortes: public/ porta els dos fitxers i Vite els copia a dist/.
  for (const fitxer of ['_headers', '_redirects']) expect(existsSync(path.join(process.cwd(), 'public', fitxer)), fitxer).toBe(true);
  for (const fitxer of publicats) expect([fitxer, ignoratGlob(fitxer), ignoratGit(fitxer)]).toEqual([fitxer, false, false]);
  for (const fitxer of amagats) expect([fitxer, ignoratGlob(fitxer), ignoratGit(fitxer)]).toEqual([fitxer, true, true]);
});

/* Onada v1.2.6 (ordre del Mestre del 17-11-2026: «verificant que cap descàrrega d'APK dispare
   costos en Firebase Hosting») · L'APK públic (107.283.534 B, HEAD a socdepoble.cat del
   17-11-2026) es copia a dist/descarregues/ amb publica-tot.mjs --publica-apk perquè l'rsync de
   dist/ el porte al Node 0; Firebase NO el puja i redirigix (302) les seues adreces canòniques de
   socdepoble.org a la mateixa ruta del mirall, https://socdepoble.cat (Caddy darrere de
   Cloudflare). Firebase avalua les redireccions ABANS del contingut estàtic
   (firebase.google.com/docs/hosting/full-config, ordre de resposta; superstatic 10, el motor de
   l'emulador de firebase-tools 15.34.1, fa protect → redirects → headers → files → rewrites).
   · Noms exactes, no «/descarregues/:fitxer» ni «descarregues/**»: dist/descarregues/ també
     porta l'index.html prerenderitzat de /descarregues (l'àlies de /page/descarregues que escriu
     tooling/seo/prerender-social.mjs), i la ruta comodí «:sectionId/:itemId» del router casa amb
     /descarregues/<qualsevol>. Un ignore de tota la carpeta deixaria /descarregues sense el seu
     head social, i una captura dependria del motor de patrons. L'únic APK públic és
     NOM_APK_PUBLIC (scripts/botigues/publica-tot.mjs), a FITXER_APK (canalsDeBotiga.js).
   · 302 i no 301: un 301 es queda a la memòria del navegador, i el destí ha de poder canviar
     (decisió del Mestre) sense deixar cap navegador apuntant per sempre a un mirall vell.
   · El .sha256 va al mateix servidor que l'APK, però això NO garantix que la suma case amb el
     fitxer que rep el navegador. Llei 0 (curl -sI a socdepoble.cat, 17-11-2026): l'APK ix amb
     «Cache-Control: public, max-age=14400» (4 h) i el .sha256 amb «public, max-age=300» (5 min),
     tots dos com a application/octet-stream. Com que la 302 apunta sempre a la mateixa URL de
     socdepoble.cat, després de publicar un APK nou un navegador pot servir fins a 4 h l'APK vell
     de la seua memòria cau al costat de la suma nova. Esta prova no ho comprova (INFRA-01).
   · Un APK ignorat sense redirecció cauria a la reescriptura de l'SPA (200 amb l'index.html en
     lloc del fitxer): cada redirecció apunta a un nom ignorat, i cada APK de dist/descarregues/
     té la seua redirecció.
   Onada v1.2.16 (ordres del Mestre del 21-11-2026, 01:32 i 01:55: ZERO APK fora de botiga; prompt
   261121_0216, T3.1; blueprint P0-ANDROID-PUSH §0.0.1) · DEROGA l'apartat anterior: cap eina publica
   cap APK (publica-tot.mjs refusa --publica-apk), i les dues redireccions es retiren. Per què
   retirar-les i no portar-les a la fitxa de Google Play: (1) la fitxa no és oberta a tothom
   (google-play continua amb url: null a canalsDeBotiga.js; només la veuen els verificadors de la
   prova tancada alpha), i una redirecció hi deixaria el Foraster davant d'un «no trobat» de Google,
   just el que la pàgina promet no fer («no enllaça botigues que encara no estan obertes»); (2) una
   regla amb el nom d'un .apk al Hosting és un rastre del canal apagat; (3) el dia que Google Play
   òbriga, l'enllaç viu a la ranura google-play, no a una adreça de fitxer. Sense regla, l'adreça vella
   cau a la reescriptura de l'SPA (200 amb l'index.html, mai cap fitxer), la ruta «:sectionId/:itemId»
   diu «Element no trobat» i el botó «Torna» porta a /xat. Ni socdepoble.org ni el connector ja no
   apunten a l'APK que encara puga quedar al Node 0 (l'rsync no esborra): retirar-lo d'allí és del
   Mestre (informe del carril C). L'ignore de tot .apk i .apk.sha256 es queda: cap APK entra al paquet. */
const NOM_APK_PUBLIC = /export const NOM_APK_PUBLIC = '([^']+)';/
  .exec(readFileSync(path.join(process.cwd(), 'scripts/botigues/publica-tot.mjs'), 'utf8'))?.[1];

test('Onada v1.2.16 · ZERO APK: cap redirecció de l’APK (ni a socdepoble.cat ni enlloc), l’adreça vella cau a l’SPA i la ranura apk-directe no s’obri', () => {
  expect(NOM_APK_PUBLIC).toBe('socdepoble-android-latest.apk');
  const camins = [`/descarregues/${NOM_APK_PUBLIC}`, `/descarregues/${NOM_APK_PUBLIC}.sha256`];
  // Cap regla de redirecció de l'APK ni cap que les substituïsca. v1.2.29 · IDEA-466 · L'única que hi ha és la de
  // /el-projecte (prova pròpia, més avall): cap redirecció nomena cap .apk, cap /descarregues/ ni cap mirall.
  expect(hosting.redirects ?? []).toEqual(REDIRECCIONS);
  expect((hosting.redirects ?? []).filter((r) => /\.apk|descarregues|socdepoble\.cat/.test(JSON.stringify(r)))).toEqual([]);
  // Cap destí al mirall del Node 0, i els únics «.apk» de la configuració són els dos de l'ignore.
  expect(JSON.stringify(hosting)).not.toMatch(/socdepoble\.cat/);
  expect(JSON.stringify(hosting).match(/[^"]*\.apk[^"]*/g)).toEqual(['**/*.apk', '**/*.apk.sha256']);
  // L'adreça vella (i la seua suma) cau a l'SPA, com qualsevol ruta de l'app: mai a un fitxer ni a un mirall.
  for (const cami of [...camins, '/descarregues', '/page/descarregues']) expect(reescritA(cami), cami).toBe('/index.html');
  // I l'adreça canònica de la ranura ja no obri res (canalsDeBotiga.js, FORMES['apk-directe']: ZERO APK).
  expect(urlDeCanal({ id: 'apk-directe', url: `https://socdepoble.org${camins[0]}` })).toBeNull();
});

/* v1.2.29 · IDEA-466 (Mestre, 30-11-2026) · L'adreça vella /el-projecte (la del lloc anterior i de l'àlies de
   PAGE_ROUTE_MAP, navigation.js) fa un 301 a /projecte al servidor, abans que cap fitxer o reescriptura: el
   cercador consolida el senyal a la pàgina canònica en lloc de rebre l'SPA amb un 200. El format és el de les
   redireccions de l'APK de la v1.2.6 (source, destination, type). El destí és relatiu (el mateix origen) i és una
   ruta del Router amb head prerenderitzat (/projecte, SYSTEM_PAGES). El patró és exacte: no captura cap subcamí,
   ni /projecte, ni /page/el-projecte (que continua resolent-se al client, PAGE_ROUTE_MAP). Firebase normalitza la
   barra final abans (trailingSlash: false), de manera que /el-projecte/ acaba també a /projecte. */
test('IDEA-466 · 301 de /el-projecte a /projecte: exacte, relatiu, davant de l’SPA i sense capturar cap altra ruta', () => {
  const redireccio = hosting.redirects.find((r) => r.source === '/el-projecte');
  expect(redireccio).toEqual({ source: '/el-projecte', destination: '/projecte', type: 301 });
  expect(Object.keys(redireccio)).toEqual(['source', 'destination', 'type']);
  expect(redireccio.destination.startsWith('/') && !redireccio.destination.startsWith('//')).toBe(true);
  expect(casaGlob(redireccio.source, '/el-projecte')).toBe(true);
  for (const cami of ['/projecte', '/el-projecte/x', '/page/el-projecte', '/el-projectes', '/', '/xat', '/assets/el-projecte.png']) {
    expect([cami, (hosting.redirects ?? []).filter((r) => casaGlob(r.source, cami))]).toEqual([cami, []]);
  }
  // Sense la redirecció, l'adreça vella cauria a l'SPA (200 amb index.html): és el que el 301 evita.
  expect(reescritA('/el-projecte')).toBe('/index.html');
  // El destí és una pàgina del sistema amb ruta pròpia, i l'àlies del client apunta al mateix lloc.
  const systemPages = readFileSync(path.join(process.cwd(), 'src/config/systemPages.js'), 'utf8');
  expect(systemPages).toMatch(/\{ key: 'projecte', isAvis: false, href: '\/projecte' \}/);
  expect(readFileSync(path.join(process.cwd(), 'src/config/navigation.js'), 'utf8')).toMatch(/'el-projecte': '\/projecte'/);
});

/* v1.2.30 · P0 de la captura del Mestre (02-12-2026, 00:09) · Google indexa https://socdepoble.org/media (l'adreça
   de la galeria al lloc anterior) i Hosting hi servia l'SPA, que pintava «Ací no hi ha res». Mateix format i
   mateixes garanties que IDEA-466: exacte, relatiu, abans de cap fitxer o reescriptura, sense capturar cap subcamí
   ni cap altra ruta, i cap fitxer de dist/ que el 301 amague. La ruta del client fa el mateix dins de l'app. */
test('v1.2.30 · 301 de /media a /multimedia: exacte, relatiu, davant de l’SPA i sense capturar cap altra ruta', () => {
  const redireccio = hosting.redirects.find((r) => r.source === '/media');
  expect(redireccio).toEqual({ source: '/media', destination: '/multimedia', type: 301 });
  expect(Object.keys(redireccio)).toEqual(['source', 'destination', 'type']);
  expect(casaGlob(redireccio.source, '/media')).toBe(true);
  for (const cami of ['/multimedia', '/media/x', '/medias', '/multimedia/media', '/page/media', '/assets/media.png', '/']) {
    expect([cami, (hosting.redirects ?? []).filter((r) => casaGlob(r.source, cami))]).toEqual([cami, []]);
  }
  expect(reescritA('/media')).toBe('/index.html');
  // Cap carpeta ni fitxer public/media: el 301 no amaga res que s'haja de servir.
  expect(existsSync(path.join(process.cwd(), 'public', 'media'))).toBe(false);
  const app = readFileSync(path.join(process.cwd(), 'src/app/App.jsx'), 'utf8');
  expect(app).toMatch(/<Route path="media" element=\{<Navigate to="\/multimedia" replace \/>\} \/>/);
  expect(app).toMatch(/<Route path="multimedia" element=\{<MultimediaSection \/>\} \/>/);
});

test('Onada v1.2.6 · cap APK entra al paquet de Firebase (les dues lectures de l’ignore); v1.2.16 · i cap APK a dist/', () => {
  const apks = [`descarregues/${NOM_APK_PUBLIC}`, `descarregues/${NOM_APK_PUBLIC}.sha256`, NOM_APK_PUBLIC,
    'descarregues/socdepoble-android-1.2.6+11.apk', 'qualsevol/carpeta/app-release.apk', 'qualsevol/carpeta/app-release.apk.sha256'];
  for (const fitxer of apks) expect([fitxer, ignoratGlob(fitxer), ignoratGit(fitxer)]).toEqual([fitxer, true, true]);
  // R32.13 · La mateixa exclusió protegeix cada format d'artefacte, també
  // arrels i carpetes niades; un .xcarchive és un arbre, no només un fitxer.
  for (const fitxer of ['app.aab', 'descarregues/app.aab', 'app.ipa', 'qualsevol/carpeta/app.ipa', 'app.xcarchive',
    'builds/app.xcarchive/Products/Applications/App.app/Info.plist', 'descarregues/socdepoble-snippet.zip', 'descarregues/wp/connector.zip']) {
    expect([fitxer, ignoratGlob(fitxer), ignoratGit(fitxer)]).toEqual([fitxer, true, true]);
  }
  // La pàgina prerenderitzada, les sumes menudes i el ZIP OpenData lleuger (R32.14) sí que es publiquen.
  for (const fitxer of ['descarregues/index.html',
    'opendata/dades-obertes-la-torre-de-les-macanes-20261103.zip.sha256',
    'opendata/dades-obertes-la-torre-de-les-macanes-20261103.zip']) {
    expect([fitxer, ignoratGlob(fitxer), ignoratGit(fitxer)]).toEqual([fitxer, false, false]);
  }
  const apkDe = (arrel) => (existsSync(arrel)
    ? readdirSync(arrel, { recursive: true }).map((f) => String(f).split(path.sep).join('/')).filter((f) => /\.apk(?:\.sha256)?$/i.test(f))
    : []);
  // Cap APK a public/: Vite el copiaria a dist/, a dist-natiu/ (dins de l'app) i al connector WordPress.
  expect(apkDe(path.join(process.cwd(), 'public'))).toEqual([]);
  /* v1.2.16 · ZERO APK fora de botiga: si hi ha un dist/, no porta cap APK (abans, --publica-apk el deixava a
     dist/descarregues/ per a l'rsync al Node 0; ara publica-tot.mjs el refusa). Un APK ací vol dir que algú
     l'hi ha copiat a mà: es retira abans de cap rsync o desplegament. */
  expect(apkDe(path.join(process.cwd(), 'dist'))).toEqual([]);
});

test('NodeInfo 2.1 es publica amb JSON i CORS sense confondre’l amb l’SPA', () => {
  for (const cami of ['/.well-known/nodeinfo', '/nodeinfo/2.1.json']) {
    const regles = hosting.headers.filter(r => casaRegla(r, cami));
    const caps = Object.fromEntries(regles.flatMap(r => r.headers.map(h=>[h.key,h.value])));
    expect(caps['Content-Type']).toMatch(/^application\/json/);
    expect(caps['Access-Control-Allow-Origin']).toBe('*');
  }
});

/* Onada 261201 (build 33, OTA autoallotjada) · A Firebase, per a una mateixa capçalera guanya l'última regla que casa:
   els manifests OTA ixen sense cau (no-cache), en JSON i amb CORS per al fetch del WebView (capacitor://localhost i
   https://localhost, credentials 'omit'); els zips, immutables (un camí per seqüència) i sense CORS (els baixa el
   client HTTP natiu); i cap camí /ota/ cau a l'index.html de l'SPA (un manifest absent és un 404, mai un 200). */
test('OTA · capçaleres efectives de /ota/v2/** i cap reescriptura a l’SPA', () => {
  const efectives = (cami) => Object.fromEntries(hosting.headers.filter((r) => casaRegla(r, cami)).flatMap((r) => r.headers.map((h) => [h.key, h.value])));
  for (const manifest of ['/ota/v2/g1/prod/manifest.p256.json', '/ota/v2/g1/alpha/manifest.ed25519.json']) {
    expect(efectives(manifest), manifest).toMatchObject({ 'Cache-Control': 'no-cache', 'Content-Type': 'application/json; charset=utf-8', 'Access-Control-Allow-Origin': '*' });
    expect(reescritA(manifest), manifest).toBeUndefined();
  }
  const zip = efectives('/ota/v2/g1/prod/33001/bundle.zip');
  expect(zip).toMatchObject({ 'Cache-Control': 'public, max-age=31536000, immutable', 'Content-Type': 'application/zip' });
  expect(zip['Access-Control-Allow-Origin']).toBeUndefined();
  expect(efectives('/ota/v2/g1/prod/33001/SHA512SUMS')).toMatchObject({ 'Cache-Control': 'public, max-age=31536000, immutable', 'Content-Type': 'text/plain; charset=utf-8' });
  expect(reescritA('/ota/v2/g1/prod/33001/bundle.zip')).toBeUndefined();
  // L'HTML continua sense cau i no rep cap capçalera d'OTA.
  expect(efectives('/index.html')['Cache-Control']).toBe('no-cache');
  expect(efectives('/xat')['Access-Control-Allow-Origin']).toBeUndefined();
});
