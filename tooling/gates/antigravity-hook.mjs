#!/usr/bin/env node
/** antigravity-hook.mjs — la Porta Olivera i la Plantilla viva, dites en el dialecte d'Antigravity.
 *
 *  El problema, dit sense adornar-lo: MarIA escriu des d'Antigravity IDE i cap
 *  porta la veia. `.agents/hooks.json` era al camí bo, però amb un format, un
 *  payload, un contracte d'eixida i un directori de treball que l'IDE no parla.
 *  La regla que havia de disparar quan MarIA escriu un prompt vivia en canals que
 *  MarIA no té davant en eixe moment.
 *
 *  Contracte (documentació local de l'IDE 2.5.5, llegida el 260930):
 *    ~/.gemini/antigravity-ide/builtin/skills/agy-customizations/docs/hooks.md
 *    · `.agents/hooks.json`: cada clau de primer nivell és un hook amb nom.
 *    · L'ordre corre amb `sh -c` des del directori que conté hooks.json
 *      (`.agents/`): per això les ordres fan `cd ..` abans de cridar node.
 *    · Entrada per stdin, JSON en camelCase. PreToolUse porta
 *      `{toolCall: {name, args}, stepIdx, …}`; PreInvocation, `{invocationNum, …}`.
 *      Tots dos porten els camps comuns, entre ells `conversationId`.
 *    · Eixida per stdout, JSON. PreToolUse → `{decision: allow|deny|ask|force_ask,
 *      reason}`; PreInvocation → `{injectSteps: [{ephemeralMessage}]}` o `{}`.
 *
 *  Què fa:
 *    pre-tool        · escriure un prompt, una petorreta o un pla al primer nivell
 *                      de l'Escriptori: `deny` si la Plantilla viva o la Porta
 *                      Olivera hi troben errors, amb el motiu i la via de sortida;
 *                    · `run_command` destructiu que toca Escriptori/governança: `force_ask` (el
 *                      trasllat a mà deixa àncores fantasma a l'índex);
 *                    · `run_command` que redirigix (`>`, `>>`, `| tee`) a un
 *                      document del primer nivell: `force_ask` (el contingut no es pot
 *                      jutjar, i és la via per on van nàixer documents sense rebut);
 *                    · `run_command` que nomena l'índex de l'Escriptori i hi pot
 *                      escriure per una via opaca (heretoc, `sed -i`, `perl -i`,
 *                      `tee`, `writeFile*`), o que executa un script fora de
 *                      tooling/, scripts/, tests/ i src/ que el nomena i escriu
 *                      fitxers (també amb el camí entre cometes i amb espais,
 *                      com l'arrel «Som de Poble»): `force_ask`. L'índex el
 *                      reescriuen les ordres de la porta Olivera o l'eina d'edició;
 *                    · `run_command` que demana la plantilla d'un prompt
 *                      (`document.mjs context|create|import --route prompt.local|prompt.consell`,
 *                      amb les banderes en qualsevol ordre i també per `npm run document`)
 *                      sense haver observat la taula en esta conversa en els
 *                      últims 30 minuts: `deny` amb l'acte reflex (261007);
 *                    · la resta: `allow`.
 *    pre-invocation  · si l'Escriptori no passa `checkTaula` (definició única,
 *                      AGENTS §0.1), injecta un missatge efímer curt amb l'ordre
 *                      observa → actua → verifica → informa;
 *                    · si la taula és neta però hi ha documents declarats vius a
 *                      «## Activitat en curs» (o artefactes d'abans de hui al
 *                      primer nivell), injecta UNA VEGADA per conversa i jornada el
 *                      «briefing de taula»: quins són, quants són d'abans de hui i
 *                      com es decidix cadascun. Els noms que la porta no deixa
 *                      eixir per nom (majúscules a la part termodinàmica, com els
 *                      BUNDLE, PROMPT i ABSENTS de crear_bundle) no reben l'ordre
 *                      `--nom`: per a eixos, preguntar. És un avís, mai un bloqueig.
 *
 *  Porta v4 (261009, laboratori 261009_0400_higiene_claude): el briefing diu també qui
 *  necessita cada declarat viu, els rancis primer, amb checkConvocatoria de la porta; i
 *  la taula de pre-invocation és checkEscriptori, que en fase «bloqueig» (bandera
 *  .agents/olivera-fase.json) suma la convocatòria als errors. Amb una porta sense eixes
 *  funcions, el comportament d'abans, byte a byte.
 *
 *  Per què (laboratori 261006_0300_ledger_claude/t6_higiene, DIAGNOSI.txt): la
 *  porta dona verd a tot el que està declarat viu, i la declaració no caduca. El
 *  2026-10-05 a les 11:39 (hora local) MarIA va passar la porta en arrencar, per
 *  iniciativa pròpia, i va informar «Tinc l'Escriptori ben net» amb dotze
 *  documents declarats vius: sis del 4-10 i sis de la marató de la mateixa nit.
 *  Al primer nivell hi havia 102 fitxers, els dotze inclosos. Al primer crit de
 *  cada conversa el briefing els llista tots: en eixe moment tots són d'abans
 *  d'esta conversa, i on talla la «jornada» és decisió del Mestre.
 *  La guarda de l'índex ve del mateix dia: «npm run olivera:arxiva» va respondre
 *  «Res a arxivar», la neteja es va fer amb un mv massiu i la taula va tornar a
 *  verd amb dos scripts creats per heretoc (scratch_clean.mjs i
 *  scratch_anchor.mjs) que reescrivien l'índex sense passar per cap porta. Des
 *  del 29-9, almenys 26 ordres de shell (11 scripts per heretoc, 7 sed -i,
 *  5 node -e i 3 scripts ad hoc de la carpeta scratch de l'IDE) han escrit
 *  l'índex; d'eixes vies, este hook només aturava els node -e (DIAGNOSI §3.3).
 *
 *  Gauntlet T19 · respatller T18 (pis que falla tancat, 261202). El lector lèxic de
 *  run_command (analitzaShell) respecta les cometes, i cada refinament obria forats nous
 *  de la mateixa família: comentaris amb escapes, \r o NBSP; «<<» aritmètic pres com a
 *  heretoc; expressions regulars d'awk preses com a divisió; programes awk no literals;
 *  «<<<» cap a un grup. Un lector cada vegada més fi no convergix. Per això preShell
 *  calcula, a més, un pis amb l'escaneig de redireccions de T18 (3ab9178e3:
 *  redirectionWords i redirectionTargets, que ignoren les cometes; ací
 *  paraulesRedireccioT18 i pisT18). Si eixe escaneig troba un destí protegit
 *  (governança, zona humana, l'índex o un .md del primer nivell de l'Escriptori, també
 *  per la ruta física) o una expansió no verificable amb taulell o govern a la vista, el
 *  veredicte final no és menys estricte que el de T18, amb allow < force_ask < deny: si
 *  el lector diu allow, guanya el force_ask del pis; si diu deny (IDEA-463), es manté.
 *  Les vies d'allow d'abans del pis (knownPureRead i l'argv literal de les CLI
 *  governades) són les mateixes que a T18.
 *  Única excepció, estreta i comprovable SENSE el lector (lecturaPuraSimple): una
 *  lectura pura simple, que complix totes estes condicions:
 *    (a) l'ordre crua no conté ; & | salt de línia \r ` <( >( \ # ni cap $ (T25), ni cap
 *        blanc que no siga l'espai U+0020 o el tabulador, ni cap caràcter de control o
 *        de format;
 *    (b) amb un tokenitzador mínim de cometes simples i dobles, sense escapes, cap < > ( )
 *        ni (T25) { } * ? [ ] queda fora de cometes, i cap cometa queda oberta;
 *    (c) el programa, dit pel nom nu, és grep, egrep, fgrep, rg, git grep|log|show|diff,
 *        cat, head, tail, wc, ls, find sense -exec, -execdir, -ok, -okdir, -delete,
 *        -fprint, -fprint0, -fprintf ni -fls, o jq; sense les opcions que llancen
 *        processos o escriuen fitxers (rg --pre…, --hostname-bin, --hyperlink-format;
 *        git -O…, --open-files-in-pager, --output);
 *    (d) per tant, mai awk, sed, perl, python, node, cap shell ni cap avaluador.
 *  Llavors val el veredicte del lector (p. ex. allow per a
 *  git grep -n "Feta al <poble>" -- .agents/). El que (a)–(c) afigen a l'encàrrec només
 *  estreny l'excepció: «${x@P}» de bash i «${(e)…}» de zsh executen una substitució
 *  construïda sense «$(», i el qualificador de glob «*(e:…:)» de zsh avalua codi.
 *  El lector d'awk ja no produïx mai deny: un destí calculat o un programa que passa
 *  cadenes a sh pregunten (force_ask), i el pis cobrix les rutes literals.
 *  Excepció declarada a l'invariant (revisió r3, E3): una escriptura inline detectada
 *  (python3 -c/node -e amb open(…,'w'), writeFileSync…) cap a una ruta protegida
 *  pregunta (force_ask), com mana M1 v2, encara que el T18 la denegava; mai arriba a allow.
 *
 *  No hi ha `Stop`: un `continue` mal comptat és un bucle, i tancar el torn no és
 *  feina d'un hook d'escriptura.
 *
 *  Seguretat de funcionament:
 *    · Qualsevol error en pre-tool torna `ask`: ni `allow` cec ni `deny` cec.
 *    · Interruptor d'apagada: si existix `.agents/runtime/antigravity-hook.off`,
 *      torna `allow` (o `{}`) sense comprovar ni traçar res. És del Mestre: una
 *      escriptura de MarIA a l'interruptor, a hooks.json o a este fitxer pregunta.
 *      Des del 261007, també les peces de l'alarma de fatiga (fatiga-hook.mjs,
 *      termometre_context.mjs, fatiga-hook.off i fatiga-hook.fase0).
 *    · Traça d'una línia per invocació a `.agents/runtime/antigravity-hook.log`
 *      (fora de git per `*.log`): és l'única acreditació que l'IDE executa el hook.
 *      Les injeccions hi deixen el principi del missatge com a motiu, i des del
 *      261007 cada run_command hi deixa l'ordre retallada a 160 caràcters.
 *    · La memòria de l'acte reflex de convocatòria és
 *      `.agents/runtime/antigravity-observacions.log` (fora de git per `*.log`):
 *      una línia per informe de la porta deixat passar, amb la conversa.
 *    · El briefing es recorda a `.agents/runtime/antigravity-briefing.log` (també
 *      fora de git per `*.log`): una línia per conversa i jornada. Si no es pot
 *      escriure, no hi ha briefing: un avís que no es pot recordar es repetiria a
 *      cada crida.
 *    · stdin només es llig si no és un terminal: executat a mà no es penja (la
 *      lliçó de la porta Olivera antiga, que esperava un EOF que no arribava).
 *
 *  Nucli pur: `preTool` i `preInvocation` reben les portes (i les memòries del
 *  briefing i de la convocatòria) per paràmetre. Els imports reals (`./porta-olivera.mjs`,
 *  `./porta-reflex.mjs`, `./porta-plantilla-viva.mjs`) es fan amb `import()` dins
 *  de `main()`, i només quan la decisió els necessita: un `view_file` no paga cap
 *  càrrega, i el nucli es prova amb portes falses.
 *
 *  Ús (des de l'arrel; l'IDE ho fa amb `cd ..` des de `.agents/`):
 *    node tooling/gates/antigravity-hook.mjs pre-tool        < payload.json
 *    node tooling/gates/antigravity-hook.mjs pre-invocation  < payload.json
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { knownPureRead, SECURITY_PATHS, mutationPath } from './mutation-policy.mjs';
import { documentArgv } from '../documental/command-policy.mjs';
import { CAMINS } from '../lib/arrel.mjs';
import { camiDeArgs, CLAUS_CONTINGUT_ESCRIPTURA, EINES_ESCRIPTURA_ANTIGRAVITY } from '../lib/tool-dialect.mjs';

export const DESK = CAMINS.escriptori;
export const INTERRUPTOR = '.agents/runtime/antigravity-hook.off';
export const TRACA = '.agents/runtime/antigravity-hook.log';
export const MODES = Object.freeze(['pre-tool', 'pre-invocation']);
/* Briefing de taula. Sense exportacions noves a propòsit: el laboratori 260930b
   compara l'API instal·lada amb la seua còpia, i qualsevol nom nou el fa caure
   (tests/governanca-260930b-portes.test.mjs). Es prova per preInvocation i pel
   procés real. */
const BRIEFINGS = '.agents/runtime/antigravity-briefing.log';
const MARCA_BRIEFING = '[Briefing de taula';
const MAX_NOMS_BRIEFING = 6;
/* Forma de nom que la porta del paquet 261006_0055 deixa eixir per --nom
   (NOM_ARTEFACTE, porta-olivera.mjs:98 del seu nous/): part termodinàmica en
   minúscules i alguna extensió. Els BUNDLE, PROMPT i ABSENTS de crear_bundle no
   hi caben (LLEGIU del 0055, §6; el remei és ANC-06): el briefing no els dona
   l'ordre --nom, que fallaria sempre. La categoria no es mira ací: si no ix per
   nom, la porta ho diu i el briefing ja mana preguntar. */
const NOM_PER_NOM = /^\d{6}_\d{4}_[a-z0-9]+(?:_[a-z0-9]+)*(?:\.[A-Za-z0-9]+)+$/;

/* Noms d'eina d'escriptura d'Antigravity. La documentació només acredita
   `run_command`, `view_file` i `browser_*`; estos tres noms, i les claus
   TargetFile, CodeContent i ReplacementChunks, són els del dialecte que ja parla
   porta-reflex.mjs. Per això també compta com a escriptura qualsevol eina que
   porte un argument de contingut, es diga com es diga: un nom nou no escapa. */
const ESCRIPTURA = new Set(EINES_ESCRIPTURA_ANTIGRAVITY);
const ARGS_CONTINGUT = CLAUS_CONTINGUT_ESCRIPTURA;

/* Peces que governen este mateix hook. Tocar-les és decisió del Mestre.
   Ordre del Mestre (261007): també les de l'alarma de fatiga (hook «sdp-fatiga»),
   el seu termòmetre i els seus dos interruptors. Abans, un `touch` de
   `fatiga-hook.off` o `.fase0` per run_command apagava o silenciava l'alarma
   sense preguntar (LLEGIU_PRIMER del laboratori 261002_1510, §5). */
const INTERRUPTORS_FATIGA = Object.freeze(['.agents/runtime/fatiga-hook.off', '.agents/runtime/fatiga-hook.fase0']);
const AUTOPROTEGITS = new Set(['.agents/hooks.json', 'tooling/gates/antigravity-hook.mjs', INTERRUPTOR,
  'tooling/gates/fatiga-hook.mjs', 'tooling/brain/termometre_context.mjs', ...INTERRUPTORS_FATIGA]);
const NOMENA_INTERRUPTOR = /antigravity-hook\.off|fatiga-hook\.(?:off|fase0)/;
/* Gauntlet T25 (segona i tercera ronda) · APFS no distingix majúscules: «Antigravity-Hook.OFF» també nomena
   l'interruptor. Guanya el més estricte: esta forma no avança cap retorn (un deny continua sent deny) i només
   convertix en force_ask el que hauria sigut allow (vegeu preShell). */
const NOMENA_INTERRUPTOR_QUALSEVOL_CAIXA = new RegExp(NOMENA_INTERRUPTOR.source, 'i');

const ALLOW = Object.freeze({ decision: 'allow' });
const ask = (reason) => ({ decision: 'ask', reason });
const forceAsk = (reason) => ({ decision: 'force_ask', reason });
const MAX_ERRORS = 12;

const VIA_OLIVERA = 'node tooling/gates/porta-olivera.mjs';
const MOTIU_MV = `Trasllat a mà dins de l'Escriptori: deixa àncores fantasma a l'índex i no avisa cap rebut. Via canònica (AGENTS §0.1): ${VIA_OLIVERA} --arxiva [--nom aammdd_hhmm_categoria_titol.md] [--sec].`;
const MOTIU_ARXIU = "Esborrat o trasllat dins de 90_arxiu_historic: el que ja no val es trasllada i mai s'esborra (AGENTS §5). Necessita l'ordre del Mestre.";

/* Acte reflex de convocatòria. Ordre del Mestre (261007): «no sóc capaç de netejar
   l'escriptori de forma autònoma com a acte reflex». La porta és verda per
   construcció (`document.mjs create` declara viu cada document que naix) i el
   briefing ix una vegada per conversa i jornada: res no saltava en el moment de
   convocar. Ara, quan MarIA demana la plantilla d'un prompt (`document.mjs context`,
   `create` o `import` amb la ruta prompt.local o prompt.consell), la taula s'ha d'haver observat en esta
   conversa en els últims 30 minuts; si no, `deny` amb el motiu, que sí que arriba al
   model. La memòria és una línia per informe vist (fora de git per `*.log`). El
   nucli continua pur: sense `observada`, no hi ha cap deny. */
const OBSERVACIONS = '.agents/runtime/antigravity-observacions.log';
const FINESTRA_OBSERVACIO_MS = 30 * 60 * 1000;
const PORTA_OLIVERA = 'tooling/gates/porta-olivera.mjs';
/* Revisió adversarial R1 (261007): la convocatòria es llig per l'argv de cada tram,
   no per un prefix de text. La CLI admet les banderes abans del subcomandament
   (cli.mjs), `create` i `import` entreguen el context pel seu compte i
   `npm run document` és la mateixa CLI. Un `echo` o un `git commit -m` que només la
   citen no convoquen. Una ruta o un subcomandament amb expansió compten com a
   convocatòria: el deny es recupera amb l'informe. */
const RUTA_CONVOCA = /^prompt\.(?:local|consell)$/;
const SUBORDRES_CONVOCA = new Set(['context', 'create', 'import']);
const ASSIGNACIO = /^[A-Za-z_][A-Za-z0-9_]*=/;
const SHELLS = new Set(['sh', 'bash', 'zsh']);
const MOTIU_CONVOCATORIA = `Acte reflex de convocatòria (AGENTS §0 i §0.1; core-higiene-escriptori, pas 0): en esta conversa no s'ha observat la taula en els últims ${FINESTRA_OBSERVACIO_MS / 60000} minuts. Abans de demanar la plantilla d'un prompt: (1) observa amb ${VIA_OLIVERA} --informe, sense res més a l'ordre; (2) decidix cada «🌿 Declarat viu»: si encara el necessita algú, es queda i dius qui i per a què; si no, ${VIA_OLIVERA} --arxiva --sec --nom NOM i, si la simulació quadra, sense --sec; (3) informa el Mestre en una línia; (4) torna a demanar el context. Si després de l'informe este avís torna a eixir, pregunta al Mestre: ni mv, ni rm, ni scripts sobre l'índex.`;

/* Guarda de l'índex. L'índex de l'Escriptori el reescriuen les ordres de la porta
   Olivera (la CLI ja admesa més amunt) o l'eina d'edició. Una ordre que el nomena
   i hi pot escriure per una via opaca, o un script ad hoc que el nomena i escriu
   fitxers, no passa per cap porta: és la via per on el 5-10 la taula va tornar a
   verd (scratch_clean.mjs i scratch_anchor.mjs, laboratori t6_higiene). Els
   scripts versionats (tooling/, scripts/, tests/, src/) tenen el seu circuit. */
const INDEX_ESCRIPTORI = /00_index_escriptori/i;
const ESCRIPTURA_OPACA = /<<|(?:^|[\s;&|(])(?:sed|perl)(?:[ \t][^;&|\n]*)?[ \t]-[a-zA-Z]*i(?=[ \t]|$)|(?:^|[\s;&|(])tee(?=[ \t]|$)|\b(?:write|append)File(?:Sync)?\b|>[ \t]*[^\s;&|<>]+\.(?:m?js|cjs|ts|py|sh|rb|pl)(?=$|[\s;&|)])/;
const API_ESCRIPTURA = /\b(?:write|append)File(?:Sync)?\b|\brename(?:Sync)?\(|\.write\(|\bopen\([^)\n]*['"][wa]/;
const INTERPRET = /(?:^|[\s;&|(])(?:\/(?:[^/\s]+\/)*)?(?:node|python[0-9.]*|ruby|perl|bash|sh|zsh)((?:[ \t]+[^\s;&|<>]+)+)/g;
const VERSIONAT = /^(?:tooling|scripts|tests|src|node_modules)\//;
/* Una paraula de shell amb les cometes i els escapes sencers: el camí absolut de
   l'arrel («…/Som de Poble/…») entre cometes, o amb «\ », és una sola paraula. */
const PARAULA_SHELL = /(?:'[^']*'|"(?:\\.|[^"\\])*"|\\.|[^\s'"\\])+/g;
const MAX_SCRIPT = 512 * 1024;
const MOTIU_INDEX = `Escriptura de l'índex de l'Escriptori per shell o per un script ad hoc: no passa per cap porta i pot fabricar un verd. L'índex el reescriuen les ordres de la porta Olivera (${VIA_OLIVERA}) o l'eina d'edició. Si la porta no et deixa fer el gest, pregunta al Mestre.`;

export function retalla(text, max = 300) {
  const t = String(text ?? '');
  return t.length > max ? `${t.slice(0, max - 1)}…` : t;
}

/**
 * Ruta relativa a l'arrel amb `/`, o null si ix del repositori. És lèxica: un
 * symlink que escapa el jutja porta-reflex (protectedPath) quan cal reconstruir.
 */
export function relatiu(root, cami, base = root) {
  if (typeof cami !== 'string' || !cami) return null;
  const r = path.relative(root, path.resolve(base, cami));
  if (!r || r === '..' || r.startsWith(`..${path.sep}`) || path.isAbsolute(r)) return null;
  return r.split(path.sep).join('/');
}

const alPrimerNivell = (rel) => path.posix.dirname(rel) === DESK;
const esMd = (rel) => /\.md$/i.test(rel);
const zonaHumana = (rel) => rel.toLowerCase().startsWith(`${DESK}/01_produccio/`);
const governat = rel => SECURITY_PATHS.some(dir=>rel.toLowerCase()===dir || rel.toLowerCase().startsWith(`${dir}/`))
  || /^(?:agents|claude)\.md$|^package(?:-lock)?\.json$/i.test(rel);
const argsDe = (crida) => (crida?.args && typeof crida.args === 'object' && !Array.isArray(crida.args) ? crida.args : {});

export function esEscriptura(nom, args = {}) {
  return ESCRIPTURA.has(nom) || ARGS_CONTINGUT.some((k) => Object.hasOwn(args, k));
}

/**
 * Antigravity edita per trossos amb StartLine/EndLine, i porta-reflex rebutja
 * les edicions per línies perquè no en coneix la semàntica exacta. Un tros sense
 * AllowMultiple dona el mateix resultat sense les línies SI el text buscat només
 * apareix una vegada al document, i eixa unicitat ja l'exigix porta-reflex: si
 * apareix dues voltes, falla i el hook pregunta. Amb AllowMultiple les línies
 * limiten l'abast i no es poden llevar: es deixen, i porta-reflex les rebutja.
 */
export function sensePosicions(args) {
  const lleva = (c) => (c && typeof c === 'object' && c.AllowMultiple !== true
    ? Object.fromEntries(Object.entries(c).filter(([k]) => k !== 'StartLine' && k !== 'EndLine'))
    : c);
  const out = { ...lleva(args) };
  if (Array.isArray(args.ReplacementChunks)) out.ReplacementChunks = args.ReplacementChunks.map(lleva);
  return out;
}

/** Nom literal de shell: resol cometes/escapes, mai executa expansions. */
function shellLiteral(raw) {
  let value='',quote=null;
  for(let i=0;i<raw.length;i++) {
    const character=raw[i];
    if(quote==="'") { if(character===quote)quote=null;else value+=character;continue; }
    if(character==='"' || (!quote && character==="'")) { quote=quote?null:character;continue; }
    if(character==='\\') {
      const next=raw[++i];if(next===undefined)return null;
      if(next==='\n')continue; // Gauntlet T22 E3: «\⏎» és continuació de línia; la shell l'esborra.
      if(quote==='"' && !/[$`"\\]/.test(next))value+='\\';
      value+=next;continue;
    }
    if(character==='$'||character==='`')return null;
    value+=character;
  }
  return quote?null:value;
}
/** Llig una paraula de shell començant a `start`, respectant cometes, $'..' i escapes.
 * `oberta`: la paraula s'acaba amb una cometa sense tancar (Gauntlet T22 M1G-01).
 * Gauntlet T22 E3: un «\⏎» abans de la paraula és continuació de línia, no una paraula «\n»;
 * dins de la paraula ja es consumix com a escape i shellLiteral l'esborra. */
function lligParaulaShell(command, start) {
  let i = start;
  while (i < command.length && (command[i] === ' ' || command[i] === '\t' || (command[i] === '\\' && command[i + 1] === '\n'))) i += command[i] === '\\' ? 2 : 1;
  if (i >= command.length || /[;&|<>\n]/.test(command[i])) return { word: '', next: i, oberta: false };
  const inici = i;
  let quote = null;
  while (i < command.length) {
    const c = command[i];
    if (quote === "'") {
      if (c === "'") quote = null;
      i++;
      continue;
    }
    if (quote === '"' || quote === "$'") {
      if (c === '\\' && i + 1 < command.length) { i += 2; continue; }
      if (c === quote.at(-1)) quote = null;
      i++;
      continue;
    }
    if (c === '\\' && i + 1 < command.length) { i += 2; continue; }
    if (c === '$' && command[i + 1] === "'") { quote = "$'"; i += 2; continue; }
    if (c === "'" || c === '"') { quote = c; i++; continue; }
    if (/[\s;&|<>]/.test(c)) break;
    i++;
  }
  return { word: command.slice(inici, i), next: i, oberta: quote !== null };
}

/** Recognise the executable position only: tee, an absolute tee path, and
 * standard literal command/env modifiers. Opaque wrappers and split strings
 * are not interpreted; an argument named tee to grep is never an executable. */
function literalTeeInvocation(command, start) {
  let cursor = start;
  const read = () => { const word = lligParaulaShell(command, cursor); cursor = word.next; return word; };
  let token = read();
  while (token.word) {
    const literal = shellLiteral(token.word);
    if (literal === null) return null;
    const name = path.posix.basename(literal);
    const knownName = literal === name || path.posix.isAbsolute(literal);
    if (knownName && name === 'tee') return { next: token.next };
    if (knownName && name === 'command') {
      token = read();
      while (token.word) {
        const option = shellLiteral(token.word);
        if (option === '--') { token = read(); break; }
        if (option === '-p') { token = read(); continue; }
        // -v/-V only report command information; unknown options are opaque.
        if (option === null || option.startsWith('-')) return null;
        break;
      }
      continue;
    }
    if (knownName && name === 'env') {
      token = read();
      let options = true;
      while (token.word) {
        const option = shellLiteral(token.word);
        if (options && option === '--') { options = false; token = read(); continue; }
        if (options && ['-','-i','--ignore-environment'].includes(option)) { token = read(); continue; }
        if (options && (option === '-u' || option === '--unset')) {
          const variable = read();
          if (!variable.word || shellLiteral(variable.word) === null) return null;
          token = read(); continue;
        }
        if (options && option !== null && (/^-u.+/.test(option) || /^--unset=.+/.test(option))) { token = read(); continue; }
        if (ASSIGNACIO.test(option ?? token.word)) { options = false; token = read(); continue; }
        if (option === null || options && option.startsWith('-')) return null;
        break;
      }
      continue;
    }
    return null;
  }
  return null;
}

/** Gauntlet T22 M1G-04: «$((» només és aritmètic si el tanca un «))» seguit; si no, bash, zsh i
 * sh el tornen a llegir com a «$( (ordre)… )». Torna l'índex de després del «))», o -1 quan pot
 * ser una substitució (també amb cometes, escapes, salts de línia o «$(» a dins: falla tancat). */
function aritmetica(command, i) {
  if (command[i + 1] !== '(' || command[i + 2] !== '(') return -1;
  let depth = 2;
  for (let j = i + 3; j < command.length; j++) {
    const c = command[j];
    if (c === '(') depth++;
    else if (c === ')') { if (--depth === 1) return command[j + 1] === ')' ? j + 2 : -1; }
    else if (/['"`\\\n]/.test(c) || (c === '$' && command[j + 1] === '(')) return -1;
  }
  return -1;
}

/** Gauntlet T22 N1: el «#» de la posició `i` (mai escapat: el «\» ja l'ha consumit el lector) és a
 * l'inici real d'una paraula? Només darrere d'un espai, d'un tabulador o d'un salt de línia sense
 * escapar, o de ; & | ( ). Un «\⏎» és transparent (la shell l'esborra i uneix «a\⏎#» en «a#»); \r,
 * la NBSP i la resta de blancs Unicode no separen paraules. */
function iniciDeParaula(command, i) {
  let k = i;
  for (;;) {
    if (k === 0) return true;
    let barres = 0;
    while (k - 2 - barres >= 0 && command[k - 2 - barres] === '\\') barres++;
    const escapat = barres % 2 === 1;
    if (command[k - 1] === '\n' && escapat) { k -= 2; continue; }
    return !escapat && /[ \t\n;&|()]/.test(command[k - 1]);
  }
}

/** Gauntlet T22 N2: delimitador d'un heretoc com el llig la shell (sense expansions; cometes, «\»,
 * $'..' i $"…"). Torna null si no el sap descodificar (un escape $'..' que no és dels simples). */
const ESCAPES_ANSI = { a: '\x07', b: '\b', e: '\x1b', E: '\x1b', f: '\f', n: '\n', r: '\r', t: '\t', v: '\v', '\\': '\\', "'": "'", '"': '"', '?': '?' };
function delimitadorHeretoc(word) {
  let out = '';
  for (let i = 0; i < word.length; i++) {
    const c = word[i];
    if (c === '$' && word[i + 1] === "'") {
      for (i += 2; i < word.length && word[i] !== "'"; i++) {
        if (word[i] !== '\\') { out += word[i]; continue; }
        const e = ESCAPES_ANSI[word[++i]];
        if (e === undefined) return null;
        out += e;
      }
      if (i >= word.length) return null;
    } else if (c === "'") {
      const fi = word.indexOf("'", i + 1);
      if (fi < 0) return null;
      out += word.slice(i + 1, fi); i = fi;
    } else if (c === '"' || (c === '$' && word[i + 1] === '"')) {
      if (c === '$') i++;
      for (i++; i < word.length && word[i] !== '"'; i++) {
        if (word[i] === '\\' && word[i + 1] === '\n') { i++; continue; } // «\⏎»: continuació de línia
        if (word[i] === '\\' && /[$`"\\]/.test(word[i + 1] ?? '')) i++;
        out += word[i];
      }
      if (i >= word.length) return null;
    } else if (c === '\\') {
      if (i + 1 >= word.length) return null;
      if (word[++i] !== '\n') out += word[i];
    } else out += c;
  }
  return out;
}

/** Una paraula ja delimitada (o un text sense cometes) amaga `$(…)` o `` `…` `` executables
 * fora de cometes simples i de $'..'? Mai avalua el cos. */
function substitucioEnParaula(text) {
  let quote = null;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quote === "'") { if (c === "'") quote = null; continue; }
    if (quote === "$'") { if (c === '\\') i++; else if (c === "'") quote = null; continue; }
    if (c === '\\') { i++; continue; }
    if (c === '"') { quote = quote === '"' ? null : '"'; continue; }
    if (!quote && c === '$' && text[i + 1] === "'") { quote = "$'"; i++; continue; }
    if (!quote && c === "'") { quote = "'"; continue; }
    if (c === '`') return true;
    if (c === '$' && text[i + 1] === '(') {
      const fi = aritmetica(text, i);
      if (fi < 0) return true;
      i = fi - 1;
    }
  }
  return false;
}

/** «)» que tanca el «(» d'una substitució de procés (respecta cometes i escapes), o -1. */
function fiParentesi(command, start) {
  let depth = 1, quote = null;
  for (let i = start; i < command.length; i++) {
    const c = command[i];
    if (quote === "'") { if (c === "'") quote = null; continue; }
    if (quote) { if (c === '\\') i++; else if (c === quote.at(-1)) quote = null; continue; }
    if (c === '\\') { i++; continue; }
    if (c === '$' && command[i + 1] === "'") { quote = "$'"; i++; continue; }
    if (c === "'" || c === '"') { quote = c; continue; }
    if (c === '(') depth++;
    else if (c === ')' && --depth === 0) return i;
  }
  return -1;
}

/** Gauntlet T22 M1G-01/M1G-02: l'escaneig de la base 3ab9178e3, sense estat de cometes. Només
 * s'aplica al text d'un comentari (ja sense cometes) i a l'ordre crua quan passa una cadena a un
 * avaluador de shell i toca taulell o govern (qui el crida lleva les cometes de cada destí).
 * Gauntlet T22 E1: la paraula destí no s'endú «(){}» finals («eval '(printf x > AGENTS.md)'» o
 * «awk 'BEGIN{print … > "AGENTS.md"}'» deixaven «AGENTS.md)» i «AGENTS.md}», que no són protegits).
 * Gauntlet T22 E3: «\⏎» és continuació de línia, també dins de la cadena que reavalua la shell.
 * Gauntlet T22 (2a passada): l'ordre crua es llig dues vegades, amb les cometes com a paraula (un
 * camí entre cometes amb espais és un sol destí) i sense cap cometa (la cometa que tanca una cadena
 * i la que obri la següent, com a «print "… > AGENTS.md" | "sh"», no han d'enganxar «AGENTS.md | sh»). */
function redireccionsSenseCometes(brut) {
  const targets = [];
  const text = brut.replace(/\\\n/g, '');
  for (const pla of new Set([text, text.replace(/['"]/g, '')])) {
    for (const match of pla.matchAll(/(?:>>?|\|\s*tee(?:\s+-a)?(?:\s+--)?)\s*((?:'[^']*'|"(?:\\.|[^"\\])*"|\\.|[^\s;&|<>(){}])+)/g)) targets.push(match[1]);
    for (const tee of pla.matchAll(/\|\s*tee(?:\s+-a)?(?:\s+--)?\s+([^;&|\n]+)/g)) {
      for (const word of tee[1].matchAll(/(?:'[^']*'|"(?:\\.|[^"\\])*"|\\.|[^\s;&|<>(){}])+/g)) {
        const literal = shellLiteral(word[0]); if (!literal || !literal.startsWith('-')) targets.push(word[0]);
      }
    }
  }
  return targets;
}

/** Gauntlet T19 · respatller T18: redirectionWords de 3ab9178e3, tal qual. Ignora l'estat de les
 * cometes: un `>` entre cometes també compta, i la paraula destí s'endú cometes i parèntesis (una
 * cometa sense parella dona un literal null, és a dir, una expansió no verificable). */
function paraulesRedireccioT18(command) {
  const targets=[];
  for(const match of command.matchAll(/(?:>>?|\|\s*tee(?:\s+-a)?(?:\s+--)?)\s*((?:'[^']*'|"(?:\\.|[^"\\])*"|\\.|[^\s;&|<>])+)/g)) {
    targets.push(match[1]);
  }
  // tee pot escriure diversos destins: cada nom literal passa per la mateixa porta.
  for(const tee of command.matchAll(/\|\s*tee(?:\s+-a)?(?:\s+--)?\s+([^;&|\n]+)/g)) {
    for(const word of tee[1].matchAll(/(?:'[^']*'|"(?:\\.|[^"\\])*"|\\.|[^\s;&|<>])+/g)) {
      const literal=shellLiteral(word[0]);if(!literal || !literal.startsWith('-'))targets.push(word[0]);
    }
  }
  return [...new Set(targets)];
}

/** Gauntlet T19 · respatller T18: el veredicte de l'escaneig de T18 (force_ask) o null. Les mateixes
 * tres portes que preShell de 3ab9178e3: expansió no verificable amb taulell o govern a la vista,
 * destí protegit (lèxic o físic) i .md del primer nivell de l'Escriptori. `fisica(target)` és
 * mutationPath memoritzat per preShell ({ cami } o { error }): el lector i el pis no paguen dues
 * vegades les crides al sistema de fitxers d'un mateix destí. */
function pisT18(ordre, root, cwd, toca, fisica) {
  const paraules = paraulesRedireccioT18(ordre);
  if (toca && paraules.some((raw) => shellLiteral(raw) === null)) {
    return forceAsk('Respatller T18: redirecció amb expansió no verificable i ruta protegida; cap destí ni autoritat acreditats.');
  }
  for (const target of new Set(paraules.map(shellLiteral).filter(Boolean))) {
    const rel = relatiu(root, target, cwd);
    if (!rel) continue; // /dev/null i artefactes fora del repo ja preaprovats.
    if (governat(rel) || zonaHumana(rel) || (alPrimerNivell(rel) && esMd(rel))) {
      return forceAsk(`Respatller T18: redirecció a ${rel}, ruta protegida; usa la via amb autoritat explícita.`);
    }
    const { cami: physical, error } = fisica(target);
    if (error) return forceAsk(`Respatller T18: destí de redirecció protegit: ${retalla(error.message)}`);
    if (governat(physical) || zonaHumana(physical) || (alPrimerNivell(physical) && esMd(physical))) {
      return forceAsk(`Respatller T18: redirecció a ${physical}, ruta física protegida; usa la via amb autoritat explícita.`);
    }
  }
  return null;
}

/* Gauntlet T19 · respatller T18: l'excepció estreta del pis (vegeu la capçalera, (a)–(d)). */
const LECTORS_PURS = new Set(['grep', 'egrep', 'fgrep', 'rg', 'cat', 'head', 'tail', 'wc', 'ls', 'find', 'jq']);
const GIT_LECTURA = new Set(['grep', 'log', 'show', 'diff']);
// Gauntlet T25 (segona ronda) · -rm és l'àlies de -delete de bfs (el find de l'entorn de Claude Code).
const FIND_ACCIO = /^-(?:exec|execdir|ok|okdir|delete|rm|fprint|fprint0|fprintf|fls)$/;
// rg i git: opcions que llancen un procés (preprocessador, paginador) o escriuen un fitxer.
// Revisió r3, E1: git accepta qualsevol abreviatura única d'una opció llarga (--op=, --open=, --ou=) i
// el grup curt pot portar dígits (-3O, -n3O): cap prefix de --open-files-in-pager ni de --output, i cap
// grup curt amb O, és lectura pura.
const OPCIO_NO_PURA = /^(?:--(?:pre|pre-glob|hostname-bin|hyperlink-format)(?:=|$)|--o[pu][^=]*(?:=|$)|-[^-]*O)/;

/** Lectura pura simple, comprovada sense el lector nou: (a) caràcters, (b) cometes mínimes, (c)/(d)
 * programa d'una llista tancada. Torna true només si es complixen totes les condicions. */
function lecturaPuraSimple(ordre) {
  /* T25 (Gauntlet, segon escèptic) · Cap «$» (ni $9, $@, $NAME, $"…") i, fora de cometes, cap { } * ? [ ]: la
     shell expandix estes formes DESPRÉS d'esta comprovació literal, i «find .agents -delete$9», «git log
     --$9output=…», «rg {--pre,sh}» o «find … {-exec,sh} -c …» passaven per lectures pures. Falla tancat: una
     lectura amb glob o variable continua pel lector i el pis, que la deixen en allow si no hi ha res més. */
  if (/[;&|\n\r\\#`$]|[<>]\(/.test(ordre) || /[^\S \t]/u.test(ordre)
    || /[\0-\x08\x0a-\x1f\x7f-\x9f\p{Cf}]/u.test(ordre)) return false;
  const paraules = [];
  let paraula = null, cometa = null;
  for (const c of ordre) {
    if (cometa) { if (c === cometa) cometa = null; else paraula += c; continue; }
    if (c === "'" || c === '"') { cometa = c; paraula ??= ''; continue; }
    if (c === ' ' || c === '\t') { if (paraula !== null) paraules.push(paraula); paraula = null; continue; }
    if (/[<>(){}*?[\]]/.test(c)) return false;
    paraula = (paraula ?? '') + c;
  }
  if (cometa) return false;
  if (paraula !== null) paraules.push(paraula);
  const [programa, ...args] = paraules;
  const opcions = programa === 'git' ? args.slice(1) : args;
  if (programa === 'git' ? !GIT_LECTURA.has(args[0]) : !LECTORS_PURS.has(programa)) return false;
  if (programa === 'find' && opcions.some((a) => FIND_ACCIO.test(a))) return false;
  if (EXECUTA_PER_OPCIO.has(programa) && programa !== 'rg' && opcions.some((a) => EXECUTA_PER_OPCIO.get(programa).test(a))) return false;
  return !((programa === 'rg' || programa === 'git') && opcions.some((a) => OPCIO_NO_PURA.test(a)));
}

const PROFUNDITAT_SHELL = 6;
const SHELLS_CADENA = new Set(['sh', 'bash', 'zsh', 'dash', 'ksh', 'mksh', 'fish', 'csh', 'tcsh']);
const AVALUADORS_CADENA = new Set(['eval', 'trap', 'osascript']);
const AWK = new Set(['awk', 'gawk', 'nawk', 'mawk']);
// Gauntlet T22 E4: qui llig el programa d'un «<<<» (una shell o un intèrpret en posició d'ordre).
const LECTORS_PROGRAMA = /^(?:node|python[0-9.]*|perl|ruby|php)$/;
const EMBOLCALLS_ORDRE = new Set(['env', 'command', 'builtin', 'exec', 'sudo', 'doas', 'nice', 'nohup', 'time', 'timeout', 'xargs', 'stdbuf']);
const PARAULES_CLAU_SHELL = new Set(['if', 'then', 'else', 'elif', 'do', 'while', 'until', '!', '{']);
const FLAG_CADENA = /^(?:-[a-zA-Z]*c[a-zA-Z]*|--command(?:=[\s\S]*)?)$/;
const ALIAS_GIT_SHELL = /^alias\.[^=]*=[ \t]*!/i;

/** Gauntlet T22 M1G-02: el tram passa una cadena a un avaluador de shell? eval, trap,
 * osascript, una shell amb un flag que porta c (-c, -lc, -xc, -fc, --command), una canonada cap
 * a una shell o un àlies de git amb «!». Lèxic i conservador: mai executa ni interpreta res.
 * `op` és l'operador que el precedix, o «<<<» si el tram porta una cadena per l'entrada (E4:
 * només compta si qui la llig és una shell o un intèrpret; «grep … <<< x» no avalua res).
 * Torna true, false o { awk: paraules crues } (el programa d'awk es llig amb awkPrograma i awkRedireccions). */
function tramAvalua(op, text) {
  const crues = text.replace(/\\\n/g, '').match(PARAULA_SHELL) ?? [];
  const words = crues.map((w) => shellLiteral(w) ?? w.replace(/['"\\]/g, ''));
  let ultimFlag = -1;
  for (let k = 0; k < words.length; k++) if (FLAG_CADENA.test(words[k])) ultimFlag = k;
  let ordre = true, embolcall = false;
  for (let k = 0; k < words.length; k++) {
    const w = words[k], name = path.posix.basename(w);
    if (ALIAS_GIT_SHELL.test(w)) return true;
    if (SHELLS_CADENA.has(name) && (k < ultimFlag || (ordre && (op === '|' || op === '<<<')))) return true;
    if (/^\d*[<>]/.test(w)) { if (/^\d*[<>]+[&|!]?$/.test(w)) k++; continue; }
    if (/^-(?:exec|execdir|ok|okdir)$/.test(w)) { ordre = embolcall = true; continue; }
    if (!ordre) continue;
    if (AVALUADORS_CADENA.has(name) || (op === '<<<' && LECTORS_PROGRAMA.test(name))) return true;
    if (AWK.has(name)) return { awk: crues.slice(k + 1) }; // paraules crues: cal saber si el programa és literal
    if (ASSIGNACIO.test(w) || PARAULES_CLAU_SHELL.has(w)) continue;
    if (EMBOLCALLS_ORDRE.has(name)) { embolcall = true; continue; }
    ordre = embolcall;
  }
  return false;
}

/** Final d'una cadena awk que comença a `i` (respecta «\"»), o la longitud si no es tanca. */
function fiCadenaAwk(text, i) {
  for (let j = i + 1; j < text.length; j++) {
    if (text[j] === '\\') j++;
    else if (text[j] === '"') return j;
  }
  return text.length;
}

/* Opcions d'awk (POSIX i gawk) amb valor. -e i --source porten el text del programa; -f, -E, --file
   i --exec el porten d'un fitxer (no es veu). -o, -p i -d de gawk escriuen un fitxer si porten el
   nom enganxat. Gauntlet T22 N5: el valor de -F o -v (p. ex. -F'|') mai es llig com a programa. */
const AWK_CURTA_VALOR = 'FvfeilEW';
const AWK_LLARGA_VALOR = new Set(['field-separator', 'assign', 'file', 'source', 'include', 'load', 'exec']);
const AWK_LLARGA_ESCRIU = new Set(['pretty-print', 'profile', 'dump-variables']);
// Gauntlet T22 N3a: darrere d'estes paraules clau, una «/» obri una expressió regular, no una divisió.
const AWK_CLAU_REGEX = new Set(['print', 'printf', 'return', 'getline', 'in', 'case', 'do', 'else']);

/** Programes d'una invocació d'awk (paraules crues de darrere del nom; les opcions curtes es poden
 * agrupar, com fa getopt). Torna:
 *  · programes: el text literal de cada programa, o null si no és literal («awk "$P"»);
 *  · escrits: fitxers que escriuen les opcions -o, -p i -d de gawk amb el nom enganxat. */
function awkPrograma(paraules) {
  const programes = [], escrits = [];
  let delFitxer = false, k = 0;
  const valor = () => (k < paraules.length ? shellLiteral(paraules[k++]) : null);
  const opcio = (nom, v) => {
    if (nom === 'e' || nom === 'source') programes.push(v);
    if (['f', 'E', 'file', 'exec'].includes(nom)) delFitxer = true;
  };
  while (k < paraules.length) {
    const w = shellLiteral(paraules[k]);
    if (w === null || w === '-' || !w.startsWith('-')) break;
    k++;
    if (w === '--') break;
    const llarga = /^--([^=]+)(?:=([\s\S]*))?$/.exec(w);
    if (llarga) {
      const [, nom, v] = llarga;
      if (AWK_LLARGA_ESCRIU.has(nom) && v) escrits.push(v);
      else if (AWK_LLARGA_VALOR.has(nom)) opcio(nom, v ?? valor());
      continue;
    }
    for (let p = 1; p < w.length; p++) {
      const resta = w.slice(p + 1);
      if ('opd'.includes(w[p])) { if (resta) escrits.push(resta); break; }
      if ('LD'.includes(w[p])) break; // -L i -D de gawk: valor opcional enganxat
      if (AWK_CURTA_VALOR.includes(w[p])) { opcio(w[p], resta || valor()); break; }
    }
  }
  if (!programes.length && !delFitxer && k < paraules.length) programes.push(shellLiteral(paraules[k]));
  return { programes, escrits };
}

/** Gauntlet T22 (2a passada, fals positiu d'awk): dins d'un programa awk, un `>` o `>>` només és
 * una redirecció si seguix un print/printf del mateix enunciat, al mateix nivell de parèntesis, o
 * si apunta a una cadena literal; «$2 > $3» és una comparació. Torna:
 *  · targets: cada cadena literal destí (rutes literals, el costat de la força);
 *  · calculat: el destí d'un print és una expressió («> $2», «> FILENAME ".bak"», «> x»);
 *  · shell: system(), «print | ordre», «ordre | getline» o una «@» de gawk passen cadenes a sh o
 *    carreguen codi; qui el crida fa llavors l'escaneig sense cometes de tota l'ordre.
 * Gauntlet T19 · respatller T18: res d'això no és mai un deny (preShell en fa force_ask) i el pis de
 * T18 cobrix les rutes literals que este lector, lèxic i de millor esforç, no veja.
 * Els comentaris «#» d'awk se salten: una cometa d'un comentari no amaga el print de la línia següent. */
function awkRedireccions(text) {
  const targets = [];
  let shell = false, calculat = false, print = -1, depth = 0, previ = '';
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (/\s/.test(c) && c !== '\n') continue;
    if (c === '"') { i = fiCadenaAwk(text, i); previ = '"'; continue; }
    if (c === '#') { const fi = text.indexOf('\n', i); i = fi < 0 ? text.length : fi - 1; continue; } // comentari awk
    if (c === '@') { shell = true; previ = c; continue; } // gawk: @include, @load i crides indirectes («@f()»)
    // Una expressió regular /…/ només pot començar on no hi ha operand a l'esquerra (o darrere de print…).
    if (c === '/' && (previ === '' || /[(,{};!~&|\n=<>?:]/.test(previ))) {
      let j = i + 1;
      while (j < text.length && text[j] !== '/' && text[j] !== '\n') j += text[j] === '\\' ? 2 : 1;
      i = text[j] === '/' ? j : j - 1; previ = '/'; continue;
    }
    if (/[A-Za-z_]/.test(c)) {
      let j = i;
      while (j < text.length && /[A-Za-z0-9_]/.test(text[j])) j++;
      const nom = text.slice(i, j);
      if (nom === 'print' || nom === 'printf') print = depth;
      if (nom === 'system') shell = true;
      i = j - 1; previ = AWK_CLAU_REGEX.has(nom) ? '(' : 'a'; continue;
    }
    if (c === '|') { if (text[i + 1] === '|') i++; else shell = true; previ = '|'; continue; }
    // Un salt de línia darrere de «,», «\», «&&» o «||» continua l'enunciat (print "a",⏎"b" > f).
    if (c === '\n' && /[,\\&|]/.test(previ)) continue;
    if (c === ';' || c === '{' || c === '}' || c === '\n') { print = -1; previ = c; continue; }
    if (c === '(') depth++;
    else if (c === ')') depth--;
    if (c === '>' && text[i + 1] !== '=') {
      let j = i + 1;
      if (text[j] === '>') j++;
      while (text[j] === ' ' || text[j] === '\t') j++;
      const redireccio = print >= 0 && depth === print;
      if (text[j] === '"') {
        const fi = fiCadenaAwk(text, j);
        targets.push(text.slice(j + 1, fi).replace(/\\\n/g, '').replace(/\\(.)/g, '$1'));
        // «print > "dir/" nom»: la cadena és només el principi d'un destí calculat.
        let k = fi + 1;
        while (text[k] === ' ' || text[k] === '\t') k++;
        if (redireccio && k < text.length && !';}\n#'.includes(text[k])) calculat = true;
        i = fi; previ = '"'; continue;
      }
      if (redireccio) calculat = true;
      i = j - 1; previ = '>'; continue;
    }
    previ = c;
  }
  // Gauntlet T22 N3b: a més del lector, cada cadena literal darrere de >, >> o | és un destí (el
  // costat de la força), encara que el lector s'haja equivocat amb una expressió regular.
  for (const m of text.matchAll(/(?:>>?|\|)[ \t]*"((?:\\[\s\S]|[^"\\])*)"/g)) {
    targets.push(m[1].replace(/\\\n/g, '').replace(/\\(.)/g, '$1'));
  }
  return { targets, calculat, shell };
}

/**
 * Lector lèxic únic de l'ordre (Gauntlet T22 M1G-01/02/03/04). Coneix cometes simples, dobles i
 * $'..' amb escapes; comentaris «#» a inici de paraula (cap cometa hi obri estat, i el text
 * s'escaneja igualment sense cometes, per prudència); cossos d'heretoc amb estat propi (una
 * cometa seua mai amaga el que ve després); «$(( ))» aritmètic davant de «$((ordre)…)»;
 * substitucions de procés; i la llista d'arguments de tee també darrere de redireccions, de
 * salts de línia, de «\⏎», de comentaris i de «|&». Mai avalua res. Torna:
 *  · targets: destins de `>`, `>>`, `>|`, `>&`, `&>` i arguments de tee, com a paraules de shell
 *    (un `>` entre cometes, com `git grep "Feta al <poble>"`, és text literal, mai redirecció);
 *  · substitucio: hi ha `$(…)` o `` `…` `` executables;
 *  · oberta: una cometa queda oberta al final (cal fallar tancat, mai valdre només el prefix);
 *  · opaca: un cos d'heretoc o una substitució de procés massa niats per a llegir-los;
 *  · avaluador: algun tram passa una cadena a un avaluador de shell (tramAvalua, també amb `<<<`,
 *    i un `<<<` cap a un grup: «{ bash; } <<< …», «( sh ) <<< …», «done <<< …»);
 *  · awkTargets: les cadenes literals destí d'un programa awk (awkRedireccions), ja literals;
 *  · awkCalculat: un print d'awk cap a un destí calculat; awk: un programa awk que passa cadenes a
 *    sh, o que no és literal. Cap dels tres porta mai a deny (Gauntlet T19 · respatller T18).
 * Gauntlet T22 N1/N2: un «#» només obri comentari a l'inici real d'una paraula (vegeu
 * iniciDeParaula) i fora de «${…}» i «$[…]»; un «<<» dins de «(( … ))», «${…}» o «$[…]» no és cap
 * heretoc; el delimitador $'..' es descodifica, i un delimitador que no es troba falla tancat.
 */
function analitzaShell(command, profunditat = 0, opInicial = '') {
  const out = { targets: [], substitucio: false, oberta: false, opaca: false, avaluador: false,
    awk: false, awkCalculat: false, awkTargets: [], cossos: [] };
  const n = command.length;
  const pendents = [];
  let quote = null, tee = false, pipe = opInicial === '|', tramInici = 0, tramOp = opInicial;
  let herestring = false, restaOpaca = false, expansio = 0;
  const afegix = (llista) => { for (const t of llista) out.targets.push(t); };
  const hereta = (sub) => { // els senyals d'un tros niat (procés o cos d'heretoc)
    afegix(sub.targets); out.awkTargets.push(...sub.awkTargets);
    out.avaluador ||= sub.avaluador; out.opaca ||= sub.opaca; out.awk ||= sub.awk; out.awkCalculat ||= sub.awkCalculat;
  };
  const tanca = (fi, op) => {
    const text = command.slice(tramInici, fi);
    if (tramOp === '|' && op === '\n' && !text.trim()) return; // «|⏎ordre» continua la canonada
    // Gauntlet T22 N4: un «<<<» darrere d'un grup («}», «)», done, fi, esac) l'entrada la llig el grup.
    const grup = herestring && (tramOp === ')' || /^[ \t]*(?:\}|done|fi|esac)(?![^\s;&|<>])/.test(text));
    const avalua = grup || tramAvalua(herestring ? '<<<' : tramOp, text);
    herestring = false;
    if (avalua === true) out.avaluador = true;
    else if (avalua) {
      const { programes, escrits } = awkPrograma(avalua.awk);
      out.awkTargets.push(...escrits);
      for (const programa of programes) {
        if (programa === null) { out.awk = true; continue; } // Gauntlet T22 N3c: «awk "$P"»
        const awk = awkRedireccions(programa);
        out.awkTargets.push(...awk.targets);
        out.awk ||= awk.shell; out.awkCalculat ||= awk.calculat;
      }
    }
    tramOp = op;
  };
  const paraula = (inici) => {
    const llegida = lligParaulaShell(command, inici);
    if (llegida.oberta) out.oberta = true;
    if (!out.substitucio && substitucioEnParaula(llegida.word)) out.substitucio = true;
    return llegida;
  };
  const opaca = (text) => { // massa niat per a llegir-lo: falla tancat
    out.opaca = true;
    if (substitucioEnParaula(text.replace(/['"]/g, ''))) out.substitucio = true;
  };
  const proces = (inici, op) => { // substitució de procés: torna l'índex del «)»
    // Gauntlet T22 E2: massa niada, la resta del text es marca opaca UNA sola vegada (cada «>(»
    // posterior ja hi és dins) i es continua llegint pla; abans era O(n) per cada «>(».
    if (profunditat >= PROFUNDITAT_SHELL) { if (!restaOpaca) { restaOpaca = true; opaca(command.slice(inici)); } return inici - 1; }
    const fi = out.oberta ? -1 : fiParentesi(command, inici);
    if (fi < 0) { out.oberta = true; return inici - 1; }
    const sub = analitzaShell(command.slice(inici, fi), profunditat + 1, op);
    hereta(sub);
    out.substitucio ||= sub.substitucio; out.oberta ||= sub.oberta;
    return fi;
  };
  const cossos = (inici) => { // cossos d'heretoc pendents: torna l'índex de després de l'últim
    let j = inici;
    for (const h of pendents) {
      let k = j, fi = n, seguent = n;
      while (k < n) {
        let e = command.indexOf('\n', k);
        if (e < 0) e = n;
        const linia = command.slice(k, e);
        if ((h.tabs ? linia.replace(/^\t+/, '') : linia) === h.delim) { fi = k; seguent = Math.min(e + 1, n); break; }
        k = e + 1;
      }
      const cos = command.slice(j, fi);
      // T25 · On és cada cos al nivell de dalt i en quin tram naix el seu «<<» (qui el llig), per a cadenaCapAShell.
      if (profunditat === 0) out.cossos.push({ inici: j, fi, tram: h.tram });
      // Gauntlet T22 N2: un delimitador que no es troba (o que no s'ha pogut descodificar) falla tancat.
      if (fi === n) out.opaca = true;
      if (profunditat >= PROFUNDITAT_SHELL) opaca(cos);
      else {
        const sub = analitzaShell(cos, profunditat + 1); // la cometa oberta d'un cos no ix d'ell
        hereta(sub);
        // Delimitador sense cometes: el cos s'expandix ara i hi compten $(…) i `…` sense cometes.
        if (h.literal ? sub.substitucio : substitucioEnParaula(cos.replace(/['"]/g, ''))) out.substitucio = true;
      }
      j = seguent;
    }
    pendents.length = 0;
    return j;
  };
  for (let i = 0; i < n; i++) {
    const c = command[i];
    if (quote === "'") { if (c === "'") quote = null; continue; }
    if (quote === "$'") { if (c === '\\') i++; else if (c === "'") quote = null; continue; }
    if (quote === '"') {
      if (c === '\\') i++;
      else if (c === '"') quote = null;
      else if (c === '`') out.substitucio = true;
      else if (c === '$' && command[i + 1] === '(') {
        const fi = out.substitucio ? -1 : aritmetica(command, i);
        if (fi < 0) out.substitucio = true; else i = fi - 1;
      }
      continue;
    }
    if (c === '\n') {
      tee = false; tanca(i, '\n'); tramInici = i + 1;
      if (pendents.length) { i = cossos(i + 1) - 1; tramInici = i + 1; }
      continue;
    }
    if (c === '#' && !expansio && iniciDeParaula(command, i)) {
      let fi = command.indexOf('\n', i);
      if (fi < 0) fi = n;
      const text = command.slice(i, fi).replace(/['"\\]/g, '');
      afegix(redireccionsSenseCometes(text));
      if (!out.substitucio && substitucioEnParaula(text)) out.substitucio = true;
      tee = false; tanca(i, '\n'); tramInici = fi; i = fi - 1;
      continue;
    }
    if (pipe && c !== ' ' && c !== '\t' && !(c === '\\' && command[i + 1] === '\n')) {
      pipe = false;
      const invocacio = literalTeeInvocation(command, i);
      if (invocacio) { tee = true; i = invocacio.next - 1; continue; }
    }
    if (tee && !/[\s;&|<>()`]/.test(c)) {
      const { word, next } = paraula(i);
      if (word) {
        const literal = shellLiteral(word);
        const descriptor = /^\d+$/.test(word) && /[<>]/.test(command[next] ?? '');
        if (!descriptor && (!literal || !literal.startsWith('-'))) out.targets.push(word);
        i = next - 1;
        continue;
      }
    }
    if (c === '\\') { i++; continue; }
    if (c === '$' && command[i + 1] === "'") { quote = "$'"; i++; continue; }
    if (c === "'" || c === '"') { quote = c; continue; }
    if (c === '`') { out.substitucio = true; tee = false; tanca(i, '`'); tramInici = i + 1; continue; }
    if (c === '$' && command[i + 1] === '(') {
      const fi = out.substitucio ? -1 : aritmetica(command, i);
      if (fi >= 0) i = fi - 1; else out.substitucio = true;
      continue;
    }
    // Gauntlet T22 N1/N2: dins de «${…}» i «$[…]» ni «#» és comentari ni «<<» és heretoc.
    if (c === '$' && (command[i + 1] === '{' || command[i + 1] === '[')) { expansio++; i++; continue; }
    if (expansio && (c === '}' || c === ']')) { expansio--; continue; }
    if (c === '<' || c === '>') {
      if (command[i + 1] === '(') { i = proces(i + 2, c === '>' ? '|' : ''); continue; }
      if (c === '<') {
        if (command[i + 1] === '>') continue; // `<>` obri per a escriure: el destí el llig el `>`
        // Gauntlet T22 E4: «<<<» només avalua si el tram és una shell o un avaluador (ho jutja tanca).
        if (command[i + 1] === '<' && command[i + 2] === '<') { herestring = true; i = paraula(i + 3).next - 1; continue; }
        if (command[i + 1] === '<') {
          let j = i + 2;
          const tabs = command[j] === '-';
          if (tabs) j++;
          const { word, next } = paraula(j);
          // El delimitador null (no descodificable) no es troba mai: cossos() falla tancat.
          if (word && !expansio) pendents.push({ delim: delimitadorHeretoc(word), tabs, literal: /['"\\]/.test(word), tram: tramInici });
          i = next - 1;
          continue;
        }
        i = paraula(command[i + 1] === '&' ? i + 2 : i + 1).next - 1; // entrada: cap destí
        continue;
      }
      let start = i + 1;
      if (command[start] === '>') start++;
      const descriptor = command[start] === '&';
      if (descriptor) start++;
      const forced = command[start] === '|' || command[start] === '!';
      if (forced) start++;
      const { word, next } = paraula(start);
      const literal = word ? shellLiteral(word) : null;
      // Only a numeric descriptor (optionally moved/closed) is FD duplication.
      // >&filename and forced >| / >! variants retain their file destination.
      const duplicate = descriptor && !forced && literal !== null && /^(?:[0-9]+-?|-)$/u.test(literal);
      if (word && !duplicate) out.targets.push(word);
      i = next - 1;
      continue;
    }
    if (c === '|') {
      tee = false;
      if (command[i + 1] === '|') { tanca(i, '||'); i++; tramInici = i + 1; continue; }
      const p = i;
      if (command[i + 1] === '&') i++;
      tanca(p, '|'); tramInici = i + 1; pipe = true;
      continue;
    }
    // Gauntlet T22 N2: «(( … ))» és una ordre aritmètica (cap «<<» de dins és un heretoc). Com a
    // aritmetica(): sense cometes, «$(», «`» ni salts de línia; si no, són subshells.
    const fiAritmetica = c === '(' && command[i + 1] === '(' ? aritmetica(command, i - 1) : -1;
    if (fiAritmetica >= 0) { tee = false; pipe = false; tanca(i, c); i = fiAritmetica - 1; tramInici = fiAritmetica; continue; }
    if (c === ';' || c === '(' || c === ')' || (c === '&' && command[i + 1] !== '>')) {
      tee = false; pipe = false; tanca(i, c); tramInici = i + 1;
    }
  }
  tanca(n, '');
  if (quote) out.oberta = true;
  out.targets = [...new Set(out.targets)];
  return out;
}
const redirectionTargets = (command) => {
  const shell = analitzaShell(command);
  return [...shell.targets.map(shellLiteral).filter(Boolean), ...shell.awkTargets];
};

/* ── Acte reflex de convocatòria: lectura per argv (R1, 261007) ──────────── */

/**
 * Trams d'una ordre de shell, partits pels operadors de control fora de cometes
 * (`;`, `&`, `|`, salt de línia, parèntesis i accent greu). Un `$(…)` o un
 * `` `…` `` deixen la seua ordre en un tram propi.
 */
function tramsDe(ordre) {
  const trams = [];
  let tram = '';
  let quote = null;
  for (let i = 0; i < ordre.length; i++) {
    const c = ordre[i];
    if (quote === 'ansi') {
      if (c === '\\' && i + 1 < ordre.length) { tram += c + ordre[++i]; continue; }
      if (c === "'") quote = null;
      tram += c; continue;
    }
    if (c === '\\' && quote !== "'" && i + 1 < ordre.length) { tram += c + ordre[++i]; continue; }
    if (quote) { if (c === quote) quote = null; tram += c; continue; }
    // Gauntlet T24 T24-07: «$$» és el PID (bash); la cometa que el seguix és una cometa normal, no $'..'.
    if (c === '$' && ordre[i + 1] === '$') { tram += '$$'; i++; continue; }
    if (c === '$' && ordre[i + 1] === "'") { quote = 'ansi'; tram += "$'"; i++; continue; }
    if (c === "'" || c === '"') { quote = c; tram += c; continue; }
    if (/[;&|\n()`]/.test(c)) { trams.push(tram); tram = ''; continue; }
    tram += c;
  }
  trams.push(tram);
  return trams;
}

/**
 * Opcions llegides exactament com `options()` de tooling/documental/cli.mjs. Una
 * paraula amb expansió arriba com a null: no és cap bandera, i com a valor d'una
 * bandera es pren sencera, perquè no se'n pot saber el text.
 */
function opcionsCli(args) {
  const o = { _: [] };
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (typeof a !== 'string' || !a.startsWith('--')) { o._.push(a); continue; }
    const [clau, ...valor] = a.slice(2).split('=');
    const seguent = args[i + 1];
    o[clau] = valor.length ? valor.join('=')
      : seguent === null || (seguent && !seguent.startsWith('--')) ? args[++i] : true;
  }
  return o;
}

/**
 * Un tram convoca si executa la CLI documental (`node … document.mjs` o
 * `npm run document [--]`, amb assignacions `VAR=` davant, també dins de
 * `sh|bash|zsh -c` fins a dos nivells) amb el subcomandament context, create o
 * import i la ruta prompt.local o prompt.consell.
 */
function tramConvoca(paraules, profunditat) {
  let i = 0;
  while (i < paraules.length && typeof paraules[i] === 'string' && ASSIGNACIO.test(paraules[i])) i++;
  const w = paraules.slice(i);
  const exe = typeof w[0] === 'string' ? path.posix.basename(w[0]) : null;
  let args = null;
  if (exe === 'npm' && (w[1] === 'run' || w[1] === 'run-script') && w[2] === 'document') {
    args = w.slice(3);
    const tall = args.indexOf('--');
    if (tall >= 0) args.splice(tall, 1);
  } else if (exe === 'node') {
    const k = w.findIndex((x, j) => j > 0 && typeof x === 'string' && path.posix.basename(x) === 'document.mjs');
    if (k > 0) args = w.slice(k + 1);
  } else if (SHELLS.has(exe) && profunditat < 2) {
    const c = w.findIndex((x, j) => j > 0 && typeof x === 'string' && /^-[a-zA-Z]*c[a-zA-Z]*$/.test(x));
    return c > 0 && typeof w[c + 1] === 'string' && esConvocatoria(w[c + 1], profunditat + 1);
  }
  if (!args) return false;
  const o = opcionsCli(args);
  const sub = o._[0];
  return (sub === null || SUBORDRES_CONVOCA.has(sub))
    && (o.route === null || (typeof o.route === 'string' && RUTA_CONVOCA.test(o.route)));
}

/** L'ordre demana la plantilla d'un prompt en algun dels seus trams? */
function esConvocatoria(ordre, profunditat = 0) {
  return tramsDe(ordre).some((tram) => {
    const paraules = [...tram.matchAll(PARAULA_SHELL)].map((m) => shellLiteral(m[0]));
    return paraules.length > 0 && tramConvoca(paraules, profunditat);
  });
}

/** Destins de les redireccions d'una ordre que cauen al primer nivell de l'Escriptori. */
export function redireccionsAlTaulell(ordre, root, cwd = root) {
  const out = [];
  for (const target of redirectionTargets(ordre)) {
    const rel = relatiu(root, target, cwd);
    if (rel && alPrimerNivell(rel) && esMd(rel)) out.push(rel);
  }
  return out;
}

/**
 * Script ad hoc que una ordre executa amb un intèrpret, si en nomena l'índex i
 * escriu fitxers. Només el llig si existix, és regular i no passa de 512 KB; un
 * script que encara no existix (creat en la mateixa ordre) el jutja l'heretoc.
 * El camí es llig com a paraula de shell sencera abans de resoldre'l: partit
 * pels espais, «node "/…/Som de Poble/x.mjs"» deixava una cometa oberta i
 * passava sense mirar. El camí es resol contra Cwd, no contra un `cd` previ de
 * la mateixa ordre (límit declarat al LLEGIU §5).
 */
function scriptSobreIndex(ordre, root, cwd) {
  for (const m of ordre.matchAll(INTERPRET)) {
    const primer = (m[1].match(PARAULA_SHELL) ?? []).find((w) => !w.startsWith('-'));
    const literal = primer ? shellLiteral(primer) : null;
    if (!literal) continue;
    const abs = path.resolve(cwd, literal);
    const rel = relatiu(root, abs);
    if (rel && VERSIONAT.test(rel)) continue;
    try {
      const st = fs.statSync(abs);
      if (!st.isFile() || st.size > MAX_SCRIPT) continue;
      const text = fs.readFileSync(abs, 'utf8');
      if (INDEX_ESCRIPTORI.test(text) && API_ESCRIPTURA.test(text)) return rel ?? abs;
    } catch { /* un camí que no es pot llegir no és cap script jutjable */ }
  }
  return null;
}

/* ── Nucli pur ────────────────────────────────────────────────────────────── */

const ordreDe = (args) => (typeof args.CommandLine === 'string' ? args.CommandLine : typeof args.Command === 'string' ? args.Command : null);
const cwdDe = (args, root) => (typeof args.Cwd === 'string' && args.Cwd ? path.resolve(root, args.Cwd) : root);

/**
 * L'ordre és l'informe de la porta Olivera, dit literalment: `node <porta> [--informe]`
 * (el camí de la porta, relatiu o absolut, resol a l'arrel) o `npm run porta:olivera`.
 * Una ordre composta no compta: el motiu del deny dona l'ordre exacta.
 */
function esInforme(ordre, root, cwd = root) {
  let argv;
  try { argv = documentArgv(ordre); } catch { return false; }
  if (argv.length === 3 && argv[0] === 'npm' && argv[1] === 'run' && argv[2] === 'porta:olivera') return true;
  return argv[0] === 'node' && relatiu(root, argv[1], cwd) === PORTA_OLIVERA
    && (argv.length === 2 || (argv.length === 3 && argv[2] === '--informe'));
}

/** Known interpreter and flag tokens only; one pass over existing shell
 * segments/words. Never backtrack across arbitrary argument-space partitions. */
function literalInlineEntrypoints(command) {
  let present = false, shell = false;
  for (const segment of tramsDe(command)) {
    let interpreterSeen = false, shellSeen = false;
    for (const raw of segment.match(PARAULA_SHELL) ?? []) {
      const word = shellLiteral(raw) ?? raw;
      const name = path.posix.basename(word);
      if (/^(?:node|python[0-9.]*|perl|ruby|sh|bash|zsh)$/.test(name)) interpreterSeen = true;
      if (SHELLS.has(name)) shellSeen = true;
      const flag = /^-[ecp]/.test(word) || /^--(?:eval|print)(?:=|$)/.test(word);
      if (interpreterSeen && flag) present = true;
      if (shellSeen && flag) shell = true;
    }
  }
  return { present, shell };
}

/** Known literal open modes have effects even without a later .write().
 * This is a bounded lexical classifier, never a JS/Python interpreter. Names,
 * expressions, escapes in modes and numeric flags are not evaluated. */
function literalOpenMutation(command) {
  // Reuse the hook's literal shell-word decoder, including escaped quotes.
  // Expansions remain opaque text; this does not execute or interpolate them.
  const text = (command.match(PARAULA_SHELL) ?? []).map(word => {
    const literal = shellLiteral(word) ?? word;
    const short = /^-[ecp]([\s\S]+)$/.exec(literal);
    const long = /^--(?:eval|print)=([\s\S]*)$/.exec(literal);
    return short ? short[1] : long ? long[1] : literal;
  }).join(' ');
  const openings = /\bopen(?:sync)?[ \t]*\(/gi;
  let budget = text.length * 2;
  for (const match of text.matchAll(openings)) {
    const args = [];
    const stack = [')'];
    let quote = null, start = match.index + match[0].length, complete = false;
    for (let i = start; i < text.length && budget-- > 0; i++) {
      const character = text[i];
      if (quote) {
        if (character === '\\') i++;
        else if (character === quote) quote = null;
        continue;
      }
      if (character === '"' || character === "'" || character === '`') { quote = character; continue; }
      if (character === '(' || character === '[' || character === '{') {
        stack.push(character === '(' ? ')' : character === '[' ? ']' : '}');
      } else if (character === ')' || character === ']' || character === '}') {
        if (stack.pop() !== character) break;
        if (!stack.length) { args.push(text.slice(start, i)); complete = true; break; }
      } else if (character === ',' && stack.length === 1) {
        args.push(text.slice(start, i)); start = i + 1;
      }
    }
    if (!complete) continue;
    for (let i = 0; i < args.length; i++) {
      const value = args[i].trim();
      const named = /^mode[ \t]*=[ \t]*([\s\S]*)$/.exec(value);
      if (!named && i !== 1) continue;
      const literal = /^(['"])([rwaxtbs+]{1,8})\1$/i.exec(named ? named[1] : value);
      if (literal && /[wax+]/i.test(literal[2])) return true;
    }
  }
  return false;
}

/* ── T24 · Escriptors i avaluadors opacs cap a govern (portat de Codex ffc8a1b51) ─────────────────
   MarIA (Guió e_a7e296e3) va autoritzar passar cp/dd/install/sed -i a force_ask NOMÉS quan apunten a
   rutes de govern. Codex ho va implementar al seu T22; ací es porta damunt del lector i del pis del T23,
   sense la seua regla més ampla per a les shells amb -c (que el T23 ja jutja pels destins). */
const FILE_WRITERS = new Set(['cp', 'dd', 'install', 'sed']);
const HEREDOC_INTERPRETERS = new Set(['node', 'python', 'python3', 'perl', 'ruby']);
const SOURCE_EVALUATORS = new Set(['source', '.']);

/** Nom literal de l'executable d'un tram, travessant command [-p|--] i env [-i|-u VAR|VAR=…]. */
function literalInvocation(command, start, executables) {
  let cursor = start;
  const read = () => { const word = lligParaulaShell(command, cursor); cursor = word.next; return word; };
  let token = read();
  while (token.word) {
    const literal = shellLiteral(token.word);
    if (literal === null) return null;
    const name = path.posix.basename(literal);
    const knownName = literal === name || path.posix.isAbsolute(literal);
    if (knownName && executables.has(name)) return { next: token.next, name };
    // Gauntlet T24 T24-04: assignacions, paraules clau i embolcalls (els del lector del T23) són transparents.
    if (ASSIGNACIO.test(literal) || PARAULES_CLAU_SHELL.has(literal)) { token = read(); continue; }
    if (knownName && EMBOLCALLS_ORDRE.has(name) && name !== 'command' && name !== 'env') {
      token = read();
      while (token.word && /^(?:-|\d+(?:\.\d+)?[smhd]?$)/.test(shellLiteral(token.word) ?? '-')) {
        const opcio = shellLiteral(token.word);
        token = read();
        // sudo -u USUARI, -g GRUP; nice -n N: el valor va en la paraula següent.
        if (opcio !== null && /^-[ugnCDhprtUT]$/.test(opcio) && token.word) token = read();
      }
      continue;
    }
    if (knownName && name === 'command') {
      token = read();
      while (token.word) {
        const option = shellLiteral(token.word);
        if (option === '--') { token = read(); break; }
        if (option === '-p') { token = read(); continue; }
        if (option === null || option.startsWith('-')) return null;
        break;
      }
      continue;
    }
    if (knownName && name === 'env') {
      token = read();
      let options = true;
      while (token.word) {
        const option = shellLiteral(token.word);
        if (options && option === '--') { options = false; token = read(); continue; }
        if (options && ['-','-i','--ignore-environment'].includes(option)) { token = read(); continue; }
        if (options && (option === '-u' || option === '--unset')) {
          const variable = read();
          if (!variable.word || shellLiteral(variable.word) === null) return null;
          token = read(); continue;
        }
        if (options && option !== null && (/^-u.+/.test(option) || /^--unset=.+/.test(option))) { token = read(); continue; }
        if (ASSIGNACIO.test(option ?? token.word)) { options = false; token = read(); continue; }
        if (option === null || options && option.startsWith('-')) return null;
        break;
      }
      continue;
    }
    return null;
  }
  return null;
}

/** Referència real a govern del projecte (no un directori homònim a /tmp), també pel cwd. */
function referencesGovernance(scope, root, cwd) {
  const cwdRel = relatiu(root, cwd);
  if (cwdRel && governat(cwdRel)) return true;
  const marker = '__sdp_hook_project_root__';
  const text = scope.replaceAll('\\', '').replaceAll(root, marker);
  return text.split(/[\s'"`();<>|,={}[\]]+/).some(word => {
    if (!word) return false;
    const target = word.startsWith(marker) ? root + word.slice(marker.length) : word;
    const rel = relatiu(root, target, cwd);
    return rel !== null && governat(rel);
  });
}

/** cp/dd/install/sed -i amb destí literal de govern (també per un àlies físic). Una lectura de govern
 * copiada a un fitxer ordinari no és una escriptura governada. */
function governedFileWriter(command, root, cwd) {
  const protectedLiteralTarget = target => {
    if (target === null || !target) return false;
    const rel = relatiu(root, target, cwd);
    if (rel && governat(rel)) return true;
    if (!rel) return false;
    try { return governat(mutationPath(root, target, cwd)); }
    catch { return true; }
  };
  // Gauntlet T24 T24-03: un destí amb expansió (shellLiteral null) que esmenta govern pregunta.
  const mencioGovern = raw => SECURITY_PATHS.some(dir => new RegExp(`(?:^|[/"'\\s}])${dir.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?:/|$|["'\\s])`, 'i').test(raw));
  const protectedTarget = raw => {
    const literal = shellLiteral(raw);
    return literal === null ? mencioGovern(raw) : protectedLiteralTarget(literal);
  };
  /* Revisió T24b (r2): «2>&1», «>&2», «&>», «>|» no han de partir el tram (tramsDe talla per & i |), i
     «\⏎» uneix les paraules com fa la shell. Es normalitza només per a esta capa. */
  const normalitzada = command.replace(/\\\n/g, '')
    .replace(/\d*[<>]&(?:\d+|-)/g, ' ')
    .replace(/&(>>?)/g, '$1')
    .replace(/>\|/g, '>');
  for (const segment of tramsDe(normalitzada)) {
    const invocation = literalInvocation(segment, 0, FILE_WRITERS);
    if (!invocation) continue;
    // Gauntlet T24 T24-02: les redireccions (2>/dev/null, </dev/null, << EOF, <<< x, >! f) no són operands;
    // si l'operador va solt, la paraula següent n'és el destí o les dades.
    const paraules = segment.slice(invocation.next).match(PARAULA_SHELL) ?? [];
    const raw = [];
    for (let i = 0; i < paraules.length; i++) {
      const redir = /^\d*(?:>>?!?|<<<|<<-?|<>|<)(.*)$/.exec(paraules[i]);
      if (redir) { if (!redir[1]) i++; continue; }
      raw.push(paraules[i]);
    }
    const args = raw.map(word => shellLiteral(word));
    if (invocation.name === 'dd') {
      if (raw.some((word, i) => (args[i] ?? word).startsWith('of=') && (args[i] === null ? mencioGovern(word) : protectedLiteralTarget(args[i].slice(3))))) return true;
      continue;
    }
    if (invocation.name === 'sed') {
      // Gauntlet T24 T24-06: -I és el mode in-place del sed de macOS.
      if (!args.some(arg => arg !== null && (/^-[a-zA-Z]*[iI]/.test(arg) || /^--in-place(?:=|$)/.test(arg)))) continue;
      const files = [];
      let script = false, explicit = false;
      for (let i = 0; i < args.length; i++) {
        const arg = args[i];
        if (arg === '-e' || arg === '-f' || arg === '--expression' || arg === '--file') { explicit = true; i++; continue; }
        if (arg?.startsWith('--expression=') || arg?.startsWith('--file=') || /^-[ef].+/.test(arg ?? '')) { explicit = true; continue; }
        if (arg?.startsWith('-')) continue;
        if (arg === '' && i > 0 && /^-[iI]$/.test(args[i - 1] ?? '')) continue;
        if (!script && !explicit) { script = true; continue; }
        files.push(raw[i]);
      }
      if (files.some(protectedTarget)) return true;
      continue;
    }
    // -t DIR / --target-directory=DIR (també amb expansió: el text cru del valor es mira lèxicament).
    let destinationRaw = null;
    for (let i = 0; i < raw.length; i++) {
      const arg = args[i];
      if (arg === '-t' || arg === '--target-directory') { destinationRaw = raw[i + 1] ?? ''; break; }
      if (arg === null ? /^["']?--target-directory=/.test(raw[i]) : arg.startsWith('--target-directory=')) { destinationRaw = raw[i].slice(raw[i].indexOf('=') + 1); break; }
      if (arg === null ? /^-t./.test(raw[i]) : (arg.startsWith('-t') && arg.length > 2)) { destinationRaw = raw[i].slice(2); break; }
    }
    if (invocation.name === 'install' && args.some(arg => arg === '-d' || arg === '--directory')) {
      if (raw.some((word, i) => !args[i]?.startsWith('-') && protectedTarget(word))) return true;
      continue;
    }
    if (destinationRaw !== null) { if (protectedTarget(destinationRaw)) return true; continue; }
    /* Gauntlet T24 (T24-01, T24-02; revisió T24b): el destí és l'últim operand. Sense emmascarar res, es
       proven totes les lectures possibles i guanya la més estricta: l'últim mot sense redireccions, l'últim
       abans d'un mot que comença per «#» (si fóra un comentari) i l'últim mot cru del tram. */
    const comentari = raw.findIndex(word => word.startsWith('#'));
    const candidats = [raw.at(-1), comentari > 0 ? raw[comentari - 1] : null, paraules.at(-1)].filter(Boolean);
    if (candidats.some(protectedTarget)) return true;
  }
  return false;
}

/** El motiu del force_ask de la capa d'escriptors, o null. Jutja l'ORDRE CRUA, com el T24, i no refina cap regla
 * del T24 cap a menys preguntes: les dues revisions hostils del T24b van mostrar que tant emmascarar comentaris i
 * cossos d'heretoc com endevinar l'script d'un intèrpret o el fitxer d'un source deixaven passar escriptures reals. */
function escriptorDeGovern(ordre, root, cwd) {
  // Revisió T24b (r2): bash i zsh lligen «$$'» de manera diferent (zsh: PID i $'..'); amb qualsevol destí, pregunta.
  if (/\${2,}'/.test(ordre)) {
    return 'Seqüència «$$\'» ambigua entre bash i zsh: la frontera de les ordres no està acreditada; necessita autoritat explícita.';
  }
  if (governedFileWriter(ordre, root, cwd)) {
    return 'Escriptor (cp, dd, install o sed -i) amb destí de govern: necessita autoritat explícita; usa la via amb lease (executor-mutacio) o pregunta al Mestre.';
  }
  if (!referencesGovernance(ordre, root, cwd)) return null;
  const trams = tramsDe(ordre);
  // Regles del T24: qualsevol source/. amb govern a la vista, i qualsevol heretoc amb un tram d'intèrpret.
  if (trams.some(segment => literalInvocation(segment, 0, SOURCE_EVALUATORS))) {
    return 'source/. amb govern a la vista: executa codi no verificable; necessita autoritat explícita.';
  }
  if (/<</.test(ordre) && trams.some(segment => literalInvocation(segment, 0, HEREDOC_INTERPRETERS))) {
    return 'Heretoc amb un intèrpret i govern a la vista: el cos pot ser codi opac; necessita autoritat explícita.';
  }
  return null;
}

/* ── T25 · q_7650f1ed (P1 M1): una cadena que acaba en una shell, amb govern a la vista ───────────
   El b174 deixava en allow «bash/sh/zsh -lc 'cp … .agents/…'» (i -xc, -ilc, dash/ksh -c, | sh, <<<, eval,
   trap, osascript, «$SHELL -lc», git -c alias.x='!…'): «-lc» no casa amb el /^-[ecp]/ dels intèrprets
   inline, el lector només hi buscava redireccions i la capa d'escriptors no llig dins de la cadena. No es
   refina cap lexer ni s'emmascara res: si es veu qualsevol via per on una cadena arriba a una shell i hi ha
   govern a la vista, l'ordre pregunta. Només decidix el que abans era ALLOW (va darrere del pis T18, que no
   canvia), i l'única excepció és «bash|sh|zsh -lc 'LECTURA PURA SIMPLE'», exacta i sense res al voltant. */
const FLAG_ORDRE = /^(?:-[a-zA-Z]*c|--command(?:=|$))/;
// Programes per als quals «-c…» és una opció de dades (comptar, tallar, comprimir a stdout, clonar), mai una ordre.
// cp -c (clon APFS) i install -c (còpia BSD): el seu destí el jutja la capa d'escriptors. tar no hi és: té
// opcions que executen ordres (--to-command, -I, --checkpoint-action=exec).
const C_DE_DADES = new Set(['grep', 'egrep', 'fgrep', 'rg', 'wc', 'head', 'tail', 'cut', 'uniq', 'sort', 'ls', 'jq',
  'diff', 'cmp', 'gzip', 'gunzip', 'zcat', 'xz', 'unxz', 'bzip2', 'bunzip2', 'zstd', 'du', 'stat', 'od', 'cp', 'install',
  'cat', 'echo', 'printf']);
/* Gauntlet T25 (segona ronda) · D'estos, els que sí que llancen un programa per una opció: ugrep (el grep de
   l'entorn de Claude Code) amb --filter, --pager, --view, -Q o escriu amb --save-config; rg amb --pre i
   --hostname-bin; sort amb --compress-program. Amb una d'eixes opcions, o amb una paraula que la shell expandirà
   (no literal, glob o claus) que la podria formar, també són cadenes cap a un programa. */
const EXECUTA_PER_OPCIO = new Map([
  ...['grep', 'egrep', 'fgrep', 'ugrep', 'ug'].map((nom) => [nom, /^(?:--(?:fil|pag|vi|sav|conf)|-[^-]*Q)/]),
  ['rg', /^--(?:pre|hostname-bin)/],
  ['sort', /^--comp/],
]);
// Programes que passen els seus arguments (o una cadena) a una shell sense cap flag amb «c»; make hi passa les
// receptes (també les d'un «-f /dev/stdin <<< …» o d'un --eval).
const PASSEN_A_SHELL = new Set(['watch', 'ssh', 'su', 'runuser', 'parallel', 'tmux', 'screen', 'script', 'flock', 'make', 'gmake',
  // Gauntlet T25 (tercera ronda) · Altres make i els editors amb ordres (vim -es +'!…', ex, ed): també passen cadenes.
  'bmake', 'remake', 'colormake', 'cmake', 'ninja', 'vim', 'vi', 'nvim', 'ex', 'view', 'emacs', 'ed']);
/* Gauntlet T25 (tercera ronda) · Variables d'entorn que són ordres (git, pagers, editors, shells d'arrencada, opcions
   d'intèrprets): «GIT_EXTERNAL_DIFF='cp …' git diff» passa la cadena a una shell sense cap flag. */
const VARIABLES_D_ORDRE = new Set(['GIT_EXTERNAL_DIFF', 'GIT_PAGER', 'PAGER', 'MANPAGER', 'GIT_EDITOR', 'GIT_SEQUENCE_EDITOR',
  'EDITOR', 'VISUAL', 'LESSOPEN', 'LESSCLOSE', 'GIT_SSH', 'GIT_SSH_COMMAND', 'GIT_ASKPASS', 'SSH_ASKPASS', 'BROWSER', 'SHELL',
  'BASH_ENV', 'ENV', 'PROMPT_COMMAND', 'NODE_OPTIONS', 'PERL5OPT', 'RUBYOPT', 'PYTHONSTARTUP', 'LD_PRELOAD', 'DYLD_INSERT_LIBRARIES']);
// Opcions que fan avaluar una cadena a un intèrpret (node/python/perl/ruby -e/-c ja els pregunta la capa inline).
const AVALUA_PER_OPCIO = new Map([
  ['php', /^-[a-zA-Z]*[rBRE]/], ['lua', /^-[a-zA-Z]*[el]/], ['luajit', /^-[a-zA-Z]*[el]/], ['perl', /^-[a-zA-Z]*[eEM]/],
  ['ruby', /^-[a-zA-Z]*[er]/], ['node', /^(?:-[a-zA-Z]*[epr]|--(?:eval|print|require|import|loader|experimental-loader)(?:=|$))/],
  ['bun', /^(?:-[a-zA-Z]*e|--(?:eval|print)(?:=|$))/], ['deno', /^(?:eval|repl)$/], ['Rscript', /^-[a-zA-Z]*e/], ['julia', /^-[a-zA-Z]*[eE]/],
  ['swift', /^-e/], ['git', /^(?:-[a-zA-Z]*O|--(?:open-files-in-pager|upload-pack|receive-pack)(?:=|$))/],
  ['man', /^(?:-[a-zA-Z]*[PH]|--(?:pager|html)(?:=|$))/], ['sqlite3', /^(?:\.(?:shell|system)|-cmd$)/],
]);

/** Gauntlet T25 (segona ronda) · Cert si la paraula crua porta { } * ? [ ] fora de cometes: la shell la convertirà
 * en una altra cosa (claus o glob) després de qualsevol comprovació literal («{sh,-c}», «bash {-lc,}», «sh -[c]»). */
function teGlobOClau(raw) {
  let cometa = null;
  for (let i = 0; i < raw.length; i++) {
    const c = raw[i];
    if (cometa === "'") { if (c === "'") cometa = null; continue; }
    if (cometa === '"') { if (c === '\\') i++; else if (c === '"') cometa = null; continue; }
    if (c === '\\') { i++; continue; }
    if (c === "'" || c === '"') { cometa = c; continue; }
    if (/[{}*?[\]]/.test(c)) return true;
  }
  return false;
}

// Qui pot llegir un cos d'heretoc com a dades, mai com a codi (el destí d'un tee el jutgen les redireccions i el pis).
const LLIGEN_DADES = new Set([...C_DE_DADES, 'git', 'tee']);

/** El programa d'un tram, travessant redireccions, assignacions, paraules clau i embolcalls amb les seues opcions:
 * { calculat: true } si la shell el decidirà després (no literal, claus o glob), si no { programa, k, crues, literals }. */
function programaDelTram(tram) {
  const crues = tram.match(PARAULA_SHELL) ?? [];
  const literals = crues.map(shellLiteral);
  let k = 0;
  while (k < crues.length) {
    const literal = literals[k];
    if (/^\d*[<>]/.test(crues[k])) { k += /^\d*[<>]+[&|!]?$/.test(crues[k]) ? 2 : 1; continue; }
    if (ASSIGNACIO.test(crues[k])) {
      if (VARIABLES_D_ORDRE.has(crues[k].slice(0, crues[k].indexOf('=')))) return { calculat: true };
      k++; continue;
    }
    if (literal === null || teGlobOClau(crues[k])) return { calculat: true };
    if (PARAULES_CLAU_SHELL.has(literal)) { k++; continue; }
    const nom = path.posix.basename(literal);
    if (EMBOLCALLS_ORDRE.has(nom)) {
      k++;
      while (k < crues.length) {
        const opcio = literals[k];
        if (opcio === null || teGlobOClau(crues[k])) return { calculat: true };
        if (nom === 'env' && /^(?:-[a-zA-Z]*S|--split-string(?:=|$))/.test(opcio)) return { calculat: true }; // env -S 'bash -lc …'
        if (!/^(?:-|\d)/.test(opcio)) break;
        k++;
      }
      continue;
    }
    return { programa: nom, k, crues, literals };
  }
  return { programa: null, k, crues, literals };
}

// Programes que lligen una cadena com a codi (nivell 2 de cadenaCapAShell): shells, intèrprets i avaluadors.
const LLIGEN_CODI = new Set([...SHELLS_CADENA, ...AVALUADORS_CADENA, ...PASSEN_A_SHELL, ...AWK,
  'node', 'deno', 'bun', 'perl', 'ruby', 'php', 'tclsh', 'wish', 'lua', 'luajit', 'Rscript', 'julia', 'swift', 'busybox']);
const llegeixCodi = (programa) => LLIGEN_CODI.has(programa) || /^python[0-9.]*$/.test(programa);

/** 0: cap cadena cap a un programa; 1: una opció d'ordre o un argument calculat d'un programa ordinari; 2: la cadena va
 * a una shell, un intèrpret o un avaluador (o el programa mateix el decidirà la shell). */
function cadenaCapAShell(ordre, shell) {
  if (shell.avaluador || shell.awk) return 2;
  /* T25 · Un cos d'heretoc no és una ordre per a la shell de fora: si el llig un programa de dades (cat, git, tee…) és
     text i s'aparta d'esta lectura (la capa d'escriptors, el lector i el pis el continuen jutjant cru); si el llig
     qualsevol altre (una shell, un intèrpret, xargs, un grup, un programa calculat), el cos és codi i pregunta. Els
     rangs els dona el lector principal (analitzaShell), mai un segon lèxic. */
  let text = ordre;
  for (const cos of shell.cossos ?? []) {
    const linia = ordre.indexOf('\n', cos.tram);
    const llegidor = programaDelTram(ordre.slice(cos.tram, linia === -1 ? ordre.length : linia));
    if (llegidor.calculat || !llegidor.programa || !LLIGEN_DADES.has(llegidor.programa)) return 2;
    text = text.slice(0, cos.inici) + text.slice(cos.inici, cos.fi).replace(/[^\n]/g, ' ') + text.slice(cos.fi);
  }
  /* «"$PWD"» (o «$PWD/…», «${PWD}») és sempre un camí absolut, mai una opció, si l'ordre no nomena PWD en cap altre
     lloc (PWD=-c, for PWD in, read PWD, printf -v PWD…): l'única expansió que no pregunta per ella mateixa. */
  const pwdSegur = /^"?\$(?:PWD|\{PWD\})(?:\/[A-Za-z0-9._/-]*)?"?$/;
  const totsElsPwd = (ordre.match(/PWD/g) ?? []).length;
  const pwdNets = (ordre.match(PARAULA_SHELL) ?? []).filter((raw) => pwdSegur.test(raw)).length;
  const calculada = (raw, literal) => (literal === null && !(pwdSegur.test(raw) && totsElsPwd === pwdNets)) || teGlobOClau(raw);
  for (const tram of tramsDe(text.replace(/\\\n/g, ' '))) {
    const llegit = programaDelTram(tram);
    if (llegit.calculat) return 2; // programa calculat (o per claus/glob): qualsevol shell
    const { programa, k, crues, literals } = llegit;
    // Una paraula no literal abans d'un flag d'ordre: pot ser una shell («$SHELL -lc», «exec -a x "$SH" -c»).
    const primerFlag = literals.findIndex((literal, j) => FLAG_ORDRE.test(literal ?? crues[j].replace(/['"\\]/g, '')));
    if (primerFlag > 0 && literals.slice(0, primerFlag).some((literal) => literal === null)) return 2;
    if (programa === null) continue;
    if (PASSEN_A_SHELL.has(programa)) return 2;
    // Gauntlet T25 (tercera ronda) · Un intèrpret amb una opció d'avaluació, o que llig una cadena per «<<<» o un
    // script per substitució de procés («bash <(printf …)»), avalua una cadena.
    if (llegeixCodi(programa) && (/<<<|<\(/.test(tram) || /<\(/.test(ordre))) return 2;
    const avalua = AVALUA_PER_OPCIO.get(programa);
    if (avalua && crues.slice(k + 1).some((raw, j) => avalua.test(literals[k + 1 + j] ?? raw.replace(/['"\\]/g, '')))) return 2;
    const resta = crues.slice(k + 1).map((raw, j) => ({ raw, literal: literals[k + 1 + j] }));
    const textDe = ({ raw, literal }) => literal ?? raw.replace(/['"\\]/g, '');
    if (C_DE_DADES.has(programa)) {
      const executa = EXECUTA_PER_OPCIO.get(programa);
      if (executa && resta.some((p) => executa.test(textDe(p)) || calculada(p.raw, p.literal))) return 1;
      continue;
    }
    // Gauntlet T25 (segona ronda) · Un flag amb «c» amagat («-$9c», «$'-c'», «{-lc,}», «-[c]») és una paraula calculada.
    if (resta.some((p) => FLAG_ORDRE.test(textDe(p)) || calculada(p.raw, p.literal))) return llegeixCodi(programa) ? 2 : 1;
  }
  return 0;
}

/** Una CLI governada amb autoritat pròpia (document, obrir_torn, porta-olivera, executor-mutacio), per argv: sense
 * composició ni expansió. L'autoritat continua a la CLI (lease, rebut, pla exacte). */
function cliAmbAutoritat(ordre) {
  try {
    const argv = documentArgv(ordre);
    return argv[0] === 'node' && ['tooling/wiki/document.mjs', 'tooling/gates/obrir_torn.mjs', 'tooling/gates/porta-olivera.mjs', 'tooling/gates/executor-mutacio.mjs'].includes(argv[1]);
  } catch { return false; } // ordre composta: mai una excepció per prefix
}

/** L'única excepció: «bash|sh|zsh -lc 'X'» (o -c), tres paraules exactes, la cadena entre cometes simples, i X una
 * lectura pura simple o l'informe de la porta Olivera (esInforme). Cap embolcall, assignació, redirecció, operador,
 * argument posicional ni blanc que no siga l'espai o el tabulador.
 * Gauntlet T25 (segona ronda) · Abans hi entraven les quatre CLI governades amb qualsevol argument: obrir_torn
 * --output creava un fitxer nou a qualsevol camí de govern. Ara només l'informe, sense arguments lliures. */
function lecturaPuraPerShell(ordre, root, cwd) {
  if (/[^\S \t]/u.test(ordre) || /[\0-\x08\x0a-\x1f\x7f-\x9f\p{Cf}]/u.test(ordre) || tramsDe(ordre).length !== 1) return false;
  const paraules = [];
  let cursor = 0;
  for (;;) {
    const { word, next, oberta } = lligParaulaShell(ordre, cursor);
    if (oberta) return false;
    if (!word) { cursor = next; break; }
    paraules.push(word); cursor = next;
  }
  if (/[^ \t]/.test(ordre.slice(cursor)) || paraules.length !== 3) return false;
  const [nom, flag, cadena] = paraules;
  if (!SHELLS.has(nom) || !/^-l?c$/.test(flag) || !/^'[^']*'$/.test(cadena)) return false;
  return lecturaPuraSimple(cadena.slice(1, -1)) || esInforme(cadena.slice(1, -1), root, cwd);
}

function preShell(args, root, opcions = {}) {
  const decisio = preShellNucli(args, root, opcions);
  const ordre = ordreDe(args);
  if (decisio?.decision === 'allow' && typeof ordre === 'string' && NOMENA_INTERRUPTOR_QUALSEVOL_CAIXA.test(ordre)) {
    return forceAsk(`Els interruptors ${INTERRUPTOR}, ${INTERRUPTORS_FATIGA.join(' i ')} són del Mestre (també amb una altra caixa de lletra, que un volum APFS no distingix): apagar o silenciar un hook necessita el seu permís.`);
  }
  return decisio;
}

function preShellNucli(args, root, { conversa = null, observada = null } = {}) {
  const ordre = ordreDe(args);
  if (ordre === null) return ask('Hook Olivera: run_command sense CommandLine; cap comprovació feta.');
  if (typeof args.CommandLine === 'string' && typeof args.Command === 'string' && args.CommandLine !== args.Command) {
    return forceAsk('Hook Olivera: CommandLine i Command divergents; cap ordre privilegiada acreditada.');
  }
  if (NOMENA_INTERRUPTOR.test(ordre)) {
    return forceAsk(`Els interruptors ${INTERRUPTOR}, ${INTERRUPTORS_FATIGA.join(' i ')} són del Mestre: apagar o silenciar un hook (Olivera o fatiga) necessita el seu permís.`);
  }
  const cwd = cwdDe(args, root);
  const cwdRel = (relatiu(root, cwd) ?? '').toLowerCase();
  // Les lectures elementals ja aprovades no es convertixen en preguntes perquè
  // el patró cercat diga «rm» o esmente una ruta governada.
  if (knownPureRead({tool_name:'run_command',tool_input:{command:ordre}},root)) return ALLOW;
  // Acte reflex de convocatòria (261007): abans de cap via documental admesa.
  if (typeof observada === 'function' && esConvocatoria(ordre) && !observada(conversa)) {
    return { decision: 'deny', reason: MOTIU_CONVOCATORIA };
  }
  // Un argument literal d'una CLI governada pot citar «rm .» com a text.
  // L'argv no admet composició ni expansió; l'autoritat continua a l'executor/CLI.
  if (cliAmbAutoritat(ordre)) return ALLOW;
  const lexicalRisk = ordre.replace(/['"\\]/g,'');
  const riskText = lexicalRisk.toLowerCase();
  // Delimiters of literal paths in calls, assignments, arrays, objects and
  // arguments. Keep identifier/directory continuations out of the match.
  const mentions = dir => new RegExp(String.raw`(?:^|[\s/(\[{:;,=\x60])${dir.replaceAll('.','[.]')}(?=$|[\s/;&|()\]},:\x60])`).test(riskText);
  const tocaTaulell = mentions(path.posix.basename(DESK)) || cwdRel === DESK || cwdRel.startsWith(`${DESK}/`);
  const enclosesProtected = directory => [DESK,...SECURITY_PATHS].some(dir=>{
    const rel=path.relative(directory,path.join(root,dir));
    return rel==='' || (rel!=='..' && !rel.startsWith(`..${path.sep}`) && !path.isAbsolute(rel));
  });
  const ancestorRisk = lexicalRisk.split(/[ \t;&|]+/).some(word=>word && !word.startsWith('-') && enclosesProtected(word==='*'?cwd:path.resolve(cwd,word)))
    || lexicalRisk.endsWith(root) || lexicalRisk.endsWith(`${root}/`) || lexicalRisk.includes(`${root} `);
  const tocaGovern = ancestorRisk || SECURITY_PATHS.some(dir=>mentions(dir) || cwdRel===dir || cwdRel.startsWith(`${dir}/`)) || /(?:AGENTS|CLAUDE)\.md|package(?:-lock)?\.json/i.test(riskText);
  const destructiva = /(?:^|[\s;&|(`])(?:\/(?:[^/\s`]+\/)*)?(?:rm|mv|unlink|rmdir|truncate)(?=[\s`]|$)/.test(riskText);
  if (tocaTaulell && destructiva) return forceAsk(`${MOTIU_MV}${tocaGovern?' Si afecta governança, necessita executor-mutacio.mjs amb pla exacte i lease.':''}`);
  if (tocaGovern && destructiva) return forceAsk('Destrucció o trasllat de governança: necessita autoritat explícita; usa executor-mutacio.mjs amb pla exacte i lease.');
  const ARXIU_REL = CAMINS.arxiuHistoric;
  if (destructiva && (mentions('90_arxiu_historic') || cwdRel === ARXIU_REL || cwdRel.startsWith(`${ARXIU_REL}/`))) return forceAsk(MOTIU_ARXIU);
  // Gauntlet T22 M1G-01/04: un sol lector lèxic per a substitucions, redireccions i avaluadors.
  const shell = analitzaShell(ordre);
  if ((tocaTaulell || tocaGovern) && shell.substitucio) {
    const reason = 'Substitució de comandes amb ruta protegida: expansió executable no acreditada; usa una eina de lectura o la via amb autoritat explícita.';
    if (INDEX_ESCRIPTORI.test(lexicalRisk) || mentions('01_produccio')) return forceAsk(reason);
    return { decision: 'deny', reason: `[IDEA-463 Mode Jarvis Zero-Popups] ${reason}` };
  }
  // Un intèrpret inline amb destí explícit no és una via documental ni un lease.
  // Keep the previous conservative quote-stripped surface, but scan tokens.
  // Revisió r3, E2: un «\⏎» entre l'intèrpret i -c/-e/-p no ha de partir el tram (T18 ho preguntava).
  const inline = (tocaTaulell || tocaGovern) ? literalInlineEntrypoints(ordre.replace(/\\\n/g, ' ').replace(/['"\\]/g, '')) : null;
  if (inline?.present) {
    const shellNiuada = inline.shell;
    const mutacioInline = ESCRIPTURA_OPACA.test(lexicalRisk) || INDEX_ESCRIPTORI.test(lexicalRisk) || literalOpenMutation(ordre)
      || /\b(?:unlink|rm|rmdir|truncate|rename|copyfile|cpsync|chmod|chown|symlink|link|shutil|remove)(?:sync)?\b|\.write\(/i.test(riskText);
    if (!shellNiuada && !mutacioInline) {
      return { decision: 'deny', reason: '[IDEA-463 Mode Jarvis Zero-Popups] Intèrpret inline (node -e / python -c) amb ruta protegida rebutjat sense finestra emergent humana. Per llegir el Llibre Mestre o rutes protegides fes servir read_file, grep o node ~/.gemini/config/skills/core-instint-colaboratiu-jarvis/scripts/jarvis-fluidesa.mjs cerca-idees --ids IDEA-XXX; per a scripts auxiliars escriu a /tmp/sdp_runner/tasca.mjs; per a mutacions autoritzades usa document.mjs o executor-mutacio.mjs amb pla i lease.' };
    }
    return forceAsk('Intèrpret inline amb ruta protegida: necessita autoritat explícita; usa la via documental o executor-mutacio amb pla i lease.');
  }
  // Gauntlet T22 M1G-02: si una cadena va a un avaluador de shell (eval, trap, osascript, una shell
  // o un intèrpret amb <<<, | sh, sh|bash|zsh|dash|ksh|mksh|fish -Xc, git -c alias.x='!…', o un awk
  // amb system(), | o @, o no literal), el > entre cometes pot ser una redirecció: per a eixa ordre,
  // i només si toca taulell o govern, torna l'escaneig sense cometes.
  // Sobre l'ordre crua i llevant les cometes de cada destí: un camí absolut entre cometes amb espais
  // («…/Som de Poble/…») és un sol destí; si hi queda $ o `, continua sent una expansió.
  // Gauntlet T22 E5: sense cometes ni barres, shellLiteral ja torna el destí tal qual (i null si
  // porta $ o `); no cal tornar-lo a encometar.
  const toca = tocaTaulell || tocaGovern;
  const avaluada = toca && (shell.avaluador || shell.awk)
    ? redireccionsSenseCometes(ordre).map((raw) => raw.replace(/['"\\]/g, ''))
    : [];
  // Gauntlet T19 · respatller T18: el deny d'IDEA-463 només el donen les expansions de la shell; el
  // que només ve d'un programa awk (fals positiu d'awk -F'|' '$3 > $2') no passa de force_ask.
  const paraules = [...new Set([...shell.targets, ...(shell.avaluador ? avaluada : [])])];
  if(toca && paraules.some(raw=>shellLiteral(raw)===null)) {
    // IDEA-463 (Lliçó 261201_2225): una redirecció shell amb expansió ($VAR / $(...)) es rebutja
    // silenciosament amb `deny` auto-correctiu (zero popups a l'humà i encara més segur que force_ask,
    // perquè cap clic accidental la pot deixar passar), llevat que mencione l'índex o la zona humana.
    if (!INDEX_ESCRIPTORI.test(lexicalRisk) && !mentions('01_produccio')) {
      return {
        decision: 'deny',
        reason: '[IDEA-463 Mode Jarvis Zero-Popups] Redirecció shell (>, >>, | tee) amb expansió ($VAR / $(...)) i ruta protegida rebutjada sense finestra emergent humana. Escriu un script auxiliar amb write_file a /tmp/sdp_runner/tasca.mjs usant spawnSync + fs.writeFileSync + node:crypto i executa únicament: node /tmp/sdp_runner/tasca.mjs (100 % ALLOW, 0 popups). Si tens dubtes tècnics, consulta MarIA pel Guió Viu amb jarvis-fluidesa.mjs pregunta-maria.',
      };
    }
    return forceAsk('Redirecció amb expansió no verificable i ruta protegida: cap destí ni autoritat acreditats.');
  }
  if (toca && (shell.awkCalculat || avaluada.some((raw) => shellLiteral(raw) === null))) {
    return forceAsk("Programa awk amb un destí calculat o una cadena cap a sh, i ruta protegida a la vista: el destí no es pot verificar; usa la via amb autoritat explícita.");
  }
  const fisiques = new Map(); // mutationPath per destí, una sola vegada per al lector i el pis
  const fisica = (target) => {
    if (!fisiques.has(target)) {
      try { fisiques.set(target, { cami: mutationPath(root, target, cwd) }); } catch (error) { fisiques.set(target, { error }); }
    }
    return fisiques.get(target);
  };
  for (const target of new Set([...[...paraules, ...avaluada].map(shellLiteral).filter(Boolean), ...shell.awkTargets])) {
    const rel=relatiu(root,target,cwd);
    if(!rel)continue; // /dev/null i artefactes fora del repo ja preaprovats.
    if(governat(rel)||zonaHumana(rel))return forceAsk(`Redirecció a ${rel}: ruta protegida; usa la via amb autoritat explícita.`);
    const { cami: physical, error } = fisica(target);
    if (error) return forceAsk(`Destí de redirecció protegit: ${retalla(error.message)}`);
    if(governat(physical)||zonaHumana(physical)||(alPrimerNivell(physical)&&esMd(physical)))return forceAsk(`Redirecció a ${physical}: ruta física protegida; usa node tooling/wiki/document.mjs context → create o executor-mutacio.mjs amb pla exacte i lease.`);
  }
  // Gauntlet T22 M1G-01: una cometa que queda oberta (o un niuament que no es pot llegir) falla
  // tancat; mai valen només els destins trobats abans.
  if (toca && (shell.oberta || shell.opaca)) {
    return forceAsk("Cometa sense tancar o niuament il·legible amb ruta protegida a la vista: l'anàlisi lèxica no pot delimitar les redireccions de l'ordre. Tanca la cometa o usa la via amb autoritat explícita.");
  }
  const redir = redireccionsAlTaulell(ordre, root, cwd);
  if (redir.length) {
    return forceAsk(`Escriptura per shell a ${redir.join(', ')}: no passa per cap porta ni deixa rebut. Un document de l'Escriptori s'escriu amb l'eina d'edició, i un prompt o un pla naix de node tooling/wiki/document.mjs context → create.`);
  }
  if (INDEX_ESCRIPTORI.test(lexicalRisk) && ESCRIPTURA_OPACA.test(lexicalRisk)) return forceAsk(MOTIU_INDEX);
  const script = scriptSobreIndex(ordre, root, cwd);
  if (script) return forceAsk(`${MOTIU_INDEX} Script: ${script}.`);
  // Gauntlet T19 · respatller T18 (vegeu la capçalera): el lector no pot deixar en allow el que
  // l'escaneig de T18 ja preguntava, llevat d'una lectura pura simple. El pis és el mínim: «toca»
  // es calcula com a T18 (amb el seu mentions, més estret que l'actual), no com el lector.
  if (lecturaPuraSimple(ordre)) return ALLOW;
  const mencionaT18 = (dir) => new RegExp(`(?:^|[\\s/])${dir.replaceAll('.', '[.]')}(?=$|[\\s/;&|()])`).test(riskText);
  const tocaT18 = ancestorRisk || mencionaT18(path.posix.basename(DESK)) || cwdRel === DESK || cwdRel.startsWith(`${DESK}/`)
    || SECURITY_PATHS.some((dir) => mencionaT18(dir) || cwdRel === dir || cwdRel.startsWith(`${dir}/`))
    || /(?:AGENTS|CLAUDE)\.md|package(?:-lock)?\.json/i.test(riskText);
  // T24 · convergència amb Codex ffc8a1b51 (aprovat per MarIA, Guió e_a7e296e3): escriptors que no són
  // redirecció (cp, dd, install, sed -i) cap a govern, source/. d'un fitxer de govern i un heretoc cap a un
  // intèrpret amb govern a la vista. Només afig force_ask: no relaxa cap veredicte anterior.
  const escriptor = escriptorDeGovern(ordre, root, cwd);
  if (escriptor) return forceAsk(escriptor);
  const pis = pisT18(ordre, root, cwd, tocaT18, fisica);
  if (pis) return pis;
  // T25 (q_7650f1ed): darrere del pis, només sobre el que abans era ALLOW. Govern a la vista = la unió de les
  // tres lectures (lector, T18 i capa d'escriptors): guanya la més estricta.
  // Gauntlet T25 (segona ronda) · Dins d'una cadena que una altra shell interpretarà, la ruta de govern es pot formar
  // amb $, `, glob o claus («cp a .ag*/hooks.json», «.agen[t]s», «${d}ts»): el «govern a la vista» lèxic no la veu.
  const nivellCadena = cadenaCapAShell(ordre, shell);
  const governAmagable = nivellCadena === 2 && /[*?[\]{}$`]/.test(ordre);
  if (nivellCadena && (toca || tocaT18 || governAmagable || referencesGovernance(ordre, root, cwd)) && !lecturaPuraPerShell(ordre, root, cwd)) {
    return forceAsk("Cadena que acaba en una shell (bash/sh/zsh -lc, -c, | sh, <<<, eval, trap, osascript, awk system(), un programa calculat o una opció -c) amb govern a la vista: el seu contingut és codi que la capa d'escriptors no jutja; necessita autoritat explícita (executor-mutacio amb lease) o el Mestre.");
  }
  return ALLOW;
}

function motiuDeny(fitxer, errors) {
  const llista = errors.slice(0, MAX_ERRORS).map((e) => `- ${retalla(e)}`);
  if (errors.length > MAX_ERRORS) llista.push(`- … i ${errors.length - MAX_ERRORS} més`);
  return [
    `Porta Olivera · ${fitxer}`,
    ...llista,
    `Resol-ho ara (AGENTS §0.1): observa amb ${VIA_OLIVERA}, declara els vius a «## Activitat en curs» o arxiva amb --arxiva, i fes nàixer el document de la plantilla (node tooling/wiki/document.mjs context → create).`,
  ].join('\n');
}

function preEscriptura(args, { root, portes }) {
  const cami = camiDeArgs(args);
  if (!cami) return ask("Hook Olivera: eina d'escriptura sense TargetFile ni Path; cap comprovació feta.");
  const rel = relatiu(root, cami);
  if (rel === null) return ALLOW; // fora del repositori: artefactes propis de l'IDE (~/.gemini/…)
  if (zonaHumana(rel)) return forceAsk(`${rel} és a la zona humana (01_produccio): només amb ordre directa i explícita del Mestre (AGENTS §12).`);
  if (AUTOPROTEGITS.has(rel)) return forceAsk(`${rel} governa els hooks d'Antigravity (Olivera o fatiga): canviar-lo és decisió del Mestre.`);
  if (governat(rel)) return forceAsk(`${rel} és governança: usa executor-mutacio.mjs amb pla exacte i lease; l’eina directa no acredita autoritat.`);
  // Una àlies en src pot apuntar a governança o eixir de l'arrel. Reusa la
  // mateixa resolució física i defensa de hardlinks que la política de mutació.
  try {
    const physical = mutationPath(root,cami);
    if (governat(physical) || zonaHumana(physical)) return forceAsk(`${physical} és una ruta física protegida; l'àlies no acredita autoritat.`);
  } catch (error) { return forceAsk(`Ruta d'escriptura protegida: ${retalla(error.message)}`); }
  if (!alPrimerNivell(rel) || !esMd(rel)) return ALLOW;
  if (!portes) throw new Error('portes no carregades per a una escriptura a l’Escriptori');

  const nom = path.posix.basename(rel);
  if (!portes.esPetorreta(rel) && !portes.vigilat(nom)) return ALLOW;
  if (args.AllowMultiple === true && (args.StartLine !== undefined || args.EndLine !== undefined)) {
    return ask(`Hook Olivera · ${rel}: edició AllowMultiple limitada per línies; no es pot reconstruir el document. Escriu-lo sencer o demana permís.`);
  }

  let op;
  try { op = portes.operacio({ toolArgs: sensePosicions(args), cwd: root }); }
  catch (e) { return ask(`Hook Olivera · ${rel}: ${retalla(e.message)}. No es pot reconstruir el document; escriu-lo sencer (write_to_file) o demana permís.`); }
  if (!op || op.fora || typeof op.contingut !== 'string') {
    return ask(`Hook Olivera · ${rel}: la porta documental no reconeix la ruta; cap comprovació feta.`);
  }

  const fitxer = op.fitxer;
  const errors = [];
  // La petorreta viatja amb el seu nom: el pla de la seua jornada val (261007, defecte de mitjanit).
  if (portes.esPetorreta(fitxer)) errors.push(...portes.olivera(op.contingut, fitxer));
  errors.push(...portes.plantilla(fitxer, op.contingut).map((e) => `[Plantilla viva] ${e}`));
  return errors.length ? { decision: 'deny', reason: motiuDeny(fitxer, errors) } : ALLOW;
}

/**
 * PreToolUse. `portes` només cal quan `calenPortes` ho diu; si falta, llança i el cridador pregunta.
 * `observada(conversa)` diu si la taula s'ha observat en esta conversa dins de la
 * finestra; sense ella no hi ha acte reflex de convocatòria (nucli pur).
 */
export function preTool(payload, { root, portes = null, observada = null } = {}) {
  const crida = payload?.toolCall;
  const nom = crida?.name;
  if (typeof nom !== 'string' || !nom) return ask('Hook Olivera: payload sense toolCall.name; cap comprovació feta.');
  const args = argsDe(crida);
  if (nom === 'run_command') return preShell(args, root, { conversa: clauConversa(payload), observada });
  if (!esEscriptura(nom, args)) return ALLOW;
  return preEscriptura(args, { root, portes });
}

export function missatgeTaula(errors = []) {
  const llista = Array.isArray(errors) ? errors : [];
  const mostra = llista.slice(0, 3).map((e) => retalla(e, 160)).join(' · ');
  const mes = llista.length > 3 ? ` (+${llista.length - 3})` : '';
  return `[Escriptori brut · AGENTS §0.1] ${mostra || 'la porta no diu per què'}${mes}. Resol-ho en este torn, abans de redactar cap prompt o pla: observa (${VIA_OLIVERA}) → actua (declara els vius a «## Activitat en curs», arxiva la resta amb --arxiva, corregix les àncores) → verifica (la porta ix amb 0) → informa (una línia al Mestre).`;
}

/**
 * Briefing de taula: el que la porta deixa passar perquè està declarat viu, dit en
 * veu alta una vegada per conversa i jornada. Llista tots els declarats vius (al
 * primer crit d'una conversa tots són d'abans d'ella), els més antics primer, i
 * diu quants són d'abans de hui. Els que la porta no deixa eixir per nom
 * (NOM_PER_NOM) es diuen a banda i no reben l'ordre --nom: si cap no hi cap, el
 * briefing no la dona. Null si no hi ha res a dir.
 */
function missatgeBriefing({ dia = '', documents = [], artefactes = 0, artefactesSenseNom = 0, vida = null } = {}) {
  const parells = Array.isArray(documents)
    ? documents.filter((n) => typeof n === 'string' && n).map((n) => ({ nom: n, curt: n.replace(/\.md$/i, '') })).sort((a, b) => (a.curt < b.curt ? -1 : a.curt > b.curt ? 1 : 0))
    : [];
  const docs = parells.map((p) => p.curt);
  const art = Number.isInteger(artefactes) && artefactes > 0 ? artefactes : 0;
  if (!docs.length && !art) return null;
  const antics = docs.filter((n) => /^\d{6}_/.test(n) && n.slice(0, 6) < dia).length;
  const noms = docs.slice(0, MAX_NOMS_BRIEFING).join(', ');
  const mes = docs.length > MAX_NOMS_BRIEFING ? ` +${docs.length - MAX_NOMS_BRIEFING}` : '';
  const docsSenseNom = parells.filter((p) => !NOM_PER_NOM.test(p.nom)).map((p) => p.curt);
  const artSenseNom = Number.isInteger(artefactesSenseNom) && artefactesSenseNom > 0 ? Math.min(artefactesSenseNom, art) : 0;
  const senseNom = docsSenseNom.length + artSenseNom;
  const que = [
    docs.length ? `${docs.length} document(s) continuen declarats vius a «## Activitat en curs»${antics ? `, ${antics} d'abans de hui` : ''} (${noms}${mes})` : '',
    art ? `${art} artefacte(s) d'abans de hui continuen al primer nivell` : '',
  ].filter(Boolean).join(', i ');
  const quins = docsSenseNom.length ? `: ${docsSenseNom.slice(0, 3).join(', ')}${docsSenseNom.length > 3 ? ` +${docsSenseNom.length - 3}` : ''}` : '';
  const limit = senseNom ? ` ${senseNom} no pot(en) eixir per nom (majúscules o nom no termodinàmic; ANC-06${quins}): per a eixos, pregunta al Mestre.` : '';
  const via = senseNom < docs.length + art
    ? `si no, ${VIA_OLIVERA} --arxiva --sec --nom NOM i, si la simulació quadra, sense --sec`
    : 'si no, pregunta al Mestre, perquè la porta no els deixa eixir per nom';
  return `${MARCA_BRIEFING} · AGENTS §0.1 · primera crida de la conversa] La porta Olivera és verda, però verd no vol dir consumit: ${que}.${limit}${Array.isArray(vida) && vida.length ? ' Una declaració caduca amb el seu motiu: un RANCI ja no en té cap que es comprove.' : ' Una declaració de viu no caduca sola.'} Decidix-los abans de la primera tasca: si encara el necessita algú (core-higiene-escriptori, pas 0), es queda declarat i ho dius al Mestre (qui i per a què); ${via}. Si la porta no et deixa fer el gest, pregunta al Mestre: ni mv, ni rm, ni scripts sobre l'índex. Informa el Mestre en una línia.${frasesVida(vida)}`;
}

/**
 * 261009 · Porta v4: qui necessita cada declarat viu, els rancis primer. Sense `vida`
 * (porta v3, o proves amb portes falses), res: el text d'abans, byte a byte.
 */
function frasesVida(vida) {
  if (!Array.isArray(vida) || !vida.length) return '';
  const ordre = [...vida].sort((a, b) => Number(Boolean(a.valid)) - Number(Boolean(b.valid)));
  const trossos = ordre.slice(0, MAX_NOMS_BRIEFING).map((v) => `${String(v.nom).replace(/\.md$/i, '')} ← ${v.valid ? retalla(v.motiu, 70) : `RANCI, ${retalla(v.motiu, 70)}`}`);
  const mes = ordre.length > MAX_NOMS_BRIEFING ? ` +${ordre.length - MAX_NOMS_BRIEFING}` : '';
  return ` Qui els necessita (porta v4): ${trossos.join('; ')}${mes}.`;
}

/** Conversa del payload, o «sense-conversa»: la clau de les memòries del hook. */
function clauConversa(payload) {
  return typeof payload?.conversationId === 'string' && payload.conversationId ? payload.conversationId : 'sense-conversa';
}

/** Clau de la memòria del briefing: una per conversa i jornada. */
function clauBriefing(payload, dia) {
  return `${clauConversa(payload)}:${dia}`;
}

/**
 * PreInvocation. La taula bruta ho diu una vegada per crida, curt. La taula neta
 * calla, llevat del briefing de la jornada: només si les portes saben calcular
 * els heretats i el host sap recordar que ja l'ha dit (`primera`).
 */
export function preInvocation({ portes = null, payload = null, primera = null } = {}) {
  if (!portes) throw new Error('portes no carregades per a comprovar la taula');
  const r = portes.taula();
  if (!r || typeof r.valid !== 'boolean') throw new Error('checkTaula ha tornat un resultat il·legible');
  if (!r.valid) return { injectSteps: [{ ephemeralMessage: missatgeTaula(r.errors) }] };
  if (typeof portes.heretats !== 'function' || typeof primera !== 'function') return {};
  const h = portes.heretats();
  if (!h || typeof h.dia !== 'string' || !Array.isArray(h.documents)) throw new Error('heretats ha tornat un resultat il·legible');
  const missatge = missatgeBriefing(h);
  if (!missatge || !primera(clauBriefing(payload, h.dia))) return {};
  return { injectSteps: [{ ephemeralMessage: missatge }] };
}

/**
 * Heretats de la taula amb les funcions de la porta Olivera instal·lada: tots els
 * fitxers solts del primer nivell que l'índex declara vius (de qualsevol data i
 * extensió, també els .md en majúscules que no són documents termodinàmics), i el
 * recompte dels artefactes d'abans de hui que no són documents termodinàmics ni
 * estan declarats vius, amb quants d'eixos no poden eixir per nom. Només llig.
 */
function heretatsDe(root, olivera, dia = typeof olivera?.avui === 'function' ? olivera.avui() : null) {
  for (const f of ['avui', 'vius', 'inventari']) {
    if (typeof olivera?.[f] !== 'function') throw new Error(`porta-olivera.mjs no exporta ${f}: cal la porta v3`);
  }
  if (typeof dia !== 'string' || !/^\d{6}$/.test(dia)) throw new Error(`dia il·legible: ${dia}`);
  const viu = olivera.vius(root);
  const termodinamics = new Set(olivera.inventari(root).map((d) => d.nom));
  const dir = path.join(root, DESK);
  const solts = fs.existsSync(dir)
    ? fs.readdirSync(dir, { withFileTypes: true })
      .filter((e) => e.isFile() && !e.name.startsWith('.') && e.name.toLowerCase() !== '00_index_escriptori.md')
      .map((e) => e.name)
    : [];
  const declarat = (nom) => viu.has(nom.replace(/\.md$/, ''));
  const documents = solts.filter(declarat).sort();
  const vells = solts.filter((n) => !declarat(n) && !termodinamics.has(n) && /^\d{6}_/.test(n) && n.slice(0, 6) < dia);
  // 261009: qui necessita cada declarat viu (porta v4). Sense checkConvocatoria, el briefing d'abans.
  const vida = typeof olivera.checkConvocatoria === 'function'
    ? olivera.checkConvocatoria(root).vida.filter((v) => documents.includes(v.nom)).map((v) => ({ nom: v.nom, valid: v.valid, motiu: v.motiu }))
    : null;
  return { dia, documents, artefactes: vells.length, artefactesSenseNom: vells.filter((n) => !NOM_PER_NOM.test(n)).length, ...(vida && { vida }) };
}

/** Quines portes cal carregar abans de decidir: 'taula', 'escriptura' o null. */
export function calenPortes(mode, payload, root) {
  if (mode === 'pre-invocation') return 'taula';
  if (mode !== 'pre-tool') return null;
  const crida = payload?.toolCall;
  const nom = crida?.name;
  const args = argsDe(crida);
  if (typeof nom !== 'string' || nom === 'run_command' || !esEscriptura(nom, args)) return null;
  const rel = relatiu(root, camiDeArgs(args));
  return rel && alPrimerNivell(rel) && esMd(rel) ? 'escriptura' : null;
}

export function decidix(mode, payload, ctx) {
  if (mode === 'pre-tool') return preTool(payload, ctx);
  if (mode === 'pre-invocation') return preInvocation({ ...ctx, payload });
  throw new Error(`mode desconegut «${mode ?? ''}»`);
}

/** Resposta davant qualsevol error: pregunta (pre-tool) o avisa que no s'ha pogut mirar (pre-invocation). */
export function perError(mode, error) {
  const m = retalla(error?.message ?? error);
  return mode === 'pre-invocation'
    ? { injectSteps: [{ ephemeralMessage: `[Hook Olivera] no s'ha pogut comprovar l'Escriptori (${m}). Comprova-ho a mà amb ${VIA_OLIVERA} i avisa el Mestre.` }] }
    : ask(`Hook Olivera: error intern (${m}); cap comprovació feta.`);
}

/** Decisió que queda a la traça: la de pre-tool, o el tipus d'injecció de pre-invocation. */
function decisioDeTraca(eixida) {
  if (eixida?.decision) return eixida.decision;
  const missatge = eixida?.injectSteps?.[0]?.ephemeralMessage;
  if (typeof missatge !== 'string') return eixida?.injectSteps ? 'injecta' : 'res';
  return missatge.startsWith(MARCA_BRIEFING) ? 'briefing' : 'injecta';
}

/* ── Procés ───────────────────────────────────────────────────────────────── */

async function carregaPortes(tipus, root) {
  const olivera = await import('./porta-olivera.mjs');
  if (tipus === 'taula') {
    if (typeof olivera.checkTaula !== 'function') throw new Error('porta-olivera.mjs no exporta checkTaula: cal la porta v3');
    // 261009: amb la porta v4, la taula és checkEscriptori (en fase «bloqueig», també la convocatòria).
    const taula = typeof olivera.checkEscriptori === 'function' ? () => olivera.checkEscriptori(root) : () => olivera.checkTaula(root);
    return { taula, heretats: () => heretatsDe(root, olivera) };
  }
  const [reflex, viva] = await Promise.all([import('./porta-reflex.mjs'), import('./porta-plantilla-viva.mjs')]);
  return {
    esPetorreta: (rel) => olivera.esPetorreta(rel),
    vigilat: (nom) => viva.vigilat(nom),
    operacio: (payload) => reflex.normalitza(payload, root),
    olivera: (contingut, fitxer) => olivera.checkOlivera(root, { contingut, fitxer }).errors,
    plantilla: (rel, contingut) => viva.inspeccionaText(root, rel, contingut).errors,
  };
}

/**
 * Memòria del briefing: true la primera vegada que es demana una clau, i la
 * deixa escrita. Si no la pot llegir o escriure, false: sense memòria, el
 * briefing es repetiria a cada crida.
 */
function primeraDeLaJornada(root, clau) {
  const fitxer = path.join(root, BRIEFINGS);
  try {
    if (fs.existsSync(fitxer) && fs.readFileSync(fitxer, 'utf8').includes(`"clau":${JSON.stringify(clau)}`)) return false;
    fs.mkdirSync(path.dirname(fitxer), { recursive: true });
    fs.appendFileSync(fitxer, `${JSON.stringify({ t: new Date().toISOString(), clau })}\n`);
    return true;
  } catch {
    return false;
  }
}

/**
 * Memòria de l'acte reflex de convocatòria: una línia per informe de la porta que
 * el hook ha deixat passar, amb la conversa. Si no es pot escriure, la convocatòria
 * tornarà a demanar l'informe, i el motiu del deny diu que cal preguntar al Mestre.
 */
function anotaObservacio(root, payload) {
  if (payload?.toolCall?.name !== 'run_command') return;
  const args = argsDe(payload.toolCall);
  const ordre = ordreDe(args);
  if (ordre === null || !esInforme(ordre, root, cwdDe(args, root))) return;
  try {
    const fitxer = path.join(root, OBSERVACIONS);
    fs.mkdirSync(path.dirname(fitxer), { recursive: true });
    fs.appendFileSync(fitxer, `${JSON.stringify({ t: new Date().toISOString(), conv: clauConversa(payload) })}\n`);
  } catch { /* sense memòria, la convocatòria tornarà a demanar l'informe */ }
}

/**
 * S'ha observat la taula en esta conversa dins de la finestra? Una memòria absent
 * vol dir que no; una memòria il·legible (no absent) no bloqueja mai.
 */
function observadaRecent(root, conversa, ara = Date.now()) {
  let text;
  try { text = fs.readFileSync(path.join(root, OBSERVACIONS), 'utf8'); }
  catch (e) { return e?.code !== 'ENOENT'; }
  return text.split('\n').some((linia) => {
    try {
      const o = JSON.parse(linia);
      const t = Date.parse(o?.t);
      return o?.conv === conversa && Number.isFinite(t) && t <= ara && ara - t < FINESTRA_OBSERVACIO_MS;
    } catch { return false; }
  });
}

function llegeixPayload() {
  if (process.stdin.isTTY) return { payload: null, error: 'stdin és un terminal: cap payload' };
  let raw;
  try { raw = fs.readFileSync(0, 'utf8'); } catch (e) { return { payload: null, error: `stdin il·legible (${e.message})` }; }
  if (!raw.trim()) return { payload: null, error: 'payload buit' };
  try { return { payload: JSON.parse(raw), error: null }; } catch (e) { return { payload: null, error: `payload il·legible (${e.message})` }; }
}

function traca(root, entrada) {
  try {
    const fitxer = path.join(root, TRACA);
    fs.mkdirSync(path.dirname(fitxer), { recursive: true });
    fs.appendFileSync(fitxer, `${JSON.stringify({ t: new Date().toISOString(), ...entrada })}\n`);
  } catch { /* la traça no decidix mai */ }
}

const escriu = (eixida) => process.stdout.write(`${JSON.stringify(eixida)}\n`);

/** Gauntlet T25 (segona ronda) · L'interruptor del Mestre apaga el hook només amb el nom exacte: en un volum que no
 * distingix majúscules, existsSync('…/antigravity-hook.off') també és cert per a «Antigravity-Hook.OFF». */
function interruptorAmbNomExacte(root) {
  const cami = path.join(root, INTERRUPTOR);
  try { return fs.readdirSync(path.dirname(cami)).includes(path.basename(cami)); } catch { return false; }
}

async function main(argv) {
  const mode = argv[0];
  const root = path.resolve(process.env.SDP_ARREL || process.cwd());
  // stdin es buida sempre: l'IDE hi escriu el payload sencer i no ha de trobar la canonada tancada.
  const { payload, error } = llegeixPayload();
  if (interruptorAmbNomExacte(root)) { escriu(mode === 'pre-tool' ? ALLOW : {}); return; }

  let eixida;
  try {
    if (!MODES.includes(mode)) throw new Error(`mode desconegut «${mode ?? ''}»`);
    if (mode === 'pre-tool' && error) throw new Error(error);
    const tipus = calenPortes(mode, payload, root);
    const portes = tipus ? await carregaPortes(tipus, root) : null;
    eixida = decidix(mode, payload, {
      root, portes,
      primera: (clau) => primeraDeLaJornada(root, clau),
      observada: (conversa) => observadaRecent(root, conversa),
    });
    // Només un informe que el hook ha deixat passar compta com a taula observada.
    if (mode === 'pre-tool' && eixida?.decision === 'allow') anotaObservacio(root, payload);
  } catch (e) {
    eixida = perError(mode, e);
  }

  const args = argsDe(payload?.toolCall);
  const missatge = eixida.injectSteps?.[0]?.ephemeralMessage;
  const ordre = ordreDe(args);
  const camiTraca = camiDeArgs(args);
  traca(root, {
    mode: mode ?? null,
    eina: payload?.toolCall?.name ?? null,
    fitxer: relatiu(root, camiTraca) ?? (camiTraca ? 'fora del repositori' : null),
    // Ordre del Mestre (261007): l'ordre retallada, perquè la traça puga contrastar
    // una acta sense llegir la transcripció privada de l'IDE.
    ...(ordre !== null ? { ordre: retalla(ordre, 160) } : {}),
    decisio: decisioDeTraca(eixida),
    ...(eixida.reason ? { motiu: retalla(eixida.reason, 200) } : typeof missatge === 'string' ? { motiu: retalla(missatge, 200) } : {}),
  });
  escriu(eixida);
}

// Mateixa guarda que porta-olivera.mjs: sota un symlink (/var → /private/var a
// macOS) `process.argv[1]` i `import.meta.url` no coincidixen si no es resol el
// camí real, i el mòdul es carregaria en silenci sense decidir res.
function esEntrada() {
  try { return Boolean(process.argv[1]) && import.meta.url === pathToFileURL(fs.realpathSync(process.argv[1])).href; }
  catch { return false; }
}
if (esEntrada()) {
  main(process.argv.slice(2)).catch((e) => escriu(perError(process.argv[2], e)));
}
