// @vitest-environment node
/* L'app nativa · la frontera (ARQUITECTURA.txt §1.2, §3.3 i §5; primera
   manera de fallar del §6). Tot el JS natiu viu a src/natiu/, i només ell pot
   importar Capacitor. Cap altre fitxer de src/ importa src/natiu/ ni cap
   paquet de Capacitor: així ni la web, ni la PWA, ni el paquet del connector de
   WordPress (embed.jsx) no poden arribar mai a Capacitor, ni directament ni de
   rebot. Es miren les fonts, sempre; l'eixida real del connector la mira
   tests/natiu-build.test.mjs quan existix. Patró de src/apps/nevera/frontera.test.js:
   els noms vetats es componen a trossos perquè les portes que llegixen src/
   no prenguen les sondes d'esta prova per imports de veres. */
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { ESLint } from 'eslint';
import { describe, expect, test } from 'vitest';

const ARREL = process.cwd();
const NATIU = 'src/natiu';
const CAP = ['@capa', 'citor'].join('');
/* Fase D (261020, tasca 1) · Un paquet natiu no és només @capacitor/*: els
   connectors de la comunitat viuen en altres àmbits (@capgo, @capawesome…) i
   porten el nom al paquet (@codetrix-studio/capacitor-google-auth). Sense
   això, @capgo/capacitor-social-login passava la frontera. */
const AMBITS_NATIUS = Object.freeze([CAP, ['@cap', 'go'].join(''), ['@capa', 'wesome'].join('')]);
const PAQUET_NATIU = new RegExp(['capa', 'citor'].join(''), 'i');
const CAPGO_SOCIAL = `${['@cap', 'go'].join('')}/${['capa', 'citor-social-login'].join('')}`;
/* 261026 (prompt 261026_1615, tasca 3) · Els avisos del xat, aprovats pel Mestre en xat. */
const AVISOS_LOCALS = `${CAP}/local-notifications`;
const llig = (ruta) => readFileSync(path.join(ARREL, ruta), 'utf8');
const esProva = (ruta) => /\.test\.[cm]?jsx?$/.test(ruta) || ruta.includes('/__fixtures__/');

function fitxersDe(directori) {
  const fitxers = [];
  for (const entrada of readdirSync(path.join(ARREL, directori), { withFileTypes: true })) {
    if (entrada.name === 'node_modules') continue;
    const ruta = `${directori}/${entrada.name}`;
    if (entrada.isDirectory()) fitxers.push(...fitxersDe(ruta));
    else if (/\.(?:[cm]?js|jsx)$/.test(entrada.name)) fitxers.push(ruta);
  }
  return fitxers.sort();
}

/* Tots els especificadors d'un fitxer: import … from, export … from, import
   amb efectes, import() dinàmic, require(), new URL(…, import.meta.url) i els
   patrons d'import.meta.glob (els negats, amb '!', no porten a cap fitxer).
   Un literal pot anar entre cometes simples, dobles o accents greus. D'una
   plantilla, cada ${…} és un comodí: Vite convertix import(`../x/${nom}.js`)
   en el glob ../x/*.js (dynamic-import-vars) i l'empaqueta sencer. Entre el
   parèntesi i el literal hi pot haver comentaris, com el de @vite-ignore. */
const LITERAL = "(?:'([^'\\n]*)'|\"([^\"\\n]*)\"|`([^`]*)`)";
const ENTRE = '(?:\\s|/\\*[\\s\\S]*?\\*/|//[^\\n]*\\n)*';
const FORMES = [
  new RegExp(`\\bfrom\\s*${LITERAL}`, 'g'),
  new RegExp(`\\bimport\\s*${LITERAL}`, 'g'),
  new RegExp(`\\bimport\\s*\\(${ENTRE}${LITERAL}`, 'g'),
  new RegExp(`\\brequire\\s*\\(${ENTRE}${LITERAL}`, 'g'),
  // El fitxer que nomena viatja dins del paquet com a recurs.
  new RegExp(`\\bnew\\s+URL\\s*\\(${ENTRE}${LITERAL}${ENTRE},${ENTRE}import\\.meta\\.url\\b`, 'g')
];
const LITERALS = new RegExp(LITERAL, 'g');
const BASE_DEL_GLOB = new RegExp(`\\bbase\\s*:\\s*${LITERAL}`);
const GLOB = /\bimport\.meta\.glob(?:Eager)?\s*\(/g;
const textDe = (m) => (m[1] ?? m[2] ?? m[3]).replace(/\$\{[^}]*\}/g, '*');

/* L'índex del primer caràcter de `codi`, a partir d'`inici` i fora de cadenes,
   parèntesis, claudàtors i claus, que `atura` accepta (o la llargària). */
function finsA(codi, inici, atura) {
  let fondaria = 0;
  let cometa = null;
  for (let i = inici; i < codi.length; i += 1) {
    const c = codi[i];
    if (cometa) {
      if (c === '\\') i += 1;
      else if (c === cometa) cometa = null;
    } else if ('\'"`'.includes(c)) cometa = c;
    else if ('([{'.includes(c)) fondaria += 1;
    else if (fondaria === 0 && atura(c)) return i;
    else if (')]}'.includes(c)) fondaria -= 1;
  }
  return codi.length;
}

/* Els patrons d'import.meta.glob: el primer argument (un literal o una llista)
   i, si les opcions porten `base`, els relatius ./ i ../ resolts des d'ella,
   com fa Vite (toAbsoluteGlob). */
function patronsDeGlob(codi) {
  const patrons = [];
  for (const crida of codi.matchAll(GLOB)) {
    const inici = crida.index + crida[0].length;
    const args = codi.slice(inici, finsA(codi, inici, (c) => c === ')'));
    const coma = finsA(args, 0, (c) => c === ',');
    const base = args.slice(coma).match(BASE_DEL_GLOB);
    for (const literal of args.slice(0, coma).matchAll(LITERALS)) {
      const patro = textDe(literal);
      if (patro.startsWith('!')) continue;
      if (!base || !/^\.\.?\//.test(patro)) { patrons.push(patro); continue; }
      const unit = path.posix.join(textDe(base), patro);
      patrons.push(/^(?:\/|\.\.?\/)/.test(unit) ? unit : `./${unit}`);
    }
  }
  return patrons;
}

function especificadors(codi) {
  return [...FORMES.flatMap((forma) => [...codi.matchAll(forma)].map(textDe)), ...patronsDeGlob(codi)];
}

/* Un especificador resolt des de l'arrel: l'àlies @/ de Vite és src/, un camí
   que comença per / és de l'arrel del projecte i un glob que comença per **
   pot ser a qualsevol lloc. Un paquet torna null (Capacitor es mira abans). */
function resol(fitxer, especificador) {
  if (especificador.startsWith('@/')) return path.posix.normalize(`src/${especificador.slice(2)}`);
  if (especificador.startsWith('/')) return path.posix.normalize(especificador.slice(1));
  if (especificador.startsWith('**')) return especificador;
  if (!especificador.startsWith('.')) return null;
  return path.posix.normalize(path.posix.join(path.posix.dirname(fitxer), especificador));
}

/* Un paquet (ni relatiu, ni de l'arrel, ni un glob, ni l'àlies @/) d'un àmbit
   natiu o amb el nom del pont natiu dins. */
const esPaquet = (e) => !/^[./*]/.test(e) && !e.startsWith('@/');
const esCapacitor = (especificador) => esPaquet(especificador)
  && (AMBITS_NATIUS.some((ambit) => especificador === ambit || especificador.startsWith(`${ambit}/`)) || PAQUET_NATIU.test(especificador));

/* Una consulta de Vite al final (?raw, ?url, ?inline, ?worker…) tria com es
   carrega el fitxer, no és un comodí de glob: es lleva abans de resoldre. */
const CONSULTA_VITE = /\?(?:raw|url|inline|worker|sharedworker|init)(?:&[\w=-]*)*$/;

/* Cert si l'especificador (o el patró de glob) pot arribar a src/natiu/ o a
   Capacitor. D'un glob es mira la carpeta fixa, la d'abans del primer comodí:
   hi arriba si és dins de src/natiu/, si és una carpeta que la conté o si no
   n'hi ha cap (el comodí és al principi). */
function arribaAlNatiu(fitxer, especificador) {
  if (esCapacitor(especificador)) return true;
  const desti = resol(fitxer, especificador.replace(CONSULTA_VITE, ''));
  if (desti === null) return false;
  const fix = desti.split(/[*{[?]/)[0];
  if (fix === desti) return desti === NATIU || desti.startsWith(`${NATIU}/`);
  const carpeta = fix.slice(0, fix.lastIndexOf('/') + 1);
  return carpeta === '' || carpeta.startsWith(`${NATIU}/`) || `${NATIU}/`.startsWith(carpeta);
}

const PRODUCCIO = fitxersDe('src').filter((ruta) => !esProva(ruta));
const FORA_DEL_NATIU = PRODUCCIO.filter((ruta) => !ruta.startsWith(`${NATIU}/`));
const DEL_NATIU = PRODUCCIO.filter((ruta) => ruta.startsWith(`${NATIU}/`));
const quinsArriben = (fitxers) => fitxers.flatMap((ruta) => especificadors(llig(ruta))
  .filter((e) => arribaAlNatiu(ruta, e)).map((e) => `${ruta}: ${e}`));

describe('les sondes: el detector veu cada forma d’arribar al natiu', () => {
  test('cada forma d’import, l’àlies @/, els camins de l’arrel i els globs', () => {
    const DE = 'src/data/x.js';
    for (const codi of [
      `import { App } from '${CAP}/app';`,
      `import '${CAP}/core';`,
      `export { Browser } from '${CAP}/browser';`,
      `const m = await import('${CAP}/preferences');`,
      `const m = require('${CAP}/filesystem');`,
      "import entrada from '../natiu/entrada.jsx';",
      "import x from '@/natiu/obridorOAuth.js';",
      "const f = import.meta.glob('../natiu/*.js');",
      "const f = import.meta.glob('/src/natiu/*.js');",
      "const f = import.meta.glob(['../**/*.js', '!**/*.test.*']);",
      // Fase D (261020) · Els connectors natius d'altres àmbits, estàtics i dinàmics.
      `import { SocialLogin } from '${CAPGO_SOCIAL}';`,
      `const m = await import('${CAPGO_SOCIAL}');`,
      `import { GoogleAuth } from '${['@codetrix-studio/capa', 'citor-google-auth'].join('')}';`,
      `const m = await import('${['@capa', 'wesome'].join('')}/capacitor-file-picker');`
    ]) {
      expect(especificadors(codi).some((e) => arribaAlNatiu(DE, e)), codi).toBe(true);
    }
    for (const codi of [
      "import { x } from './natiuX.js';",
      "import y from '../config/capaDelPaquet.js';",
      "const f = import.meta.glob(['../sections/**/*.js', '!../natiu/**']);",
      `// ${CAP}: un comentari sense cap import`
    ]) {
      expect(especificadors(codi).some((e) => arribaAlNatiu(DE, e)), codi).toBe(false);
    }
  });

  /* Revisió adversarial (261003): formes que Vite i Rollup empaqueten i que la
     primera versió del detector no veia. Cada una es va provar en roig abans
     d'estendre'l. */
  test('les plantilles, els comentaris dins d’import(), el base dels globs, ** i new URL(…, import.meta.url)', () => {
    const DE = 'src/data/x.js';
    const arriba = (codi) => especificadors(codi).some((e) => arribaAlNatiu(DE, e));
    const positius = [
      'const m = await import(`' + CAP + '/app`);',
      'const m = require(`' + CAP + '/filesystem`);',
      `const m = await import(/* @vite-ignore */ '${CAP}/browser');`,
      `const m = await import(\n  // per a l'app\n  '${CAP}/browser'\n);`,
      // dynamic-import-vars: Vite ho convertix en el glob ../natiu/*.js i ho empaqueta sencer.
      "const m = await import(`../natiu/${nom}.js`);",
      "const f = import.meta.glob(`../natiu/*.js`);",
      "const f = import.meta.glob('./*.js', { base: '../natiu' });",
      "const f = import.meta.glob('./*.js', { eager: true, base: '/src/natiu' });",
      "const f = import.meta.glob(['../natiu/[ab]*.js']);",
      "const f = import.meta.glob('**/*.jsx');",
      "const u = new URL('../natiu/entrada.jsx', import.meta.url);"
    ];
    const negatius = [
      "const m = await import(`./${nom}.js`);",
      "const f = import.meta.glob('./*.js', { base: '../sections' });",
      "const f = import.meta.glob(['./*.js'], { query: '?raw', import: 'default', eager: true });",
      "const u = new URL('./icona.svg', import.meta.url);",
      "const m = await import(`${'@capa'}`);"
    ];
    expect(positius.filter((codi) => !arriba(codi)), 'formes que el detector no veu').toEqual([]);
    expect(negatius.filter(arriba), 'falsos positius').toEqual([]);
  });

  /* 261006 · PanellAgents.jsx importa '../../../AGENTS.md?raw': el «?» de la
     consulta de Vite no és cap comodí i AGENTS.md no és al natiu. */
  test('una consulta de Vite (?raw, ?url) no fa de comodí, però no amaga el natiu', () => {
    const DE = 'src/sections/tractors/PanellAgents.jsx';
    const arriba = (codi) => especificadors(codi).some((e) => arribaAlNatiu(DE, e));
    expect(arriba("import text from '../../../AGENTS.md?raw';")).toBe(false);
    expect(arriba("import u from '../../../AGENTS.md?url';")).toBe(false);
    expect(arriba("import text from '../../natiu/entrada.jsx?raw';")).toBe(true);
    expect(arriba("const f = import.meta.glob('../../natiu/?.js');")).toBe(true);
  });

  test('el cens mira de veres: hi ha producció fora del natiu, i les peces que nomena el §5 hi són', () => {
    expect(FORA_DEL_NATIU.length).toBeGreaterThan(200);
    for (const ruta of ['src/main.jsx', 'src/embed.jsx', 'src/PedraSecaEmbed.jsx', 'src/host.js', 'src/data/oauthRelay.js']) {
      expect(FORA_DEL_NATIU, ruta).toContain(ruta);
    }
    expect(FORA_DEL_NATIU.filter((ruta) => ruta.startsWith('src/data/')).length).toBeGreaterThan(20);
    expect(DEL_NATIU).toContain(`${NATIU}/entrada.jsx`);
    // Fase D (261020, tasca 1) · L'adaptador de l'entrada amb Apple i Google i el seu resum.
    expect(DEL_NATIU).toContain(`${NATIU}/entradaSocial.js`);
    expect(DEL_NATIU).toContain(`${NATIU}/resum.js`);
  });
});

describe('la frontera', () => {
  test('main.jsx, embed.jsx, PedraSecaEmbed.jsx, host.js i src/data/** no importen src/natiu/ ni Capacitor', () => {
    const peces = FORA_DEL_NATIU.filter((ruta) => ['src/main.jsx', 'src/embed.jsx', 'src/PedraSecaEmbed.jsx', 'src/host.js'].includes(ruta)
      || ruta.startsWith('src/data/'));
    expect(peces.length).toBeGreaterThan(24);
    expect(quinsArriben(peces)).toEqual([]);
  });

  test('la capa de dades no importa mai Capacitor: src/data/oauthRelay.js tampoc (§3.3)', () => {
    const relay = llig('src/data/oauthRelay.js');
    expect(especificadors(relay).filter(esCapacitor)).toEqual([]);
    expect(relay.includes(`${CAP}/`)).toBe(false);
  });

  test('cap altre fitxer de producció de src/ fora de src/natiu/ hi arriba (ni de rebot: src/natiu/ és un pou)', () => {
    expect(quinsArriben(FORA_DEL_NATIU)).toEqual([]);
  });

  test('les configuracions del web i del connector no nomenen l’entrada nativa, i el web continua entrant per main.jsx', () => {
    for (const config of ['vite.config.js', 'vite.standalone.config.js']) {
      const codi = llig(config);
      expect(codi.includes('src/natiu') || codi.includes(CAP), config).toBe(false);
    }
    expect(llig('vite.standalone.config.js')).toMatch(/entry:\s*path\.resolve\(__dirname,\s*'src\/embed\.jsx'\)/);
    expect(llig('index.html')).toContain('<script type="module" src="/src/main.jsx"></script>');
  });
});

describe('els adaptadors natius', () => {
  /* Fase D (261020, tasca 1) · El canvi que esta prova tenia previst des de la
     lease: només els adaptadors natius importen paquets natius, i només els
     seus. De moment n'hi ha un, l'entrada amb Apple i Google, i el seu connector
     (decisió D0 del Mestre) només per un import() dinàmic: el seu JS d'entrada
     carrega de seguida els proveïdors web i llig l'emmagatzematge. El nucli del
     pont (@capacitor/core) no l'importa ningú: la plataforma es llig del global
     que injecta l'app. */
  /* 261026 (prompt 261026_1615) · El segon: els avisos del xat. El menú
     «Compartir» (compartirNatiu.js) no n'importa cap: el connector és propi de
     l'App i es crida pel pont global, com la plataforma. */
  /* Ordre nocturna 261030_0252 (Fase 3, WP) · El tercer, els avisos push (fase
     N2 des del B8C-4: només l'importa l'entrada nativa, per import() i dins
     de la bandera; vegeu la prova de baix). És l'únic que importa el nucli del pont,
     i només per a isPluginAvailable i registerPlugin d'un connector que no és
     cap paquet instal·lat (D-WP-7, decisió del Mestre); avisosPushNatius.test.js
     comprova que no n'importa cap altre ni carrega res per import(). */
  const ADAPTADORS_NATIUS = Object.freeze({
    [`${NATIU}/entradaSocial.js`]: [CAPGO_SOCIAL],
    [`${NATIU}/avisosNatius.js`]: [AVISOS_LOCALS],
    [`${NATIU}/avisosPushNatius.js`]: [`${CAP}/core`],
    /* Onada IDEA-474 (r31) · El quart: el connector OTA (@capawesome/capacitor-live-update) pel pont, amb
       isPluginAvailable i registerPlugin, sense importar el seu JS de npm. Només hi arriba l'entrada nativa,
       per import() de versioBinari.js (vegeu la prova de baix). */
    [`${NATIU}/connectorLiveUpdate.js`]: [`${CAP}/core`]
  });

  test('només els adaptadors natius importen paquets natius, i només els seus', () => {
    const natius = Object.fromEntries(DEL_NATIU
      .map((ruta) => [ruta, [...new Set(especificadors(llig(ruta)).filter(esCapacitor))]])
      .filter(([, paquets]) => paquets.length));
    expect(natius).toEqual(ADAPTADORS_NATIUS);
  });

  test('el connector de l’entrada social només arriba per import() dinàmic', () => {
    const codi = llig(`${NATIU}/entradaSocial.js`);
    for (const forma of [FORMES[0], FORMES[1], FORMES[3]]) {
      expect([...codi.matchAll(forma)].map(textDe).filter(esCapacitor), String(forma)).toEqual([]);
    }
    expect([...codi.matchAll(FORMES[2])].map(textDe).filter(esCapacitor)).toEqual([CAPGO_SOCIAL]);
    expect(codi.includes(`${CAP}/core`)).toBe(false);
  });

  test('el connector dels avisos només arriba per import() dinàmic, i el nucli del pont no l’importen ni ell ni el menú Compartir', () => {
    const codi = llig(`${NATIU}/avisosNatius.js`);
    for (const forma of [FORMES[0], FORMES[1], FORMES[3]]) {
      expect([...codi.matchAll(forma)].map(textDe).filter(esCapacitor), String(forma)).toEqual([]);
    }
    expect([...codi.matchAll(FORMES[2])].map(textDe).filter(esCapacitor)).toEqual([AVISOS_LOCALS]);
    for (const ruta of [`${NATIU}/avisosNatius.js`, `${NATIU}/compartirNatiu.js`]) expect(llig(ruta).includes(`${CAP}/core`), ruta).toBe(false);
  });

  /* B8C-4 (marató 261101_2143) · També el registre neutre dels avisos push. */
  test('els registres del menú Compartir, dels avisos i dels avisos push (src/config/) no importen res i no nomenen el pont', () => {
    expect(especificadors(llig('src/config/compartirNatiu.js'))).toEqual([]);
    expect(especificadors(llig('src/config/avisosNatius.js'))).toEqual([]);
    expect(especificadors(llig('src/config/avisosPushXat.js'))).toEqual([]);
    for (const ruta of ['src/config/compartirNatiu.js', 'src/config/avisosNatius.js', 'src/config/avisosPushXat.js']) expect(PAQUET_NATIU.test(llig(ruta)), ruta).toBe(false);
  });

  /* B8C-4 (D-B8C4-1) · L'entrada nativa porta l'adaptador dels avisos push
     només per import() i dins de la bandera: el nucli del pont no és lliure
     d'efectes (en carregar-se fixa el global i registra tres connectors
     propis) i un import estàtic el posaria al tros d'entrada encara amb la
     bandera apagada. */
  test('l’adaptador dels avisos push només arriba a l’entrada nativa per import(), dins de la bandera', () => {
    const codi = llig(`${NATIU}/entrada.jsx`).replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
    const esPush = (especificador) => /(?:^|\/)avisosPushNatius(?:\.jsx?)?$/.test(especificador);
    for (const forma of [FORMES[0], FORMES[1], FORMES[3], FORMES[4]]) {
      expect([...codi.matchAll(forma)].map(textDe).filter(esPush), String(forma)).toEqual([]);
    }
    expect([...codi.matchAll(FORMES[2])].map(textDe).filter(esPush)).toEqual(['./avisosPushNatius.js']);
    const bandera = codi.indexOf('if (AVISOS_PUSH_XAT_ACTIUS) {');
    const dinamic = codi.indexOf("import('./avisosPushNatius.js')");
    expect(bandera).toBeGreaterThan(-1);
    expect(dinamic).toBeGreaterThan(bandera);
    const dinsDeLaBandera = codi.slice(bandera, finsA(codi, bandera + 'if (AVISOS_PUSH_XAT_ACTIUS) {'.length, (c) => c === '}'));
    expect(dinsDeLaBandera).toContain("import('./avisosPushNatius.js')");
    expect(dinsDeLaBandera).toContain('registraAvisosPush(adaptadorPushNatiuPerAlRegistre(null, { canal: canalDelXat }))');
    expect(codi).toMatch(/import \{ AVISOS_PUSH_XAT_ACTIUS, registraAvisosPush \} from '\.\.\/config\/avisosPushXat\.js';/);
  });

  /* Onada IDEA-474 (r31) · El connector OTA arriba a l'entrada nativa només per import() de versioBinari.js,
     i cap altre fitxer de src/natiu/ l'importa llevat de versioBinari.js. El registre de la build del binari
     (src/config/buildDelBinari.js) no nomena el pont.
     Onada 261201 (build 33, OTA-A12) · I per import() del client OTA (actualitzacioOta.js), l'altre importador
     permés del connector; cap dels dos hi arriba per una forma estàtica. */
  test('el connector OTA només arriba a l’entrada nativa per import() de versioBinari.js i d’actualitzacioOta.js', () => {
    const codi = llig(`${NATIU}/entrada.jsx`).replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
    const esOta = (especificador) => /(?:^|\/)(?:versioBinari|connectorLiveUpdate|actualitzacioOta)(?:\.jsx?)?$/.test(especificador);
    for (const forma of [FORMES[0], FORMES[1], FORMES[3], FORMES[4]]) {
      expect([...codi.matchAll(forma)].map(textDe).filter(esOta), String(forma)).toEqual([]);
    }
    expect([...codi.matchAll(FORMES[2])].map(textDe).filter(esOta)).toEqual(['./versioBinari.js', './actualitzacioOta.js']);
    const importadors = DEL_NATIU.filter((ruta) => !esProva(ruta) && especificadors(llig(ruta)).some((e) => /(?:^|\/)connectorLiveUpdate(?:\.jsx?)?$/.test(e)));
    expect(importadors).toEqual([`${NATIU}/actualitzacioOta.js`, `${NATIU}/versioBinari.js`]);
    expect(PAQUET_NATIU.test(llig('src/config/buildDelBinari.js'))).toBe(false);
  });

  /* Onada 261201 (build 33, OTA-A12) · El client OTA no nomena cap paquet natiu ni el global del pont: el connector
     li arriba per connectorLiveUpdate.js. Tampoc toca l'emmagatzematge per cap global propi: el rep injectat. */
  test('el client OTA (actualitzacioOta.js) no importa cap paquet natiu ni nomena Capacitor.Plugins', () => {
    const codi = llig(`${NATIU}/actualitzacioOta.js`);
    expect(especificadors(codi).filter(esCapacitor)).toEqual([]);
    expect(codi.includes(['Capacitor', 'Plugins'].join('.'))).toBe(false);
    expect(especificadors(codi).filter((e) => !e.startsWith('.'))).toEqual([]);
    // Onada v1.2.30 (T2.3) · L'emmagatzematge, només pel paràmetre `magatzem`, i el valor per defecte és el magatzem
    // natiu protegit: el client no toca mai l'emmagatzematge del WebView (el nomena només el comentari que ho diu).
    expect(codi).toContain('magatzem = magatzemOtaPerDefecte,');
    expect(codi).toContain("import { creaMagatzemOtaProtegit } from './magatzemOtaProtegit.js';");
    expect(codi.includes(`globalThis.${['local', 'Storage'].join('')}`)).toBe(false);
    expect(codi.includes(`.${['local', 'Storage'].join('')}`)).toBe(false);
  });

  test('T2.3 · el magatzem protegit de l’OTA parla amb el seu connector pel pont, i del WebView només esborra les claus antigues', () => {
    const codi = llig(`${NATIU}/magatzemOtaProtegit.js`);
    expect(especificadors(codi)).toEqual(['./otaPolitica.js']);
    expect(codi.includes(['Capacitor', 'Plugins'].join('.'))).toBe(false);
    expect(codi).toContain("pont.nativePromise(CONNECTOR_MAGATZEM, metode, opcions)");
    const web = ['local', 'Storage'].join('');
    expect(codi).toContain(`finestra?.${web}`);
    expect(codi).toContain('removeItem?.(clau)');
    expect(/localStorage[^\n]*\.(?:getItem|setItem)\(/.test(codi)).toBe(false);
  });

  test('el registre de l’entrada nativa (src/config/entradaNativa.js) no importa res i no nomena el pont', () => {
    const registre = llig('src/config/entradaNativa.js');
    expect(especificadors(registre)).toEqual([]);
    expect(PAQUET_NATIU.test(registre)).toBe(false);
  });

  test('l’entrada nativa no exposa cap global, no registra cap worker ni toca l’emmagatzematge directe', () => {
    const codi = llig(`${NATIU}/entrada.jsx`).replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
    // Ordre del Mestre (261021, prompt 261021_0015, tasca 3) · Tampoc l'oferta d'instal·lar a l'ordinador.
    expect(codi).not.toMatch(/exposaGlobal|pwa\/(?:registre|instalacio)|capturaInstalacio/);
    expect(codi).not.toMatch(new RegExp(['service', 'Worker|local', 'Storage|session', 'Storage'].join('')));
    expect(codi).not.toMatch(/\b(?:window|globalThis)(?:\.[A-Za-z_$][\w$]*|\[[^\]]+\])\s*=(?!=)/);
    expect(codi).toMatch(/dataMode: 'remote'/);
  });
});

describe('ESLint', () => {
  test('zero missatges, avisos inclosos, als fitxers de l’app nativa', async () => {
    const fitxers = ['vite.natiu.config.js', 'tests/natiu-build.test.mjs', ...fitxersDe(NATIU)];
    const eslint = new ESLint({ cwd: ARREL });
    const resultats = await eslint.lintFiles(fitxers.map((f) => path.join(ARREL, f)));
    const missatges = resultats.flatMap((r) => r.messages.map((m) => `${path.relative(ARREL, r.filePath)}:${m.line} [${m.ruleId}] ${m.message}`));
    expect(resultats).toHaveLength(fitxers.length);
    expect(missatges).toEqual([]);
    // Sonda: la configuració del projecte és activa també dins de src/natiu/.
    const [sonda] = await eslint.lintText('const sobrant = 1;', { filePath: path.join(ARREL, `${NATIU}/sonda.js`) });
    expect(sonda.messages.map((m) => m.ruleId)).toEqual(['no-unused-vars', 'eol-last']);
  }, 120000);
});
