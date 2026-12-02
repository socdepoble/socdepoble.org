// @vitest-environment node
/* Carril F-botigues (marató 261101, T6; Llibre Mestre P0-23) · El contracte
   entre el domini i les apps natives (des de T19, 02-12-2026, amb l'empremta
   vigent de Play App Signing a scripts/botigues/associacio-apps.json):
     · firebase.json porta "appAssociation": "NONE". Amb AUTO (el valor per
       defecte), Firebase Hosting genera ell mateix /.well-known/assetlinks.json i
       /.well-known/apple-app-site-association a partir de les apps del projecte
       de Firebase (API firebasehosting v1beta1, ServingConfig.appAssociation:
       «automatically created from the apps that exist in the Firebase project»),
       fora del repositori. Amb NONE, «these paths will result in a 404 unless
       caught with a Rewrite»: el fitxer, si n'hi ha, és el que emet el build;
     · cap fitxer d'associació estàtic a public/ ni a public/.well-known/:
       l'únic que el pot publicar és el generador del build
       (tooling/vite/associacio-apps.mjs), i només amb empremtes reals.
       R31 només admet .well-known/ard.json, descoberta de recursos públics,
       sense associar el domini a cap app; cap altre fitxer estàtic hi entra;
     · Carril 1 (r31, 261201) · Les dues apps reclamen els mateixos quatre eixos de
       socdepoble.org (/mur, /notes, /pobles i /mercat), mai /auth ni /registre:
       iOS amb applinks:socdepoble.org a App.entitlements (i res més: webcredentials
       és decisió pendent del Mestre) i el connector EnllacEntrantPlugin registrat a
       ControladorSdp.swift; Android amb l'àlies .EnllacWeb, l'únic lloc amb
       autoVerify, https i host, apagat (${sdpAppLinks}) fins que
       scripts/botigues/associacio-apps.json porta l'empremta de Play
       (android/app/associacio-apps.gradle). Els eixos de l'AASA, de l'àlies, dels
       dos connectors natius i de l'adaptador de JS (src/natiu/enllacEntrant.js)
       són els mateixos. L'únic pas del Mestre a Android és
       scripts/botigues/empremta-play.mjs (guia de publicació a les botigues,
       _wiki_de_poble/02_saber/architecture/guia_publicacio_app_store_i_google_play.md).
     · Carril 1 (r31, T19, 02-12-2026) · Amb la conformitat del Mestre (pegat humà
       activa_app_links_play_empremta), l'empremta vigent hi és: el criteri
       d'associacio-apps.gradle encén l'àlies i el build web n'emet l'assetlinks.json. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test } from 'vitest';
import { ARRELS_ENLLACOS, CONNECTOR_ENLLAC } from './enllacEntrant.js';

const ARREL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const llig = (rel) => fs.readFileSync(path.join(ARREL, rel), 'utf8');

test('firebase.json: appAssociation NONE, cap reescriptura per als fitxers d’associació i, de capçaleres pròpies, com a molt el Content-Type JSON de l’AASA', () => {
  const hosting = JSON.parse(llig('firebase.json')).hosting;
  expect(hosting.appAssociation).toBe('NONE');
  const regles = [...hosting.rewrites, ...hosting.headers].map((r) => `${r.source ?? ''}${r.regex ?? ''}${r.destination ?? ''}`);
  /* Onada 261201 (IOS-04) · L'única regla que nomena un fitxer d'associació és la capçalera Content-Type de l'AASA. */
  expect(regles.filter((r) => /assetlinks|apple-app-site-association/.test(r))).toEqual(['/.well-known/apple-app-site-association']);
  // La reescriptura de l'SPA no cobrix /.well-known/: sense fitxer del build, 404 (mai l'index.html).
  /* O4-CLAUDE-3 · Es comprova pel glob, no per la cadena (la forma exacta de
     la reescriptura la fixa src/config/firebaseHosting.test.js; O3-GEMINI-1 hi
     va afegir /opendata/ i /nodeinfo/). Com allí, el «!» inicial s'inverteix ací
     i les «regex» (RE2 a Firebase) s'avaluen amb RegExp. */
  const casaGlob = (glob, cami) => {
    let patro = glob;
    let negat = false;
    while (patro.startsWith('!')) { patro = patro.slice(1); negat = !negat; }
    return path.matchesGlob(cami, patro) !== negat;
  };
  const casaRegla = (regla, cami) => (regla.regex ? new RegExp(regla.regex, 'u').test(cami) : casaGlob(regla.source, cami));
  const spa = hosting.rewrites.at(-1);
  expect(spa.destination).toBe('/index.html');
  expect(casaGlob(spa.source, '/xat'), 'la reescriptura de l’SPA continua portant l’app a /index.html').toBe(true);
  for (const cami of ['/.well-known/assetlinks.json', '/.well-known/apple-app-site-association']) {
    // Cap reescriptura (ni la de l'SPA ni les de WebFinger) i, de capçaleres, com a molt les generals de tot el lloc
    // («**» no casa amb un segment que comença per punt al minimatch de superstatic, sense «dot»).
    expect(hosting.rewrites.filter((r) => casaRegla(r, cami)), cami).toEqual([]);
    const propies = hosting.headers.filter((r) => casaRegla(r, cami)).filter((r) => !['**', '!/@(assets|fonts)/**'].includes(r.source ?? r.regex));
    /* Carril 1 (r31, 261201) · IOS-04 · Un fitxer sense extensió Firebase no el servix com a JSON, i Apple
       demana application/json per a l'AASA: l'única regla pròpia admesa és eixa (firebase.json és de
       l'integrador; mentre no hi siga, cap). Per a assetlinks.json, cap, com fins ara. */
    if (cami.endsWith('apple-app-site-association')) {
      expect(propies, cami).toEqual([{ source: cami, headers: [{ key: 'Content-Type', value: 'application/json' }] }]);
    } else {
      expect(propies.map((r) => r.source ?? r.regex), cami).toEqual([]);
    }
  }
});

/* v1.2.28 (kit Gemini T1, IDEA-435) · .well-known guanya security.txt (RFC 9116), que no és cap
   fitxer d'associació d'apps: la llista continua tancada i nominal. */
test('cap fitxer d’associació estàtic als dos llocs; .well-known només conté ard.json i security.txt', () => {
  const directori = path.join(ARREL, 'public', '.well-known');
  expect(fs.lstatSync(directori).isDirectory()).toBe(true);
  expect(fs.readdirSync(directori).sort()).toEqual(['ard.json', 'security.txt']);
  expect(fs.lstatSync(path.join(directori, 'ard.json')).isFile()).toBe(true);
  expect(fs.lstatSync(path.join(directori, 'security.txt')).isFile()).toBe(true);
  for (const prefix of ['public', 'public/.well-known']) {
    const noms = fs.readdirSync(path.join(ARREL, prefix));
    for (const nom of ['apple-app-site-association', 'assetlinks.json']) {
      expect(noms, prefix).not.toContain(nom);
      expect(fs.existsSync(path.join(ARREL, prefix, nom)), `${prefix}/${nom}`).toBe(false);
    }
  }
});

/* Els eixos de la configuració: els ios.camins sense «/*», una sola vegada cadascun. */
const eixosDeLaConfiguracio = () => [...new Set(JSON.parse(llig('scripts/botigues/associacio-apps.json')).ios.camins.map((c) => c.replace(/\/\*$/, '')))];
const atributs = (etiqueta) => Object.fromEntries([...etiqueta.matchAll(/([\w:.-]+)\s*=\s*"([^"]*)"/g)].map(([, nom, valor]) => [nom, valor]));

test('AndroidManifest.xml: l’únic App Link és l’àlies .EnllacWeb, adormit (${sdpAppLinks}), https://socdepoble.org i els quatre eixos, sense /auth', () => {
  const manifest = llig('android/app/src/main/AndroidManifest.xml').replace(/<!--[\s\S]*?-->/g, '');
  // L'activitat principal continua amb els seus tres intent-filter (LAUNCHER i Compartir), sense cap enllaç web.
  const principal = /<activity\b(?![-\w])[^>]*android:name="\.MainActivity"[^>]*>([\s\S]*?)<\/activity>/.exec(manifest);
  expect(principal, 'falta .MainActivity').toBeTruthy();
  expect(principal[1].match(/<intent-filter\b/g)).toHaveLength(3);
  expect(principal[1]).not.toMatch(/android:autoVerify|android:scheme|android:host/);

  const alies = [...manifest.matchAll(/<activity-alias\b([^>]*)>([\s\S]*?)<\/activity-alias>/g)];
  expect(alies).toHaveLength(1);
  const [, obertura, cos] = alies[0];
  expect(atributs(obertura)).toEqual({
    'android:name': '.EnllacWeb',
    'android:targetActivity': '.MainActivity',
    'android:enabled': '${sdpAppLinks}',
    'android:exported': 'true'
  });
  const filtres = [...cos.matchAll(/<intent-filter\b([^>]*)>([\s\S]*?)<\/intent-filter>/g)];
  expect(filtres).toHaveLength(1);
  expect(atributs(filtres[0][1])).toEqual({ 'android:autoVerify': '${sdpAppLinks}' });
  const filtre = filtres[0][2];
  const valors = (etiqueta, atribut) => [...filtre.matchAll(new RegExp(`<${etiqueta}\\b[^>]*/>`, 'g'))].map(([e]) => atributs(e)[atribut]).filter(Boolean);
  expect(valors('action', 'android:name')).toEqual(['android.intent.action.VIEW']);
  expect(valors('category', 'android:name').sort()).toEqual(['android.intent.category.BROWSABLE', 'android.intent.category.DEFAULT']);
  expect(valors('data', 'android:scheme')).toEqual(['https']);
  expect(valors('data', 'android:host')).toEqual(['socdepoble.org']);
  expect(valors('data', 'android:pathPattern')).toEqual([]);
  expect(valors('data', 'android:pathAdvancedPattern')).toEqual([]);
  // Cada <data> porta un sol atribut: res no es combina per error.
  for (const [etiqueta] of filtre.matchAll(/<data\b[^>]*\/>/g)) expect(Object.keys(atributs(etiqueta)), etiqueta).toHaveLength(1);
  const camins = valors('data', 'android:path');
  const prefixos = valors('data', 'android:pathPrefix');
  expect(camins).toEqual([...ARRELS_ENLLACOS]);
  expect(prefixos).toEqual(ARRELS_ENLLACOS.map((arrel) => `${arrel}/`));
  expect([...camins, ...prefixos].some((c) => /^\/(?:auth|registre)\b/i.test(c))).toBe(false);

  // Fora de l'àlies, cap altre App Link: ni autoVerify, ni https, ni host.
  const senseAlies = manifest.replace(alies[0][0], '');
  expect(senseAlies).not.toMatch(/android:autoVerify/);
  expect(senseAlies).not.toMatch(/android:scheme\s*=\s*"https?"/);
  expect(senseAlies).not.toMatch(/android:host\s*=/);
  // Mai un «true» literal: l'encén només associacio-apps.gradle, amb l'empremta de Play.
  expect(manifest).not.toMatch(/android:enabled="true"|android:autoVerify="true"/);
});

test('Android: associacio-apps.gradle llig scripts/botigues/associacio-apps.json, valida l’empremta i fixa sdpAppLinks; build.gradle l’aplica una sola vegada', () => {
  const gradle = llig('android/app/associacio-apps.gradle');
  const codi = gradle.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/[^\n]*$/gm, '');
  expect(codi).toContain("rootProject.file('../scripts/botigues/associacio-apps.json')");
  expect(codi).toContain("def patro = ~'^[0-9A-F]{2}(?::[0-9A-F]{2}){31}$'");
  expect(codi).toMatch(/empremta\.split\(':'\)\.toList\(\)\.unique\(\)\.size\(\) == 1/);
  expect(codi).toMatch(/associacio\['android'\]\?\.get\('package_name'\) != 'org\.socdepoble\.app'/);
  expect(codi).toMatch(/empremtes\.size\(\) > 4/);
  expect(codi).toContain("android.defaultConfig.manifestPlaceholders.put('sdpAppLinks', appLinksEncesos ? 'true' : 'false')");
  expect(codi).toContain('def appLinksEncesos = !empremtes.isEmpty()');
  // Cap versió ni cap altra cosa de l'android{}: les versions només les llig build.gradle (gradle-literals.mjs).
  expect(codi).not.toMatch(/versionCode|versionName|applicationId|signingConfig/);
  // Una sola instrucció que toca la configuració d'Android, i és la del marcador.
  expect(codi.match(/^\s*android\./gm)).toEqual(["android."]);
  const build = llig('android/app/build.gradle').split('\n').map((l) => l.trim());
  expect(build.filter((l) => l.includes('associacio-apps.gradle'))).toEqual(["apply from: 'associacio-apps.gradle'"]);
  // Després de l'android{}, perquè defaultConfig ja existisca.
  expect(build.indexOf("apply from: 'associacio-apps.gradle'")).toBeGreaterThan(build.indexOf('android {'));
});

/* Carril 1 (r31, T19, 02-12-2026) · L'empremta vigent de Play App Signing (Play Console › Integritat de l'app ›
   Signatura de l'app; pública, és la que va a assetlinks.json), enganxada amb la conformitat del Mestre. Si Google
   la rota, este pin cau i s'escriu la nova. */
const EMPREMTA_VIGENT = '40:2C:1A:7F:CC:69:F1:60:BF:45:F6:DA:A8:5A:3F:42:5B:F1:A3:AB:0A:15:46:87:2B:88:E1:9C:30:61:F6:1D';

test('Android: l’empremta vigent de Play encén l’àlies (el criteri d’associacio-apps.gradle sobre el JSON real) i és l’única de l’assetlinks.json del build web', async () => {
  const empremtes = JSON.parse(llig('scripts/botigues/associacio-apps.json')).android.sha256_cert_fingerprints;
  expect(empremtes).toEqual([EMPREMTA_VIGENT]);
  /* El mateix criteri que android/app/associacio-apps.gradle (la prova de dalt en fixa el codi): una llista de
     4 com a molt, cada una amb el patró de Play Console i sense farciment; amb alguna, sdpAppLinks = 'true'. */
  const gradle = llig('android/app/associacio-apps.gradle');
  const patro = new RegExp(/def patro = ~'([^']+)'/.exec(gradle)[1]);
  expect(Array.isArray(empremtes) && empremtes.length <= 4).toBe(true);
  for (const empremta of empremtes) {
    expect(empremta).toMatch(patro);
    expect(empremta).toHaveLength(95);
    expect(new Set(empremta.split(':')).size).toBeGreaterThan(1);
  }
  const sdpAppLinks = empremtes.length > 0 ? 'true' : 'false';
  expect(sdpAppLinks).toBe('true');
  /* I el build web publica exactament eixa a https://socdepoble.org/.well-known/assetlinks.json. */
  const { construeixAssetLinks, llegixConfiguracio } = await import('../../tooling/vite/associacio-apps.mjs');
  expect(construeixAssetLinks(llegixConfiguracio(ARREL), 'https://socdepoble.org')).toEqual([{
    relation: ['delegate_permission/common.handle_all_urls'],
    target: { namespace: 'android_app', package_name: 'org.socdepoble.app', sha256_cert_fingerprints: [EMPREMTA_VIGENT] }
  }]);
});

test('paritat dels eixos: AASA (associacio-apps.json), àlies d’Android, EnllacEntrantPlugin.java, ControladorSdp.swift i enllacEntrant.js', () => {
  expect(eixosDeLaConfiguracio()).toEqual([...ARRELS_ENLLACOS]);
  const java = llig('android/app/src/main/java/org/socdepoble/app/EnllacEntrantPlugin.java');
  expect((/static final String\[\] ARRELS = \{([^}]*)\};/.exec(java)?.[1] ?? '').split(',').map((a) => JSON.parse(a.trim()))).toEqual([...ARRELS_ENLLACOS]);
  expect(/@CapacitorPlugin\(name = "([^"]+)"\)/.exec(java)?.[1]).toBe(CONNECTOR_ENLLAC);
  if (HI_HA_PROJECTE_IOS) {
    const swift = llig('ios/App/App/ControladorSdp.swift');
    expect((/static let arrels = \[([^\]]*)\]/.exec(swift)?.[1] ?? '').split(',').map((a) => JSON.parse(a.trim()))).toEqual([...ARRELS_ENLLACOS]);
    expect(/public let jsName = "(EnllacEntrant)"/.exec(swift)?.[1]).toBe(CONNECTOR_ENLLAC);
  }
});

/* Gauntlet 261101 · F-06 · Amb el projecte d'iOS a l'arbre, un App.entitlements
   absent és una regressió i ha de fallar, no passar en silenci. Sense projecte
   (un clon sense ios/), la prova s'omet i ho diu. */
const HI_HA_PROJECTE_IOS = fs.existsSync(path.join(ARREL, 'ios', 'App', 'App.xcodeproj'));

/* Carril 1 (r31, 261201) · Universal Links encesos a iOS amb coherència: el domini de
   l'entitlement és l'origen de l'AASA, el Team ID que la signa és el del projecte, cap camí
   d'autenticació, i l'App sap obrir l'enllaç (EnllacEntrantPlugin registrat). Sense webcredentials:
   l'Emplenament de contrasenyes és una decisió pendent del Mestre. */
test.skipIf(!HI_HA_PROJECTE_IOS)('App.entitlements: applinks:socdepoble.org, coherent amb associacio-apps.json, el Team ID del projecte i el connector que obri l’enllaç', () => {
  const entitlements = path.join(ARREL, 'ios', 'App', 'App', 'App.entitlements');
  expect(fs.existsSync(entitlements)).toBe(true);
  const text = fs.readFileSync(entitlements, 'utf8').replace(/<!--[\s\S]*?-->/g, '');
  const bloc = /<key>com\.apple\.developer\.associated-domains<\/key>\s*<array>([\s\S]*?)<\/array>/.exec(text);
  expect(bloc, 'falta com.apple.developer.associated-domains').toBeTruthy();
  expect(text.match(/com\.apple\.developer\.associated-domains/g)).toHaveLength(1);
  const dominis = [...bloc[1].matchAll(/<string>([^<]*)<\/string>/g)].map(([, valor]) => valor);
  expect(dominis).toEqual(['applinks:socdepoble.org']);
  expect(dominis.some((d) => d.startsWith('webcredentials:'))).toBe(false);

  const { ios } = JSON.parse(llig('scripts/botigues/associacio-apps.json'));
  const hosts = dominis.map((d) => d.replace(/^applinks:/, ''));
  for (const host of hosts) expect(ios.origens).toContain(`https://${host}`);
  const equips = [...llig('ios/App/App.xcodeproj/project.pbxproj').matchAll(/DEVELOPMENT_TEAM = (\w+);/g)].map(([, equip]) => equip);
  expect(equips).toHaveLength(4);
  expect(new Set(equips).size).toBe(1);
  expect(ios.team_ids).toContain(equips[0]);
  expect(ios.camins.some((c) => /^\/(?:auth|registre)(?:[/*?]|$)/i.test(c))).toBe(false);
  expect(llig('ios/App/App/ControladorSdp.swift')).toContain('bridge?.registerPluginInstance(EnllacEntrantPlugin())');
});
