#!/usr/bin/env node
/**
 * tooling/patrimoni/genera-que-dinem-editorial.mjs
 *
 * v1.2.28 · C6 (IDEA-410/411) · Generador determinista de src/data/patrimoni/queDinemEditorial.js: la capa de
 * maquetació editorial (paràgrafs i negretes) de l'Elaboració de les 149 receptes de «Què dinem?».
 *
 * Font (no viu al repositori; es passa per argument):
 *   --font    queDinem_maquetacio_editorial_v1228.json (paquet VER-10 de Gemini, escandall_rebost_node0_v1228/).
 *   --eixida  camí del mòdul que s'escriu (per defecte src/data/patrimoni/queDinemEditorial.js).
 *
 * Regla: el mòdul NO copia cap text. Per a cada bloc de preparació guarda només on comença cada paràgraf (l'índex
 * de l'espai que el separa dins de `linies.join(' ')`) i quins trams van en negreta (parells [inici, fi) sobre el
 * mateix text), amb l'empremta de les línies del bloc (empremtaQueDinem.js: FNV-1a de 32 bits; Gauntlet v1.2.28) perquè
 * la capa no s'aplique si el text viu canvia, encara que siga una lletra amb la mateixa llargària.
 * El text continua venint lletra a lletra de src/data/patrimoni/queDinem.js. El generador falla si
 * cap paràgraf, sense els `**`, no reconstruïx exactament el text del llibre, si una frontera de línia original no
 * és frontera de paràgraf o si una negreta travessa un paràgraf.
 *
 * Ús:
 *   node tooling/patrimoni/genera-que-dinem-editorial.mjs --font <json> [--eixida <js>]
 */
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const args = Object.fromEntries(process.argv.slice(2).reduce((acc, a, i, tot) => {
  if (!a.startsWith('--')) return acc;
  return [...acc, [a.slice(2), tot[i + 1] && !tot[i + 1].startsWith('--') ? tot[i + 1] : true]];
}, []));
if (typeof args.font !== 'string') {
  console.error('Falta --font. Ús: node tooling/patrimoni/genera-que-dinem-editorial.mjs --font <json> [--eixida <js>]');
  process.exit(2);
}
const EIXIDA = typeof args.eixida === 'string' ? args.eixida : 'src/data/patrimoni/queDinemEditorial.js';
const bytesFont = readFileSync(args.font);
const font = JSON.parse(bytesFont.toString('utf8'));
const { RECEPTES_QUE_DINEM } = await import(pathToFileURL(path.resolve('src/data/patrimoni/queDinem.js')).href);
const { empremtaLinies } = await import(pathToFileURL(path.resolve('src/data/patrimoni/empremtaQueDinem.js')).href);

const falla = (missatge) => { throw new Error(missatge); };
if (font.esquema !== 'socdepoble.que_dinem.maquetacio_editorial.v1') falla(`Esquema inesperat: ${font.esquema}`);
const perSlug = new Map(font.receptes.map((r) => [r.slug, r]));
if (perSlug.size !== RECEPTES_QUE_DINEM.length) falla(`La font té ${perSlug.size} receptes; el llibre, ${RECEPTES_QUE_DINEM.length}.`);

/** Recorre els paràgrafs amb `**` sobre el text literal i en trau fronteres i trams en negreta. */
function capaDeBloc(text, paragrafs, fronteresLinia, etiqueta) {
  const fronteres = [], negretes = [];
  let pos = 0;
  paragrafs.forEach((paragraf, p) => {
    if (typeof paragraf !== 'string' || !paragraf.trim()) falla(`${etiqueta}: paràgraf ${p} buit.`);
    let inici = null;
    for (let k = 0; k < paragraf.length;) {
      if (paragraf.startsWith('**', k)) {
        if (inici === null) inici = pos; else { if (pos === inici) falla(`${etiqueta}: negreta buida.`); negretes.push(inici, pos); inici = null; }
        k += 2;
        continue;
      }
      if (text[pos] !== paragraf[k]) falla(`${etiqueta}: el paràgraf ${p} no reconstruïx el text a la posició ${pos}.`);
      pos++; k++;
    }
    if (inici !== null) falla(`${etiqueta}: negreta oberta al paràgraf ${p}.`);
    if (p < paragrafs.length - 1) {
      if (text[pos] !== ' ') falla(`${etiqueta}: la frontera del paràgraf ${p} no cau en un espai.`);
      fronteres.push(pos);
      pos++;
    }
  });
  if (pos !== text.length) falla(`${etiqueta}: sobren ${text.length - pos} caràcters del llibre sense paràgraf.`);
  for (const f of fronteresLinia) if (!fronteres.includes(f)) falla(`${etiqueta}: la línia del llibre que acaba a ${f} queda dins d'un paràgraf.`);
  return [fronteres, negretes];
}

const capa = {};
let paragrafsTotals = 0, negretesTotals = 0;
for (const recepta of RECEPTES_QUE_DINEM) {
  const entrada = perSlug.get(recepta.slug) ?? falla(`Sense maquetació: ${recepta.slug}`);
  if (entrada.numero !== recepta.numero || entrada.pagina !== recepta.pagina) falla(`${recepta.slug}: número o pàgina diferents.`);
  if (entrada.preparacioEditorial.length !== recepta.preparacio.length) falla(`${recepta.slug}: blocs de preparació diferents.`);
  capa[recepta.slug] = recepta.preparacio.map((bloc, i) => {
    const editorial = entrada.preparacioEditorial[i];
    if ((editorial.titol ?? null) !== (bloc.titol ?? null)) falla(`${recepta.slug}#${i}: títol de bloc diferent.`);
    const text = bloc.linies.join(' ');
    const fronteresLinia = [];
    bloc.linies.slice(0, -1).reduce((acc, linia) => { fronteresLinia.push(acc + linia.length); return acc + linia.length + 1; }, 0);
    const resultat = capaDeBloc(text, editorial.paragrafs, fronteresLinia, `${recepta.slug}#${i}`);
    paragrafsTotals += resultat[0].length + 1;
    negretesTotals += resultat[1].length / 2;
    return [...resultat, empremtaLinies(bloc.linies)];
  });
}

const sha256 = createHash('sha256').update(bytesFont).digest('hex');
const cos = RECEPTES_QUE_DINEM.map((r) => `  ${JSON.stringify(r.slug)}: ${JSON.stringify(capa[r.slug])}`).join(',\n');
const modul = `/* «Què dinem?» · Capa de maquetació editorial de l'Elaboració (v1.2.28 · C6 · IDEA-410/411).

   FITXER GENERAT per tooling/patrimoni/genera-que-dinem-editorial.mjs: no l'edites a mà, torna'l a generar.
   - Font: ${path.basename(args.font)} (paquet VER-10 de Gemini), SHA-256 ${sha256}.
   - Cap text copiat: per a cada bloc de preparació, [fronteres, negretes, empremta] sobre linies.join(' ') de queDinem.js.
     · fronteres: l'índex de l'espai que separa dos paràgrafs (l'espai no es pinta).
     · negretes: parells [inici, fi) de trams que es pinten amb <strong>.
     · empremta: empremtaLinies(linies) del bloc (empremtaQueDinem.js); si el text viu no hi casa, la capa no s'aplica.
   - ${RECEPTES_QUE_DINEM.length} receptes · ${paragrafsTotals} paràgrafs · ${negretesTotals} negretes. El generador comprova que cada
     paràgraf reconstruïx el text del llibre lletra a lletra i que cada línia original acaba en una frontera. */
import { empremtaLinies } from './empremtaQueDinem.js';

export const FONT_MAQUETACIO_QUE_DINEM = Object.freeze({
  fitxer: ${JSON.stringify(path.basename(args.font))},
  sha256: ${JSON.stringify(sha256)},
  idees: Object.freeze(['IDEA-410', 'IDEA-411']),
  paragrafs: ${paragrafsTotals},
  negretes: ${negretesTotals}
});

const MAQUETACIO = Object.freeze({
${cos}
});

/** Retalla un bloc en paràgrafs de segments { text, negreta }; null si la capa no casa amb el text. */
function paragrafsDeBloc(text, capaBloc) {
  if (!Array.isArray(capaBloc) || capaBloc.length !== 3) return null;
  const [fronteres, negretes] = capaBloc;
  if (!Array.isArray(fronteres) || !Array.isArray(negretes) || negretes.length % 2) return null;
  const limits = [];
  let anterior = 0;
  for (const f of fronteres) {
    if (!Number.isSafeInteger(f) || f <= anterior || f >= text.length || text[f] !== ' ') return null;
    limits.push([anterior, f]);
    anterior = f + 1;
  }
  limits.push([anterior, text.length]);
  const trams = [];
  for (let i = 0; i < negretes.length; i += 2) {
    const [a, b] = [negretes[i], negretes[i + 1]];
    if (!Number.isSafeInteger(a) || !Number.isSafeInteger(b) || a >= b || (trams.length && a < trams.at(-1)[1])) return null;
    if (!limits.some(([ini, fi]) => a >= ini && b <= fi)) return null;
    trams.push([a, b]);
  }
  return limits.map(([ini, fi]) => {
    const segments = [];
    let pos = ini;
    for (const [a, b] of trams) {
      if (b <= ini || a >= fi) continue;
      if (a > pos) segments.push({ text: text.slice(pos, a), negreta: false });
      segments.push({ text: text.slice(a, b), negreta: true });
      pos = b;
    }
    if (pos < fi) segments.push({ text: text.slice(pos, fi), negreta: false });
    return segments;
  });
}

/** La preparació d'una recepta en paràgrafs editorials, o null (aleshores es pinta el text literal per línies). */
export function preparacioEditorialDe(recepta) {
  if (!recepta || typeof recepta.slug !== 'string' || !Object.hasOwn(MAQUETACIO, recepta.slug)) return null;
  const capa = MAQUETACIO[recepta.slug];
  if (!Array.isArray(recepta.preparacio) || capa.length !== recepta.preparacio.length) return null;
  const blocs = [];
  for (let i = 0; i < capa.length; i++) {
    const bloc = recepta.preparacio[i];
    if (!Array.isArray(bloc?.linies) || bloc.linies.some((l) => typeof l !== 'string')) return null;
    if (!Array.isArray(capa[i]) || capa[i][2] !== empremtaLinies(bloc.linies)) return null;
    const paragrafs = paragrafsDeBloc(bloc.linies.join(' '), capa[i]);
    if (!paragrafs) return null;
    blocs.push({ titol: bloc.titol ?? null, paragrafs });
  }
  return blocs;
}
`;
writeFileSync(EIXIDA, modul);
console.log(JSON.stringify({ eixida: EIXIDA, receptes: RECEPTES_QUE_DINEM.length, paragrafs: paragrafsTotals, negretes: negretesTotals, sha256, bytes: Buffer.byteLength(modul) }));
