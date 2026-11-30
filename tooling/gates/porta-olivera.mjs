#!/usr/bin/env node
/** Porta Olivera · higiene d'Escriptori en la transició Pla → Petorreta.
 *
 *  El problema que resol, dit sense adornar-lo: la precondició d'higiene («neteja
 *  l'Escriptori i escriu el Pla abans de cridar les altres IAs») vivia a les
 *  Lliçons d'una skill, i el moment de decisió té davant un altre document. Una
 *  regla que ha de disparar en el moment X ha de viure al canal que corre en el
 *  moment X. Qualsevol altra ubicació és decorativa.
 *
 *  Per això açò no és un recordatori: és una porta `PreToolUse`. Quan algú escriu
 *  una petorreta a l'Escriptori, comprova tres coses i bloqueja si no es complixen:
 *
 *    1. L'Escriptori està net (`checkTaula`, la definició única d'AGENTS §0.1):
 *       cap prompt, auditoria, pla o bundle consumit de jornades anteriors solt
 *       damunt la taula, la Safata d'Entrada buida, cada document ancorat a
 *       l'índex i cap àncora a un document absent.
 *    2. Hi ha un Pla d'Implementació d'aquesta jornada, o de la jornada que porta
 *       el nom de la petorreta (261007, defecte de mitjanit): la pissarra
 *       compartida existix abans de convocar ningú.
 *    3. La petorreta local porta la secció 0 i cap casella sense marcar. La secció es
 *       pot dir «0. Abans de generar» o «0. Preflight», que és el nom que du la
 *       plantilla `prompt_local.md`: un prompt fet bé des de la plantilla no pot
 *       quedar bloquejat pel nom de la capçalera. Per al Consell, el rebut
 *       verificat fixa les seccions de la seua pròpia plantilla.
 *
 *  Viu per declaració, no per data (260930). A les 00:00 el rellotge convertia en
 *  brossa el prompt que s'estava executant. Ara decidix qui treballa: tot document
 *  llistat davall d'una capçalera «## Activitat en curs» de l'índex continua viu,
 *  siga del dia que siga, i `ranci()` no el toca. La tria és explícita i
 *  auditable: l'informe la mostra sencera.
 *
 *  L'informe (`npm run porta:olivera`) jutja la taula, no la petorreta: ix amb 0
 *  quan `checkTaula` és vàlid. El «pla de hui» només té sentit quan s'escriu una
 *  petorreta, i per això el demana el hook i no l'informe; si no, un Escriptori
 *  acabat de netejar al matí no passaria mai abans del primer pla.
 *
 *  No esborra res mai. `--arxiva` mou a `90_arxiu_historic/` (o a una carpeta de
 *  sessió amb `--sessio`) i despenja o reapunta les entrades de l'índex, i és una
 *  ordre explícita: AGENTS §5 prohibix l'esborrat automàtic i el trasllat
 *  silenciós d'allò que encara pot estar viu.
 *
 *  Àncores (261006). Cada àncora fantasma diu on és el document, buscat només pel
 *  nom (readdir, mai contingut) a l'arxiu, a les actes i a les subcarpetes de
 *  l'Escriptori. `--repara` aplica els remeis únics i `--renomena` és el
 *  reanomenat dins del circuit: el `mv` a mà deixava l'àncora del nom vell.
 *  Totes les escriptures de l'índex prenen el lock de draft-write.mjs i
 *  substituïxen el fitxer per temporal i rename. Cap trasllat trepitja un destí.
 *  Un document amb rebut d'un torn obert conserva una àncora amb camí després
 *  d'arxivar-lo, perquè el handoff que imprimix la porta deixe el torn tancable;
 *  i no es reanomena si eixe handoff ja no és possible.
 *
 *  Convocatòria v4 (261009, Onada 6). Verd no vol dir consumit: la declaració de
 *  viu porta el seu motiu i la porta el comprova. Cada línia d'«Activitat en curs» és
 *  `- [[document]] · motiu`, amb un d'estos tres motius: `per a [[consumidor]]` (un
 *  document de la taula que té vida: un cicle de «per a» sense torn, retenció ni rebut
 *  no sosté ningú), `torn_ID` (un torn obert i vigent) o `Mestre aammdd: motiu` (una
 *  retenció humana). El rebut de torn del frontmatter compta com a `torn_ID` implícit.
 *  Sense motiu, amb el consumidor arxivat o sense vida, o amb el torn tancat o caducat,
 *  el document és ranci per a la convocatòria encara que siga d'avui. Una
 *  convocatòria (un prompt) exigix també la trinitat (un pla de la seua jornada nascut
 *  abans, millor amb el mateix HHMM), el pla complet i la secció 0 feta; l'àncora
 *  repetida és una troballa i el sediment de l'índex, una mètrica. La bandera
 *  `.agents/olivera-fase.json` decidix la fase: «avis» (la primera Onada) o
 *  «bloqueig». `--arxiva` se'n du la línia de declaració sencera, motiu inclòs.
 *  La criden `deliverContext` i `writeIndexedDraft` (rutes de prompt; en fase «avis»
 *  tornen els avisos i `document.mjs` els escriu per stderr), `checkOlivera` (els hooks)
 *  i `--tancament [--torn ID]` (tancament.mjs, environmentChecks).
 *
 *  Enllaços dels vius (B1 · 261101). Des de la línia d'ordres, `--arxiva` reapunta en la
 *  mateixa passada cada enllaç dels documents vius que resolia al document mogut (el
 *  resolutor i el conjunt de l'SCC, més ESTAT), esmena només el torn tancat del rebut propi
 *  amb preimatge, actualitza plan.hash i relocated dels torns oberts i deixa el rastre
 *  `archive-links`. El pla viu a `../documental/arxiu-enllacos.mjs` i es carrega amb
 *  `import()`: esta porta no en té cap import estàtic. La primitiva `arxiva()` sense pla
 *  conserva el camí de sempre byte a byte.
 *
 *  Ús:
 *    porta-olivera.mjs [--informe]          # auditoria de l'Escriptori (eixida 1 si brut); mai llig stdin
 *    porta-olivera.mjs --hook               # hook: llig el payload per stdin
 *    porta-olivera.mjs --arxiva [--sec]     # mou els consumits de jornades anteriors
 *    porta-olivera.mjs --arxiva --nom F [--nom G] [--sessio aammdd_Nom] [--reapunta] [--torn ID] [--sec]
 *                                           # mou artefactes de torn concrets (qualsevol extensió), també d'avui;
 *                                           # --sec mostra també el pla d'enllaços i de torns, i ix amb 1 si s'aturaria
 *    porta-olivera.mjs --arxiva --onades-anteriors [--sessio aammdd_Nom] [--reapunta] [--torn ID] [--sec]
 *                                           # mou tots els artefactes de torn anteriors a l'últim pla_implementacio (respectant Mestre i consumidors de l'onada actual)
 *    porta-olivera.mjs --repara [--sec]     # reapunta les àncores fantasma amb destí únic
 *    porta-olivera.mjs --renomena VELL --a NOU [--sec]
 *                                           # reanomena un document solt i reescriu les seues àncores
 *    porta-olivera.mjs --custodia           # D3 (v1.2.26): comprova la Doble Custòdia Zero-Pes de l'arxiu fred
 *                                           # (etiqueta git anotada i còpia a ../_arxiu_wiki_de_poble amb els mateixos bytes)
 *
 *  El mode hook és explícit: sense bandera, `readFileSync(0)` esperava un EOF que
 *  un terminal (o un pipe que ningú tanca) no envia mai, i la porta es penjava
 *  just quan la skill manava executar-la.
 */
import { CAMINS, arrelSegura, esMain } from '../lib/arrel.mjs';
import { markdownProse } from '../lib/markdown-prose.mjs';
import { camiDeArgs, contingutCompletDeArgs } from '../lib/tool-dialect.mjs';
import { json, parseDocument, receiptPattern, readContract, resolveRoute, loadContract } from '../documental/core.mjs';
import fs from 'node:fs';
import path from 'node:path';
import tty from 'node:tty';

// La ubicació de l'eina resol l'arrel. Conservar l'error permet importar les
// funcions amb una arrel explícita en fixtures, sense donar cap verd implícit.
let errorArrel = null;
export const ARREL = (() => {
  try { return process.env.SDP_ARREL ? path.resolve(process.env.SDP_ARREL) : arrelSegura(); }
  catch (error) { errorArrel = error; return null; }
})();
function arrelPerDefecte() {
  if (ARREL) return ARREL;
  throw errorArrel;
}
const ESCRIPTORI = CAMINS.escriptori;
const ARXIU = CAMINS.arxiuHistoric;
const INDEX = CAMINS.indexEscriptori;
const ACTES = CAMINS.actes;
/** El mateix lock exclusiu que draft-write.mjs: una sola escriptura documental de l'índex alhora. */
const LOCK = `${CAMINS.agents}/runtime/document-create.lock`;
/** Registres de torn (turns.mjs). Es lligen amb fs: turns.mjs ja importa esta porta. */
const TORNS = `${CAMINS.agents}/runtime/turns`;
/** Marge perquè el torn no caduque entre l'ordre i el handoff que imprimix. */
const MARGE_RELLEU = 10 * 60 * 1000;
/** Bandera de la fase de la convocatòria v4 (261009): absent o «avis» avisa; «bloqueig» bloqueja. */
export const BANDERA_FASE = `${CAMINS.agents}/olivera-fase.json`;
/** Línies de l'índex a partir de les quals el sediment ix com a avís. És una mètrica: mai bloqueja. */
export const LLINDAR_SEDIMENT = 300;
/** Sostre òptim d'artefactes regulars visibles al primer nivell de l'Escriptori (sense l'índex). */
export const LLINDAR_TAULA_OPTIMA = 12;

/** Categories de treball d'un torn: naixen, servixen i se'n van a l'arxiu. */
export const TRANSITORIES = /^(prompt|macro_prompt|micro_prompt|petorreta|auditoria|informe|implementacio|bundle|macro_bundle|micro_bundle|pla|acta|tasques|solucio)$/;
/** Per nom ixen també producció, avaluació i estudis sense retenció activa; mai per envelliment. */
export const PER_NOM = /^(produccio|avaluacio|estudi)$/;

const NOM = /^(\d{6})_(\d{4})_([a-z0-9]+(?:_[a-z0-9]+)*)\.md$/;
/** Qualsevol artefacte termodinàmic: extensió simple, doble o en majúscules. Sense extensió queda fora. */
const NOM_ARTEFACTE = /^(\d{6})_(\d{4})_([a-z0-9]+(?:_[a-z0-9]+)*)((?:\.[A-Za-z0-9]+)+)$/;
/** Categories compostes: guanya el prefix llarg, com a porta-taxonomia. */
const COMPOSTES = /^(pla_implementacio|macro_prompt|micro_prompt|macro_bundle|micro_bundle)(?=_|$)/;
/** Carpeta de sessió dins de l'arxiu: un sol segment `aammdd_Nom`. */
const SESSIO = /^\d{6}_[A-Za-z0-9]+(?:_[A-Za-z0-9]+)*$/;
/** Àncora wiki d'una sola línia, amb la «!» d'incrustació: un «[[» obert no s'empassa la línia següent. */
const ANCORA = /(!?)\[\[([^[\]\n]+)\]\]/g;

/** Secció on queda l'àncora amb camí d'un arxivat que no en conserva cap altra (--reapunta). */
export const SECCIO_ARXIVATS = 'Arxivat amb la Porta Olivera';
/** Secció on --repara deixa constància de les àncores que no tenen cap destí. */
export const SECCIO_SENSE_DESTI = 'Àncores sense destí (Porta Olivera)';

/** Capçalera que declara vius els documents que llista. N'hi pot haver més d'una, amb sufix. */
const ACTIVITAT = /^##[ \t]+Activitat en curs[^\n]*\n([\s\S]*?)(?=^##[ \t]|(?![\s\S]))/gm;

/** Secció 0 d'una petorreta: el nom de les proves antigues i el de la plantilla viva. */
const SECCIO_ZERO = /^##[ \t]+0\.[ \t]+(?:Abans de generar|Preflight)[^\n]*\n([\s\S]*?)(?=^#{1,2}[ \t]+|(?![\s\S]))/m;

/** `aammdd` d'avui, en hora local: és el segell que porten els noms de fitxer. */
export function avui(ara = new Date()) {
  const p = (n) => String(n).padStart(2, '0');
  return `${p(ara.getFullYear() % 100)}${p(ara.getMonth() + 1)}${p(ara.getDate())}`;
}

/** Artefactes regulars visibles del primer nivell, de qualsevol extensió.
 * Els controls ocults no formen part de la taula documental; Safata i carpetes
 * permanents conserven els seus circuits. Diagnosticar mai els mou ni els llig.
 */
function fitxersSolts(arrel) {
  const dir = path.join(arrel, ESCRIPTORI);
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true })
    .filter(e => e.isFile() && !e.name.startsWith('.'))
    .map(e => ({ nom: e.name, rel: `${ESCRIPTORI}/${e.name}` }));
}

/** Noms del primer nivell de l'Escriptori: el cens amb què es resolen les àncores. */
export function nomsSolts(arrel = arrelPerDefecte()) {
  return new Set(fitxersSolts(arrel).map(f => f.nom));
}

/** Categoria d'un nom termodinàmic; les compostes no es parteixen pel primer «_». */
export function categoriaDe(resta) {
  const m = COMPOSTES.exec(resta);
  if (!m) return resta.split('_')[0];
  return m[1] === 'pla_implementacio' ? 'pla' : m[1];
}

/** Documents Markdown termodinàmics: política d'envelliment i arxivat intacta. */
export function inventari(arrel = arrelPerDefecte()) {
  return fitxersSolts(arrel)
    .map((e) => {
      const m = NOM.exec(e.nom);
      if (!m) return null;
      const [, data, hora, resta] = m;
      return { ...e, data, hora, categoria: categoriaDe(resta), resta };
    })
    .filter(Boolean);
}

/** Artefactes termodinàmics de qualsevol extensió: el que pot eixir per nom. */
export function artefactes(arrel = arrelPerDefecte()) {
  return fitxersSolts(arrel)
    .map((e) => {
      const m = NOM_ARTEFACTE.exec(e.nom);
      if (!m) return null;
      const [, data, hora, resta, ext] = m;
      return { ...e, data, hora, categoria: categoriaDe(resta), resta, ext };
    })
    .filter(Boolean);
}

/**
 * Noms (sense `.md`) que l'índex declara vius davall de qualsevol «## Activitat en
 * curs». Comparteix resolució amb `ancoratge()`: només compta si el camí
 * resol al primer nivell; un homònim d'una altra carpeta no protegix la taula.
 */
export function viusExactes(arrel) {
  const p = path.join(arrel, INDEX);
  const text = fs.existsSync(p) ? fs.readFileSync(p, 'utf8') : '';
  const noms = new Set();
  const presents = nomsSolts(arrel);
  for (const bloc of prosaIndex(text).matchAll(ACTIVITAT)) {
    for (const a of bloc[1].matchAll(ANCORA)) {
      const resolt = resolAncora(a[2], presents);
      if (resolt) noms.add(resolt);
    }
  }
  return noms;
}
export function vius(arrel = arrelPerDefecte()) {
  // Conserva l'API històrica sense .md; la política de ranci compara el fitxer
  // complet perquè un recurs homònim no acredite la vida d'un altre document.
  return new Set([...viusExactes(arrel)].map(nom => nom.replace(/\.md$/, '')));
}

/** El que hauria d'estar a l'arxiu: categoria de torn, data anterior a hui i cap declaració de viu. */
export function ranci(arrel = arrelPerDefecte(), dia = avui()) {
  const viu = viusExactes(arrel);
  return inventari(arrel).filter((d) => TRANSITORIES.test(d.categoria) && d.data < dia && !viu.has(d.nom));
}

/** Pissarra compartida d'aquesta jornada. */
export function plaDeHui(arrel = arrelPerDefecte(), dia = avui()) {
  return inventari(arrel).filter((d) => /^pla_implementacio(?:_|$)/.test(d.resta) && d.data === dia);
}

/**
 * Elements de la Safata d'Entrada, que ha d'estar sempre buida (AGENTS §12). La
 * carpeta es busca sense distingir caixa: el codi en conserva `00_Bandeja_d_Entrada`
 * i el disc du `00_bandeja_d_entrada`, i a Linux una comparació exacta no la veuria.
 */
export function safata(arrel = arrelPerDefecte()) {
  const dir = path.join(arrel, ESCRIPTORI);
  if (!fs.existsSync(dir)) return { carpeta: null, elements: [] };
  const carpeta = fs.readdirSync(dir, { withFileTypes: true })
    .find((e) => e.isDirectory() && /^00_bandeja_d_entrada$/i.test(e.name));
  if (!carpeta) return { carpeta: null, elements: [] };
  const elements = fs.readdirSync(path.join(dir, carpeta.name)).filter((n) => !n.startsWith('.')).sort();
  return { carpeta: `${ESCRIPTORI}/${carpeta.name}`, elements };
}

/** Prosa amb offsets intactes: comentaris i codi no acrediten cap àncora. */
export function prosaIndex(text) {
  return markdownProse(text);
}

export const referent = (raw, senseMarkdown = true) => {
  const ref = raw.replace(/\\(?=[|#])/g,'').split(/[|#]/)[0].trim();
  return senseMarkdown ? ref.replace(/\.md$/, '') : ref;
};
function nomPrimerNivell(ref) {
  const normalized = path.posix.normalize(ref);
  for (const candidate of [path.posix.join(ESCRIPTORI,normalized),path.posix.join(CAMINS.wiki,normalized),normalized]) {
    if (path.posix.dirname(candidate) === ESCRIPTORI) return path.posix.basename(candidate);
  }
  return null;
}

// Una extensió explícita sempre identifica eixe recurs. Només un referent
// sense extensió pot abreviar .md; noms Markdown amb punts usen .md explícit.
function resolNomExacte(nom, presents) {
  return presents.has(nom) ? nom : !path.posix.extname(nom) && presents.has(`${nom}.md`) ? `${nom}.md` : null;
}

/** Nom del primer nivell al qual resol una àncora crua: la regla única d'ancoratge, vius i despenjat. */
export function resolAncora(raw, presents) {
  const nom = nomPrimerNivell(referent(raw, false));
  return nom ? resolNomExacte(nom, presents) : null;
}

/** Àncores reals d'un índex amb offsets: comentaris i codi no compten. */
export function ancoresDe(text) {
  return [...prosaIndex(text).matchAll(ANCORA)]
    .map(m => ({ inici: m.index, final: m.index + m[0].length, marca: m[1], raw: m[2] }));
}

/**
 * Una àncora crua de l'índex apunta al fitxer `rel` (camí des del repositori)? Al
 * primer nivell, amb la regla d'ancoratge(); fora, amb la de core.anchored().
 */
export function apuntaA(raw, rel, presents = null) {
  const objectiu = path.posix.normalize(rel);
  const ref = referent(raw, false);
  if (path.posix.dirname(objectiu) === ESCRIPTORI) {
    const base = path.posix.basename(objectiu);
    const nom = nomPrimerNivell(ref);
    return Boolean(nom) && resolNomExacte(nom, presents ?? new Set([base])) === base;
  }
  const sense = s => s.replace(/\.md$/, '');
  return [path.posix.join(ESCRIPTORI, ref), path.posix.join(CAMINS.wiki, ref), ref]
    .some(c => sense(path.posix.normalize(c)) === sense(objectiu));
}

/** `.md` s'omet a l'àncora només si el nom no porta cap altra extensió. */
export function senseMd(nom) {
  return nom.endsWith('.md') && !path.posix.extname(nom.slice(0, -3)) ? nom.slice(0, -3) : nom;
}
/** Àlies o fragment d'una àncora crua, escapament inclòs; buit si no en té. */
function sufixDe(raw) {
  const i = raw.search(/\\?[|#]/);
  return i < 0 ? '' : raw.slice(i);
}

/** Documents de l'Escriptori sense àncora a l'índex, i àncores a documents absents. */
export function ancoratge(arrel = arrelPerDefecte()) {
  const indexPath = path.join(arrel, INDEX);
  const text = fs.existsSync(indexPath) ? fs.readFileSync(indexPath, 'utf8') : '';
  const ancores = ancoresDe(text).map(a => referent(a.raw, false));
  const presents = fitxersSolts(arrel);
  const docs = presents.filter(d => d.nom !== '00_index_escriptori.md');
  const noms = new Set(presents.map(d => d.nom));
  // Obsidian permet ometre .md. Un nom exacte present preval sobre eixa
  // abreviatura: [[x.jpg]] mai acredita alhora x.jpg i x.jpg.md.
  const resol = nom => resolNomExacte(nom, noms);
  const referents = ancores.map(ref => ({ ref, nom: nomPrimerNivell(ref) })).filter(a => a.nom);
  const ancorats = new Set(referents.map(a => resol(a.nom)).filter(Boolean));
  return {
    senseAncora: docs.filter(d => !ancorats.has(d.nom)).map(d => d.nom),
    fantasma: referents.filter(a => !resol(a.nom)).map(a => a.ref)
  };
}

/* ── Remei de les àncores fantasma ────────────────────────────────────────── */

/** Fitxers i carpetes visibles d'una carpeta: només noms, mai contingut. */
export function entrades(arrel, rel) {
  try { return fs.readdirSync(path.join(arrel, rel), { withFileTypes: true }).filter(e => !e.name.startsWith('.')); }
  catch (error) { if (['ENOENT', 'ENOTDIR'].includes(error.code)) return []; throw error; }
}
/** On pot haver anat un document: l'arxiu i les seues sessions, les actes i les subcarpetes de l'Escriptori. */
function llocsDeCerca(arrel) {
  const subcarpetes = rel => entrades(arrel, rel).filter(e => e.isDirectory()).map(e => `${rel}/${e.name}`);
  return [ARXIU, ...subcarpetes(ARXIU), ACTES, ...subcarpetes(ESCRIPTORI)]
    .map(rel => ({ rel, noms: new Set(entrades(arrel, rel).filter(e => e.isFile()).map(e => e.name)) }));
}

/**
 * Per a cada àncora fantasma, on és el document amb eixe nom i quina àncora amb
 * camí el reprén. La cerca és només per nom de fitxer (readdir).
 */
export function remeis(arrel = arrelPerDefecte(), fantasmes = ancoratge(arrel).fantasma) {
  if (!fantasmes.length) return [];
  const llocs = llocsDeCerca(arrel);
  return fantasmes.map(ref => {
    const nom = nomPrimerNivell(ref);
    const trobats = nom ? llocs.flatMap(l => {
      const resolt = resolNomExacte(nom, l.noms);
      return resolt ? [`${l.rel}/${resolt}`] : [];
    }) : [];
    const ancora = trobats.length === 1 ? senseMd(path.posix.relative(ESCRIPTORI, trobats[0])) : null;
    return { ref, trobats, ancora };
  });
}
/** Abast real de la cerca: un nivell, i no més. Un document més fons no s'hi veu. */
const LLOCS_CERCATS = `${ARXIU}/ i les seues subcarpetes, ${ACTES}/ i les subcarpetes de l'Escriptori; la cerca no baixa més d'un nivell`;
function descriuFantasma(r) {
  if (r.ancora) return `${r.ref} → és a ${r.trobats[0]}; l'àncora bona és [[${r.ancora}]]`;
  if (r.trobats.length) return `${r.ref} → ambigu: ${r.trobats.join(', ')}; tria a mà l'àncora amb camí`;
  return `${r.ref} → no és a cap dels llocs cercats (${LLOCS_CERCATS}); recupera'l o lleva l'àncora`;
}
function textFantasmes(arrel, fantasmes) {
  const rs = remeis(arrel, fantasmes);
  const reparables = rs.some(r => r.ancora || !r.trobats.length);
  return `${rs.map(descriuFantasma).join(' · ')}${reparables ? ' (MarIA o el Mestre: node tooling/gates/porta-olivera.mjs --repara --sec, i després sense --sec)' : ''}`;
}

/**
 * Escriptori net: la definició única (AGENTS §0.1) i el que jutja l'informe.
 * Brossa, Safata i àncores; el «pla de hui» no hi entra, és cosa de la petorreta.
 */
export function errorsEstructura(arrel) {
  const errors = [];
  for (const [rel, directory] of [[ESCRIPTORI, true], [INDEX, false]]) {
    try {
      const stat = fs.lstatSync(path.join(arrel, rel));
      if (stat.isSymbolicLink() || !(directory ? stat.isDirectory() : stat.isFile()))
        errors.push(`Estructura de l'Escriptori invàlida: ${rel}`);
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
      errors.push(`Estructura de l'Escriptori absent: ${rel}`);
    }
  }
  return errors;
}
export function checkTaula(arrel = arrelPerDefecte(), { dia = avui() } = {}) {
  const errors = errorsEstructura(arrel);
  if (errors.length) return { valid: false, errors };

  const bruts = ranci(arrel, dia);
  if (bruts.length) {
    errors.push(`Escriptori sense classificar: ${bruts.length} document(s) de jornades anteriors encara damunt la taula (${bruts.map((d) => d.nom).join(', ')}). Arxiva'ls amb: node tooling/gates/porta-olivera.mjs --arxiva, o declara'ls vius davall de «## Activitat en curs» a ${INDEX}`);
  }

  const bustia = safata(arrel);
  if (bustia.elements.length) {
    errors.push(`Safata d'entrada amb ${bustia.elements.length} element(s) (${bustia.carpeta}: ${bustia.elements.slice(0, 5).join(', ')}${bustia.elements.length > 5 ? '…' : ''}). La Safata s'ha de buidar sempre (AGENTS §12).`);
  }

  const anc = ancoratge(arrel);
  if (anc.senseAncora.length) errors.push(`Sense àncora a l’índex: ${anc.senseAncora.join(', ')}`);
  if (anc.fantasma.length) errors.push(`Àncores a documents absents: ${textFantasmes(arrel, anc.fantasma)}`);

  return { valid: errors.length === 0, errors };
}

/* ── Convocatòria v4 (261009, Onada 6) ────────────────────────────────────── */

const VIA_PORTA = 'node tooling/gates/porta-olivera.mjs';
/** Línia de llista d'«Activitat en curs» fins a la primera àncora. */
const INICI_DECLARACIO = /^[ \t]*[-*][ \t]+$/;
/** Primera àncora d'una línia: el text cru, sense la marca d'incrustació. */
const PRIMERA_ANCORA = /!?\[\[([^[\]\n]+)\]\]/;
const CREACIO = /^\|[ \t]*Creació[ \t]*\|[ \t]*([^|\n]+?)[ \t]*\|/m;
const ESTAT_PLA = /^\*\*Estat del Pla:\*\*[ \t]*(.*)$/m;
export const tall = (text, max = 80) => (String(text).length > max ? `${String(text).slice(0, max - 1)}…` : String(text));
export const curt = (torn) => String(torn).slice(0, 13);

function textIndex(arrel) {
  try { return fs.readFileSync(path.join(arrel, INDEX), 'utf8'); }
  catch (error) { if (error.code === 'ENOENT') return ''; throw error; }
}
export function llegeixSiPots(abs) {
  try { return fs.readFileSync(abs, 'utf8'); } catch { return null; }
}

/**
 * Fase de la convocatòria segons la bandera del Mestre. Absent: «avis». Il·legible o amb
 * un altre valor: «bloqueig» i l'error, perquè una bandera que ningú entén no pot afluixar
 * la porta.
 */
export function faseConvocatoria(arrel = arrelPerDefecte()) {
  let text;
  try { text = fs.readFileSync(path.join(arrel, BANDERA_FASE), 'utf8'); }
  catch (error) {
    if (error.code === 'ENOENT') return { fase: 'avis', error: null };
    return { fase: 'bloqueig', error: `${BANDERA_FASE} il·legible (${error.code}): es llig com a «bloqueig»` };
  }
  let fase;
  try { fase = JSON.parse(text)?.fase; } catch { fase = undefined; }
  return fase === 'avis' || fase === 'bloqueig'
    ? { fase, error: null }
    : { fase: 'bloqueig', error: `${BANDERA_FASE} no diu «avis» ni «bloqueig»: es llig com a «bloqueig»` };
}

/**
 * Torn per identificador o prefix (`torn_` i almenys huit xifres): obert i vigent, o per què
 * no. Amb `tanca` (el torn que tanca tancament.mjs), eixe torn ja no sosté res. Només llig.
 */
export function estatTorn(arrel, token, ara, tanca = null) {
  let noms = [];
  try { noms = fs.readdirSync(path.join(arrel, TORNS)).filter((n) => /^torn_[0-9a-f-]+\.json$/.test(n)).map((n) => n.slice(0, -'.json'.length)); }
  catch { /* sense registres de torn */ }
  const candidats = noms.filter((n) => n.startsWith(token));
  if (candidats.length !== 1) return { valid: false, torn: token, motiu: candidats.length ? `${curt(token)} és ambigu (${candidats.length} torns)` : `${curt(token)} no és a ${TORNS}/` };
  const [torn] = candidats;
  let registre;
  try { registre = JSON.parse(fs.readFileSync(path.join(arrel, TORNS, `${torn}.json`), 'utf8')); }
  catch { return { valid: false, torn, motiu: `el registre de ${curt(torn)} és il·legible` }; }
  if (registre?.turn_id !== torn || registre.schema !== 'sdp.turn.v1') return { valid: false, torn, motiu: `el registre de ${curt(torn)} no és vàlid` };
  if (registre.state === 'closed') return { valid: false, torn, motiu: `${curt(torn)} ja està tancat` };
  if (!(Date.parse(registre.expiresAt) > ara)) return { valid: false, torn, motiu: `${curt(torn)} ha caducat (${registre.expiresAt})` };
  if (typeof tanca === 'string' && tanca && torn.startsWith(tanca)) return { valid: false, torn, motiu: `${curt(torn)} es tanca ara` };
  return { valid: true, torn, expiresAt: registre.expiresAt };
}

/**
 * Motius d'una declaració: els trossos de darrere de «·». Un tros que només és una àncora
 * no és cap motiu: és un altre document declarat a la mateixa línia (`- [[D]] · [[E]]`).
 */
function motiusDe(resta, presents) {
  return resta.split('·').map((tros) => tros.trim()).filter(Boolean).map((tros) => {
    const sola = /^!?\[\[([^[\]\n]+)\]\]$/.exec(tros);
    if (sola) return { tipus: 'codeclaracio', text: tros, raw: sola[1], nom: resolAncora(sola[1], presents) };
    if (/^per a\b/i.test(tros)) {
      return { tipus: 'consumidor', text: tros, consumidors: [...tros.matchAll(ANCORA)].map((a) => ({ raw: a[2], nom: resolAncora(a[2], presents) })) };
    }
    const torn = /^(torn_[0-9a-f][0-9a-f-]{7,})$/i.exec(tros);
    if (torn) return { tipus: 'torn', text: tros, torn: torn[1].toLowerCase() };
    const mestre = /^Mestre[ \t]+(\d{6})[ \t]*:[ \t]*(.*)$/.exec(tros);
    if (mestre) return { tipus: 'mestre', text: tros, data: mestre[1], motiu: mestre[2].trim() };
    return { tipus: 'desconegut', text: tros };
  });
}

/**
 * Declaracions de vida d'«## Activitat en curs»: cada línia de llista que comença per una
 * àncora d'un document del primer nivell, amb els seus motius i el seu número de línia.
 * Comentaris i codi no compten (prosaIndex).
 */
export function declaracions(arrel = arrelPerDefecte()) {
  const text = textIndex(arrel);
  const prosa = prosaIndex(text);
  const presents = nomsSolts(arrel);
  const out = [];
  for (const bloc of prosa.matchAll(ACTIVITAT)) {
    let pos = bloc.index + bloc[0].length - bloc[1].length;
    for (const linia of bloc[1].split(/(?<=\n)/)) {
      const inici = pos;
      pos += linia.length;
      const a = PRIMERA_ANCORA.exec(linia);
      if (!a || !INICI_DECLARACIO.test(linia.slice(0, a.index))) continue;
      const nom = resolAncora(a[1], presents);
      if (!nom) continue;
      const numero = text.slice(0, inici).split('\n').length;
      const motius = motiusDe(linia.slice(a.index + a[0].length).replace(/\r?\n$/, ''), presents);
      out.push({ nom, linia: numero, motius: motius.filter((m) => m.tipus !== 'codeclaracio') });
      for (const m of motius.filter((x) => x.tipus === 'codeclaracio' && x.nom)) out.push({ nom: m.nom, linia: numero, motius: [] });
    }
  }
  return out;
}

/** Darrere de la primera àncora només hi ha motius: cap àncora fora d'un «per a». */
const nomesMotius = (resta) => resta.split('·').every((tros) => !tros.includes('[[') || /^\s*per a\b/i.test(tros));

/**
 * Línies de declaració amb motiu dins d'«Activitat en curs»: llista, primera àncora i «·»
 * darrere, i res més que motius (una línia que declara dos documents no hi entra).
 */
function liniesDeDeclaracio(text, ancores, actives) {
  const prosa = prosaIndex(text);
  const out = [];
  for (const [inici, final] of actives) {
    let pos = inici;
    while (pos < final) {
      const salt = text.indexOf('\n', pos);
      const fi = salt < 0 ? text.length : salt;
      const primera = ancores.find((a) => a.inici >= pos && a.inici < fi);
      const resta = primera ? prosa.slice(primera.final, fi) : '';
      if (primera && INICI_DECLARACIO.test(prosa.slice(pos, primera.inici)) && /^[ \t]*·/.test(resta) && nomesMotius(resta)) {
        out.push({ inici: pos, final: fi, primera });
      }
      pos = fi + 1;
    }
  }
  return out;
}

/**
 * Vida d'un document declarat viu: vàlida si algun motiu es comprova. Un consumidor només
 * sosté si és a `vius`, el conjunt dels que ja tenen vida (vidaTaula): dos documents que es
 * declaren l'un per a l'altre, sense cap torn, retenció del Mestre ni rebut, no sostenen
 * ningú. Torna tots els motius vàlids, per a l'informe i el tancament.
 */
function vidaDe(arrel, nom, linies, { dia, ara, vius = new Set(), tanca = null }) {
  const valids = [];
  const raons = [];
  const motius = linies.flatMap((d) => d.motius);
  for (const m of motius) {
    if (m.tipus === 'consumidor') {
      const presents = m.consumidors.filter((c) => c.nom && c.nom !== nom);
      const vivents = presents.filter((c) => vius.has(c.nom));
      if (vivents.length) valids.push({ tipus: 'consumidor', consumidors: vivents.map((c) => c.nom), text: `per a ${vivents.map((c) => senseMd(c.nom)).join(', ')}` });
      else if (presents.length) raons.push(`el consumidor ${presents.map((c) => senseMd(c.nom)).join(', ')} no té vida (cap torn, retenció del Mestre, rebut ni consumidor viu el sosté): un cicle de «per a» no sosté ningú`);
      else if (m.consumidors.some((c) => !c.nom)) raons.push(`el consumidor ${m.consumidors.filter((c) => !c.nom).map((c) => c.raw).join(', ')} ja no és a la taula`);
      else raons.push(m.consumidors.length ? '«per a» que només el cita a ell mateix' : '«per a» sense cap [[consumidor]]');
    } else if (m.tipus === 'torn') {
      const t = estatTorn(arrel, m.torn, ara, tanca);
      if (t.valid) valids.push({ tipus: 'torn', torn: t.torn, text: `${curt(t.torn)} obert fins a ${t.expiresAt}` });
      else raons.push(t.motiu);
    } else if (m.tipus === 'mestre') {
      if (m.data <= dia && m.motiu.length >= 3) valids.push({ tipus: 'mestre', text: `Mestre ${m.data}: ${tall(m.motiu)}` });
      else raons.push(`retenció del Mestre sense motiu o amb data futura (${m.data})`);
    } else raons.push(`motiu desconegut «${tall(m.text, 60)}»`);
  }
  // El rebut del frontmatter és un «· torn_ID» implícit.
  const reflex = reflexDe(path.join(arrel, ESCRIPTORI, nom));
  if (reflex) {
    const t = estatTorn(arrel, reflex.torn, ara, tanca);
    if (t.valid) valids.push({ tipus: 'torn', torn: t.torn, implicit: true, text: `rebut de ${curt(t.torn)}, obert fins a ${t.expiresAt}` });
    else raons.push(`el torn del seu rebut: ${t.motiu}`);
  }
  if (valids.length) return { nom, valid: true, motiu: valids.map((v) => v.text).join('; '), valids };
  if (!linies.length) return { nom, valid: false, codi: 'CONV-02', motiu: `viu sense línia de declaració pròpia (en prosa o només com a consumidor)${raons.length ? `; ${raons.join('; ')}` : ''}`, valids };
  if (!motius.length && !reflex) return { nom, valid: false, codi: 'CONV-02', motiu: 'sense motiu', valids };
  return { nom, valid: false, codi: 'CONV-03', motiu: raons.join('; '), valids };
}

/** Declaracions agrupades per document. */
export function perNomDe(arrel) {
  const perNom = new Map();
  for (const d of declaracions(arrel)) perNom.set(d.nom, [...(perNom.get(d.nom) ?? []), d]);
  return perNom;
}

/**
 * Vida de cada declarat viu, en dos temps: primer la pròpia (torn, retenció del Mestre o
 * rebut; els exempts de la trinitat ja en tenen) i després la que dona un consumidor que ja
 * és viu, fins que no canvia res. Un consumidor només sosté si ell té vida, i un cicle de
 * «per a» sense ancoratge no en té. Amb `tanca`, la vida que quedaria en tancar eixe torn.
 */
function vidaTaula(arrel, perNom, { dia, ara, exempts = new Set(), prompt = null, tanca = null }) {
  const noms = [...viusExactes(arrel)].sort();
  const de = (nom, vius) => vidaDe(arrel, nom, perNom.get(nom) ?? [], { dia, ara, vius, tanca });
  const vius = new Set(noms.filter((nom) => exempts.has(nom)));
  for (const nom of noms) if (!vius.has(nom) && de(nom, new Set()).valid) vius.add(nom);
  for (let canvi = true; canvi;) {
    canvi = false;
    for (const nom of noms) {
      if (!vius.has(nom) && de(nom, vius).valid) { vius.add(nom); canvi = true; }
    }
  }
  return noms.map((nom) => (exempts.has(nom) ? { nom, valid: true, motiu: `trinitat de ${senseMd(prompt)}`, valids: [] } : de(nom, vius)));
}

function creacioDe(text) {
  const m = typeof text === 'string' ? CREACIO.exec(text) : null;
  const t = m ? Date.parse(m[1]) : NaN;
  return Number.isFinite(t) ? t : null;
}

/**
 * Trinitat (lliçó 261002 de wiki-documentacio-i-reflex): els plans de la jornada del prompt
 * nascuts abans que ell. Pel nom, un HHMM posterior naix després; amb el mateix HHMM
 * decidix la «Creació» del Registre, si els dos la porten. Els germans són els documents
 * de la mateixa jornada i hora (el prompt de l'altra IA).
 */
export function trinitat(arrel, prompt, { contingut = null } = {}) {
  const m = NOM.exec(prompt);
  if (!m) return null;
  const [, jornada, hora] = m;
  const docs = inventari(arrel);
  const plans = docs.filter((d) => /^pla_implementacio(?:_|$)/.test(d.resta) && d.data === jornada)
    .sort((a, b) => (a.hora < b.hora ? -1 : a.hora > b.hora ? 1 : 0));
  const creacioPrompt = creacioDe(contingut ?? llegeixSiPots(path.join(arrel, ESCRIPTORI, prompt)));
  const abans = plans.filter((p) => {
    if (p.hora !== hora) return p.hora < hora;
    const c = creacioDe(llegeixSiPots(path.join(arrel, p.rel)));
    return creacioPrompt === null || c === null || c <= creacioPrompt;
  });
  const mateixa = abans.filter((p) => p.hora === hora);
  const triat = mateixa.at(-1) ?? abans.at(-1) ?? null;
  return {
    jornada,
    hora,
    plans: abans.map((p) => p.nom),
    despres: plans.filter((p) => !abans.includes(p)).map((p) => p.nom),
    mateixaHora: mateixa.length > 0,
    triat: triat ? triat.nom : null,
    germans: docs.filter((d) => d.data === jornada && d.hora === hora && d.nom !== prompt).map((d) => d.nom),
  };
}

/**
 * El text sense comentaris HTML, en una passada (ARB-F3I3-02): sense regex, cap retrocés amb un
 * «<!--» sense tancar. El «-->» es busca després de l'obertura sencera i el primer tanca. Sense
 * «-->», la cua es queda tal qual, com feia `/<!--[\s\S]*?-->/g`.
 */
function senseComentaris(text) {
  const font = String(text ?? '');
  let eixida = '';
  let i = 0;
  for (;;) {
    const obri = font.indexOf('<!--', i);
    if (obri < 0) return eixida + font.slice(i);
    const tanca = font.indexOf('-->', obri + 4);
    if (tanca < 0) return eixida + font.slice(i);
    eixida += font.slice(i, obri);
    i = tanca + 3;
  }
}

function cosDeSeccio(text, titol) {
  const m = new RegExp(`^##[ \\t]+${titol}[ \\t]*\\r?\\n([\\s\\S]*?)(?=^##[ \\t]|(?![\\s\\S]))`, 'm').exec(text);
  return m ? m[1] : null;
}

/** Què li falta al pla de la trinitat per a convocar: «Estat del Pla» triat, Verificació i Riscos escrits. */
export function completesaPla(text) {
  const faltes = [];
  const estat = ESTAT_PLA.exec(text);
  if (!estat || !estat[1].trim() || /\[[^\]]*\|[^\]]*\]/.test(estat[1])) faltes.push('«Estat del Pla» sense triar');
  for (const titol of ['Verificació', 'Riscos']) {
    const cos = cosDeSeccio(text, titol);
    if (cos === null) faltes.push(`sense «## ${titol}»`);
    else if (!senseComentaris(cos).replace(/\[pendent\]/gi, '').trim()) faltes.push(`«${titol}» en [pendent]`);
  }
  return faltes;
}

/** Secció 0 feta de veres: almenys una casella marcada i cap sense marcar. Només «[pendent]», o prosa sense caselles, no compta. */
export function seccioZeroFeta(contingut) {
  const s = SECCIO_ZERO.exec(String(contingut ?? ''));
  if (!s) return false;
  const cos = senseComentaris(s[1]);
  return /^[ \t]*[-*+][ \t]+\[[xX]\]/m.test(cos) && !/^[ \t]*[-*+][ \t]+\[[ \t]\]/m.test(cos);
}

/** Inventari pur: una vinyeta de links separats per «·», sense prosa ni sintaxi opaca.
 * El parser avança per tokens plans; no descompta seccions senceres ni spans de codi.
 */
function linksInventari(linia) {
  const inici = /^ {0,3}[-*][ \t]+/.exec(linia);
  if (!inici) return null;
  const links = [];
  let i = inici[0].length;
  while (i < linia.length) {
    if (linia[i] === '!') i++;
    if (linia.startsWith('[[', i)) {
      const fi = linia.indexOf(']', i + 2);
      if (fi < 0 || linia[fi + 1] !== ']' || fi === i + 2 || linia.slice(i + 2, fi).includes('[')) return null;
      links.push({ ref: referent(linia.slice(i + 2, fi), false), wiki: true });
      i = fi + 2;
    } else if (linia[i] === '[') {
      const label = linia.indexOf(']', i + 1);
      if (label < 0 || linia[label + 1] !== '(' || linia.slice(i + 1, label).includes('[')) return null;
      const fi = linia.indexOf(')', label + 2);
      if (fi < 0) return null;
      links.push({ ref: linia.slice(label + 2, fi).replace(/^<|>$/g, '').split(/[?#]/)[0], wiki: false });
      i = fi + 1;
    } else return null;
    while (i < linia.length && /[ \t]/.test(linia[i])) i++;
    if (i === linia.length) return links;
    if (linia[i++] !== '·') return null;
    while (i < linia.length && /[ \t]/.test(linia[i])) i++;
  }
  return null;
}

/** Només lstat dels camins explícits: no enumera ni llig el contingut de l'arxiu.
 * Un enllaç absent, ambigu, fora de zona o amb symlink en qualsevol segment compta com actiu.
 */
function destiInventari(arrel, link, cache) {
  let ref;
  try { ref = decodeURIComponent(link.ref); } catch { return null; }
  if (!ref || /[\\\p{Cc}\p{Cf}]/u.test(ref) || path.posix.isAbsolute(ref) || /^[a-z][a-z0-9+.-]*:/i.test(ref)) return null;
  const candidats = link.wiki ? [path.posix.join(ESCRIPTORI, ref), path.posix.join(CAMINS.wiki, ref), ref] : [path.posix.join(ESCRIPTORI, ref)];
  const trobats = new Map();
  for (const c of new Set(candidats.map(c => path.posix.normalize(c)))) {
    const classe = c.startsWith(`${ESCRIPTORI}/01_produccio/`) ? 'produccio'
      : c.startsWith(`${ESCRIPTORI}/02_investigacio_ia/`) ? 'investigacio'
        : c.startsWith(`${ARXIU}/`) ? 'arxivats' : null;
    if (!classe) continue;
    for (const rel of [c, ...(link.wiki && !path.posix.extname(c) ? [`${c}.md`] : [])]) {
      if (!cache.has(rel)) {
        let cursor = arrel, regular = false;
        try {
          const segments = rel.split('/');
          for (let j = 0; j < segments.length; j++) {
            cursor = path.join(cursor, segments[j]);
            const stat = fs.lstatSync(cursor);
            if (stat.isSymbolicLink()) break;
            if (j === segments.length - 1) regular = stat.isFile() && stat.nlink === 1;
            else if (!stat.isDirectory()) break;
          }
        } catch { /* absència o I/O no acrediten inventari */ }
        cache.set(rel, regular);
      }
      if (cache.get(rel)) trobats.set(rel, classe);
    }
  }
  return trobats.size === 1 ? { rel: [...trobats.keys()][0], classe: [...trobats.values()][0] } : null;
}

/** Sediment actiu separat dels inventaris purs acreditats, sense modificar cap àncora. */
function inventariIndex(arrel, text, prosa) {
  const inventari = { produccio: 0, investigacio: 0, arxivats: 0 };
  const originals = text.split('\n'), visibles = prosa.split('\n');
  const cache = new Map(), vistos = new Set();
  for (let i = 0; i < originals.length; i++) {
    const linia = originals[i].replace(/\r$/, '');
    if (linia !== visibles[i].replace(/\r$/, '')) continue;
    const links = linksInventari(linia);
    if (!links?.length) continue;
    const destins = links.map(l => destiInventari(arrel, l, cache));
    if (destins.some(d => !d) || new Set(destins.map(d => d.classe)).size !== 1) continue;
    const rutes = destins.map(d => d.rel);
    // Les repeticions són sediment real, encara que apunten a un original sagrat.
    if (new Set(rutes).size !== rutes.length || rutes.some(r => vistos.has(r))) continue;
    for (const rel of rutes) vistos.add(rel);
    inventari[destins[0].classe]++;
  }
  return inventari;
}

/** Sediment de l'índex que tota IA llig sencer: mida, seccions buides i blocs fets per scripts. Mètrica: mai bloqueja. */
export function sediment(arrel = arrelPerDefecte(), { llindar = LLINDAR_SEDIMENT } = {}) {
  const text = textIndex(arrel);
  const prosa = prosaIndex(text);
  const linies = text ? text.split('\n').length - (text.endsWith('\n') ? 1 : 0) : 0;
  const seccionsBuides = [...prosa.matchAll(/^##[ \t]+([^\n]*)\n([\s\S]*?)(?=^##[ \t]|(?![\s\S]))/gm)]
    .filter((m) => !m[2].trim()).map((m) => m[1].trim());
  const fixAutomatic = /^##[ \t]+Fix Automàtic/im.test(prosa);
  const inventari = inventariIndex(arrel, text, prosa);
  const liniesInventari = Object.values(inventari).reduce((a, b) => a + b, 0);
  const liniesActives = linies - liniesInventari;
  const avisos = [];
  if (liniesActives > llindar) avisos.push(`${liniesActives} línies actives de ${linies} físiques, ${liniesInventari} d'inventari excloses (llindar ${llindar})`);
  if (seccionsBuides.length) avisos.push(`${seccionsBuides.length} secció(ns) buides (${seccionsBuides.slice(0, 3).join(', ')}${seccionsBuides.length > 3 ? '…' : ''})`);
  if (fixAutomatic) avisos.push("bloc «Fix Automàtic d'Àncores» fet per un script");
  return { linies, liniesActives, liniesInventari, inventari, bytes: Buffer.byteLength(text), seccionsBuides, fixAutomatic, avisos };
}

/**
 * Condicions òptimes de treball del primer nivell de l'Escriptori (261114): controla que la taula
 * no acumule desenes d'artefactes ni plans d'onades solapades mentre els rebuts de torn de 24 hores
 * continuen vigents. Identifica també els artefactes transitoris anteriors a l'últim pla_implementacio
 * que no tenen cap retenció explícita del Mestre ni cap consumidor de l'onada actual.
 */
export function taulaOptima(arrel = arrelPerDefecte(), { llindar = LLINDAR_TAULA_OPTIMA, dia = avui() } = {}) {
  const solts = fitxersSolts(arrel).filter((d) => d.nom !== '00_index_escriptori.md');
  const plans = inventari(arrel)
    .filter((d) => /^pla_implementacio(?:_|$)/.test(d.resta))
    .sort((a, b) => (`${a.data}_${a.hora}` < `${b.data}_${b.hora}` ? -1 : `${a.data}_${a.hora}` > `${b.data}_${b.hora}` ? 1 : a.nom.localeCompare(b.nom)));
  const ultimPla = plans.at(-1) ?? null;
  const clauUltim = ultimPla ? `${ultimPla.data}_${ultimPla.hora}` : null;
  const declarats = ultimPla ? perNomDe(arrel) : new Map();
  const protegitEnOnadaActual = (nom) => {
    const motius = (declarats.get(nom) ?? []).flatMap((x) => x.motius);
    for (const m of motius) {
      if (m.tipus === 'mestre' && m.data <= dia && m.motiu.length >= 3) return true;
      if (m.tipus === 'consumidor') {
        const sostingut = m.consumidors.some((c) => {
          if (!c.nom || c.nom === nom) return false;
          const parsed = NOM_ARTEFACTE.exec(c.nom);
          if (!parsed) return true;
          return `${parsed[1]}_${parsed[2]}` >= clauUltim;
        });
        if (sostingut) return true;
      }
    }
    return false;
  };
  const anteriors = ultimPla
    ? artefactes(arrel).filter((d) => TRANSITORIES.test(d.categoria) && `${d.data}_${d.hora}` < clauUltim && !protegitEnOnadaActual(d.nom))
    : [];
  const avisos = [];
  if (solts.length > llindar) {
    avisos.push(`Condicions òptimes de treball: ${solts.length} artefactes solts a l'Escriptori (sostre òptim ${llindar}). Arxiva les onades precedents ja destil·lades amb: ${VIA_PORTA} --arxiva --onades-anteriors --sec (o --nom FITXER)`);
  }
  if (plans.length > 1) {
    avisos.push(`Onades solapades a la taula: ${plans.length} plans d'implementació (${plans.map((p) => senseMd(p.nom)).join(', ')})${anteriors.length ? ` i ${anteriors.length} artefacte(s) d'onades precedents` : ''}. Arxiva l'onada precedent amb: ${VIA_PORTA} --arxiva --onades-anteriors --sec`);
  }
  return {
    solts: solts.length,
    llindar,
    plans: plans.map((p) => p.nom),
    ultimPla: ultimPla ? ultimPla.nom : null,
    anteriors,
    avisos,
  };
}

/**
 * Convocatòria v4: el que ha de ser cert abans de convocar una IA. Sense `fitxer`, la
 * taula: àncores repetides i vida justificada de cada declarat viu. Amb una petorreta,
 * també la trinitat i el pla complet i, amb el `contingut`, la secció 0. En fase
 * «bloqueig» les troballes són errors; en fase «avis», avisos. El sediment de l'índex i
 * el HHMM del pla són sempre avisos. `fase` només pot endurir la bandera, mai afluixar-la.
 */
export function checkConvocatoria(arrel = arrelPerDefecte(), { fitxer = null, contingut = null, dia = avui(), ara = Date.now(), fase = null } = {}) {
  const bandera = faseConvocatoria(arrel);
  // Un cridador pot demanar «bloqueig» (proves, tancament estricte); un «avis» no afluixa una bandera en «bloqueig».
  const f = bandera.fase === 'bloqueig' || fase === 'bloqueig' ? 'bloqueig' : 'avis';
  if (errorsEstructura(arrel).length) return { valid: true, fase: f, errors: [], avisos: [], troballes: [], vida: [], trinitat: null, sediment: null, taulaOptima: null };
  const troballes = [];
  const avisos = [];
  if (bandera.error) troballes.push({ codi: 'CONV-00', nom: null, missatge: bandera.error });
  const rel = typeof fitxer === 'string' && fitxer ? (path.isAbsolute(fitxer) ? path.relative(arrel, fitxer) : fitxer).split(path.sep).join('/') : null;
  const prompt = rel && esPetorreta(rel) ? path.posix.basename(rel) : null;
  const tri = prompt ? trinitat(arrel, prompt, { contingut }) : null;
  const exempts = new Set([prompt, ...(tri ? [...tri.plans, ...tri.germans] : [])].filter(Boolean));

  const perNom = perNomDe(arrel);
  for (const [nom, ds] of perNom) {
    if (ds.length > 1) troballes.push({ codi: 'CONV-01', nom, missatge: `Àncora repetida a «## Activitat en curs»: ${senseMd(nom)} hi és ${ds.length} vegades (línies ${ds.map((d) => d.linia).join(', ')} de ${INDEX}). Deixa'n una, amb el seu motiu.` });
  }
  const vida = vidaTaula(arrel, perNom, { dia, ara, exempts, prompt });
  for (const v of vida.filter((x) => !x.valid)) {
    troballes.push({ codi: v.codi, nom: v.nom, missatge: `Viu sense vida justificada: ${senseMd(v.nom)} (${v.motiu}). Dona-li motiu a la seua línia (· per a [[consumidor]], · torn_ID o · Mestre aammdd: motiu) o arxiva'l: ${VIA_PORTA} --arxiva --sec --nom ${v.nom}` });
  }

  if (tri) {
    if (!tri.plans.length) {
      troballes.push({ codi: 'CONV-04', nom: prompt, missatge: `Trinitat: ${senseMd(prompt)} necessita un pla_implementacio de la jornada ${tri.jornada} nascut abans${tri.despres.length ? ` (${tri.despres.map((n) => senseMd(n)).join(', ')} naix després)` : ''}. El pla naix primer, amb el mateix HHMM: node tooling/wiki/document.mjs context --turn-id ID --route pla.implementacio --file ${ESCRIPTORI}/${tri.jornada}_${tri.hora}_pla_implementacio_COGNOM.md` });
    } else {
      if (!tri.mateixaHora) avisos.push(`[CONV-04] Trinitat: el pla ${senseMd(tri.triat)} no comparteix l'hora ${tri.hora} de ${senseMd(prompt)} (lliçó 261002, «La Trinitat Termodinàmica»).`);
      const faltes = completesaPla(llegeixSiPots(path.join(arrel, ESCRIPTORI, tri.triat)) ?? '');
      if (faltes.length) troballes.push({ codi: 'CONV-06', nom: tri.triat, missatge: `Pla incomplet per a convocar: ${senseMd(tri.triat)} (${faltes.join('; ')}).` });
    }
  }
  if (prompt && typeof contingut === 'string' && SECCIO_ZERO.test(contingut) && !seccioZeroFeta(contingut)) {
    troballes.push({ codi: 'CONV-05', nom: prompt, missatge: 'Secció 0 sense fer: només diu [pendent] o no té cap casella marcada. Marca el Preflight (taula neta, pla, rebut) abans de convocar.' });
  }

  const sed = sediment(arrel);
  for (const a of sed.avisos) avisos.push(`[CONV-07] Sediment de l'índex: ${a}.`);
  const optima = taulaOptima(arrel, { dia });
  for (const a of optima.avisos) avisos.push(`[CONV-09] ${a}.`);
  const text = (t) => `[${t.codi}] ${t.missatge}`;
  const errors = f === 'bloqueig' ? troballes.map(text) : [];
  return { valid: errors.length === 0, fase: f, errors, avisos: [...(f === 'avis' ? troballes.map(text) : []), ...avisos], troballes, vida, trinitat: tri, sediment: sed, taulaOptima: optima };
}

/** Escriptori net de la fase: checkTaula més la convocatòria de la taula (sense petorreta). Per a l'informe, el hook i el tancament. */
export function checkEscriptori(arrel = arrelPerDefecte(), { dia = avui(), ara = Date.now(), fase = null } = {}) {
  const taula = checkTaula(arrel, { dia });
  const conv = checkConvocatoria(arrel, { dia, ara, fase });
  const errors = [...taula.errors, ...conv.errors];
  return { valid: errors.length === 0, errors, avisos: conv.avisos, convocatoria: conv };
}

/**
 * Tancament (tancament.mjs, environmentChecks): l'Escriptori net de la fase i, amb `torn`,
 * els vius que es quedarien sense vida en tancar eixe torn: els que només sosté ell i els
 * que només sostenen, per «per a», documents que penjaven d'ell. Una Onada no deixa
 * residus a la següent.
 */
export function checkTancament(arrel = arrelPerDefecte(), { torn = null, dia = avui(), ara = Date.now(), fase = null } = {}) {
  const r = checkEscriptori(arrel, { dia, ara, fase });
  const errors = [...r.errors];
  const avisos = [...r.avisos];
  if (typeof torn === 'string' && torn && r.convocatoria.vida.length) {
    const despres = new Map(vidaTaula(arrel, perNomDe(arrel), { dia, ara, tanca: torn }).map((v) => [v.nom, v]));
    for (const v of r.convocatoria.vida) {
      if (!v.valid || despres.get(v.nom)?.valid !== false) continue;
      const missatge = `[CONV-08] En tancar ${curt(torn)}, ${senseMd(v.nom)} es queda sense vida: dona-li un consumidor (· per a [[…]]) o una retenció del Mestre, o arxiva'l.`;
      (r.convocatoria.fase === 'bloqueig' ? errors : avisos).push(missatge);
    }
  }
  return { valid: errors.length === 0, fase: r.convocatoria.fase, errors, avisos };
}

function informeTancament(arrel, torn) {
  const r = checkTancament(arrel, { torn });
  for (const e of r.errors) console.error(`[Porta Olivera · tancament] ${e}`);
  for (const a of r.avisos) console.log(`[Porta Olivera · tancament] avís: ${a}`);
  if (r.valid) console.log(`[Porta Olivera · tancament] Escriptori net per a tancar (fase «${r.fase}»).`);
  return r.valid ? 0 : 1;
}

/** Les tres comprovacions de la transició Pla → Petorreta: la taula, el pla i la secció 0.
 *  Amb `fitxer` (la ruta de la petorreta), també val el pla de la jornada que porta
 *  el seu nom. Ordre del Mestre (261007), defecte de mitjanit: el prompt
 *  261006_2358 va nàixer a les 23:59 amb el pla 261006_1140 damunt la taula, i a
 *  les 00:11 ja no es podia editar perquè `avui()` havia canviat de jornada. Viu
 *  per declaració, no per rellotge: la pissarra que el va fer nàixer continua
 *  valent. Un prompt batejat amb la jornada nova continua demanant el pla d'eixa
 *  jornada; un prompt amb data antiga només passa si el seu pla és encara al
 *  primer nivell de la taula. */
export function checkOlivera(arrel = arrelPerDefecte(), { contingut = null, dia = avui(), fitxer = null, ara = Date.now(), fase = null } = {}) {
  const errors = [...checkTaula(arrel, { dia }).errors];

  const jornada = typeof fitxer === 'string' ? NOM.exec(path.basename(fitxer))?.[1] ?? null : null;
  if (!plaDeHui(arrel, dia).length && !(jornada && jornada < dia && plaDeHui(arrel, jornada).length)) {
    errors.push(`Cap Pla d'Implementació de hui (${dia}) a l'Escriptori. Les altres IAs arriben a una habitació sense pissarra. Genera'l abans: node tooling/wiki/document.mjs context --turn-id ID --route pla.implementacio --file ${ESCRIPTORI}/${dia}_HHMM_pla_implementacio_COGNOM.md`);
  }

  if (typeof contingut === 'string') {
    const exigeixZero = exigixPreflight(arrel, contingut, fitxer);
    const section = SECCIO_ZERO.exec(markdownProse(contingut));
    if (!section && exigeixZero) {
      errors.push("La petorreta no porta la secció 0: «0. Abans de generar (per a l'autor, no per al destinatari)» o «0. Preflight», com la plantilla prompt_local.md. És la precondició d'higiene i ha de viatjar dins del document, no a la memòria de qui l'escriu.");
    } else if (section && /^[ \t]*[-*+][ \t]+\[[ \t]\]/m.test(section[1])) {
      errors.push('La secció 0 té caselles sense marcar. Cap petorreta ix del Mas amb la llista a mitges.');
    }
  }

  // Convocatòria v4 (261009): en fase «avis» les troballes van a `avisos` i no tanquen la porta.
  const conv = checkConvocatoria(arrel, { fitxer, contingut, dia, ara, fase });
  errors.push(...conv.errors);
  return { valid: errors.length === 0, errors, avisos: conv.avisos };
}

/** La plantilla del rebut determina les seccions, igual que plantilla-viva.
 * Sense rebut verificable es manté la precondició local (fail-closed).
 * El nom «prompt» admet les dues rutes: no acredita una excepció per si sol.
 */
function exigixPreflight(arrel, contingut, fitxer) {
  try {
    const { data } = parseDocument(contingut);
    const match = receiptPattern.exec(data.reflex);
    if (!match || !fitxer) return true;
    const turn = json(path.join(arrel, '.agents/runtime/turns', `${match[1]}.json`));
    const receipt = turn.receipts?.[match[2]];
    const rel = path.relative(arrel, path.resolve(arrel, fitxer)).split(path.sep).join('/');
    if (turn.turn_id !== match[1] || receipt?.id !== match[2] || receipt.file !== rel
      || !['prompt.local', 'prompt.consell'].includes(receipt.route)
      || (receipt.creation && receipt.creation.state !== 'committed')) return true;
    const contract = receipt.contractSnapshot ? readContract(arrel, receipt.contractSnapshot)
      : loadContract(arrel, { route: receipt.route });
    if (!receipt.contractSnapshot && turn.contractHash !== contract.hash) return true;
    const route = resolveRoute(contract, { route: receipt.route });
    if (route.templateHash !== receipt.templateHash || route.version !== receipt.routeVersion) return true;
    return route.seccions.some(title => /^0\./.test(title));
  } catch { return true; }
}

/** És una petorreta de l'Escriptori? Només eixe cas dispara la porta. */
export function esPetorreta(rel) {
  const pla = rel.split(path.sep).join('/');
  if (!pla.startsWith(`${ESCRIPTORI}/`)) return false;
  if (pla.slice(ESCRIPTORI.length + 1).includes('/')) return false;
  const m = NOM.exec(path.basename(pla));
  return !!m && /^(prompt|macro_prompt|micro_prompt|petorreta)_/.test(m[3]);
}

/* ── Hook ─────────────────────────────────────────────────────────────────── */

/**
 * Una redirecció de shell escriu sense passar per cap eina de fitxers, i eixa és
 * la via per la qual els documents d'aquesta jornada van arribar al disc sense
 * rebut. Ací només mirem el destí: si apunta a una petorreta de l'Escriptori,
 * la porta actua igual que amb una escriptura normal.
 */
export function destiDeShell(ordre) {
  if (typeof ordre !== 'string') return null;
  const m = /(?:>>?|\|\s*tee(?:\s+-a)?)\s*(?:'([^']+)'|"([^"]+)"|(\S+))/.exec(ordre);
  const desti = m && (m[1] || m[2] || m[3]);
  return desti && esPetorreta(desti.replace(/^\.\//, '')) ? desti : null;
}

function rutaIContingut(payload) {
  const ti = payload.tool_input;
  const ta = payload.toolArgs;
  const dialecte = ti ? 'claude' : 'antigravity';
  const fitxer = camiDeArgs(ti) || camiDeArgs(ta)
    || destiDeShell(ti?.command || ta?.Command || ta?.CommandLine) || null;
  const contingut = contingutCompletDeArgs(ti) ?? contingutCompletDeArgs(ta) ?? null;
  return { dialecte, fitxer, contingut };
}

export function checkPayload(payload, arrel = arrelPerDefecte()) {
  if (!payload || typeof payload !== 'object' || !payload.tool_name || (!payload.tool_input && !payload.toolArgs)) return {code: 2, errors: ['Payload de hook incomplet']};
  const { dialecte, fitxer, contingut } = rutaIContingut(payload);
  if (!fitxer) {
    const reads = ['Read', 'Glob', 'Grep', 'read_file', 'view_file', 'list_dir', 'grep_search', 'search_code'];
    return reads.includes(payload.tool_name) ? {code: 0, errors: []} : {code: 2, errors: ['Hook sense destí verificable; usa hooks-local per a shell i eines no documentals']};
  }
  const rel = path.isAbsolute(fitxer) ? path.relative(arrel, fitxer) : fitxer;
  if (!esPetorreta(rel)) return { code: 0, errors: [] };
  if (typeof contingut !== 'string') return {code: 2, errors: ['Petorreta sense contingut complet verificable; usa escriptura documental explícita'], file: rel};
  const r = checkOlivera(arrel, { contingut, fitxer: rel });
  return { code: r.valid ? 0 : (dialecte === 'claude' ? 2 : 1), errors: r.errors, file: rel };
}

/* ── Escriptura de l'índex ────────────────────────────────────────────────── */

const existeix = (abs) => {
  try { fs.lstatSync(abs); return true; }
  catch (error) { if (error.code === 'ENOENT') return false; throw error; }
};

/** L'índex que es reescriurà ha de ser un fitxer propi: es comprova abans de moure res. */
function comprovaIndex(arrel) {
  const stat = fs.lstatSync(path.join(arrel, INDEX));
  if (stat.isSymbolicLink() || !stat.isFile() || stat.nlink !== 1) throw new Error(`Estructura de l'Escriptori invàlida: ${INDEX}`);
}

/** Lock exclusiu de draft-write.mjs (obert amb wx): ningú més escriu l'índex mentrestant. */
function ambLock(arrel, fer) {
  const lock = path.join(arrel, LOCK);
  fs.mkdirSync(path.dirname(lock), { recursive: true });
  let fd;
  try { fd = fs.openSync(lock, 'wx', 0o600); }
  catch (error) {
    if (error.code === 'EEXIST') throw new Error(`Índex ocupat: ${LOCK} ja existix (una creació documental en curs o un lock orfe). No s'ha mogut res; torna-ho a provar i, si persistix, revisa'l amb el Mestre.`);
    throw error;
  }
  const propi = fs.fstatSync(fd);
  try { return fer(); }
  finally {
    fs.closeSync(fd);
    try {
      const ara = fs.lstatSync(lock);
      if (ara.dev === propi.dev && ara.ino === propi.ino) fs.unlinkSync(lock);
    } catch { /* el lock ja no hi és */ }
  }
}

/**
 * Reescriu l'índex amb `transforma(original)`: temporal ocult i rename, mai damunt
 * del seu inode. Si algú l'ha tocat entre la lectura i el rename (un editor no pren
 * el lock), es torna a calcular sobre la versió nova.
 */
function escriuIndex(arrel, transforma) {
  const fitxer = path.join(arrel, INDEX);
  for (let intent = 0; intent < 3; intent++) {
    const abans = fs.lstatSync(fitxer);
    if (abans.isSymbolicLink() || !abans.isFile() || abans.nlink !== 1) throw new Error(`Estructura de l'Escriptori invàlida: ${INDEX}`);
    const original = fs.readFileSync(fitxer, 'utf8');
    const nou = transforma(original);
    if (nou === original) return false;
    const temporal = path.join(path.dirname(fitxer), `.${path.basename(fitxer)}.${process.pid}.${Date.now()}.${Math.random().toString(16).slice(2)}.tmp`);
    const fd = fs.openSync(temporal, 'wx', abans.mode & 0o777);
    try {
      try { fs.writeFileSync(fd, nou, 'utf8'); fs.fsyncSync(fd); }
      finally { fs.closeSync(fd); }
      const ara = fs.lstatSync(fitxer);
      if (ara.dev === abans.dev && ara.ino === abans.ino && fs.readFileSync(fitxer, 'utf8') === original) {
        fs.renameSync(temporal, fitxer);
        return true;
      }
    } finally {
      // Ni una CAS perduda ni un rename fallit deixen el temporal a la taula.
      if (existeix(temporal)) fs.unlinkSync(temporal);
    }
  }
  throw new Error(`${INDEX} ha canviat tres vegades mentre s'escrivia: no es reescriu a cegues.`);
}

/**
 * Aplica substitucions de tokens. Només una línia que es queda sense res més que la
 * vinyeta desapareix; en taula, prosa o línia compartida es lleva el token i es
 * conserva la resta. Si llevar-la deixa dues línies en blanc seguides, se'n plega
 * una (ANC-W6), només en eixe tram.
 */
function aplica(text, canvis) {
  if (!canvis.length) return text;
  let offset = 0;
  const linies = text.split(/(?<=\n)/).map(linia => {
    const inici = offset; offset += linia.length;
    const meus = canvis.filter(c => c.inici >= inici && c.final <= inici + linia.length).sort((a, b) => b.inici - a.inici);
    if (!meus.length) return linia;
    let neta = linia;
    for (const c of meus) neta = neta.slice(0, c.inici - inici) + c.text + neta.slice(c.final - inici);
    return meus.some(c => c.text === '') && /^[ \t]*(?:[-*][ \t]*)?(?:\r?\n)?$/.test(neta) ? null : neta;
  });
  const blanca = l => /^[ \t]*\r?\n$/.test(l);
  const eixida = [];
  let plega = false;
  for (const linia of linies) {
    if (linia === null) { plega ||= eixida.length > 0 && blanca(eixida.at(-1)); continue; }
    if (plega && blanca(linia)) { plega = false; continue; }
    plega = false;
    eixida.push(linia);
  }
  return eixida.join('');
}

/**
 * Insereix línies de llista a l'inici d'una secció (`inici` és just després de la
 * capçalera): darrere de les línies en blanc que la seguixen i sense cap línia en
 * blanc pròpia (ANC-W6). Només quan el que ve és prosa o una taula cal un blanc,
 * perquè no es faça continuació de la llista.
 */
export function insereixLlista(text, inici, linies) {
  if (inici > 0 && text[inici - 1] !== '\n') return `${text.slice(0, inici)}\n${linies.join('\n')}\n${text.slice(inici)}`;
  const blancs = /(?:[ \t]*\r?\n)*/y;
  blancs.lastIndex = inici;
  blancs.exec(text);
  const i = blancs.lastIndex;
  const seguent = /^[^\r\n]*/.exec(text.slice(i))[0];
  const separa = seguent.trim() && !/^ {0,3}(?:[-*+][ \t]|\d+[.)][ \t]|#{1,6}(?:[ \t]|$))/.test(seguent) ? '\n' : '';
  return `${text.slice(0, i)}${linies.join('\n')}\n${separa}${text.slice(i)}`;
}

/** Afig línies a una secció `## titol`; si no existix, la crea al final. */
function afigASeccio(text, titol, linies) {
  const escapat = titol.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const capcalera = new RegExp(`^##[ \\t]+${escapat}[ \\t]*(?:\\r?\\n|$)`, 'm').exec(prosaIndex(text));
  if (capcalera) return insereixLlista(text, capcalera.index + capcalera[0].length, linies);
  const separador = !text ? '' : text.endsWith('\n\n') ? '' : text.endsWith('\n') ? '\n' : '\n\n';
  return `${text}${separador}## ${titol}\n\n${linies.join('\n')}\n`;
}

/* ── Arxivat explícit ─────────────────────────────────────────────────────── */

/** Nom solt del primer nivell a partir del que escriu l'usuari; les subcarpetes no hi entren. */
function nomSolt(cru, bandera) {
  const pla = String(cru).split('\\').join('/').replace(/^\.\//, '');
  const solt = pla.startsWith(`${ESCRIPTORI}/`) ? pla.slice(ESCRIPTORI.length + 1) : pla;
  if (!solt || solt.includes('/')) {
    throw new Error(`${bandera} ${cru}: només s'admeten per nom documents solts del primer nivell de ${ESCRIPTORI}; les subcarpetes (Safata, 01_produccio, 02_investigacio_ia) queden fora`);
  }
  return solt;
}

/** Un estudi només ix per petició concreta quan cap motiu vigent el reté.
 * Reutilitza la vida real de la convocatòria, inclòs el reflex implícit sense declaració.
 */
function comprovaRetencioEstudis(arrel, docs, dia) {
  const estudis = docs.filter(d => d.categoria === 'estudi');
  if (!estudis.length) return;
  for (const d of estudis) statPropi(path.join(arrel, d.rel), d.rel);
  const perNom = perNomDe(arrel), ara = Date.now();
  const vius = new Set(vidaTaula(arrel, perNom, { dia, ara }).filter(v => v.valid).map(v => v.nom));
  for (const d of estudis) {
    const vida = vidaDe(arrel, d.nom, perNom.get(d.nom) ?? [], { dia, ara, vius });
    if (vida.valid) throw new Error(`--nom ${d.nom}: estudi amb retenció activa (${vida.motiu}); conserva'l fins que deixe de ser necessari.`);
  }
}

/**
 * Què mouria `--arxiva`. Sense noms: els rancis (jornades anteriors, no declarats
 * vius; només Markdown). Amb noms: exactament eixos artefactes, de qualsevol
 * extensió i també d'avui. Cada nom es valida abans de moure res, i un sol nom
 * dolent atura el lot sencer: subcarpetes, noms que no són a la taula i categories
 * que no són de torn ni de producció o avaluació.
 */
export function arxivables(arrel = arrelPerDefecte(), { noms = [], dia = avui(), onadesAnteriors = false } = {}) {
  // Fins i tot una simulació o un lot buit ha comprovat la seua estructura.
  // No convertir una còpia buida/índex absent en «Res a arxivar» amb èxit.
  const errors = errorsEstructura(arrel);
  if (errors.length) throw new Error(errors.join('\n'));
  if (noms.length && onadesAnteriors) throw new Error('--nom i --onades-anteriors no es combinen: tria noms concrets o les onades precedents');
  if (onadesAnteriors) return taulaOptima(arrel, { dia }).anteriors;
  if (!noms.length) return ranci(arrel, dia);
  const arts = artefactes(arrel);
  const presents = new Set(arts.map(a => a.nom));
  const triats = [];
  for (const cru of noms) {
    const solt = nomSolt(cru, '--nom');
    const nom = resolNomExacte(solt, presents);
    const d = nom && arts.find((x) => x.nom === nom);
    if (!d) throw new Error(`--nom ${cru}: no és cap document solt de ${ESCRIPTORI} amb nom aammdd_hhmm_categoria_titol.ext`);
    if (!TRANSITORIES.test(d.categoria) && !PER_NOM.test(d.categoria)) {
      throw new Error(`--nom ${cru}: la categoria «${d.categoria}» no és de torn; per nom només ixen prompts, petorretes, auditories, informes, bundles, plans, actes, tasques, avaluacions i artefactes de producció i estudis sense retenció activa`);
    }
    if (!triats.includes(d)) triats.push(d);
  }
  comprovaRetencioEstudis(arrel, triats, dia);
  return triats;
}

/** L'arxiu i la carpeta de sessió, si ja existixen, han de ser directoris reals. */
function comprovaCarpeta(arrel, carpeta) {
  for (const rel of new Set([ARXIU, carpeta])) {
    let stat;
    try { stat = fs.lstatSync(path.join(arrel, rel)); }
    catch (error) { if (error.code === 'ENOENT') continue; throw error; }
    if (stat.isSymbolicLink() || !stat.isDirectory()) throw new Error(`Estructura de l'arxiu invàlida: ${rel} no és un directori real`);
  }
}

/** Rebut de torn que du el frontmatter d'un Markdown de la taula: `{ torn, rebut }`, o null. */
export function reflexDe(abs) {
  if (!abs.endsWith('.md')) return null;
  let text;
  try { text = fs.readFileSync(abs, 'utf8'); } catch { return null; }
  const fm = /^---\r?\n([\s\S]*?)\r?\n---/.exec(text);
  const m = fm && /^reflex:[ \t]*["']?sdp:(torn_[0-9a-f-]{36}):([0-9a-f-]{36})["']?[ \t]*$/m.exec(fm[1]);
  return m ? { torn: m[1], rebut: m[2] } : null;
}

/**
 * Es pot fer el relleu (document.mjs handoff) d'este rebut des de `rel`? Són les
 * guardes de readTurn i handoffDocument, mirades abans de moure res: registre
 * vàlid, torn obert i vigent amb marge, rebut del fitxer `rel` i, si naix amb
 * fase de creació, consolidat. Llig el registre amb fs, com porta-plantilla-viva.
 * `fitxer` és el que diu el rebut, també quan no és `rel`.
 */
function relleu(arrel, reflex, rel, ara = Date.now()) {
  if (!reflex) return null;
  let torn;
  try { torn = JSON.parse(fs.readFileSync(path.join(arrel, TORNS, `${reflex.torn}.json`), 'utf8')); }
  catch { return { ...reflex, possible: false, fitxer: null, motiu: `el registre del torn no és a ${TORNS}/` }; }
  const rebut = torn?.receipts?.[reflex.rebut];
  const fitxer = rebut?.id === reflex.rebut && typeof rebut.file === 'string' ? rebut.file : null;
  const motiu = torn?.turn_id !== reflex.torn || torn.schema !== 'sdp.turn.v1' ? 'registre de torn invàlid'
    : torn.state === 'closed' ? 'torn ja tancat'
      : !(Date.parse(torn.expiresAt) > ara + MARGE_RELLEU) ? 'torn caducat o a menys de 10 minuts de caducar'
        : !fitxer ? 'el rebut no és al registre del torn'
          : fitxer !== rel ? `el rebut és de ${fitxer}`
            : Object.hasOwn(rebut, 'creation') && rebut.creation?.state !== 'committed' ? 'rebut de creació sense consolidar'
              : null;
  return { ...reflex, possible: !motiu, fitxer, motiu };
}

/** Trasllat que mai trepitja: l'enllaç dur falla si el destí ja existix (error amb code EEXIST). */
function mouSenseTrepitjar(origen, desti) {
  const ocupat = () => Object.assign(new Error(`${path.basename(desti)} ja existix; no es sobreescriu`), { code: 'EEXIST' });
  try { fs.linkSync(origen, desti); }
  catch (error) {
    if (error.code === 'EEXIST') throw ocupat();
    if (!['EPERM', 'ENOTSUP', 'EXDEV', 'EMLINK'].includes(error.code)) throw error;
    if (existeix(desti)) throw ocupat();
    fs.renameSync(origen, desti);
    return;
  }
  // Si l'origen no es pot llevar, es desfà l'enllaç: mai dos noms per al mateix document.
  try { fs.unlinkSync(origen); }
  catch (error) { fs.unlinkSync(desti); throw error; }
}

/**
 * Despenja o reapunta les àncores dels documents moguts. Resol amb la mateixa regla
 * que ancoratge() i amb el cens pres abans del trasllat: [[H]] és el recurs H si
 * existia, i arxivar H.md no se l'emporta. Amb `reapunta`, fora d'«Activitat en
 * curs» l'àncora passa a portar camí; dins, se n'ix. Un document que es queda sense
 * cap àncora la rep davall de «## Arxivat amb la Porta Olivera», perquè el
 * tancament del torn després del handoff la troba: amb `reapunta`, tots; sense,
 * només els que porten rebut d'un torn obert amb relleu possible.
 */
function despenja(text, moguts, presentsAbans, { reapunta, carpeta }) {
  const perNom = new Set(moguts.map(m => m.nom));
  const actives = [...prosaIndex(text).matchAll(ACTIVITAT)].map(m => [m.index, m.index + m[0].length]);
  const relCarpeta = path.posix.relative(ESCRIPTORI, carpeta);
  const canvis = [];
  const reapuntats = new Set();
  const totes = ancoresDe(text);
  // 261009: la línia de declaració amb motiu («- [[doc]] · …») d'un document mogut se'n va
  // sencera, motiu inclòs; el token sol deixaria el motiu solt a l'índex.
  const ambMotiu = liniesDeDeclaracio(text, totes, actives);
  for (const a of totes) {
    const linia = ambMotiu.find((d) => a.inici >= d.inici && a.inici < d.final);
    if (linia && perNom.has(resolAncora(linia.primera.raw, presentsAbans))) {
      if (linia.primera === a) canvis.push({ ...a, final: linia.final, text: '' });
      continue;
    }
    const nom = resolAncora(a.raw, presentsAbans);
    if (!nom || !perNom.has(nom)) continue;
    const viu = actives.some(([inici, final]) => a.inici >= inici && a.inici < final);
    // Un consumidor arxivat («· per a [[X]]») passa a apuntar a l'arxiu: la declaració que el
    // cita es veu rància a la porta, i ningú no perd el fil.
    if (linia) { canvis.push({ ...a, text: `${a.marca}[[${relCarpeta}/${senseMd(nom)}${sufixDe(a.raw)}]]` }); continue; }
    if (!reapunta || viu) { canvis.push({ ...a, text: '' }); continue; }
    canvis.push({ ...a, text: `${a.marca}[[${relCarpeta}/${senseMd(nom)}${sufixDe(a.raw)}]]` });
    reapuntats.add(nom);
  }
  let nou = aplica(text, canvis);
  const ancores = ancoresDe(nou);
  const falten = moguts.filter(m => (reapunta || m.relleu) && !reapuntats.has(m.nom) && !ancores.some(a => apuntaA(a.raw, m.desti)));
  if (falten.length) nou = afigASeccio(nou, SECCIO_ARXIVATS, falten.map(m => `- [[${relCarpeta}/${senseMd(m.nom)}]]`));
  return nou;
}

/* ── Arxivat amb enllaços (B1 · 261101) ───────────────────────────────────── */

/** Temporal ocult i rename amb CAS d'inode i contingut, com escriuIndex. Fals si la CAS es perd. */
function substitueix(fitxer, abans, esperat, nou) {
  const temporal = path.join(path.dirname(fitxer), `.${path.basename(fitxer)}.${process.pid}.${Date.now()}.${Math.random().toString(16).slice(2)}.tmp`);
  const fd = fs.openSync(temporal, 'wx', abans.mode & 0o777);
  try {
    try { fs.writeFileSync(fd, nou, 'utf8'); fs.fsyncSync(fd); }
    finally { fs.closeSync(fd); }
    const ara = fs.lstatSync(fitxer);
    if (ara.dev === abans.dev && ara.ino === abans.ino && fs.readFileSync(fitxer, 'utf8') === esperat) {
      fs.renameSync(temporal, fitxer);
      return true;
    }
    return false;
  } finally {
    if (existeix(temporal)) fs.unlinkSync(temporal);
  }
}

function statPropi(fitxer, rel) {
  const stat = fs.lstatSync(fitxer);
  if (stat.isSymbolicLink() || !stat.isFile() || stat.nlink !== 1) throw new Error(`Document no regular: ${rel}; no es reescriu.`);
  return stat;
}

/**
 * Reescriu un document viu del pla. Amb esmena de torn (hash segellat o plan.hash) la CAS és
 * estricta: si el document ha canviat des del pla, llança i tot es desfà. Sense esmena, es
 * recalcula sobre el text nou fins a tres vegades, com escriuIndex.
 */
function escriuDocument(arrel, r, estricte, recalcula) {
  const fitxer = path.join(arrel, r.rel);
  for (let intent = 0; intent < 3; intent++) {
    const abans = statPropi(fitxer, r.rel);
    const actual = fs.readFileSync(fitxer, 'utf8');
    let nou = r.despres, enllacos = r.substitucions.length;
    if (actual !== r.abans) {
      if (estricte) throw new Error(`${r.rel} ha canviat des del pla i el seu hash s'esmena en un torn: no es reescriu a cegues i es desfà tot.`);
      const re = recalcula(actual);
      nou = re.text;
      enllacos = re.substitucions.length;
      if (nou === actual) return null;
    }
    if (substitueix(fitxer, abans, actual, nou)) return { rel: r.rel, abans: actual, despres: nou, enllacos };
    if (estricte) throw new Error(`${r.rel} ha canviat mentre s'escrivia i el seu hash s'esmena en un torn: es desfà tot.`);
  }
  throw new Error(`${r.rel} ha canviat tres vegades mentre s'escrivia: no es reescriu a cegues.`);
}

/** Torna un document al text d'abans si encara conté el que s'hi va escriure. */
function restauraDocument(arrel, rel, escrit, original) {
  const fitxer = path.join(arrel, rel);
  const abans = statPropi(fitxer, rel);
  if (fs.readFileSync(fitxer, 'utf8') !== escrit || !substitueix(fitxer, abans, escrit, original)) throw new Error(`${rel} ha canviat després de l'escriptura: restaura'l a mà`);
}

/**
 * Camí transaccional de --arxiva (B1): documents vius, índex i trasllat dins del lock de
 * l'índex i dels locks de torn (`ambTorns`). Els documents i l'índex s'escriuen ABANS de
 * moure: el resolutor encara veu cada document al seu lloc si cal recalcular. Qualsevol
 * fallada ho desfà en ordre invers. No és durable davant d'un SIGKILL.
 */
function arxivaAmbEnllacos(arrel, bruts, carpeta, { reapunta, enllacos, dia }) {
  const { pla, ambTorns, reescriu, hash } = enllacos;
  if (pla.carpeta !== carpeta) throw new Error(`[Porta Olivera] El pla és per a ${pla.carpeta}, no per a ${carpeta}: no s'ha mogut res.`);
  return ambLock(arrel, () => {
    comprovaRetencioEstudis(arrel, bruts, dia);
    const presentsAbans = nomsSolts(arrel);
    const lliures = bruts.filter(d => !existeix(path.join(arrel, carpeta, d.nom)));
    if (lliures.map(d => d.rel).sort().join('\n') !== pla.moviments.map(m => m.rel).sort().join('\n')) {
      throw new Error("[Porta Olivera] La taula o l'arxiu han canviat des del pla: no s'ha mogut res. Torna a executar --arxiva, primer amb --sec.");
    }
    const moguts = bruts.map((d) => {
      const m = pla.moviments.find(x => x.rel === d.rel);
      if (!m) return { ...d, desti: `${carpeta}/${d.nom}`, nota: 'ja existia a l’arxiu; no es sobreescriu' };
      const r = relleu(arrel, reflexDe(path.join(arrel, d.rel)), d.rel);
      return { ...d, desti: m.desti, nota: 'mogut', ...(r && { torn: r.torn, relleu: r.possible, motiu: r.motiu }) };
    });
    const fets = moguts.filter(m => m.nota === 'mogut');
    if (!fets.length) return { moguts, index: false, sec: false, reescrits: [] };
    const escrits = [], traslladats = [];
    let index = null, creada = false;
    const plans = new Set(pla.torns.plans.map(p => p.rel));
    const aplica = () => {
      for (const r of pla.reescriptures) {
        const estricte = r.rebut?.accio === 'esmena' || plans.has(r.rel);
        const e = escriuDocument(arrel, r, estricte, text => reescriu(arrel, r.rel, text, pla.moviments, pla.fitxers));
        if (e) escrits.push(e);
      }
      // L'índex: la política vigent de despenjat (wikilinks) i, després, els enllaços Markdown.
      let captura = null;
      const ok = escriuIndex(arrel, (text) => {
        comprovaRetencioEstudis(arrel, bruts, dia);
        const nou = reescriu(arrel, INDEX, despenja(text, fets, presentsAbans, { reapunta, carpeta }), pla.moviments, pla.fitxers, { nomesMarkdown: true }).text;
        captura = { original: text, nou };
        return nou;
      });
      if (ok) index = captura;
      creada = !existeix(path.join(arrel, carpeta));
      fs.mkdirSync(path.join(arrel, carpeta), { recursive: true });
      for (const m of pla.moviments) {
        const origen = path.join(arrel, m.rel);
        if (hash(fs.readFileSync(origen)) !== m.hash) throw new Error(`${m.rel} ha canviat des del pla: no es mou res.`);
        // Un destí que apareix ara llança EEXIST i es desfà tot.
        mouSenseTrepitjar(origen, path.join(arrel, m.desti));
        traslladats.push(m);
      }
      return { moguts, index: Boolean(index), sec: false, reescrits: escrits.map(e => e.rel), escrits };
    };
    const desfes = () => {
      const fallades = [];
      for (const m of [...traslladats].reverse()) {
        try {
          const desti = path.join(arrel, m.desti);
          if (hash(fs.readFileSync(desti)) !== m.hash) throw new Error(`${m.desti} ha canviat a l'arxiu`);
          mouSenseTrepitjar(desti, path.join(arrel, m.rel));
        } catch (error) { fallades.push(`${m.rel}: ${error.message}`); }
      }
      if (creada) { try { fs.rmdirSync(path.join(arrel, carpeta)); } catch { /* no és buida o ja no hi és */ } }
      if (index) { try { restauraDocument(arrel, INDEX, index.nou, index.original); } catch (error) { fallades.push(error.message); } }
      for (const e of [...escrits].reverse()) { try { restauraDocument(arrel, e.rel, e.despres, e.abans); } catch (error) { fallades.push(error.message); } }
      if (fallades.length) throw new Error(fallades.join('; '));
    };
    return ambTorns(arrel, pla, aplica, desfes);
  });
}

/** Trasllat a l'arxiu. Amb `sec` només respon què faria: cap fitxer mogut ni índex tocat.
 *  Sense `enllacos`, el camí de sempre; amb `enllacos = { pla, ambTorns, reescriu, hash }`
 *  (la línia d'ordres), el camí transaccional que reapunta els enllaços dels vius. */
export function arxiva(arrel = arrelPerDefecte(), { noms = [], sec = false, dia = avui(), sessio = null, reapunta = false, onadesAnteriors = false, enllacos = null } = {}) {
  if (sessio !== null && !SESSIO.test(String(sessio))) throw new Error(`--sessio ${sessio}: ha de ser aammdd_Nom, un sol segment dins de ${ARXIU}/`);
  const bruts = arxivables(arrel, { noms, dia, onadesAnteriors });
  if (!bruts.length) return { moguts: [], index: false, sec };
  const carpeta = sessio ? `${ARXIU}/${sessio}` : ARXIU;
  comprovaCarpeta(arrel, carpeta);
  const desti = d => `${carpeta}/${d.nom}`;

  if (sec) {
    const moguts = bruts.map((d) => ({ ...d, desti: desti(d), nota: existeix(path.join(arrel, carpeta, d.nom)) ? 'simulació: ja existix a l’arxiu; no es mouria' : 'simulació: es mouria' }));
    return { moguts, index: false, sec };
  }

  comprovaIndex(arrel);
  if (enllacos) return arxivaAmbEnllacos(arrel, bruts, carpeta, { reapunta, enllacos, dia });
  return ambLock(arrel, () => {
    comprovaRetencioEstudis(arrel, bruts, dia);
    // El cens del despenjat es pren dins del lock, just abans del primer trasllat.
    const presentsAbans = nomsSolts(arrel);
    fs.mkdirSync(path.join(arrel, carpeta), { recursive: true });
    const moguts = [];
    const fets = () => moguts.filter(m => m.nota === 'mogut');
    let fallada = null;
    let errorIndex = null;
    let index = false;
    try {
      for (const d of bruts) {
        const origen = path.join(arrel, d.rel);
        const xoca = { ...d, desti: desti(d), nota: 'ja existia a l’arxiu; no es sobreescriu' };
        if (existeix(path.join(arrel, carpeta, d.nom))) { moguts.push(xoca); continue; }
        const r = relleu(arrel, reflexDe(origen), d.rel);
        // Un destí que apareix després de la comprovació tampoc es trepitja.
        try { mouSenseTrepitjar(origen, path.join(arrel, carpeta, d.nom)); }
        catch (error) { if (error.code !== 'EEXIST') throw error; moguts.push(xoca); continue; }
        moguts.push({ ...d, desti: desti(d), nota: 'mogut', ...(r && { torn: r.torn, relleu: r.possible, motiu: r.motiu }) });
      }
    } catch (error) {
      fallada = error;
    } finally {
      // T2-LOT: el que ja s'ha mogut perd l'àncora encara que el lot caiga a mitges.
      try { index = fets().length > 0 && escriuIndex(arrel, text => despenja(text, fets(), presentsAbans, { reapunta, carpeta })); }
      catch (error) { errorIndex = error; }
    }
    if (fallada || errorIndex) {
      const llista = fets().map(m => m.nom).join(', ') || 'cap';
      const error = fallada ?? new Error(`${INDEX} no s'ha pogut actualitzar: ${errorIndex.message}`);
      if (fallada && errorIndex) error.message += `\n${INDEX} tampoc s'ha pogut actualitzar: ${errorIndex.message}`;
      error.message += errorIndex
        ? `\n[Porta Olivera] Moguts sense despenjar: ${llista}. Les seues àncores queden fantasma fins que es reparen (--repara).`
        : `\n[Porta Olivera] Moguts abans de la fallada, ja despenjats de l'índex: ${llista}`;
      throw error;
    }
    return { moguts, index, sec };
  });
}

/* ── Reparació i reanomenat ───────────────────────────────────────────────── */

function reparaText(text, arrel, dia) {
  const presents = nomsSolts(arrel);
  const fantasmes = ancoresDe(text).filter(a => {
    const nom = nomPrimerNivell(referent(a.raw, false));
    return nom && !resolNomExacte(nom, presents);
  });
  const perRef = new Map(remeis(arrel, [...new Set(fantasmes.map(a => referent(a.raw, false)))]).map(r => [r.ref, r]));
  const canvis = [];
  const retirades = new Set();
  for (const a of fantasmes) {
    const r = perRef.get(referent(a.raw, false));
    if (r.ancora) canvis.push({ ...a, text: `${a.marca}[[${r.ancora}${sufixDe(a.raw)}]]` });
    else if (!r.trobats.length) { canvis.push({ ...a, text: '' }); retirades.add(r.ref); }
  }
  const nou = aplica(text, canvis);
  if (!retirades.size) return nou;
  return afigASeccio(nou, SECCIO_SENSE_DESTI, [...retirades].map(ref =>
    `- ${dia} · \`${ref}\`: cap fitxer amb eixe nom als llocs cercats (${LLOCS_CERCATS}); retirada per --repara.`));
}

/**
 * Remei de les àncores fantasma. Les que tenen un sol destí es reescriuen al mateix
 * lloc amb camí, conservant àlies i fragment; les que no en tenen cap ixen de la
 * prosa i en queda constància, sense enllaç viu, a la secció pròpia. Les ambigües
 * no es toquen. Només MarIA o el Mestre: hooks-local no la deixa als agents.
 */
export function repara(arrel = arrelPerDefecte(), { sec = false, dia = avui() } = {}) {
  const errors = errorsEstructura(arrel);
  if (errors.length) throw new Error(errors.join('\n'));
  const diagnosi = remeis(arrel);
  const unics = diagnosi.filter(r => r.ancora);
  const senseDesti = diagnosi.filter(r => !r.trobats.length);
  const ambigus = diagnosi.filter(r => r.trobats.length > 1);
  if (sec || (!unics.length && !senseDesti.length)) return { unics, senseDesti, ambigus, index: false, sec };
  comprovaIndex(arrel);
  const index = ambLock(arrel, () => escriuIndex(arrel, text => reparaText(text, arrel, dia)));
  return { unics, senseDesti, ambigus, index, sec };
}

function reanomenaText(text, vell, nou, presents) {
  // Com abreuja a draft-write: si un recurs sense extensió es diu com el nou sense
  // .md, l'àncora abreujada resoldria a ell i el document quedaria sense àncora.
  const curt = presents.has(senseMd(nou)) ? nou : senseMd(nou);
  const canvis = [];
  for (const a of ancoresDe(text)) {
    if (resolAncora(a.raw, presents) !== vell) continue;
    const i = a.raw.search(/\\?[|#]/);
    const cap = (i < 0 ? a.raw : a.raw.slice(0, i)).trim();
    const base = path.posix.basename(cap);
    canvis.push({ ...a, text: `${a.marca}[[${cap.slice(0, cap.length - base.length)}${base === vell ? nou : curt}${sufixDe(a.raw)}]]` });
  }
  return aplica(text, canvis);
}

/**
 * Reanomena un document solt dins de l'Escriptori i reescriu totes les formes de la
 * seua àncora ([[x]], [[x.md]], [[x|àlies]], [[04_escriptori/x]], ![[x]]). Els dos
 * noms han de ser taxonòmics, amb la mateixa extensió, i el nou no pot existir.
 * Si el document porta rebut de torn, el relleu ha de ser possible abans de moure
 * res (torn obert i vigent, rebut del nom vell); si no, el document reanomenat
 * quedaria amb un rebut d'un altre fitxer per a sempre. Torna l'ordre handoff
 * exacta. Si el rebut ja és del nom nou, el reanomenat el torna al seu lloc i no
 * cal cap handoff (`retorn`): és també la recuperació d'un handoff fallit.
 */
export function renomena(arrel = arrelPerDefecte(), { vell, nou, sec = false } = {}) {
  const errors = errorsEstructura(arrel);
  if (errors.length) throw new Error(errors.join('\n'));
  const v = nomSolt(vell, '--renomena');
  const n = nomSolt(nou, '--a');
  for (const [nom, bandera] of [[v, '--renomena'], [n, '--a']]) {
    if (!NOM_ARTEFACTE.test(nom)) throw new Error(`${bandera} ${nom}: no és un nom taxonòmic aammdd_hhmm_categoria_titol.ext`);
  }
  if (v === n) throw new Error(`--a ${n}: és el mateix nom; no hi ha res a reanomenar`);
  if (NOM_ARTEFACTE.exec(v)[4] !== NOM_ARTEFACTE.exec(n)[4]) throw new Error(`--a ${n}: ha de conservar l'extensió de ${v}`);
  const presents = nomsSolts(arrel);
  if (!presents.has(v)) throw new Error(`--renomena ${v}: no és cap document solt de ${ESCRIPTORI}`);
  const origen = path.join(arrel, ESCRIPTORI, v);
  const desti = path.join(arrel, ESCRIPTORI, n);
  if (existeix(desti)) throw new Error(`--a ${n}: ja existix a ${ESCRIPTORI}; no es sobreescriu`);
  const r = relleu(arrel, reflexDe(origen), `${ESCRIPTORI}/${v}`);
  const retorn = Boolean(r) && r.fitxer === `${ESCRIPTORI}/${n}`;
  if (r && !r.possible && !retorn) {
    throw new Error(`--renomena ${v}: el relleu del torn ${r.torn} no és possible (${r.motiu}). No s'ha mogut res: el document conserva el nom, perquè reanomenat quedaria amb un rebut d'un altre fitxer. Un nom nou naix de nou amb document.mjs context i create.`);
  }
  const ordre = r && !retorn ? `node tooling/wiki/document.mjs handoff --turn-id ${r.torn} --file ${ESCRIPTORI}/${v} --to ${ESCRIPTORI}/${n}` : null;
  const ancores = ancoresDe(fs.readFileSync(path.join(arrel, INDEX), 'utf8')).filter(a => resolAncora(a.raw, presents) === v).length;
  if (sec) return { vell: v, nou: n, ancores, ordre, retorn, index: false, sec };
  comprovaIndex(arrel);
  return ambLock(arrel, () => {
    // Com a l'arxivat, el cens que resol les àncores es pren dins del lock.
    const cens = nomsSolts(arrel);
    mouSenseTrepitjar(origen, desti);
    try {
      const index = escriuIndex(arrel, text => reanomenaText(text, v, n, cens));
      return { vell: v, nou: n, ancores, ordre, retorn, index, sec };
    } catch (error) {
      mouSenseTrepitjar(desti, origen);
      throw error;
    }
  });
}

/* ── CLI ──────────────────────────────────────────────────────────────────── */

const US = 'Ús: porta-olivera.mjs [--informe] | --hook | --arxiva [--nom FITXER]... [--onades-anteriors] [--sessio aammdd_Nom] [--reapunta] [--torn ID] [--sec] | --repara [--sec] | --renomena VELL --a NOU [--sec] | --tancament [--torn ID] | --custodia';

/** Banderes de la línia d'ordres. Una bandera desconeguda no es llig com a informe: falla. */
function opcions(argv) {
  const o = { informe: false, hook: false, arxiva: false, repara: false, renomena: null, a: null, sec: false, reapunta: false, onadesAnteriors: false, sessio: null, noms: [], tancament: false, torn: null, custodia: false };
  const valor = (i, nom, que) => {
    const a = argv[i];
    const v = a === nom ? argv[i + 1] : a.slice(nom.length + 1);
    if (!v || v.startsWith('--')) throw new Error(`${nom} necessita ${que}. ${US}`);
    return v;
  };
  const una = (actual, nom) => { if (actual !== null) throw new Error(`${nom} només es pot donar una vegada. ${US}`); };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const amb = nom => a === nom || a.startsWith(`${nom}=`);
    if (a === '--informe') o.informe = true;
    else if (a === '--hook') o.hook = true;
    else if (a === '--arxiva') o.arxiva = true;
    else if (a === '--repara') o.repara = true;
    else if (a === '--tancament') o.tancament = true;
    else if (a === '--custodia') o.custodia = true;
    else if (amb('--torn')) { una(o.torn, '--torn'); o.torn = valor(i, '--torn', "l'identificador del torn"); if (a === '--torn') i++; }
    else if (a === '--sec') o.sec = true;
    else if (a === '--reapunta') o.reapunta = true;
    else if (a === '--onades-anteriors') o.onadesAnteriors = true;
    else if (amb('--nom')) { o.noms.push(valor(i, '--nom', "el nom d'un document")); if (a === '--nom') i++; }
    else if (amb('--sessio')) { una(o.sessio, '--sessio'); o.sessio = valor(i, '--sessio', 'el nom de la carpeta de sessió (aammdd_Nom)'); if (a === '--sessio') i++; }
    else if (amb('--renomena')) { una(o.renomena, '--renomena'); o.renomena = valor(i, '--renomena', 'el nom actual del document'); if (a === '--renomena') i++; }
    else if (amb('--a')) { una(o.a, '--a'); o.a = valor(i, '--a', 'el nom nou del document'); if (a === '--a') i++; }
    else throw new Error(`Argument desconegut: ${a}. ${US}`);
  }
  if ([o.informe, o.hook, o.arxiva, o.repara, o.renomena !== null, o.tancament, o.custodia].filter(Boolean).length > 1) throw new Error(`Tria un sol mode. ${US}`);
  if (o.torn !== null && !o.tancament && !o.arxiva) throw new Error(`--torn només val amb --tancament o --arxiva. ${US}`);
  const mal = 'només valen amb --arxiva; --sec també amb --repara i --renomena';
  if ((o.noms.length || o.onadesAnteriors || o.sessio !== null || o.reapunta) && !o.arxiva) throw new Error(`--nom, --onades-anteriors, --sessio, --reapunta i --sec ${mal}. ${US}`);
  if (o.noms.length && o.onadesAnteriors) throw new Error(`--nom i --onades-anteriors no es combinen. ${US}`);
  if (o.sec && !o.arxiva && !o.repara && o.renomena === null) throw new Error(`--nom, --onades-anteriors, --sessio, --reapunta i --sec ${mal}. ${US}`);
  if ((o.renomena === null) !== (o.a === null)) throw new Error(`--renomena i --a van junts: --renomena VELL --a NOU. ${US}`);
  return o;
}

function informe(arrel, dia = avui()) {
  const taula = checkTaula(arrel, { dia });
  if (taula.errors.some(error => error.startsWith("Estructura de l'Escriptori"))) {
    for (const error of taula.errors) console.error(`[Porta Olivera] ${error}`);
    return 1;
  }
  const docs = inventari(arrel);
  const activitat = viusExactes(arrel);
  const viu = docs.filter(d => activitat.has(d.nom)).map(d => d.nom.replace(/\.md$/, '')).sort();
  const bruts = ranci(arrel, dia);
  const rancis = new Set(bruts.map(d => d.nom));
  const perNom = artefactes(arrel).filter(d => d.data < dia && (TRANSITORIES.test(d.categoria) || PER_NOM.test(d.categoria)) && !activitat.has(d.nom) && !rancis.has(d.nom));
  const bustia = safata(arrel);
  const anc = ancoratge(arrel);
  const pla = plaDeHui(arrel, dia);
  console.log(`[Porta Olivera] Escriptori: ${docs.length} documents solts.`);
  console.log(`ℹ️ Artefactes regulars visibles de primer nivell: ${fitxersSolts(arrel).filter(d => d.nom !== '00_index_escriptori.md').length}; tots exigixen àncora. Per nom (--arxiva --nom, qualsevol extensió) ixen les categories de torn, produccio i avaluacio; l'envelliment automàtic continua limitat a Markdown.`);
  if (perNom.length) console.log(`ℹ️ Artefactes de jornades anteriors que poden eixir per nom (no fan caure la porta): ${perNom.length} (${perNom.slice(0, 5).map(d => d.nom).join(', ')}${perNom.length > 5 ? '…' : ''})`);
  console.log(viu.length
    ? `🌿 Declarats vius a «## Activitat en curs» (es conserven): ${viu.join(', ')}`
    : '🌿 Cap document de la taula declarat viu a «## Activitat en curs».');
  if (bruts.length) {
    console.log(`❌ ${bruts.length} de jornades anteriors sense declarar vius (han d'anar a ${ARXIU}/):`);
    for (const d of bruts) console.log(`   · ${d.nom}`);
  } else console.log('✅ Cap document consumit de jornades anteriors.');
  console.log(bustia.elements.length ? `❌ Safata d'entrada amb ${bustia.elements.length} element(s): ${bustia.elements.join(', ')}` : "✅ Safata d'entrada buida.");
  if (anc.senseAncora.length) console.log(`❌ Sense àncora a l'índex: ${anc.senseAncora.join(', ')}`);
  if (anc.fantasma.length) console.log(`❌ Àncores a documents absents (fan caure la porta): ${textFantasmes(arrel, anc.fantasma)}`);
  console.log(pla.length
    ? `ℹ️ Pla d'Implementació de hui: ${pla.map((d) => d.nom).join(', ')}`
    : "ℹ️ Cap Pla d'Implementació de hui: el demana l'escriptura d'una petorreta, no l'Escriptori net.");
  // Convocatòria v4 (261009): el motiu de cada viu, les troballes i el sediment de l'índex.
  const conv = checkConvocatoria(arrel, { dia });
  console.log(`[Porta Olivera] Convocatòria v4 · fase «${conv.fase}» (${BANDERA_FASE}).`);
  for (const v of conv.vida) console.log(`   ${v.valid ? '🌿' : '🍂'} ${senseMd(v.nom)} ← ${v.motiu}`);
  for (const e of conv.errors) console.log(`❌ ${e}`);
  for (const a of conv.avisos) console.log(`⚠️ ${a}`);
  if (conv.taulaOptima && !conv.taulaOptima.avisos.length) {
    const opt = conv.taulaOptima;
    console.log(`✅ Condicions òptimes de treball: ${opt.solts}/${opt.llindar} artefactes solts · ${opt.plans.length} pla(ns) actiu(s)${opt.anteriors.length ? ` (${opt.anteriors.length} anterior(s) a ${senseMd(opt.ultimPla)}: usa --arxiva --onades-anteriors --sec)` : ''}.`);
  }
  if (conv.sediment) console.log(`ℹ️ Sediment de l'índex: ${conv.sediment.liniesActives} línies actives de ${conv.sediment.linies} físiques, ${conv.sediment.liniesInventari} d'inventari excloses (producció ${conv.sediment.inventari.produccio}, investigació ${conv.sediment.inventari.investigacio}, arxivats ${conv.sediment.inventari.arxivats}), ${conv.sediment.bytes} B, ${conv.sediment.seccionsBuides.length} secció(ns) buides${conv.sediment.fixAutomatic ? ", bloc «Fix Automàtic d'Àncores»" : ''}.`);
  return checkTaula(arrel, { dia }).valid && conv.valid ? 0 : 1;
}

async function main(argv = process.argv.slice(2)) {
  const o = opcions(argv);
  const arrel = arrelPerDefecte();

  if (o.arxiva) {
    // Les validacions de sempre (sessió, estructura, noms, onades anteriors) abans de carregar el planificador.
    const sim = arxiva(arrel, { noms: o.noms, onadesAnteriors: o.onadesAnteriors, sec: true, sessio: o.sessio, reapunta: o.reapunta });
    if (!sim.moguts.length) {
      if (o.sec) console.log('[Porta Olivera] Simulació (--sec): no es mou cap fitxer ni es toca l’índex.');
      console.log('[Porta Olivera] Res a arxivar.');
      process.exitCode = 0;
      return;
    }
    // B1 · 261101: el pla d'enllaços i de torns, sobre el disc d'abans i amb el resolutor de l'SCC.
    const { planificaArxiu, textPla, plaAmbEfectes, liniaVersiona, reescriuEnllacos, hashBytes } = await import('../documental/arxiu-enllacos.mjs');
    const carpeta = o.sessio ? `${ARXIU}/${o.sessio}` : ARXIU;
    const pla = await planificaArxiu(arrel, { bruts: arxivables(arrel, { noms: o.noms, onadesAnteriors: o.onadesAnteriors }), carpeta, reapunta: o.reapunta, torn: o.torn });
    const reconciliacio = pla.aturades.some(motiu => motiu.includes('inventari inicial no es pot reconstruir'))
      ? 'Un torn viu no es tanca per esquivar este bloqueig. Quan haja caducat, reconcilia-torns-caducats.mjs pot observar la base absent amb --unreconstructible-ephemeral-base i preimatge exacta, primer sense --apply; no reconstruïx inventaris ni verifica treball.' : null;
    if (o.sec) {
      console.log('[Porta Olivera] Simulació (--sec): no es mou cap fitxer ni es toca l’índex.');
      for (const m of sim.moguts) console.log(`   · ${m.nom} → ${path.posix.dirname(m.desti)}/ (${m.nota})`);
      for (const linia of textPla(pla, { sec: true })) console.log(linia);
      if (reconciliacio) console.log(`[Porta Olivera] ${reconciliacio}`);
      process.exitCode = pla.aturades.length ? 1 : 0;
      return;
    }
    if (pla.aturades.length) throw new Error(`[Porta Olivera] No s'ha mogut res: l'arxivat s'atura abans de tocar cap fitxer.\n${textPla(pla).join('\n')}${reconciliacio ? `\n${reconciliacio}` : ''}`);
    const { ambTornsArxiu } = await import('../documental/turns.mjs');
    const r = arxiva(arrel, { noms: o.noms, onadesAnteriors: o.onadesAnteriors, sessio: o.sessio, reapunta: o.reapunta, enllacos: { pla, ambTorns: ambTornsArxiu, reescriu: reescriuEnllacos, hash: hashBytes } });
    for (const m of r.moguts) console.log(`   · ${m.nom} → ${path.posix.dirname(m.desti)}/ (${m.nota})`);
    if (r.index) console.log(`   · ${INDEX} actualitzat.`);
    for (const m of r.moguts.filter(x => x.nota === 'mogut' && x.nom.endsWith('.md'))) {
      if (m.relleu) console.log(`   Relleu del torn: node tooling/wiki/document.mjs handoff --turn-id ${m.torn} --file ${m.rel} --to ${m.desti} (l'índex ja porta l'àncora amb camí al destí)`);
      else if (m.torn) console.log(`   Rebut del torn ${m.torn} sense relleu possible (${m.motiu}): no hi ha cap handoff a fer.`);
      else console.log(`   Si porta rebut de torn: node tooling/wiki/document.mjs handoff --turn-id ID --file ${m.rel} --to ${m.desti}`);
    }
    if (plaAmbEfectes(pla)) for (const linia of textPla(pla)) console.log(linia);
    const versiona = plaAmbEfectes(pla) ? liniaVersiona(pla, r) : null;
    if (versiona) console.log(versiona);
    process.exitCode = r.moguts.some(m => m.nota !== 'mogut') ? 1 : 0;
    return;
  }

  if (o.repara) {
    const r = repara(arrel, { sec: o.sec });
    if (o.sec) console.log('[Porta Olivera] Simulació (--sec): no es toca l’índex.');
    if (!r.unics.length && !r.senseDesti.length && !r.ambigus.length) console.log('[Porta Olivera] Cap àncora fantasma: res a reparar.');
    for (const x of r.unics) console.log(`   · ${x.ref} → [[${x.ancora}]] (és a ${x.trobats[0]})`);
    for (const x of r.senseDesti) console.log(`   · ${x.ref} → sense destí: ${o.sec ? 'es retiraria' : 'retirada'} a «## ${SECCIO_SENSE_DESTI}»`);
    if (o.sec && r.senseDesti.length) console.log(`   Avís: sense destí vol dir que no és als llocs cercats (${LLOCS_CERCATS}). Un document més fons es retiraria igual: comprova'l abans de reparar.`);
    for (const x of r.ambigus) console.log(`   · ${x.ref} → ambigua (${x.trobats.join(', ')}): no es toca; tria l'àncora a mà`);
    if (r.index) console.log(`   · ${INDEX} actualitzat.`);
    for (const x of r.unics.filter(u => u.trobats[0].endsWith('.md'))) {
      console.log(`   Si portava rebut de torn: node tooling/wiki/document.mjs handoff --turn-id ID --file ${ESCRIPTORI}/${path.posix.basename(x.trobats[0])} --to ${x.trobats[0]}`);
    }
    process.exitCode = r.ambigus.length ? 1 : 0;
    return;
  }

  if (o.renomena !== null) {
    const r = renomena(arrel, { vell: o.renomena, nou: o.a, sec: o.sec });
    if (o.sec) console.log('[Porta Olivera] Simulació (--sec): no es mou cap fitxer ni es toca l’índex.');
    console.log(`   · ${r.vell} → ${r.nou} (${r.ancores} àncora/es de l'índex ${o.sec ? 'es reescriurien' : 'reescrites'})`);
    if (r.index) console.log(`   · ${INDEX} actualitzat.`);
    if (r.ordre) {
      console.log(`   Relleu del torn: ${r.ordre}`);
      console.log(`   Si el handoff falla, torna'l al nom vell: node tooling/gates/porta-olivera.mjs --renomena ${r.nou} --a ${r.vell}`);
    } else console.log(r.retorn ? '   El rebut del torn ja és del nom nou: el document torna al seu lloc i no cal cap handoff.' : '   Sense rebut de torn al frontmatter: no cal cap handoff.');
    return;
  }

  if (o.tancament) { process.exitCode = informeTancament(arrel, o.torn); return; }
  if (o.custodia) {
    // D3 · Doble Custòdia Zero-Pes: només lectura; el mòdul es carrega quan cal, com el pla d'enllaços.
    const { verificaCustodiaFreda, textCustodia } = await import('./custodia-freda.mjs');
    const r = verificaCustodiaFreda(arrel);
    for (const linia of textCustodia(r)) console.log(linia);
    process.exitCode = r.ok ? 0 : 1;
    return;
  }
  if (!o.hook) { process.exitCode = informe(arrel); return; }

  // Mode hook: sense payload no hi ha res a jutjar, i no es pot fingir un verd.
  if (tty.isatty(0)) {
    console.error('[PORTA-OLIVERA] --hook espera el payload JSON per stdin; des d’un terminal usa el mode informe (sense bandera).');
    process.exitCode = 2;
    return;
  }
  const raw = fs.readFileSync(0, 'utf8');
  if (!raw.trim()) {
    console.error('[PORTA-OLIVERA] --hook amb payload buit; cap comprovació executada.');
    process.exitCode = 2;
    return;
  }

  // Un payload il·legible no acredita cap comprovació: falla tancat.
  let result;
  try { result = checkPayload(JSON.parse(raw), arrel); }
  catch (e) {
    console.error(`[PORTA-OLIVERA] payload il·legible (${e.message}); cap comprovació executada.`);
    result = { code: 2, errors: ['Payload il·legible: cap autorització'] };
  }

  if (result.errors.length) {
    console.error(`[PORTA-OLIVERA] BLOQUEIG · ${result.file ?? '(sense destí)'}\n${result.errors.map((e) => `- ${e}`).join('\n')}\nLa Reunió a l'Olivera comença amb la taula classificada i el Pla damunt.`);
  }
  process.exitCode = result.code;
}

// `import.meta.url` porta el camí REAL i `process.argv[1]` el camí tal com
// s'ha escrit: sota un symlink (/var cap a /private/var a macOS, i qualsevol
// fixture de proves a os.tmpdir()) no coincidixen, el mòdul es carrega en
// silenci i la porta ix 0 sense comprovar res. Resoldre el symlink és el que
// fa que la guarda parle sempre.
if (esMain(import.meta.url)) {
  main().catch((e) => { console.error(e.message); process.exitCode = 2; });
}
