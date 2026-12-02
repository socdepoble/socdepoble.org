#!/usr/bin/env node
/** Despertar · fotografia d'arrencada de sessió.
 *
 *  Dos canals, i la diferència entre ells és tota la reparació de T6/T7:
 *
 *  1. STDOUT (canal fresc). El hook `SessionStart` executa aquest script i
 *     l'eixida entra al context DESPRÉS de generar-se. Ací sí que hi va la
 *     llista real de l'Escriptori: per construcció no pot ser d'ahir.
 *
 *  2. `.agents/ON_ESTIC.md` (canal ranci). `CLAUDE.md` l'`@`-importa, i eixa
 *     importació es resol ABANS que aquest script escriga. Qui llig el fitxer
 *     sempre llig la sessió anterior. Per tant el fitxer ja NO conté cap nom
 *     de fitxer de l'Escriptori: un avís no repara res, i la llista d'ahir
 *     apuntava a documents que hui són a `90_arxiu_historic/`, que AGENTS §5
 *     prohibix llegir en procediments automàtics. El fitxer dona l'ordre de
 *     llistar; el contingut viu al canal fresc.
 *
 *  L'ESTAT es llig per la PRIMERA capçalera `## ESTAT_ACTUAL · …` del fitxer,
 *  que és on els agents escriuen de veres (el fitxer creix pel principi). El
 *  bloc delimitat `<!-- SDP:ESTAT_ACTUAL -->` queda com a reserva.
 */
import { CAMINS, arrelSegura } from '../lib/arrel.mjs';
import { normalitzaDataISO, seleccionaTopAccionables } from '../node0/normalitzador_observatori_node0.mjs';
import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';
import { pathToFileURL } from 'url';

const rootDir = arrelSegura();

const ESCRIPTORI = CAMINS.escriptori;
const ACTES = CAMINS.actes;
const OMESOS = new Set(['00_bandeja_d_entrada', '01_produccio']);

function runGitCommand(cmd) {
  try {
    return execSync(cmd, { cwd: rootDir, encoding: 'utf-8' }).trim();
  } catch {
    return 'Desconegut';
  }
}

/** Llista viva de l'Escriptori. Només per al canal fresc. */
export function escriptori() {
  const desktopPath = path.join(rootDir, ESCRIPTORI);
  try {
    const files = fs.readdirSync(desktopPath)
      .filter((f) => !OMESOS.has(f.toLowerCase()) && !f.startsWith('.'));
    if (files.length === 0) return { files: [], text: "L'escriptori està net." };
    return { files, text: files.map((f) => `- ${f}`).join('\n') };
  } catch {
    return { files: [], text: "Error llegint l'escriptori." };
  }
}

/**
 * Data `AAMMDD_HHMM` → Date. El segell és hora local de paret (és el que
 * escriuen els agents i el que porten els noms de fitxer), i les `mtime` amb
 * què es compara també ho són: construïm la data en local, mai en UTC, o el
 * desfasament de fus amaga rancieses de fins a dues hores.
 */
function segellATemps(segell) {
  const m = /^(\d{2})(\d{2})(\d{2})_(\d{2})(\d{2})$/.exec(segell || '');
  if (!m) return null;
  const [, aa, mm, dd, hh, mi] = m;
  return new Date(2000 + Number(aa), Number(mm) - 1, Number(dd), Number(hh), Number(mi));
}

/**
 * Primera capçalera `## ESTAT_ACTUAL · …` del fitxer (la de dalt, la que
 * s'escriu de veres). Reserva: el bloc delimitat del final.
 */
export function estatActual(content) {
  const capcalera = /^##[ \t]+ESTAT_ACTUAL(.*)\r?\n([\s\S]*?)(?=^##[ \t]|$(?![\s\S]))/m.exec(content);
  if (capcalera) {
    const titol = capcalera[1].trim();
    return {
      origen: 'capcalera',
      titol,
      segell: segellDe(titol),
      text: `## ESTAT_ACTUAL${capcalera[1]}\n${capcalera[2]}`.trim()
    };
  }
  const bloc = /<!-- SDP:ESTAT_ACTUAL -->([\s\S]*?)<!-- \/SDP:ESTAT_ACTUAL -->/.exec(content);
  if (bloc) {
    return { origen: 'bloc', titol: '', segell: null, text: bloc[1].trim() };
  }
  throw new Error('ESTAT no disponible: ni capçalera ESTAT_ACTUAL ni bloc delimitat');
}

/**
 * Segell del títol d'una capçalera d'ESTAT, normalitzat a `aammdd_hhmm`. Accepta el format
 * curt (`261008_1919`) i el que escriuen de veres els agents des del 261004
 * (`2026-10-08 19:19`); sense el segon, l'avís d'ESTAT ranci no saltava mai (261009).
 */
export function segellDe(titol) {
  const curt = /·\s*(\d{6}_\d{4})/.exec(titol || '');
  if (curt) return curt[1];
  const llarg = /·\s*(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})/.exec(titol || '');
  return llarg ? `${llarg[1].slice(2)}${llarg[2]}${llarg[3]}_${llarg[4]}${llarg[5]}` : null;
}

/** Fitxer viu més recent de les carpetes de treball, per detectar un ESTAT ranci. */
function darreraActivitat() {
  let max = null;
  for (const dir of [ESCRIPTORI, ACTES]) {
    const full = path.join(rootDir, dir);
    if (!fs.existsSync(full)) continue;
    for (const name of fs.readdirSync(full)) {
      if (name.startsWith('.')) continue;
      const stat = fs.statSync(path.join(full, name));
      if (!stat.isFile()) continue;
      if (!max || stat.mtime > max.mtime) max = { mtime: stat.mtime, name: `${dir}/${name}` };
    }
  }
  return max;
}

export function avisRanci(estat, activitat) {
  if (!activitat) return null;
  const quan = segellATemps(estat.segell);
  if (!quan) {
    return `L'ESTAT s'ha llegit del ${estat.origen === 'bloc' ? 'bloc delimitat de reserva' : 'capçalera sense segell horari'}: no es pot datar. El fitxer viu més recent és \`${activitat.name}\`.`;
  }
  const retard = activitat.mtime.getTime() - quan.getTime();
  if (retard <= 0) return null;
  const minuts = Math.round(retard / 6e4);
  const quant = minuts < 120 ? `${minuts} min` : `${Math.round(minuts / 60)} h`;
  return `ESTAT RANCI: l'últim relleu és de ${estat.segell} i \`${activitat.name}\` s'ha tocat ${quant} després. Hi ha faena feta que ningú ha anotat a \`.agents/ESTAT.md\`.`;
}

export function fotografia() {
  const branch = runGitCommand('git rev-parse --abbrev-ref HEAD');
  const hash = runGitCommand('git rev-parse --short HEAD');
  const ara = new Date().toISOString();
  const estat = estatActual(fs.readFileSync(path.join(rootDir, '.agents/ESTAT.md'), 'utf-8'));
  const taula = escriptori();
  const avis = avisRanci(estat, darreraActivitat());
  return { branch, hash, ara, estat, taula, avis };
}

/** Canal fresc: entra al context després de generar-se. Ací sí que hi ha noms. */
function textFresc({ branch, hash, ara, estat, taula, avis, olivera = '', autorsNode0 = '' }) {
  return `# ON_ESTIC · fotografia viva (${ara})

**Branca Git:** ${branch}
**Commit:** ${hash}
${avis ? `\n> [!WARNING]\n> ${avis}\n` : ''}
## 1. Contingut de l'Escriptori (\`${ESCRIPTORI}/\`)

Aquesta llista s'ha llegit del disc fa un instant, en aquesta mateixa arrencada. És la bona.

${taula.text}
${olivera ? `\n${olivera}\n` : ''}${autorsNode0 ? `\n${autorsNode0}\n` : ''}
## 2. Últim relleu de \`.agents/ESTAT.md\`

${estat.text}

## 3. Ordre d'arrencada

1. Llig els documents de l'Escriptori d'ací dalt que tinguen a vore amb la faena.
2. Contrasta el relleu amb l'última Acta Marmota de \`${ACTES}/\`.
3. Espera les ordres del Mestre.
`;
}

/**
 * Canal ranci: el que `CLAUDE.md` `@`-importa. Sense cap nom de fitxer de
 * l'Escriptori, perquè qui el llig el llig una sessió tard.
 */
function textFitxer({ branch, hash, ara, estat, avis }) {
  return `---
type: document
status: generat
description: Punter d'arrencada de sessió generat per despertar.mjs
---
# ON_ESTIC.md (Punter de Sessió)

> [!IMPORTANT]
> **GENERAT:** ${ara}
> Aquest document l'\`@\`-importa \`CLAUDE.md\`, i eixa importació es resol ABANS
> que el hook l'escriga: la còpia que tens al context és la de la sessió
> anterior. Per això **ací no hi ha cap llista de l'Escriptori**: la d'ahir
> apuntava a documents que ja són a \`90_arxiu_historic/\`, i AGENTS §5 prohibix
> llegir eixa carpeta en procediments automàtics.

**Branca Git:** ${branch}
**Commit:** ${hash}

## 1. Contingut de l'Escriptori (Taula de Treball)

No el tens ací, i és a propòsit. Tens dos maneres d'obtindre'l fresc:

- L'eixida del hook \`SessionStart\` d'aquesta sessió (canal fresc), o
- \`node tooling/brain/despertar.mjs\` (\`npm run despertar\`), que l'imprimix.

Si no tens cap de les dues, llista \`${ESCRIPTORI}/\` amb una eina abans de decidir res.

## 2. Resum de l'ESTAT recent
${avis ? `\n> [!WARNING]\n> ${avis}\n` : ''}
Últim relleu anotat a \`.agents/ESTAT.md\` (primera capçalera del fitxer):

${estat.text}

## 3. Què has de fer ara?

1. Aconseguix la llista viva de l'Escriptori (§1) i llig el que hi haja.
2. Contrasta el relleu amb l'última Acta Marmota de \`${ACTES}/\`.
3. Espera les ordres del Mestre.

## Vincles

- [[00_index]]
`;
/* 31-10-2026 · La secció Vincles la porta el generador, no una edició a mà
   posterior: sense ella, cada regeneració trencava la porta Frontmatter (F9). */
}

/**
 * Informe de la porta Olivera per al canal fresc (261009): verda o roja, el motiu de cada
 * declarat viu i els avisos de la convocatòria. Mai llança: una porta que no es pot passar
 * es diu, no s'amaga. Només va a stdout; l'ON_ESTIC continua sense noms de l'Escriptori.
 */
export async function informeOlivera(arrel = rootDir) {
  try {
    const olivera = await import('../gates/porta-olivera.mjs');
    const r = typeof olivera.checkEscriptori === 'function'
      ? olivera.checkEscriptori(arrel)
      : { ...olivera.checkTaula(arrel), avisos: [], convocatoria: null };
    const linies = [`## 1b. Porta Olivera (${r.valid ? 'verda' : 'roja'}${r.convocatoria ? `, convocatòria en fase «${r.convocatoria.fase}»` : ''})`, ''];
    for (const e of r.errors) linies.push(`- ❌ ${e}`);
    for (const v of r.convocatoria?.vida ?? []) linies.push(`- ${v.valid ? '🌿' : '🍂'} ${v.nom.replace(/\.md$/, '')} ← ${v.motiu}`);
    for (const a of r.avisos) linies.push(`- ⚠️ ${a}`);
    if (linies.length === 2) linies.push('- Taula neta i sense declarats vius.');
    return linies.join('\n');
  } catch (error) {
    return `## 1b. Porta Olivera\n\n- No s'ha pogut passar la porta (${error.message}). Passa-la a mà: npm run porta:olivera`;
  }
}

/**
 * Resum viu dels estudis diaris dels autors favorits al Node 0 (IDEA-436 + KIT_G7).
 * Només s'imprimix al canal fresc (stdout), mai a `.agents/ON_ESTIC.md`.
 */
export function informeAutorsNode0(arrel = rootDir) {
  const estatDir = path.resolve(
    arrel,
    '../_investigacio_ia_de_poble/00_CULTURA_TECNICA_DESTIL_LADA_MARIA_NODE0/observatori_rss_node0'
  );
  const estatPath = path.join(estatDir, 'estat_lectura.json');
  if (!fs.existsSync(estatPath)) return '';
  try {
    const raw = JSON.parse(fs.readFileSync(estatPath, 'utf-8'));
    const actualitzat = String(raw.actualitzat || '');
    const edatMs = actualitzat ? Date.now() - new Date(actualitzat).getTime() : NaN;
    const alertaFrescor = Number.isFinite(edatMs) && edatMs > 26 * 3600 * 1000
      ? ` ⚠️ FA ${Math.round(edatMs / 3600000)} h QUE NO CORRE EL CRON MATINAL (07:30 CET)!`
      : '';
    const implPath = path.join(estatDir, 'estat_novetats_implementades.json');
    let estatImplementades = null;
    if (fs.existsSync(implPath)) {
      try {
        estatImplementades = JSON.parse(fs.readFileSync(implPath, 'utf-8'));
      } catch {
        estatImplementades = null;
      }
    }
    const items = Object.values(raw.articlesProcessats || {}).filter(
      (a) => a && a.fitxaNom && !String(a.resumCurt || '').includes('[ERROR ')
    );
    const aplicar = items.filter((a) => a.veredicte === 'APLICAR_JA');
    const cartera = items.filter((a) => a.veredicte === 'GUARDAR_EN_CARTERA');
    const { items: topAccionables, estadistiques } = seleccionaTopAccionables(items, {
      limit: 5,
      minUtilitat: 6,
      estatImplementades
    });
    const top = topAccionables.map((e) => {
      const d = e.dataISO && e.dataISO !== '0000-00-00' ? e.dataISO : normalitzaDataISO(e.dataPublicacio);
      return `- 🟢 [${e.utilitat}/10] (${d}) **${e.autor}**: ${e.titol} (\`fitxes_articles/${e.fitxaNom}\`)`;
    });
    return [
      `## 1c. Estudis Diaris d'Autors Favorits · Node 0 (actualitzat ${actualitzat || 'desconegut'} · ${items.length} articles: ${aplicar.length} APLICAR_JA, ${cartera.length} cartera · Top ${top.length} deduplicats, filtrats ${estadistiques.descartatsSorollHype} soroll/shorts i ${estadistiques.descartatsJaImplementats} ja implementats)${alertaFrescor}`,
      '',
      ...(top.length ? top : ['- Sense entrades APLICAR_JA noves ni accionables ara mateix.']),
      '- Informe complet: `../_investigacio_ia_de_poble/00_CULTURA_TECNICA_DESTIL_LADA_MARIA_NODE0/ULTIM_INFORME_MATINAL_PER_A_MARIA_I_JAVI.md`',
    ].join('\n');
  } catch (err) {
    return `## 1c. Estudis Diaris d'Autors Favorits · Node 0\n\n- Avís llegint estat_lectura.json: ${err.message}`;
  }
}

async function main() {
  const foto = fotografia();
  fs.writeFileSync(path.join(rootDir, '.agents/ON_ESTIC.md'), textFitxer(foto), 'utf-8');
  process.stdout.write(
    textFresc({ ...foto, olivera: await informeOlivera(rootDir), autorsNode0: informeAutorsNode0(rootDir) })
  );
  if (foto.avis) console.error(`[despertar.mjs] ⚠️ ${foto.avis}`);
}

// `import.meta.url` porta el camí REAL i `process.argv[1]` el camí tal com
// s'ha escrit: sota un symlink (/var cap a /private/var a macOS, i qualsevol
// fixture de proves a os.tmpdir()) no coincidixen, el mòdul es carrega en
// silenci i la porta ix 0 sense comprovar res. Resoldre el symlink és el que
// fa que la guarda parle sempre.
if (process.argv[1] && import.meta.url === pathToFileURL(fs.realpathSync(process.argv[1])).href) main();
