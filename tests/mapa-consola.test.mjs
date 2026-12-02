// DESTÍ: tests/mapa-consola.test.mjs (substituïx el fitxer sencer; s'executa amb node --test)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { recullMapa, recullFonts, eixidaDePorta, llegeixPlist, compteLlicons, mencionsDeSkills, hooksGit, errorRecent, llegeixEstatLaunchd, arnesosObservats } from '../tooling/brain/mapa-consola.mjs';
import { SOURCES } from '../tooling/brain/context-local.mjs';
import { normalitzaMapa } from '../src/sections/consola/mapa/mapaContent.js';
import { seleccionaPassos } from '../tooling/gates/run-portes.mjs';

const ARA = Date.parse('2026-09-24T12:00:00Z');
/* O4-CLAUDE-3 · Els passos readOnly de run-portes.mjs --diagnostic, els que
   compta la cadena-portes del Mapa (mapa-consola.mjs · cadenaPortes). La
   llista de noms és explícita: qui afig o lleva una porta de diagnòstic ho
   veu ací. Onades 1-3 (cc3e443dc) hi va afegir la Higiene de paquets, la
   seté; abans el recompte (6) estava escrit a mà en dues proves. */
const PASSOS_DIAGNOSTIC = seleccionaPassos({ diagnostic: true });

function escriu(arrel, rel, text) {
  fs.mkdirSync(path.dirname(path.join(arrel, rel)), { recursive: true });
  fs.writeFileSync(path.join(arrel, rel), text);
}

/** Un Mas fictici amb una skill carregada per CLAUDE.md i una d'orfe. */
function mas() {
  const arrel = fs.mkdtempSync(path.join(os.tmpdir(), 'mapa-'));
  escriu(arrel, 'CLAUDE.md', '@.agents/skills/sdp-workflow/SKILL.md\n\nREFLEX\n');
  escriu(arrel, '.agents/skills/sdp-workflow/SKILL.md', '---\ntype: skill\nstatus: canonic\ndescription: Workflow principal de treball.\nname: sdp-workflow\n---\n# W\nCrida wiki-orfe i wiki-inexistent; no .sdp-reflex.\n\n## Lliçons del Mestre\n\n- una\n- dues\n');
  escriu(arrel, '.agents/skills/wiki-orfe/SKILL.md', '---\ntype: skill\nstatus: canonic\ndescription: Una skill que ningú crida.\nname: wiki-orfe\n---\n# O\n');
  escriu(arrel, '.agents/skills_index.json', JSON.stringify({ core: [{ name: 'sdp-workflow', triggers_on: ['workflow'] }], plugins: {} }));
  escriu(arrel, 'tooling/wiki/schema.json', JSON.stringify({
    type: 'object', additionalProperties: false, required: ['type', 'status', 'description'],
    properties: { type: { type: 'string' }, status: { type: 'string' }, description: { type: 'string' }, name: { type: 'string' } }
  }));
  escriu(arrel, 'package.json', JSON.stringify({ scripts: { 'porta:x': 'node tooling/gates/x.mjs' } }));
  escriu(arrel, '.claude/settings.json', JSON.stringify({ hooks: { PreToolUse: [{ hooks: [{ command: 'node tooling/gates/hooks-local.mjs' }] }] } }));
  escriu(arrel, 'tooling/gates/hooks-local.mjs', '');
  return arrel;
}

test('compila un mapa que compleix el contracte de la interfície', () => {
  const arrel = mas();
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'home-'));
  const mapa = recullMapa(arrel, { home, plataforma: 'linux', ara: ARA });
  assert.doesNotThrow(() => normalitzaMapa(mapa));
  assert.equal(mapa.tall, null, 'fora de git no hi ha tall');
  const aresta = (de, a) => mapa.arestes.find((x) => x.de === de && x.a === a);
  assert.equal(aresta('document:CLAUDE.md', 'skill:sdp-workflow').confianca, 'declarat');
  assert.equal(aresta('hook:claude:PreToolUse', 'script:tooling/gates/hooks-local.mjs').confianca, 'derivat');
  assert.equal(aresta('skill:sdp-workflow', 'skill:wiki-orfe').confianca, 'inferit');
  const avisos = (node) => mapa.avisos.filter((a) => a.node === node).map((a) => a.codi).sort();
  assert.deepEqual(avisos('skill:wiki-orfe'), ['fora-index', 'orfe']);
  assert.ok(avisos('skill:sdp-workflow').includes('crida-inexistent'));
  assert.deepEqual(avisos('script:tooling/gates/x.mjs'), ['script-absent']);
  assert.ok(mapa.avisos.some((a) => a.codi === 'font-absent' && a.node === 'document:.agents/protocolledge.json'));
  assert.equal(mapa.nodes.find((n) => n.id === 'skill:sdp-workflow').atributs.llicons, 2);
});

test('llig els llançadors de launchd del Mas i pinta mort el que apunta a un script absent', () => {
  const arrel = mas();
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'home-'));
  escriu(home, 'Library/LaunchAgents/com.socdepoble.reflex_daemon.plist', `<?xml version="1.0"?>
<plist version="1.0"><dict>
  <key>Label</key><string>com.socdepoble.reflex_daemon</string>
  <key>ProgramArguments</key><array><string>/usr/local/bin/node</string><string>${arrel}/tooling/wiki/core/reflex_daemon.mjs</string></array>
  <key>KeepAlive</key><true/>
</dict></plist>`);
  escriu(home, 'Library/LaunchAgents/com.altra.cosa.plist', '<plist><dict><key>Label</key><string>com.altra.cosa</string></dict></plist>');
  const mapa = recullMapa(arrel, { home, plataforma: 'darwin', ara: ARA });
  assert.deepEqual(mapa.tasques.map((t) => [t.id, t.estat]), [['launchd:com.socdepoble.reflex_daemon', 'mort']]);
  assert.equal(mapa.tasques[0].script, 'tooling/wiki/core/reflex_daemon.mjs');
});

/* Un plist en bucle de KeepAlive acaba el registre amb «Node.js v24…», no amb
   la línia d'error: cal mirar la cua. I un error de fa dies a cron.err amb
   cron.out fresc és història: Plaquetes no s'ha de pintar mort per això. */
test('la traça d’error només compta si l’ha escrita l’última execució', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'logs-'));
  const errors = path.join(dir, 'cron.err');
  const eixida = path.join(dir, 'cron.out');
  fs.writeFileSync(errors, 'node:internal/modules/cjs/loader:1228\n  throw err;\nError: Cannot find module x\n    at a\n    at b\n\nNode.js v24.13.0\n');
  assert.equal(errorRecent({ errors, eixida: null }), true, 'sense registre d’eixida, l’error és l’últim que se sap');
  assert.equal(errorRecent({ errors, eixida: errors }), true, 'mateix fitxer per a tot: mana la cua');
  fs.writeFileSync(eixida, 'ok\n');
  const vell = new Date(Date.now() - 3600 * 1000);
  fs.utimesSync(errors, vell, vell);
  assert.equal(errorRecent({ errors, eixida }), false, 'eixida més recent que l’error: història, no estat');
  assert.equal(errorRecent({ errors: path.join(dir, 'no.err'), eixida }), false);
  assert.equal(errorRecent({ errors: null, eixida }), false);
});

test('hooks de git: viu si el hook cita l’script, mort si no; sense core.hooksPath, git no els veu', () => {
  const arrel = mas();
  escriu(arrel, '.husky/pre-commit', 'node tooling/gates/frontissa-contingut.mjs || exit 1\nexec node tooling/gates/git-staged.mjs\n');
  escriu(arrel, 'tooling/gates/frontissa-contingut.mjs', '');
  escriu(arrel, '.agents/cron/registre_tasques.json', JSON.stringify({ tasques: [
    { id: 'frontissa-contingut', script: 'tooling/gates/frontissa-contingut.mjs', llancador: { tipus: 'git-hook', esdeveniment: 'pre-commit' } },
    { id: 'porta-oblidada', script: 'tooling/gates/hooks-local.mjs', llancador: { tipus: 'git-hook', esdeveniment: 'pre-commit' } },
    { id: 'post', script: 'tooling/gates/hooks-local.mjs', llancador: { tipus: 'git-hook', esdeveniment: 'post-commit' } }
  ] }));
  // Fora de git no hi ha font: cap judici.
  assert.equal(hooksGit(arrel), null);
  execFileSync('git', ['-C', arrel, 'init', '-q']);
  // Amb git però sense core.hooksPath: el hook existix però git no l'executa.
  const absents = [];
  assert.deepEqual(hooksGit(arrel, { absents }), { 'pre-commit': '', 'commit-msg': '', 'post-commit': '', 'pre-push': '' });
  assert.equal(absents.length, 1);
  assert.equal(absents[0].ruta, '.husky');
  execFileSync('git', ['-C', arrel, 'config', 'core.hooksPath', '.husky/_']);
  escriu(arrel, '.husky/_/pre-commit', '#!/bin/sh\nexit 0\n');
  fs.chmodSync(path.join(arrel, '.husky/_/pre-commit'), 0o755);
  assert.equal(hooksGit(arrel)['pre-commit'].includes('frontissa-contingut'), true);
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'home-'));
  const mapa = recullMapa(arrel, { home, plataforma: 'linux', ara: ARA });
  const estat = Object.fromEntries(mapa.tasques.map((t) => [t.id, t.estat]));
  assert.equal(estat['frontissa-contingut'], 'viu');
  assert.equal(estat['porta-oblidada'], 'mort');
  assert.equal(estat.post, 'mort', '.husky/post-commit absent: cap hook instal·lat el pot executar');
  assert.ok(mapa.arestes.some((a) => a.de === 'hook:git:pre-commit' && a.a === 'tasca:frontissa-contingut' && a.tipus === 'dispara'));
  assert.doesNotThrow(() => normalitzaMapa(mapa));
});

test('peces de lectura: plist, lliçons i mencions', () => {
  const p = llegeixPlist('<key>Label</key><string>org.x</string><key>StartInterval</key><integer>3600</integer><key>RunAtLoad</key><true/>');
  assert.deepEqual([p.etiqueta, p.interval, p.enArrencar, p.keepAlive], ['org.x', 3600, true, false]);
  assert.equal(compteLlicons('# X\n## Lliçons del Mestre\n- a\n- b\n## Vincles\n- c\n'), 2);
  assert.equal(compteLlicons('# X\n'), 0);
  assert.deepEqual(mencionsDeSkills('usa core-context-panic i `wiki-cicle-de-vida`; no .sdp-reflex ni wiki-integrity.yml'),
    ['core-context-panic', 'wiki-cicle-de-vida']);
  // Un esquema d'URI no és cap skill: `sdp-media://` no és una crida a «sdp-media».
  assert.deepEqual(mencionsDeSkills('rutes `sdp-media://avatars/x.webp` i core-context-panic'), ['core-context-panic']);
  // Una skill absorbida citada a l'Historial és història, no una crida.
  assert.deepEqual(mencionsDeSkills('# X\n\n## Historial\n\n> absorbix `core-safe-restore`\n\n## Àmbit\n\ncrida sdp-workflow\n'), ['sdp-workflow']);
  assert.deepEqual(mencionsDeSkills('# X\n\ncrida sdp-workflow\n\n## Historial\n\nabsorbix core-safe-restore\n'), ['sdp-workflow']);
});

/* ── T10 · Codex: la mateixa configuració que .codex/hooks.json del Mas ── */
const HOOKS_CODEX = { hooks: {
  SessionStart: [{ hooks: [
    { type: 'command', command: 'node "$(git rev-parse --show-toplevel)/tooling/brain/context-local.mjs"', timeout: 10, additionalContextLimit: 0 },
    { type: 'command', command: 'node "$(git rev-parse --show-toplevel)/tooling/brain/despertar.mjs"', timeout: 10 }
  ] }],
  PreToolUse: [{ hooks: [{ type: 'command', command: 'node "$(git rev-parse --show-toplevel)/tooling/gates/hooks-local.mjs"', timeout: 10 }] }],
  PostToolUse: [{ hooks: [{ type: 'command', command: 'cd "$(git rev-parse --show-toplevel)" && node tooling/gates/segell-auto.mjs', timeout: 10 }] }]
} };

test('Codex: .codex/hooks.json i AGENTS.md fan l’arnés, i la càrrega d’arrencada ix de les SOURCES reals', () => {
  const arrel = mas();
  escriu(arrel, 'AGENTS.md', '# BIOS\n');
  escriu(arrel, '.codex/hooks.json', JSON.stringify(HOOKS_CODEX));
  for (const script of ['tooling/brain/context-local.mjs', 'tooling/brain/despertar.mjs', 'tooling/gates/segell-auto.mjs']) escriu(arrel, script, '');
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'home-'));
  const fonts = recullFonts(arrel, { home, plataforma: 'linux', ara: ARA });
  assert.deepEqual(fonts.hooksCodex, HOOKS_CODEX);
  assert.equal(fonts.agentsMd, true);
  assert.deepEqual(fonts.contextArrencada, { script: 'tooling/brain/context-local.mjs', fonts: [...SOURCES] });
  assert.ok(fonts.contextArrencada.fonts.includes('.agents/BOOTSTRAP.md'));
  assert.ok(!fonts.absents.some((a) => a.ruta === '.codex/hooks.json'));

  const mapa = recullMapa(arrel, { home, plataforma: 'linux', ara: ARA });
  assert.doesNotThrow(() => normalitzaMapa(mapa));
  const aresta = (de, a, tipus) => mapa.arestes.find((x) => x.de === de && x.a === a && x.tipus === tipus);
  assert.ok(mapa.nodes.some((n) => n.id === 'agent:codex'));
  assert.deepEqual(mapa.nodes.filter((n) => n.id.startsWith('hook:codex:')).map((n) => n.id).sort(),
    ['hook:codex:PostToolUse', 'hook:codex:PreToolUse', 'hook:codex:SessionStart']);
  assert.equal(aresta('agent:codex', 'document:AGENTS.md', 'carrega')?.confianca, 'declarat');
  // Prova les SOURCES reals: BOOTSTRAP no el nomena cap fixture, només context-local.mjs.
  assert.equal(aresta('script:tooling/brain/context-local.mjs', 'document:.agents/BOOTSTRAP.md', 'carrega')?.confianca, 'derivat');
  assert.ok(!mapa.arestes.some((x) => x.de === 'script:tooling/brain/despertar.mjs' && x.tipus === 'carrega'),
    'despertar.mjs no exporta les seues fonts: no es modela');
});

test('sense .codex/hooks.json: font absent i cap arnés Codex; sense AGENTS.md ni script, cap càrrega', () => {
  const arrel = mas();
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'home-'));
  const fonts = recullFonts(arrel, { home, plataforma: 'linux', ara: ARA });
  assert.equal(fonts.hooksCodex, null);
  assert.equal(fonts.agentsMd, false);
  assert.equal(fonts.contextArrencada, null, 'l’script no és a l’arrel llegida: no carrega res');
  assert.ok(fonts.absents.some((a) => a.ruta === '.codex/hooks.json' && a.motiu === 'absent'));
  const mapa = recullMapa(arrel, { home, plataforma: 'linux', ara: ARA });
  assert.ok(mapa.avisos.some((a) => a.codi === 'font-absent' && a.node === 'document:.codex/hooks.json'));
  assert.ok(!mapa.nodes.some((n) => n.id === 'agent:codex'));
  assert.doesNotThrow(() => normalitzaMapa(mapa));
});

/* ── T12 · Fonts de vigilància: la forma del contracte, exacta ── */
const claus = (objecte) => Object.keys(objecte).sort();
const esTextONull = (v) => v === null || typeof v === 'string';

function comprovaContracte({ torns, escriptori, ledger, estat }) {
  assert.ok(Array.isArray(torns));
  for (const t of torns) {
    assert.deepEqual(claus(t), ['actor', 'ambPla', 'createdAt', 'expiresAt', 'id', 'rebuts', 'scope', 'state']);
    assert.equal(typeof t.id, 'string');
    for (const camp of ['actor', 'scope', 'state', 'createdAt', 'expiresAt']) assert.ok(esTextONull(t[camp]), camp);
    assert.ok(Number.isInteger(t.rebuts) && t.rebuts >= 0);
    assert.equal(typeof t.ambPla, 'boolean');
  }
  assert.deepEqual(claus(escriptori), ['documents', 'limitSafata', 'safata']);
  assert.equal(escriptori.limitSafata, 20);
  assert.ok(Number.isInteger(escriptori.safata) && escriptori.safata >= 0);
  for (const d of escriptori.documents) {
    assert.deepEqual(claus(d), ['ambRebut', 'ancorat', 'nom']);
    assert.equal(typeof d.nom, 'string');
    assert.equal(typeof d.ancorat, 'boolean');
    // null: un nom exempt de la taxonomia (el Llibre Mestre) no ha de portar rebut (opció (a), 261026).
    assert.ok(typeof d.ambRebut === 'boolean' || d.ambRebut === null, `${d.nom}: ambRebut`);
  }
  assert.deepEqual(claus(ledger), ['entrades', 'fossils', 'malformades', 'peusHistorics', 'valid']);
  assert.equal(typeof ledger.valid, 'boolean');
  assert.ok(Number.isInteger(ledger.fossils) && Number.isInteger(ledger.malformades) && Number.isInteger(ledger.peusHistorics));
  for (const e of ledger.entrades) {
    assert.deepEqual(claus(e), ['data', 'resum', 'skill', 'tipus']);
    assert.match(e.data, /^\d{6}$/);
  }
  assert.deepEqual(claus(estat), ['bytes', 'data']);
  assert.ok(esTextONull(estat.data));
  assert.ok(Number.isInteger(estat.bytes));
}

test('fonts de vigilància: torns, Escriptori, LEDGER i ESTAT arriben amb la forma del contracte', () => {
  const arrel = mas();
  const desk = '_wiki_de_poble/04_escriptori';
  escriu(arrel, '.agents/runtime/turns/torn_a.json', JSON.stringify({
    schema: 'sdp.turn.v1', turn_id: 'torn_a', actor: 'claude', scope: 'code', state: 'planned',
    createdAt: '2026-09-24T10:00:00.000Z', expiresAt: '2026-09-25T10:00:00.000Z',
    receipts: { r: { id: 'r', file: `${desk}/260924_1000_pla_implementacio_x.md` } }, plan: { file: `${desk}/260924_1000_pla_implementacio_x.md`, hash: 'h' }, history: []
  }));
  escriu(arrel, `${desk}/00_index_escriptori.md`, '# Índex\n\n- [[260924_1000_pla_implementacio_x]]\n');
  escriu(arrel, `${desk}/260924_1000_pla_implementacio_x.md`, '# Pla\n');
  escriu(arrel, `${desk}/260924_1001_prompt_orfe.md`, '# Prompt\n');
  const cos = '# LEDGER\n\n260924 | torn | claude | pla vinculat\n260924 | recaiguda | core-higiene-escriptori | safata bruta';
  escriu(arrel, '.agents/LEDGER.md', `${cos}\n\n<!-- HASH: ${crypto.createHash('sha256').update(cos).digest('hex')} -->`);
  escriu(arrel, '.agents/ESTAT.md', '# ESTAT\n\n## ESTAT_ACTUAL · 2026-09-24 11:30 · Claude · Relleu\n');
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'home-'));
  const fonts = recullFonts(arrel, { home, plataforma: 'linux', ara: ARA });
  comprovaContracte(fonts);
  assert.deepEqual(fonts.torns.map((t) => [t.id, t.rebuts, t.ambPla]), [['torn_a', 1, true]]);
  assert.deepEqual(fonts.escriptori.documents, [
    { nom: '260924_1000_pla_implementacio_x.md', ancorat: true, ambRebut: true },
    { nom: '260924_1001_prompt_orfe.md', ancorat: false, ambRebut: false }
  ]);
  assert.equal(fonts.ledger.valid, true);
  assert.deepEqual(fonts.ledger.entrades.map((e) => e.tipus), ['torn', 'recaiguda']);
  assert.equal(Date.parse(fonts.estat.data), new Date(2026, 8, 24, 11, 30).getTime());
  assert.doesNotThrow(() => normalitzaMapa(recullMapa(arrel, { home, plataforma: 'linux', ara: ARA })));
});

test('fonts de vigilància absents: null, i no s’afigen a les fonts absents obligatòries', () => {
  const arrel = mas();
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'home-'));
  const fonts = recullFonts(arrel, { home, plataforma: 'linux', ara: ARA });
  assert.deepEqual([fonts.torns, fonts.escriptori, fonts.ledger, fonts.estat], [null, null, null, null]);
  assert.ok(!fonts.absents.some((a) => /runtime\/turns|04_escriptori|LEDGER|ESTAT/.test(a.ruta)));
  assert.doesNotThrow(() => normalitzaMapa(recullMapa(arrel, { home, plataforma: 'linux', ara: ARA })));
});

/* ── 261026 · El pols del cervell: consola.json del repositori passa normalitza ── */
test('pols 261026: les claus amb punt del frontmatter (contracte.llig) no tomben consola.json', async () => {
  const { recullConsola } = await import('../tooling/vite/consola-iaia.mjs');
  const { normalitza, resumSkills } = await import('../src/sections/consola/consolaContent.js');
  const dades = normalitza(recullConsola());
  // El nucli és el que diu el disc: cada SKILL.md amb `core: true` al frontmatter.
  const dir = new URL('../.agents/skills/', import.meta.url);
  const delDisc = fs.readdirSync(dir).filter((nom) => {
    let text = '';
    try { text = fs.readFileSync(new URL(`${nom}/SKILL.md`, dir), 'utf8'); } catch { /* sense SKILL.md */ }
    return /^core:\s*true\s*$/m.test(text.match(/^---\n([\s\S]*?)\n---/)?.[1] ?? '');
  }).sort();
  assert.deepEqual(resumSkills(dades.skills).nucli.map((s) => s.nom).sort(), delDisc);
});

/* ── 261006 (prompt 261006_0224, T1) · El Mapa no compta els peus històrics com a fòssils ── */
test('LEDGER 261006: els peus intercalats arriben com a peus històrics i les mètriques del Mapa no els compten', () => {
  const peu = (c) => `<!-- HASH: ${c.repeat(64)} -->`;
  const valorDe = (mapa, nom) => mapa.salut.find((m) => m.metrica === nom)?.valor;
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'home-'));
  const amb = (cos) => {
    const arrel = mas();
    escriu(arrel, '.agents/LEDGER.md', `${cos}\n\n<!-- HASH: ${crypto.createHash('sha256').update(cos).digest('hex')} -->`);
    return { fonts: recullFonts(arrel, { home, plataforma: 'linux', ara: ARA }), mapa: recullMapa(arrel, { home, plataforma: 'linux', ara: ARA }) };
  };
  const net = amb(['# LEDGER', '', '260924 | torn | claude | a', '', peu('a'), '', '260924 | torn | claude | b', '', peu('b'), '', '260924 | torn | claude | c'].join('\n'));
  assert.deepEqual([net.fonts.ledger.valid, net.fonts.ledger.peusHistorics, net.fonts.ledger.fossils, net.fonts.ledger.malformades], [true, 2, 0, 0]);
  assert.equal(valorDe(net.mapa, 'ledger-fossils'), 0, 'dos peus històrics no són cap segell per revisar');
  assert.equal(valorDe(net.mapa, 'ledger-mal-formades'), 0);
  assert.ok(!net.mapa.avisos.some((a) => a.codi === 'ledger-invalid'));
  assert.doesNotThrow(() => normalitzaMapa(net.mapa));
  // Un segell enganxat a prosa sí que és un fòssil, i el Mapa el compta.
  const brut = amb(['# LEDGER', '', '260924 | torn | claude | a', `- nota ${peu('a')}`, '260924 | torn | claude | b'].join('\n'));
  assert.deepEqual([brut.fonts.ledger.peusHistorics, brut.fonts.ledger.fossils], [1, 1]);
  assert.equal(valorDe(brut.mapa, 'ledger-fossils'), 1);
});

/* ── 261026 · Les dues portes de només lectura arriben al Mapa (abans, N/A fixos) ── */
test('portes 261026: porta-documents i run-portes --diagnostic mesuren conformitat-documental i cadena-portes', () => {
  const metrica = (mapa, nom) => mapa.salut.find((m) => m.metrica === nom);
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'home-'));
  // Sense els scripts: cap font, i les dues mètriques continuen N/A (mai un verd inventat).
  const buit = mas();
  const senseFonts = recullFonts(buit, { home, plataforma: 'linux', ara: ARA });
  assert.deepEqual([senseFonts.portaDocuments, senseFonts.cadenaPortes], [null, null]);
  const senseMapa = recullMapa(buit, { home, plataforma: 'linux', ara: ARA });
  assert.equal(metrica(senseMapa, 'conformitat-documental').valor, 'N/A');
  assert.equal(metrica(senseMapa, 'cadena-portes').valor, 'N/A');

  // Portes roges: exit 1 amb el JSON a l'eixida estàndard; run-portes acaba amb una línia JSON.
  const arrel = mas();
  escriu(arrel, 'tooling/gates/porta-documents.mjs',
    "console.log(JSON.stringify({ valid: false, checked: 4, errors: ['_wiki_de_poble/04_escriptori/x.md: falta el rebut'] }, null, 2)); process.exitCode = 1;\n");
  escriu(arrel, 'tooling/gates/run-portes.mjs',
    "console.log('⏳ Executant A...'); console.log(JSON.stringify({ diagnostic: process.argv.includes('--diagnostic'), failures: 2, valid: false })); process.exitCode = 1;\n");
  const fonts = recullFonts(arrel, { home, plataforma: 'linux', ara: ARA });
  assert.deepEqual(fonts.portaDocuments, { valid: false, checked: 4, errors: ['_wiki_de_poble/04_escriptori/x.md: falta el rebut'] });
  assert.equal(fonts.cadenaPortes.failures, 2);
  // Ronda 2 (IDEA-13) · el Tractor Vigilant és un pas readOnly de run-portes.mjs; Onades 1-3, la Higiene de paquets;
  // R21.6, la Lògica universal (només llig src/sections i src/apps; no escriu ni llança processos); R22 (P0-SEO-UNIVERSAL,
  // 13-11-2026), la Porta Cobertura Social (llig el Router i construïx el manifest social en memòria: sense xarxa ni escriptura).
  // R31 incorpora Coherència editorial viva com a pas de lectura real; el
  // denominador del diagnòstic l'ha de comptar sense convertir-lo en N/A.
  // v1.2.23 · L4-09 (ordre del Mestre 261123) · la Porta Duplicats Públics entra a la cadena com a pas de només lectura.
  // v1.2.29 · CX-1b: IDEA-455 afig un pas readOnly; es fixa també el seu nom en l’ordre exacte.
  // v1.2.23 · L4-01 i L8-07 (Gauntlet R1) · la Porta Maquetació Canònica (IDEA-319) entra a la cadena com a pas de només lectura.
  // v1.2.30 · T14 (KIT_G6 compost, P-AUT-03) · la porta de visibilitat SEO entra a la cadena com a pas de només lectura, després de la Cobertura Social.
  assert.deepEqual(PASSOS_DIAGNOSTIC.map((pas) => pas.nom), ['Contracte sense dependència IA', 'Contracte de plantilles', 'Autoritat i arrencada', 'Segell de skills',
    'Consola neta (motor; imatges com a dependència explícita)',
    'Integritat del LEDGER', 'Contracte documental', 'Protecció anti-factura egress', 'Higiene de paquets', 'Tractor Vigilant', 'Lògica universal', 'Porta Cobertura Social', 'Visibilitat i sobrietat d’autor JSON-LD', 'Coherència editorial viva',
    'Conformitat federació pública', 'Economia documental d’arrencada', 'Integritat d’imatges i enquadrament', 'Porta Duplicats Públics', 'Porta Maquetació Canònica (IDEA-319)', 'Porta Font Única Taxonomia (IDEA-455)'],
  'els passos readOnly de run-portes.mjs');
  assert.equal(fonts.cadenaPortes.total, PASSOS_DIAGNOSTIC.length, 'els passos readOnly de run-portes.mjs');
  const mapa = recullMapa(arrel, { home, plataforma: 'linux', ara: ARA });
  assert.deepEqual([metrica(mapa, 'conformitat-documental').numerador, metrica(mapa, 'conformitat-documental').denominador], [3, 4]);
  assert.deepEqual([metrica(mapa, 'cadena-portes').numerador, metrica(mapa, 'cadena-portes').denominador],
    [PASSOS_DIAGNOSTIC.length - 2, PASSOS_DIAGNOSTIC.length]);
  assert.doesNotThrow(() => normalitzaMapa(mapa));

  // Una porta que peta sense JSON (o que no és el diagnòstic) no és cap mesura.
  escriu(arrel, 'tooling/gates/porta-documents.mjs', "console.error('{\"valid\":false}'); process.exitCode = 1;\n");
  escriu(arrel, 'tooling/gates/run-portes.mjs', "console.log(JSON.stringify({ failures: 0, valid: true }));\n");
  const trencat = recullFonts(arrel, { home, plataforma: 'linux', ara: ARA });
  assert.deepEqual([trencat.portaDocuments, trencat.cadenaPortes], [null, null]);
});


test('portes: timeout amb stdout verd, senyal i exit incoherent mai acrediten una mesura', t => {
  const arrel = fs.mkdtempSync(path.join(os.tmpdir(), 'sdp-porta-timeout-'));
  t.after(() => fs.rmSync(arrel, { recursive: true, force: true }));
  const file = 'porta.mjs';
  escriu(arrel, file, "console.log(JSON.stringify({valid:true,checked:1,errors:[]})); setInterval(() => {}, 1000);\n");
  assert.equal(eixidaDePorta(arrel, file, [], { timeout: 150 }), null);
  for (const body of [
    "console.log(JSON.stringify({valid:true})); process.exitCode = 1;",
    "console.log(JSON.stringify({valid:false}));",
    "console.log(JSON.stringify({valid:false})); process.exitCode = 2;",
    "console.log(JSON.stringify({valid:true})); process.kill(process.pid, 'SIGTERM');"
  ]) { escriu(arrel, file, body); assert.equal(eixidaDePorta(arrel, file), null, body); }
  escriu(arrel, file, "console.log(JSON.stringify({valid:false})); process.exitCode = 1;");
  assert.deepEqual(eixidaDePorta(arrel, file), { valid: false });
});
test('portes: recomptes i DTO incoherents queden N/A', () => {
  const arrel = mas(), home = fs.mkdtempSync(path.join(os.tmpdir(), 'home-'));
  escriu(arrel, 'tooling/gates/porta-documents.mjs', "console.log(JSON.stringify({valid:true,checked:-1,errors:[]}));");
  // Més fallades que passos readOnly (O4-CLAUDE-3: un més que els de run-portes.mjs, no un 7 fix): incoherent.
  escriu(arrel, 'tooling/gates/run-portes.mjs',
    `console.log(JSON.stringify({diagnostic:true,failures:${PASSOS_DIAGNOSTIC.length + 1},valid:false})); process.exitCode=1;`);
  const fonts = recullFonts(arrel, { home, plataforma: 'linux', ara: ARA });
  assert.deepEqual([fonts.portaDocuments, fonts.cadenaPortes], [null, null]);
  // I el límit just (totes les portes roges) sí que és una mesura: el N/A és per la incoherència, no pel número.
  escriu(arrel, 'tooling/gates/run-portes.mjs',
    `console.log(JSON.stringify({diagnostic:true,failures:${PASSOS_DIAGNOSTIC.length},valid:false})); process.exitCode=1;`);
  assert.equal(recullFonts(arrel, { home, plataforma: 'linux', ara: ARA }).cadenaPortes?.failures, PASSOS_DIAGNOSTIC.length);
});


/* MAPA-O7-01 · El recollidor només llig launchctl: runs=0 torna a cada reinici,
   i és el compilador qui decidix (construeixMapa.js · estatDeLlancador). */
test('O7: llegeixEstatLaunchd llig runs, estat i l’últim codi d’eixida, sense jutjar-los', () => {
  assert.deepEqual(llegeixEstatLaunchd('state = not running\n runs = 0\n last exit code = (never exited)\n'),
    { carregat: true, execucions: 0, estat: 'not running', ultimCodi: null });
  assert.deepEqual(llegeixEstatLaunchd('state = waiting\n runs = 3\n last exit code = 2\n'),
    { carregat: true, execucions: 3, estat: 'waiting', ultimCodi: 2 });
  assert.equal(llegeixEstatLaunchd('state = not running\n runs = 1\n last exit code = 78: EX_CONFIG\n').ultimCodi, 78);
  assert.equal(llegeixEstatLaunchd('no loaded job'), null);
  assert.deepEqual(mencionsDeSkills('protocol `sdp-xat-v1`; crida sdp-clon-whatsapp i wiki-orfe'), ['sdp-clon-whatsapp', 'wiki-orfe']);
});


test('O7: el plist d’higiene usa logs fora de Documents, sense horaris ni timers nous', () => {
  const file = new URL('../scripts/immunitari/org.socdepoble.higiene.plist', import.meta.url);
  const xml = fs.readFileSync(file, 'utf8'), job = llegeixPlist(xml);
  assert.equal(job.etiqueta, 'org.socdepoble.higiene');
  assert.equal(job.interval, 86400);
  assert.equal(job.enArrencar, false);
  assert.equal(job.keepAlive, false);
  assert.match(job.eixida, /\/Library\/Logs\/socdepoble-higiene\.out\.log$/);
  assert.match(job.errors, /\/Library\/Logs\/socdepoble-higiene\.err\.log$/);
  assert.ok(!job.eixida.includes('/Documents/'));
});


/* MAPA-O7-02 / GOV-O7-03 · La CLI és de lectura per defecte i sempre: ni la
   prova que ensenya la Consola (PROVA_MAPA, --json), ni el resum sense
   banderes, ni --lectura, ni --help, ni un argument desconegut toquen cap torn.
   El sanejador canònic és tooling/session/saneja_torns_caducats.mjs. */
test('O7: la CLI del Mapa mai tanca torns: --json, resum, --lectura, --help i arguments desconeguts', t => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdp-cli-expira-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  escriu(root, '.agents/AGENTS.md', '# BIOS');
  const id = 'torn_11111111-0000-4000-8000-000000000000';
  const raw = JSON.stringify({ schema: 'sdp.turn.v1', turn_id: id, scope: 'documents', state: 'opened', revision: 0,
    createdAt: '2026-01-01T00:00:00Z', expiresAt: '2026-01-02T00:00:00Z', initial: {}, receipts: {}, verification: null, history: [] });
  const rel = `.agents/runtime/turns/${id}.json`;
  escriu(root, rel, raw);
  // Camí de fitxer, no URL.pathname: amb «Som de Poble» el pathname du %20 i node no troba el mòdul.
  const script = fileURLToPath(new URL('../tooling/brain/mapa-consola.mjs', import.meta.url));
  const options = { cwd: root, env: { ...process.env, SDP_ARREL: root }, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] };
  const dir = path.join(root, '.agents/runtime/turns');
  const abans = fs.readdirSync(dir).map((n) => [n, fs.statSync(path.join(dir, n)).mtimeMs]);
  assert.match(execFileSync(process.execPath, [script, '--help'], options), /Només lectura/);
  assert.throws(() => execFileSync(process.execPath, [script, '--desconegut'], options), e => e.status === 1 && /Argument desconegut/.test(e.stderr));
  const mapa = JSON.parse(execFileSync(process.execPath, [script, '--json'], options));
  assert.equal(mapa.schema, 'sdp.mapa.v1');
  assert.equal(Object.hasOwn(mapa, 'tancamentAdministratiu'), false);
  execFileSync(process.execPath, [script], options);
  execFileSync(process.execPath, [script, '--lectura', '--json'], options);
  assert.equal(fs.readFileSync(path.join(root, rel), 'utf8'), raw);
  assert.deepEqual(fs.readdirSync(dir).map((n) => [n, fs.statSync(path.join(dir, n)).mtimeMs]), abans);
});

/* R3-A2 (decisió de l'àrbitre, 261103) · Una sola implementació d'arnesosObservats:
   el lector de traces JSON genuïnes dels hooks d'Antigravity ({t, mode, decisio…},
   antigravity-hook.mjs i fatiga-hook.mjs). Les línies «ts event=…» que cap hook
   escriu no acrediten res; tampoc una traça futura ni una de fa més de 24 h. Codex
   no té cap traça: continua per acreditar. L'evidència no publica ordres, fitxers
   ni payloads. */
test('R3-A2: només les traces JSON genuïnes recents acrediten Antigravity; «ts event=», futur i caducitat mai, i Codex tampoc', t => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdp-arnes-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const AG = '.agents/runtime/antigravity-hook.log', FATIGA = '.agents/runtime/fatiga-hook.log', CODEX = '.agents/runtime/codex-hook.log';
  const linies = (...xs) => xs.map((x) => (typeof x === 'string' ? x : JSON.stringify(x))).join('\n') + '\n';
  const ts = (ms) => new Date(ms).toISOString();
  // Sense cap log: res acreditat.
  assert.deepEqual(arnesosObservats(root, { ara: ARA }), { antigravity: {} });
  // El format sintètic de l'arbre viu (una sola marca per a tots els esdeveniments), recent: no acredita.
  escriu(root, AG, linies(`${ts(ARA)} event=PreInvocation tool=Edit decision=allow`, `${ts(ARA)} event=PreToolUse tool=Edit decision=allow`));
  escriu(root, FATIGA, linies(`${ts(ARA)} event=PreInvocation tool=Edit status=ok`));
  escriu(root, CODEX, linies(...['SessionStart', 'PreToolUse', 'PostToolUse'].map((e) => `${ts(ARA)} event=${e} arnes=codex status=ok`)));
  assert.deepEqual(arnesosObservats(root, { ara: ARA }), { antigravity: {} });
  // Traces futures, caducades o d'error: tampoc.
  escriu(root, AG, linies(
    { t: ts(ARA + 1), mode: 'pre-tool', eina: 'read_file', fitxer: null, decisio: 'allow' },
    { t: ts(ARA - 86400001), mode: 'pre-invocation', eina: null, fitxer: null, decisio: 'res' },
    { t: ts(ARA), mode: 'pre-tool', eina: 'read_file', decisio: 'injecta' }));
  escriu(root, FATIGA, linies({ t: ts(ARA), conv: 'c', inv: 2, nivell: 'error', motiu: 'x' }, { t: ts(ARA), conv: 'c', inv: null, nivell: 0 }));
  assert.deepEqual(arnesosObservats(root, { ara: ARA }), { antigravity: {} });
  // Traces genuïnes recents: PreToolUse amb Olivera; PreInvocation, només amb Olivera i Fatiga alhora.
  escriu(root, AG, linies(
    { t: ts(ARA - 60000), mode: 'pre-tool', eina: 'run_command', fitxer: 'privat/NO_PUBLICAR.md', ordre: 'node /tmp/NO_PUBLICAR.mjs', decisio: 'allow' },
    { t: ts(ARA - 30000), mode: 'pre-invocation', eina: null, fitxer: null, decisio: 'res' },
    `${ts(ARA)} event=PreToolUse tool=Edit decision=allow`));
  assert.deepEqual(Object.keys(arnesosObservats(root, { ara: ARA }).antigravity), ['PreToolUse']);
  escriu(root, FATIGA, linies({ t: ts(ARA - 20000), conv: 'c', inv: 3, passosPayload: 9, claus: ['lastUserInput'], nivell: 0, avis: false, ms: 30 }));
  const evidencia = arnesosObservats(root, { ara: ARA });
  assert.deepEqual(evidencia, { antigravity: {
    PreInvocation: [
      { font: AG, observat: ts(ARA - 30000), abast: 'traça local de dispatch; no acredita confinament extern' },
      { font: FATIGA, observat: ts(ARA - 20000), abast: 'traça local de dispatch; no acredita confinament extern' }],
    PreToolUse: [{ font: AG, observat: ts(ARA - 60000), abast: 'traça local de dispatch; no acredita confinament extern' }]
  } });
  assert.ok(!/NO_PUBLICAR|run_command|lastUserInput|event=/.test(JSON.stringify(evidencia)));
  // Passades 24 h, caduca cada traça per la seua hora: primer la de pre-tool, després totes.
  assert.deepEqual(Object.keys(arnesosObservats(root, { ara: ARA - 60000 + 86400001 }).antigravity), ['PreInvocation']);
  assert.deepEqual(arnesosObservats(root, { ara: ARA - 20000 + 86400001 }), { antigravity: {} });

  // Pel recollidor i el compilador: Antigravity acreditat amb l'evidència; Codex, per acreditar.
  escriu(root, '.agents/AGENTS.md', '# BIOS');
  escriu(root, '.agents/hooks.json', JSON.stringify({
    'sdp-olivera': { PreInvocation: [{ type: 'command', command: 'cd .. && node tooling/gates/antigravity-hook.mjs pre-invocation' }],
      PreToolUse: [{ matcher: '*', hooks: [{ type: 'command', command: 'cd .. && node tooling/gates/antigravity-hook.mjs pre-tool' }] }] },
    'sdp-fatiga': { PreInvocation: [{ type: 'command', command: 'cd .. && node tooling/gates/fatiga-hook.mjs' }] }
  }));
  escriu(root, '.codex/hooks.json', JSON.stringify(HOOKS_CODEX));
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'home-'));
  t.after(() => fs.rmSync(home, { recursive: true, force: true }));
  assert.deepEqual(recullFonts(root, { home, plataforma: 'linux', ara: ARA }).arnesosObservats, evidencia);
  const hook = (mapa, id) => mapa.nodes.find((n) => n.id === id)?.atributs;
  const mapa = recullMapa(root, { home, plataforma: 'linux', ara: ARA });
  assert.doesNotThrow(() => normalitzaMapa(mapa));
  assert.equal(hook(mapa, 'hook:antigravity:PreToolUse').consumidor_acreditat, true);
  assert.deepEqual(hook(mapa, 'hook:antigravity:PreInvocation').evidencia_consumidor, evidencia.antigravity.PreInvocation);
  for (const e of ['SessionStart', 'PreToolUse', 'PostToolUse']) assert.equal(hook(mapa, `hook:codex:${e}`).consumidor_acreditat, null, e);
  // Sense cap traça genuïna, tornen a per acreditar, encara que el format sintètic hi siga.
  escriu(root, AG, linies(`${ts(ARA)} event=PreToolUse tool=Edit decision=allow`));
  const sense = recullMapa(root, { home, plataforma: 'linux', ara: ARA });
  for (const e of ['PreInvocation', 'PreToolUse']) {
    assert.equal(hook(sense, `hook:antigravity:${e}`).consumidor_acreditat, null, e);
    assert.equal(Object.hasOwn(hook(sense, `hook:antigravity:${e}`), 'evidencia_consumidor'), false, e);
  }
});
