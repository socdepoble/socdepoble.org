/* v1.2.28 · VER-9 (Onada 2.4; informe_ver9_caca_fantasmes_v1228.md §4.2.4) ·
   Sentinella estàtica dels emissors de rutes fantasma. Cap fitxer de src/
   (fora de proves i dels espècimens de /disseny) no pot escriure, com a
   literal de ruta, cap d'estos àlies:
     · /empresa/socdepoble (la boina fins a la v1.2.27; ara /socdepoble);
     · /entitats/… (la sisena família, només àlies de /empresa/);
     · /grup/el-rentonar (no resolia cap identitat; ara /rentonar);
     · /perfil/11111111-… (l'id de la IAIA; ara /iaia);
     · …?item=arbre-… (el catàleg d'arbres no el llegia; ara /page/arbres-monumentals/<arbreId>).
   Es miren els literals que COMENCEN per la ruta (entre cometes o com a
   valor d'un atribut), les URL absolutes del domini i la plantilla que
   triava 'entitats' com a família; mai els comentaris ni els camins
   d'arxius (/assets/uploads/grup/el-rentonar/… és una carpeta de mitjans).
   Les úniques excepcions són taules d'àlies o de redirecció, cadascuna amb el
   seu motiu; si una excepció ja no conté el literal, la prova ho diu. */
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { parse } from '@babel/parser';
import { describe, expect, test } from 'vitest';

const ARREL = process.cwd();
const SRC = join(ARREL, 'src');

const PATRONS = Object.freeze([
  ['/empresa/socdepoble', /(?:['"`]|href=\\?["'])\/empresa\/socdepoble(?![\w-])/],
  ['/entitats/', /(?:['"`]|href=\\?["'])\/entitats\//],
  ['/grup/el-rentonar', /(?:['"`]|href=\\?["'])\/grup\/el-rentonar(?![\w-])/],
  ['/perfil/11111111-', /(?:['"`]|href=\\?["'])\/perfil\/11111111-/],
  ['URL absoluta d’un àlies', /socdepoble\.(?:org|cat)\/(?:empresa\/socdepoble(?![\w-])|entitats\/|grup\/el-rentonar(?![\w-])|perfil\/11111111-)/],
  ['plantilla amb la família entitats', /\/\$\{[^}`]*['"]entitats['"][^}`]*\}\//],
  ['?item= del catàleg d’arbres', /arbres-monumentals\?item=/]
]);

/* Fitxer (des de l'arrel) → motiu. Taules d'àlies o de redirecció, o un deute
   que ha de decidir el Mestre. Cap altra. */
const EXCEPCIONS = Object.freeze({
  'src/components/universal/UniversalUtils.js': 'Taula d’àlies RUTES_DEL_PROJECTE (esRutaDelProjecte): HTML i dades desats amb la boina d’abans.',
  'src/utils/identitatFederadaRelMe.js': 'PENDENT del Mestre (informe C2): urlCanonica rel=me de Sóc de Poble i de la Coordinadora a /entitats/; cal comprovar la reciprocitat a Mastodon abans de canviar-la.',
  /* El DTO de connexions és un contracte amb el servidor: la RPC de
     2611032100_connexions_publiques_i_membres.sql hi escriu ruta '/entitats/'||id
     i l'adaptador remot ho valida; el local en fa la mateixa forma. La interfície
     no l'usa per a enllaçar (ConnexionsPubliques.jsx · rutaDeConnexio, regla única).
     Canviar-lo és una migració: PENDENT del Mestre. */
  'src/data/supabase/seguiments.js': 'Contracte del DTO de connexions amb el servidor (2611032100): validació de la ruta que escriu la RPC.',
  'src/data/localPerfils.js': 'Contracte del DTO de connexions amb el servidor (2611032100): el servidor local en fa la mateixa forma.'
});

const esFont = (nom) => /\.(?:js|jsx|mjs)$/.test(nom) && !/\.(?:test|spec|sonda)\.[cm]?jsx?$/.test(nom);
const ignorada = (rel) => rel.startsWith(`src${sep}sections${sep}disseny${sep}`) || rel.includes(`${sep}__mocks__${sep}`);

function fonts(dir) {
  const eixida = [];
  for (const entrada of readdirSync(dir, { withFileTypes: true })) {
    const cami = join(dir, entrada.name);
    if (entrada.isDirectory()) eixida.push(...fonts(cami));
    else if (esFont(entrada.name)) eixida.push(cami);
  }
  return eixida;
}

/* Els comentaris fora (de bloc, de JSX i de línia), per les posicions que en dona el parser.
   Gauntlet v1.2.28 · Abans era una expressió regular que no sabia de cadenes: un '/*' dins d'un literal
   ('image/*') obria un comentari fals fins al '*' + '/' següent, i eixe codi no es mirava mai. */
const OPCIONS_PARSER = Object.freeze({ sourceType: 'module', plugins: ['jsx'], errorRecovery: true });
const senseComentaris = (codi) => {
  let eixida = '';
  let des = 0;
  for (const { start, end } of parse(codi, OPCIONS_PARSER).comments) {
    eixida += `${codi.slice(des, start)} `;
    des = end;
  }
  return eixida + codi.slice(des);
};

/* Els noms dels patrons que el codi (sense comentaris) escriu. */
const patronsDelCodi = (codi) => {
  const net = senseComentaris(codi);
  return PATRONS.filter(([, patro]) => patro.test(net)).map(([nom]) => nom);
};

function troballes() {
  const llista = [];
  for (const cami of fonts(SRC)) {
    const rel = relative(ARREL, cami);
    if (ignorada(rel)) continue;
    const fitxer = rel.split(sep).join('/');
    let noms;
    try {
      noms = patronsDelCodi(readFileSync(cami, 'utf8'));
    } catch (error) {
      noms = [`no es pot analitzar: ${error.message}`];
    }
    for (const patro of noms) llista.push({ fitxer, patro });
  }
  return llista;
}

describe('VER-9 · Onada 2.4 · sentinella de rutes fantasma', () => {
  const totes = troballes();

  test('cap emissor fora de les taules d’àlies', () => {
    expect(totes.filter(({ fitxer }) => !Object.hasOwn(EXCEPCIONS, fitxer))).toEqual([]);
  });

  test('cada excepció continua sent necessària (si no, s’ha de llevar d’ací)', () => {
    const ambTroballa = new Set(totes.map(({ fitxer }) => fitxer));
    expect(Object.keys(EXCEPCIONS).filter((fitxer) => !ambTroballa.has(fitxer))).toEqual([]);
  });

  test('la sentinella veu el que ha de vore (autoprova dels patrons)', () => {
    const casos = [
      "href: '/empresa/socdepoble'", 'ruta: `/entitats/${id}`', "RUTA = '/grup/el-rentonar'", 'a href="/perfil/11111111-1a1a"',
      "url: 'https://socdepoble.org/entitats/socdepoble'", "`/${t === 'entitat' ? 'entitats' : 'gent'}/${id}`",
      "'/page/arbres-monumentals?item=arbre-10'", '<a href=\\"/empresa/socdepoble\\">'
    ];
    for (const cas of casos) expect(PATRONS.some(([, patro]) => patro.test(cas)), cas).toBe(true);
    const nets = [
      "'/socdepoble'", "'/assets/uploads/grup/el-rentonar/avatars/logo.webp'", "path=\"entitats/:agentId\"",
      "tipus: 'entitats'", "'/empresa/socdepoble-cooperativa'", "'/rentonar'", "'/iaia'"
    ];
    for (const cas of nets) expect(PATRONS.some(([, patro]) => patro.test(cas)), cas).toBe(false);
    expect(senseComentaris("/* '/empresa/socdepoble' */ const a = 1;\n  // '/entitats/x'\nconst b = 'https://x';")).not.toMatch(/socdepoble|entitats/);
    expect(senseComentaris("const c = 1; // '/entitats/x'\nconst d = <a>{/* '/grup/el-rentonar' */}</a>;")).not.toMatch(/entitats|rentonar/);
  });

  test('un \'/*\' dins d\'una cadena no amaga el codi que el seguix (Gauntlet v1.2.28)', () => {
    expect(patronsDelCodi("const a = 'image/*';\nconst r = '/empresa/socdepoble';\n/* x */")).toEqual(['/empresa/socdepoble']);
    expect(patronsDelCodi("function tria(accept = 'image/*') { return `/entitats/${accept}`; }\n/* x */")).toEqual(['/entitats/']);
    expect(patronsDelCodi('const e = <input accept="image/*" />;\nconst f = \'/grup/el-rentonar\';\n/* x */')).toEqual(['/grup/el-rentonar']);
  });
});
