// @vitest-environment node
/* Plataforma d'Apps Enxufables · el pressupost de pes del nucli (Onada 6,
   261009, ADR-2026-12). Un trinquet sobre el paquet de WordPress que ja
   s'ha construït (wordpress-plugin/dist, fora de git): llig l'inventari, el
   manifest de release i el text dels trossos; no compila res.
     · Cap tros de trossos/ porta el nom d'un mòdul de la Gestoria o de Salut,
       i l'arrencada (l'entrada i els trossos que importa) el de cap app
       opcional. P0-113 (ordre del Mestre, 261111): el Bar, la Nevera i el
       Lector són oberts i hi poden ser com a trossos diferits.
     · Cap tros (tampoc el d'entrada, on Rollup podria haver-lo inlinat) porta
       el codi de Salut o de la Gestoria, i l'arrencada el de cap d'estes
       apps: les marques són els noms de les seues bases
       d'IndexedDB, contractes de dades que no canvien i que el minificador
       no toca. Una prova sense build comprova que les marques són de veres
       (cada una és al codi de la seua app i enlloc més del nucli).
     · El tros d'entrada no passa del sostre: si un build nou el passa, o
       s'aprima el nucli o s'apuja SOSTRE_DEL_TROS_D_ENTRADA a posta, amb el
       motiu escrit al costat. Mai en silenci.
   Una prova [DEFECTE] reproduïx el deute de CSS de la Gestoria inlinat dins
   del tros d'entrada (index.css?inline, PedraSecaEmbed.jsx). Els mitjans es
   comproven segons la política del manifest: locals al paquet complet,
   absents i resolts a l'origen declarat al connector lleuger.
   El títol diu de quan és el build que es mesura: el dist no es reconstruïx
   sol, i un build vell no diu res de l'arbre d'ara. Sense build (un clon net,
   la CI), les proves del dist se salten: vitest les compta com a saltades,
   mai com a verdes. Amb un build d'una altra versió, també (PWA-03, baix). */
import { SOSTRE_DE_L_ARRENCADA_ESTATICA } from '../../../wordpress-plugin/eines/limits.mjs';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, test } from 'vitest';
import { bessonaDe, bessonesDe, esExtern, esHostLocal } from '../../config/politicaDeMitjans.js';
import { fixaBaseRecursos, fixaPoliticaDeMitjans, resolveAsset } from '../../config/assetResolver.js';
import { MANIFEST_ILLEGIBLE, MOTIU_BUILD_RANCI, estatDelBuild, versionsDeLArbre } from '../../../tooling/lib/versio-del-build.mjs';

const ARREL = process.cwd();

/* Les constants del build, llegides de vite.standalone.config.js (la font
   única). No s'importa: arrossegaria @vitejs/plugin-react, que vitest
   transforma (server.deps.inline /react/) i que no s'hi deixa carregar. */
const CONFIG_DEL_PAQUET = readFileSync(path.join(ARREL, 'vite.standalone.config.js'), 'utf8');
const constant = (nom) => {
  const trobada = CONFIG_DEL_PAQUET.match(new RegExp(`export const ${nom} = (?:'([^']+)'|(\\d+));`));
  if (!trobada) throw new Error(`vite.standalone.config.js ja no exporta ${nom}`);
  return trobada[1] ?? Number(trobada[2]);
};
const CARPETA_DE_TROSSOS = constant('CARPETA_DE_TROSSOS');
const ENTRADA_DEL_PAQUET = constant('ENTRADA_DEL_PAQUET');
const FITXER_INVENTARI = constant('FITXER_INVENTARI');
const FITXER_RELEASE = constant('FITXER_RELEASE');
const LIMIT_DEL_CARREGADOR = constant('LIMIT_DEL_CARREGADOR');
const DIST = path.join(ARREL, 'wordpress-plugin/dist');
const HI_HA_BUILD = existsSync(path.join(DIST, FITXER_INVENTARI)) && existsSync(path.join(DIST, FITXER_RELEASE));
const llig = (fitxer) => JSON.parse(readFileSync(path.join(DIST, fitxer), 'utf8'));
/* PWA-03 (v1.2.25) · Un build d'una altra versió no diu res de l'arbre d'ara: ni roig ni verd. El de la
   1.2.0-dev (14-11-2026) hi donava 1.732.976 B d'arrencada i el CSS de la Gestoria, dos rojos falsos que
   podien tapar una inflada real. El criteri és el de la Vigilant (tooling/lib/versio-del-build.mjs): un
   build és d'este arbre si porta `${version}-dev`, la versió de package.json o la línia del connector amb la
   versio-viva.json d'esta App (la línia a soles no data cap build). Un manifest llegible d'una altra versió o
   sense versió salta el pressupost sencer, amb el motiu al títol de la suite saltada; el títol i l'avís
   [pesDelNucli] de la consola es lligen amb --reporter=verbose o a l'informe JSON; l'eixida per defecte no els
   garantix i pot donar només «7 skipped» (pesDelNucli.ranci.test.js). Un manifest il·legible no és cap build
   vell, és un artefacte trencat: roig (Gauntlet PWA03-V5). */
const textDe = (rel) => { try { return readFileSync(path.join(ARREL, rel), 'utf8'); } catch { return null; } };
/* VF4-02 · Un manifest present que no es pot llegir (una carpeta al seu lloc, EACCES) no és absent: és trencat. Sense
   versio-viva.json, el pressupost se saltava en silenci com a «build del cap». */
const manifestDe = (rel) => textDe(rel) ?? (existsSync(path.join(ARREL, rel)) ? MANIFEST_ILLEGIBLE : null);
const ARBRE = versionsDeLArbre({ paquet: textDe('package.json'), connector: textDe('wordpress-plugin/socdepoble-enxufe.php') });
const BUILD = HI_HA_BUILD
  ? estatDelBuild({ release: manifestDe(`wordpress-plugin/dist/${FITXER_RELEASE}`), viva: manifestDe('wordpress-plugin/dist/versio-viva.json') }, ARBRE)
  : null;
const MESURAT = BUILD?.estat === 'mesurat';
const TRENCAT = BUILD?.estat === 'trencat';
const RELEASE = MESURAT ? llig(FITXER_RELEASE) : null;
const RANCI = BUILD?.estat === 'ranci'
  ? `${MOTIU_BUILD_RANCI}: el dist és ${BUILD.versio ? `de la ${BUILD.versio}` : 'sense versió'}`
    + `${BUILD.versioViva && BUILD.versioViva !== BUILD.versio ? ` (versio-viva.json de la ${BUILD.versioViva})` : ''}`
    + ` i l’arbre, ${ARBRE ? `de la ${ARBRE.app}` : 'sense versió'}`
  : null;
if (!HI_HA_BUILD) console.warn('[pesDelNucli] No hi ha wordpress-plugin/dist: el pressupost de pes no s’ha mesurat.');
if (RANCI) console.warn(`[pesDelNucli] ${RANCI}. Torna a compilar amb npm run build:wp.`);
/* Gauntlet PWA03-V5 · Un sdp-release.json o una versio-viva.json que no són JSON, o que no es poden llegir (VF4-02),
   no se salten: esta prova només existix llavors, i cau. */
if (TRENCAT) {
  test('els manifests de wordpress-plugin/dist (sdp-release.json i versio-viva.json) són JSON llegible', () => {
    expect(BUILD.estat, 'artefacte trencat, no un build vell: torna a compilar amb npm run build:wp').not.toBe('trencat');
  });
}

/* El sostre del tros d'entrada: el del build del 261008 a les 22:01
   (sdp-inventari.json, trossos/soc-de-poble-f0sDoqpe.js). No s'apuja
   (ADR-2026-12, pregunta 8, resolta a l'Onada 7): el 261009 l'arbre en feia
   1.628.974 B, i amb el logotip negre de BrandMark fora de l'entrada en fa
   1.491.764 B. tests/standalone-build.test.mjs llig esta mateixa constant, i
   així el trinquet es comprova en cada build real, no només sobre el dist vell. */
/* Apujat a posta el 261105 (integració R8-r57 + R12 + genealogia, Claude/Codex/MarIA): 1.591.855 → 1.690.000 B. El build real de l'arbre integrat
   incorpora les dades hidratades dels 22 pobles (poblesAplecViquipedia.js, AH-27/IDEA-86), l'edició editorial i carpetes de notes (R12) i l'Arbre Genealògic. SquareBadge
   té mòdul propi perquè PageFrame no arrossegue UniversalCard (30 KB) a l'entrada. */
const SOSTRE_DEL_TROS_D_ENTRADA = 1690000;
/* Onada R17 · T2.1 (P0-95, Closca Pura; prompt 261110_2334) · L'arrencada
   estàtica: el tros d'entrada més els trossos que importa de manera estàtica
   (trossDArrencada, vite.standalone.config.js). Des que React, l'estil, el
   valencià, DOMPurify, la navegació i les dades dels pobles ixen de l'entrada,
   el sostre de dalt només diu el pes del nucli; este diu el que es baixa abans
   del primer pintat, i no deixa que el pes s'amague en trossos germans.
   El valor és el tros d'entrada sencer d'abans d'R17 (build real del 261111,
   tests/standalone-build.test.mjs, que el llig d'ací): partir l'entrada no pot
   fer créixer l'arrencada. La mesura amb els trossos va donar 1.733.512 B
   (entrada 741.904 B). Només pot baixar.
   D-v128-3 (el màxim del llibre mestre, 1.660.000 B) · Baixat de 1.737.422 a 1.660.000 B. Build real de
   l'arbre v1.2.10 (261119, compilaDeVeritat de tests/standalone-build.test.mjs i npm run build:wp):
   1.588.981 B, després de la dieta CSS R32.11 i la factoria del motor d'accions diferida.
   D-v1214-1 (aprovada pel Mestre el 20-11-2026 per a la v1.2.15: 1.591.000 B) · D-v1215-1 · Baixat de 1.660.000 a
   1.594.100 B, no a 1.591.000 B. Build real de la v1.2.14: 1.589.272 B. Amb els kits de la v1.2.15 integrats, l'arrencada
   mesura 1.593.443 B amb les credencials de prova de tests/standalone-build.test.mjs i 1.593.848 B amb credencials de
   llargària de producció (release: URL de 40 caràcters, clau anon de 208), que és el que llig este fitxer sobre el dist de
   build:wp (Gauntlet v1.2.15, 20-11-2026). El creixement (+4.171 B) ve sobretot del port públic neutral de Codex R32.19
   (data/backendProtocolPublic.js i data/supabase/protocolPublic.js, importats de manera estàtica per config/imatgeSocial.js
   i data/backendPort.js). Tornar a 1.591.000 B demana partir eixe port (una fulla de mitjans per a l'arrencada; el transport
   OAuth només als trossos diferits: −1.676 B mesurats) i retallar ≥1,2 KB més en release (≥0,8 KB amb les credencials de
   prova). Són fitxers del carril de Codex R32.21, que
   els està tocant: queda com a D-v1215-1 per al Mestre.
   Release real de la v1.2.15 (deploy_v1215 sobre 84df563ac, build:wp amb l'entorn de producció, 20-11-2026 22:26):
   1.594.008 B. L'entorn real afig a l'arrencada els emissors (VITE_APP_ISSUER, VITE_SOLLUTIA_ISSUER) i el comptador
   (VITE_UMAMI_HOST, VITE_UMAMI_SHARE_URL, VITE_UMAMI_WEBSITE_ID), uns 160 B que la mesura amb credencials fictícies no
   portava. El sostre queda a 1.594.100 B (D-v1215-1). Només pot baixar.
   D-v1216-1 · Release real de la v1.2.16 (deploy_v1216 sobre 083f98372, build:wp amb l'entorn de producció,
   21-11-2026 14:09): 1.589.999 B, després de la partició de contracte.js del lot_01 de Codex R32.25 (1.589.434 B
   amb les credencials de prova). El sostre torna a 1.591.000 B, el que havia aprovat el Mestre (D-v1214-1).
   Només pot baixar. */
// Política comuna amb l’empaquetador: wordpress-plugin/eines/limits.mjs.

/* Les apps opcionals: el seu codi no ha de ser cap tros del nucli. */
const CARPETES_DE_LES_APPS = Object.freeze([
  'src/apps/bar', 'src/apps/salut', 'src/apps/nevera', 'src/apps/lector', 'src/apps/gestoria', 'src/sections/gestoria'
]);
/* Les marques del codi de cada app: els noms de les seues bases d'IndexedDB
   (magatzem.js de cada app; a la Gestoria, la de cada vista). */
const MARQUES_DE_LES_APPS = Object.freeze({
  'src/apps/bar': Object.freeze(['sdp-bar']),
  'src/apps/salut': Object.freeze(['sdp-salut']),
  'src/apps/nevera': Object.freeze(['sdp-nevera']),
  'src/apps/lector': Object.freeze(['sdp-lector']),
  'src/sections/gestoria': Object.freeze(['sdp-facturacio', 'sdp-gestoria-perfil', 'sdp-gestoria-cofre', 'sdp-aprendre'])
});
const TOTES_LES_MARQUES = Object.values(MARQUES_DE_LES_APPS).flat();
/* Una marca com a cadena del codi (entre cometes), no com a part d'una classe CSS. */
const comACadena = (marca) => new RegExp(`["'\`]${marca}["'\`]`);
/* La Wiki compilada (src/data/wikiManifest.js i el seu tros) és text de documentació: les
   skills i els ADR hi nomenen les bases de les apps sense portar-ne el codi. No compta. */
const esTextDeLaWiki = (ruta) => ruta === 'src/data/wikiManifest.js' || /\/wikiManifest-[A-Za-z0-9_-]{8}\.js$/.test(ruta);
/* Els mitjans de la Gestoria: cada perfil els ha de servir sense duplicar-los. */
const MITJANS_DE_LA_GESTORIA = Object.freeze(['assets/nano_cards/gestoria_nano_card.jpg', 'assets/ui/plugins/gestoria_vinyeta.jpg']);

const CODI = /\.(?:[cm]?js|jsx)$/;
const esProva = (f) => /\.test\.[cm]?jsx?$/.test(f) || f.includes('/__fixtures__/');

function fitxersDe(directori, extensio = CODI) {
  const fitxers = [];
  for (const entrada of readdirSync(path.join(ARREL, directori), { withFileTypes: true })) {
    const ruta = `${directori}/${entrada.name}`;
    if (entrada.isDirectory()) fitxers.push(...fitxersDe(ruta, extensio));
    else if (extensio.test(entrada.name) && !esProva(ruta)) fitxers.push(ruta);
  }
  return fitxers;
}

const nomDe = (ruta) => path.posix.basename(ruta).replace(CODI, '');
const dinsDeLesApps = (ruta) => CARPETES_DE_LES_APPS.some((carpeta) => ruta.startsWith(`${carpeta}/`));
/* El codi sense comentaris de bloc ni de línia sencera: el minificador no els porta al paquet. */
const senseComentaris = (codi) => codi.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');

/* Els noms de mòdul propis de les apps: els que no es repetixen enlloc més de
   src (un `diners` o un `index` no diuen de qui és el tros). Rollup posa al
   tros el nom del mòdul que el demana: un tros amb un d'estos noms és codi
   d'una app opcional dins del nucli. */
function nomsPropisDeLesApps() {
  const tots = fitxersDe('src');
  const deFora = new Set(tots.filter((ruta) => !dinsDeLesApps(ruta)).map(nomDe));
  return new Set(tots.filter(dinsDeLesApps).map(nomDe).filter((nom) => !deFora.has(nom)));
}

/* El nom d'un tros, sense el hash de Rollup (8 caràcters): trossos/Taula-CNIoLyKT.js → Taula. */
const PATRO_TROS = new RegExp(`^${CARPETA_DE_TROSSOS}/(.+)-[A-Za-z0-9_-]{8}\\.js$`);

describe('les marques del codi de les apps són de veres (sense build)', () => {
  test('cada marca és una cadena del codi de la seua app i de cap fitxer del nucli', () => {
    for (const [carpeta, marques] of Object.entries(MARQUES_DE_LES_APPS)) {
      const codi = fitxersDe(carpeta).map((ruta) => senseComentaris(readFileSync(path.join(ARREL, ruta), 'utf8'))).join('\n');
      for (const marca of marques) expect(comACadena(marca).test(codi), `${carpeta}: ${marca}`).toBe(true);
    }
    const delNucli = [...fitxersDe('src'), ...fitxersDe('src', /\.css$/)].filter((ruta) => !dinsDeLesApps(ruta) && !esTextDeLaWiki(ruta));
    expect(delNucli.length).toBeGreaterThan(500);
    const repetides = delNucli.flatMap((ruta) => {
      const codi = senseComentaris(readFileSync(path.join(ARREL, ruta), 'utf8'));
      return TOTES_LES_MARQUES.filter((marca) => comACadena(marca).test(codi)).map((marca) => `${ruta}: ${marca}`);
    });
    expect(repetides).toEqual([]);
  });
});

describe.skipIf(!MESURAT)(`pressupost de pes del nucli (wordpress-plugin/dist, ${RANCI ?? (TRENCAT ? 'manifest il·legible, artefacte trencat' : `build del ${RELEASE?.generat ?? 'cap'}`)})`, () => {
  const inventari = MESURAT ? llig(FITXER_INVENTARI).fitxers : [];
  const midaDe = (cami) => inventari.find((fitxer) => fitxer.cami === cami)?.mida;
  const trossos = inventari.map((fitxer) => fitxer.cami).filter((cami) => PATRO_TROS.test(cami));

  test('l’inventari mira de veres: el paquet trossejat, amb el seu tros d’entrada i desenes de trossos', () => {
    expect(RELEASE.formatDelPaquet?.format).toBe('trossos');
    expect(midaDe(RELEASE.formatDelPaquet.modul)).toBeGreaterThan(0);
    expect(trossos.length).toBeGreaterThan(50);
    expect(RELEASE.inventari.fitxers).toBe(inventari.length);
  });

  /* P0-113 (ordre del Mestre, 261111) · Actualitzades a posta. El Bar, la Nevera i el Lector són oberts
     per defecte i, al paquet trossejat, entren com a trossos DIFERITS (vite.standalone.config.js,
     definicionsDeLesApps): poden ser a trossos/, però mai a l'arrencada (l'entrada i els trossos que
     importa de manera estàtica). Salut i la Gestoria (dades de salut i financeres) no entren mai al paquet
     de l'amfitrió: ni el nom ni el codi, en cap tros. La intenció de les proves velles es conserva: el
     nucli verge no porta cap app, i les dades personals no viatgen a una web d'altri. */
  const NOMS_DE_SALUT_I_GESTORIA = Object.freeze(['AppGestoria', 'ShellGestoria', 'Facturacio', 'Aprendre', 'AppSalut']);
  const MARQUES_DE_SALUT_I_GESTORIA = Object.freeze([...MARQUES_DE_LES_APPS['src/apps/salut'], ...MARQUES_DE_LES_APPS['src/sections/gestoria']]);

  test('cap tros porta el nom d’un mòdul de la Gestoria o de Salut, i l’arrencada cap d’una app opcional', () => {
    const propis = nomsPropisDeLesApps();
    /* La porta mira de veres: els components d'entrada de cada app hi són. */
    for (const nom of [...NOMS_DE_SALUT_I_GESTORIA, 'AppBar', 'AppNevera', 'AppLector']) {
      expect(propis.has(nom), nom).toBe(true);
    }
    const delsTrossos = trossos.map((cami) => [cami, cami.match(PATRO_TROS)[1]]);
    expect(delsTrossos.filter(([, nom]) => NOMS_DE_SALUT_I_GESTORIA.includes(nom) || /gestoria/i.test(nom)).map(([cami]) => cami)).toEqual([]);
    const arrencada = new Set(deLArrencada);
    expect(delsTrossos.filter(([cami, nom]) => arrencada.has(cami) && propis.has(nom)).map(([cami]) => cami)).toEqual([]);
  });

  test('cap tros, tampoc el d’entrada, porta el codi de Salut o de la Gestoria; l’arrencada, el de cap app opcional (les marques)', () => {
    const camins = [...new Set([RELEASE.formatDelPaquet.modul, ...trossos])].filter((cami) => !esTextDeLaWiki(cami));
    const ambMarques = (llista, marques) => llista.flatMap((cami) => {
      const text = readFileSync(path.join(DIST, cami), 'utf8');
      return marques.filter((marca) => comACadena(marca).test(text)).map((marca) => `${cami}: ${marca}`);
    });
    expect(ambMarques(camins, MARQUES_DE_SALUT_I_GESTORIA)).toEqual([]);
    expect(ambMarques(deLArrencada.filter((cami) => typeof cami === 'string' && !esTextDeLaWiki(cami)), TOTES_LES_MARQUES)).toEqual([]);
    expect(camins.length).toBeGreaterThan(50);
  });

  test(`el tros d’entrada no passa del sostre (${SOSTRE_DEL_TROS_D_ENTRADA} B) ni el carregador del seu (${LIMIT_DEL_CARREGADOR} B)`, () => {
    expect(midaDe(RELEASE.formatDelPaquet.modul)).toBeLessThanOrEqual(SOSTRE_DEL_TROS_D_ENTRADA);
    expect(midaDe(ENTRADA_DEL_PAQUET)).toBeLessThanOrEqual(LIMIT_DEL_CARREGADOR);
  });

  /* Onada R17 · T2.1 · Els trossos que l'entrada importa de manera estàtica,
     del manifest de Vite (cap, en un dist d'abans de R17). */
  const deVite = MESURAT && existsSync(path.join(DIST, '.vite/manifest.json'))
    ? JSON.parse(readFileSync(path.join(DIST, '.vite/manifest.json'), 'utf8')) : {};
  const registreDEntrada = Object.values(deVite).find((registre) => registre.isEntry && registre.file === RELEASE?.formatDelPaquet?.modul);
  const deLArrencada = MESURAT ? [RELEASE.formatDelPaquet.modul, ...(registreDEntrada?.imports ?? []).map((clau) => deVite[clau]?.file)] : [];

  test(`l’arrencada estàtica (entrada i trossos que importa) no passa del sostre (${SOSTRE_DE_L_ARRENCADA_ESTATICA} B)`, () => {
    expect(registreDEntrada, 'el manifest de Vite nomena el tros d’entrada').toBeTruthy();
    expect(deLArrencada.every((cami) => typeof cami === 'string' && Number.isFinite(midaDe(cami))), JSON.stringify(deLArrencada)).toBe(true);
    expect(deLArrencada.reduce((suma, cami) => suma + midaDe(cami), 0)).toBeLessThanOrEqual(SOSTRE_DE_L_ARRENCADA_ESTATICA);
  });

  /* El CSS de la Gestoria viu al seu full diferit (diferit-gestoria.css, dieta R32.11). L'única excepció
     declarada és la factura en paper de modules.css («Excepció a la dieta», v1.2.9): la còpia per a
     imprimir penja del <body> i la regla @media print depén de <html> i <body>. D-v128-3 · La prova la
     descompta sencera, una sola vegada i tal com la minifica el build, i no admet cap altre `sdp-gestoria`. */
  const EXCEPCIO_DE_LA_FACTURA_EN_PAPER = /\.sdp-gestoria-factura-impresa\{display:none\}@media print\{[^@]*?\.sdp-gestoria-factura__totals\{break-inside:avoid\}\}/g;
  test('el CSS de la Gestoria ja no viatja a l’arrencada (diferit-gestoria.css), fora de la factura en paper', () => {
    const arrencada = deLArrencada.map((cami) => readFileSync(path.join(DIST, cami), 'utf8')).join('\n');
    expect(arrencada.match(EXCEPCIO_DE_LA_FACTURA_EN_PAPER) ?? [], 'l’excepció de la factura en paper, una sola vegada').toHaveLength(1);
    const senseExcepcio = arrencada.replace(EXCEPCIO_DE_LA_FACTURA_EN_PAPER, '');
    expect(senseExcepcio.match(/sdp-gestoria[\w-]*/g) ?? []).toEqual([]);
  });

  test('els mitjans de la Gestoria respecten el perfil: locals o externs resolts, mai absents sense origen', () => {
    // El manifest conserva el nombre de bessones; la llista segellada al
    // bundle es calcula sobre public/ amb la mateixa regla d'única font.
    const bessones = bessonesDe(fitxersDe('public/assets', /\.(?:png|jpe?g|webp)$/i)
      .map(cami => cami.replace(/^public\//, '')));
    const politica = RELEASE.mitjans ? { ...RELEASE.mitjans, bessones } : null;
    const base = 'https://amfitrio.example/wp-content/plugins/socdepoble-enxufe/dist';
    fixaBaseRecursos(base);
    fixaPoliticaDeMitjans(politica);
    try {
      for (const cami of MITJANS_DE_LA_GESTORIA) {
        const externa = Boolean(politica?.origen) && esExtern(cami, politica.externs);
        const servit = politica && bessones.includes(cami) ? bessonaDe(cami) : cami;
        if (externa) {
          const origen = new URL(politica.origen);
          expect(origen.protocol).toBe('https:');
          expect(esHostLocal(origen.hostname)).toBe(false);
          expect(origen.username || origen.password || origen.search || origen.hash).toBe('');
          for (const local of [cami, bessonaDe(cami)]) {
            expect(midaDe(local), local).toBeUndefined();
            expect(existsSync(path.join(DIST, local)), local).toBe(false);
          }
          expect(resolveAsset(`/${cami}`), cami).toBe(`${politica.origen}/${servit}`);
        } else {
          expect(midaDe(servit), servit).toBeGreaterThan(0);
          expect(existsSync(path.join(DIST, servit)), servit).toBe(true);
          expect(resolveAsset(`/${cami}`), cami).toBe(`${base}/${servit}`);
        }
      }
    } finally {
      fixaPoliticaDeMitjans(null);
      fixaBaseRecursos('/');
    }
  });
});
