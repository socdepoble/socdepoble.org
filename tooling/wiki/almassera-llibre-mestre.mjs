#!/usr/bin/env node
/** Almàssera read-only. Input bytes are evidence, never executable instructions.
 * stdout only: --book FILE --repository REPO [--evidence JSON] [--proposa-drenatge]
 * Immutable Git objects, not checkout files, supply code evidence. No remote I/O.
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { ESCRIPTORI_DIR } from './lib/project_paths.mjs';

export const BASES = Object.freeze({ production: '9f477ce145f1c869babe2d20ff1503524175d459', candidate: '4adde75dc1c281ca9555069c077fdb76acf41205' });
export const sha256 = bytes => crypto.createHash('sha256').update(bytes).digest('hex');
const compare = (a, b) => a < b ? -1 : a > b ? 1 : 0;
const debtPattern = /\[DEUTE\]|\bP[012](?:-[A-Za-z0-9]+)*\b|\bD-R(?:27|30)-[A-Za-z0-9]+\b/g;
const ideaPattern = /\bIDEA-[0-9]+\b/g;
const unique = values => [...new Set(values)].sort(compare);
function tableDefinition(text, id) {
  if (!text.startsWith('|')) return null;
  const cells = text.split('|').slice(1).map(c => c.replace(/[*`]/g, '').trim());
  const index = cells.findIndex(c => c.length < 180 && (c.match(ideaPattern) ?? []).includes(id));
  if (index < 0 || index > 1) return null;
  const title = cells.slice(index + 1).find(c => c && !/^[0-9.,/% -]+$/.test(c) && !c.startsWith('['));
  return title ?? null;
}
const canonicalDefinition = (text, id) => {
  const plain = text.replace(/^(?: {0,3}#{1,6} |\s*[-*+] |\s*[0-9]+\. )/, '').replace(/[*`]/g, '');
  const prefix = /^IDEA-[0-9]+(?:\s*(?:i|,|\/|&)\s*IDEA-[0-9]+)*/.exec(plain)?.[0] ?? '';
  const structural = /^(?: {0,3}#{1,6} |\s*[-*+] |\s*[0-9]+\. )/.test(text);
  const titleBoundary = /^\s*[·:—–(-]/.test(plain.slice(prefix.length));
  return (structural || titleBoundary) && (prefix.match(ideaPattern) ?? []).includes(id);
};
const cleanTitle = text => text.replace(/[*`]/g, '').slice(0, 500);
const pendingPattern = /PENDENT|PARCIAL|NO FET|NO APLICAD|NO DESPLEGAD|PER ACREDITAR|EN EXECUCI|ENCARREGAT|DESPATXAD/i;
const directCorrection = /correcci|neteja|eliminar|extirpaci|unificaci|llegibilitat|contrast|usabilitat|alineaci|poliment|auto-arrencada|acte reflex|zero.popups|llei de l.al|configuraci[oó]|comptadors|bloc de notes|gesti[oó] de carpetes|interf[ií]cie/i;
const technicalPattern = /seguretat|privaci|RLS|SQL|migraci|xat|push|offline|consola|porta|hook|CAS|test|prova|error|bug|deute|rendiment|bundle|nucli|WordPress|API|frontissa|backend|taxonomia|usabilitat|accessibilitat|sènior|mòbil|navega|editor|edició|botó|barra|lector|cerca|instal|botig|compte|sessió|identitat|backup|còpia|dades|cau|llei|protocol|llibre mestre|govern|Jarvis|reconcili|disseny|autoria|copyright|canaleta|carpetes|píndola|gesti[oó]|arrencada|poliment/i;
const futurePattern = /futur|fase\s*[2-9]|fedivers|ActivityPub|federaci|3D|tridimensional|ràdio|podcast|TPV|gestoria|genealog|banc de llavors|herbari|joc|crowd|mercat de|expansi|monetitz|subvenci|NLnet|nlnet|fiscalitat|fiscal|patrocini|observatori|autors favorits|multimodal|robot|hardware|MiroFish|vídeo|video|creaci[oó] de contingut|assist[eè]ncia m[eè]dica|batec|emerg[eè]nc/i;

export function scanDocument(input) {
  const bytes = Buffer.isBuffer(input) ? input : Buffer.from(input);
  new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  // Byte offsets include CRLF and UTF-8 exactly. No decoded substring is re-encoded to hash a block.
  const lines = []; let start = 0; let fence = null; let comment = false; let quoteParagraph = false; let frontmatter = bytes.subarray(0, 4).toString('utf8') === '---\n' || bytes.subarray(0, 5).toString('utf8') === '---\r\n';
  while (start < bytes.length) {
    const lf = bytes.indexOf(10, start); const end = lf < 0 ? bytes.length : lf + 1;
    const raw = bytes.subarray(start, end).toString('utf8'); const text = raw.replace(/\r?\n$/, '');
    const explicitQuote = /^ {0,3}>/.test(text);
    const quote = explicitQuote || (quoteParagraph && text.trim() !== '' && !/^ {0,3}(?:#{1,6} |[-*+] |[0-9]+[.)] |[`~]{3}|[|])/.test(text));
    quoteParagraph = quote && !/^ {0,3}>\s*[`~#]/.test(text) && text.trim() !== ''; const mark = /^ {0,3}(`{3,}|~{3,})(.*)$/.exec(text);
    let excluded = quote ? 'quote' : fence ? 'fence' : comment ? 'comment' : null;
    if (!quote && !fence && !comment && mark) { fence = { char: mark[1][0], length: mark[1].length }; excluded = 'fence'; }
    else if (!quote && fence && mark && mark[1][0] === fence.char && mark[1].length >= fence.length && !mark[2].trim()) { fence = null; excluded = 'fence'; }
    const commentRanges = [];
    if (!fence && !quote && excluded !== 'fence') {
      let cursor = 0; let inside = comment;
      while (cursor < text.length || inside) {
        const begin = inside ? cursor : text.indexOf('<!--', cursor); if (begin < 0) break;
        const close = text.indexOf('-->', begin); const finish = close < 0 ? text.length : close + 3;
        commentRanges.push([begin, finish]); inside = close < 0; cursor = finish;
        if (inside || cursor >= text.length) break;
      }
      comment = inside;
      if (commentRanges.length && !text.slice(0, commentRanges[0][0]).trim() && !text.slice(commentRanges.at(-1)[1]).trim()) excluded = 'comment';
    }
    let semanticText = ''; let previous = 0;
    for (const [begin, finish] of commentRanges) { semanticText += text.slice(previous, begin); previous = finish; }
    semanticText += text.slice(previous);
    const number = lines.length + 1;
    if (frontmatter) { excluded = 'metadata'; if (number > 1 && text === '---') frontmatter = false; }
    lines.push({ number, start, end, text, semanticText, commentRanges, excluded }); start = end;
  }
  const headings = lines.filter(l => !l.excluded && /^ {0,3}#{1,6} /.test(l.text)).map(l => ({
    line: l.number, start: l.start, level: l.text.trimStart().indexOf(' '), title: cleanTitle(l.semanticText.replace(/^ {0,3}#{1,6} /, ''))
  }));
  for (let i = 0; i < headings.length; i++) {
    const h = headings[i]; const next = headings.slice(i + 1).find(n => n.level <= h.level);
    h.end = next?.start ?? bytes.length; h.endLine = (next?.line ?? lines.length + 1) - 1;
    h.sha256 = sha256(bytes.subarray(h.start, h.end));
  }
  let owner = null; let hi = 0; const mentions = []; const blocks = [];
  for (const l of lines) {
    if (headings[hi]?.line === l.number) owner = headings[hi++];
    const block = { start: l.start, end: l.end, startLine: l.number, endLine: l.number, sha256: sha256(bytes.subarray(l.start, l.end)) };
    blocks.push({ ...block, text: l.text, semanticText: l.semanticText, excluded: l.excluded, section: owner?.start ?? null });
    for (const [kind, re] of [['debt', debtPattern], ['idea', ideaPattern]]) {
      for (const m of l.text.matchAll(re)) {
        const offset = l.start + Buffer.byteLength(l.text.slice(0, m.index));
        mentions.push({ kind, id: m[0], start: offset, end: offset + Buffer.byteLength(m[0]), line: l.number,
          sha256: sha256(bytes.subarray(offset, offset + Buffer.byteLength(m[0]))), blockStart: block.start,
          sectionStart: owner?.start ?? null, excluded: l.excluded ?? (l.commentRanges.some(([begin, finish]) => m.index >= begin && m.index < finish) ? 'comment' : null) });
      }
    }
  }
  const ranges = [];
  for (const l of lines) for (const m of l.text.matchAll(/\bD-R(27|30)-(\d+)\s*(?:a|–|\.\.)\s*(?:D-R\1-)?(\d+)/g)) {
    const first = Number(m[2]); const last = Number(m[3]);
    if (last < first || last - first > 100) continue;
    const offset = l.start + Buffer.byteLength(l.text.slice(0, m.index));
    ranges.push({ text: m[0], ids: Array.from({ length: last - first + 1 }, (_, i) => `D-R${m[1]}-${first + i}`), line: l.number, start: offset, end: offset + Buffer.byteLength(m[0]), sha256: sha256(Buffer.from(m[0])), excluded: l.excluded ?? (l.commentRanges.some(([begin, finish]) => m.index >= begin && m.index < finish) ? 'comment' : null) });
  }
  return { bytes, lines, headings, mentions, blocks, ranges, source: { bytes: bytes.length, lines: lines.length, sha256: sha256(bytes) } };
}

export function codePaths(text) {
  const found = text.match(/(?:src|tooling|tests|supabase|scripts|wordpress-plugin|ios|android|public)\/[A-Za-z0-9_./@+-]+\.(?:mjs|cjs|jsx|json|js|sql|css|php|plist|java|swift|gradle|md)(?![A-Za-z0-9_.])/g) ?? [];
  return unique(found.filter(p => !p.split('/').includes('..') && !p.includes('/.env')));
}

export function gitReader(repository) {
  const run = args => execFileSync('git', ['--no-optional-locks', '-c', 'core.fsmonitor=false', ...args], { cwd: repository, maxBuffer: 32 * 1024 * 1024, stdio: ['ignore', 'pipe', 'pipe'] });
  for (const ref of Object.values(BASES)) if (run(['rev-parse', '--verify', `${ref}^{commit}`]).toString().trim() !== ref) throw new Error('Base immutable absent');
  const paths = Object.fromEntries(Object.entries(BASES).map(([scope, ref]) => [scope, new Set(run(['ls-tree', '-r', '--name-only', ref]).toString().trim().split('\n'))]));
  const cache = new Map();
  const reader = (scope, file) => {
    if (!Object.hasOwn(BASES, scope) || !paths[scope].has(file) || !/^(src|tooling|tests|supabase|scripts|wordpress-plugin|ios|android|public)\//.test(file) || file.split('/').some(p => p.startsWith('.env'))) return null;
    const key = `${scope}:${file}`;
    if (!cache.has(key)) cache.set(key, run(['show', `${BASES[scope]}:${file}`]));
    return cache.get(key);
  };
  reader.searchMarkers = ids => {
    const result = {}; const markers = ids.filter(id => !['[DEUTE]', 'P0', 'P1', 'P2'].includes(id));
    if (!markers.length) return result;
    for (const [scope, ref] of Object.entries(BASES)) {
      let output = '';
      try { output = run(['grep', '-n', '-F', ...markers.flatMap(id => ['-e', id]), ref, '--', 'src', 'tooling', 'tests', 'scripts', 'supabase', 'wordpress-plugin']).toString(); }
      catch (error) { if (error.status !== 1) throw error; }
      for (const line of output.split('\n')) {
        const match = /^[a-f0-9]{40}:([^:]+):(\d+):(.*)$/.exec(line); if (!match) continue;
        const present = unique([...match[3].matchAll(debtPattern), ...match[3].matchAll(ideaPattern)].map(m => m[0]));
        for (const id of present) {
          if (!markers.includes(id)) continue; const key = `${scope}:${id}`;
          result[key] ??= { scope, id, base: ref, total: 0, matches: [], limit: 'Menció literal en codi/proves; no acredita implementació.' };
          result[key].total++;
          if (result[key].matches.length < 8) result[key].matches.push({ file: match[1], line: Number(match[2]), excerpt: match[3].slice(0, 220) });
        }
      }
    }
    return result;
  };
  reader.ancestryFor = hashes => Object.fromEntries(hashes.map(citation => {
    try {
      const commit = run(['rev-parse', '--verify', `${citation}^{commit}`]).toString().trim();
      let ancestor = true;
      try { run(['merge-base', '--is-ancestor', commit, BASES.production]); } catch (error) { if (error.status === 1) ancestor = false; else throw error; }
      const changedFiles = ancestor ? run(['diff-tree', '--no-commit-id', '--name-only', '-r', commit]).toString().trim().split('\n').filter(Boolean) : [];
      return [citation, { citation, commit, ancestor, productionBase: BASES.production, changedFiles, claim: 'Antecedència Git; no prova funcional ni lectura remota.' }];
    } catch { return [citation, { citation, commit: null, ancestor: false, productionBase: BASES.production, changedFiles: [], claim: 'Commit absent, ambigu o no verificable; conservar.' }]; }
  }));
  return reader;
}

function probe(scope, file, reader, needle = null) {
  const bytes = reader(scope, file);
  if (!bytes) return { scope, file, state: 'ABSENT', base: BASES[scope] };
  const content = bytes.toString('utf8'); const index = needle ? content.indexOf(needle) : -1;
  return { scope, file, base: BASES[scope], state: 'PRESENT_NO_PROVA_FUNCIONAL', bytes: bytes.length, sha256: sha256(bytes),
    ...(needle ? { needle, found: index >= 0, line: index >= 0 ? content.slice(0, index).split('\n').length : null } : {}) };
}

export function parseNodeSummary(stdout) {
  if (typeof stdout !== 'string') return null;
  const result = {};
  for (const line of stdout.split('\n')) {
    const m = /^(?:# |ℹ )?(tests|pass|fail|cancelled|skipped|todo) (\d+)$/.exec(line.trim());
    if (m) { if (Object.hasOwn(result, m[1])) return null; result[m[1]] = Number(m[2]); }
  }
  return Number.isSafeInteger(result.tests) && result.tests > 0 && result.pass > 0 && result.fail === 0 && (result.cancelled ?? 0) === 0 && result.tests === result.pass + result.fail + (result.skipped ?? 0) + (result.todo ?? 0) ? result : null;
}

export function validateEvidence(evidence, reader, source) {
  if (!evidence) return [];
  if (evidence.schema !== 'sdp.almassera-evidence.v1' || !Array.isArray(evidence.rules)) throw new Error('Esquema d’evidència invàlid');
  return evidence.rules.map(rule => {
    if (!rule.id || !['production', 'candidate'].includes(rule.scope) || !Array.isArray(rule.probes) || !rule.probes.length || !rule.action || !rule.finding) throw new Error('Regla incompleta');
    const probes = rule.probes.map(p => {
      if (typeof p.file !== 'string' || typeof p.needle !== 'string' || !p.needle || !/^[a-f0-9]{64}$/.test(p.sha256)) throw new Error('Sonda invàlida');
      const result = probe(rule.scope, p.file, reader, p.needle);
      return { ...result, expectedSha256: p.sha256, valid: result.sha256 === p.sha256 && result.found === (p.absent !== true) };
    });
    const receipt = rule.testReceipt;
    const testSummary = parseNodeSummary(receipt?.stdout);
    // Receipts bind executed tests to their implementation/test file hashes, never a bare success string.
    const testValid = receipt && typeof receipt.command === 'string' && /(?:^|\s)node\s+--test(?:\s|$)/.test(receipt.command) && testSummary !== null && receipt.exitCode === 0 && /^[a-f0-9]{64}$/.test(receipt.stdoutSha256)
      && typeof receipt.stdout === 'string' && sha256(receipt.stdout) === receipt.stdoutSha256
      && Array.isArray(receipt.inputs) && receipt.inputs.length > 0 && receipt.inputs.every(p => {
        if (typeof p.file !== 'string' || !/^[a-f0-9]{64}$/.test(p.sha256)) return false;
        const bytes = reader(rule.scope, p.file); return bytes !== null && bytes !== undefined && sha256(bytes) === p.sha256;
      });
    const drainValid = rule.scope === 'production' && rule.version && /^1\.2\.\d+$/.test(rule.version) && Number(rule.version.split('.')[2]) <= 28 && testValid;
    return { ...rule, probes, valid: probes.every(p => p.valid), testSummary, executionClaimAuthenticated: false, receiptLimit: 'Els hashes i el resum Node comproven integritat/coherència del rebut; no autentiquen qui ha executat la comanda ni substituïxen la revisió independent.', testValid: Boolean(testValid), drainValid: Boolean(drainValid),
      sourceMatches: !rule.sourceSha256 || rule.sourceSha256 === source.sha256 };
  });
}

function statusFor(ids, rules, blockSha256 = null, text = '') {
  const matches = rules.filter(r => r.valid && r.sourceMatches && (r.contains ? r.contains.every(s => text.includes(s)) : ids.some(id => !['[DEUTE]', 'P0', 'P1', 'P2'].includes(id) && (r.markers ?? []).includes(id))) && (!r.onlyBlocks || (r.blockSha256s ?? []).includes(blockSha256)));
  const production = matches.find(r => r.scope === 'production' && r.resolved === true && r.testValid);
  if (production && ids.some(id => !['[DEUTE]', 'P0', 'P1', 'P2'].includes(id) && !(production.markers ?? []).includes(id))) return { status: 'PARCIAL_ABAST_RESOLT_RESTA_DESCONEGUT', ruleIds: [production.id], limit: production.finding };
  if (production) return { status: 'RESOLT_PRODUCCIO_ABAST_ACREDITAT', ruleIds: [production.id], limit: production.finding };
  const live = matches.find(r => r.scope === 'production' && r.resolved === false);
  if (live) return { status: 'VIU_ACREDITAT', ruleIds: [live.id], limit: live.finding };
  const candidate = matches.find(r => r.scope === 'candidate' && r.resolved === true && r.testValid);
  if (candidate) return { status: 'CANDIDAT_VERIFICAT_NO_PRODUCCIO', ruleIds: [candidate.id], limit: candidate.finding };
  return { status: 'DESCONEGUT_NO_TANCAR', ruleIds: matches.map(r => r.id), limit: 'El text i la presència de fitxers no acrediten resolució funcional ni desplegament.' };
}

export function classifyIdea({ id, title, declaredState = '', evidenceStatus = 'DESCONEGUT_NO_TANCAR' }) {
  if (['IDEA-375', 'IDEA-461'].includes(id)) return { phase: 'FASE_2_FUTUR', reason: id === 'IDEA-375' ? 'Fase4/v1.2.30: contracte candidat separat de UI, adopció atòmica i activació SQL encara pendents (tall Pla1941/informe2057).' : 'Inbox amb agents IA, perfils i handoff: expansió posterior a consolidar el xat humà.' };
  if (id === 'IDEA-390' || /RESERVAD|RESERVAT/i.test(declaredState)) return { phase: 'FASE_2_FUTUR', reason: 'RESERVADA: no executar, encara que el text mencione tècnica.' };
  if (evidenceStatus === 'RESOLT_PRODUCCIO_ABAST_ACREDITAT') return { phase: 'JA_IMPLEMENTADES', reason: 'Només l’abast de la regla acreditada en la base de producció 9f≤v1.2.28.' };
  if (directCorrection.test(title)) return { phase: 'FASE_1_ARA', reason: 'Correcció o usabilitat directa d’una peça existent; no obri l’expansió de domini citada.' };
  if (futurePattern.test(title)) return { phase: 'FASE_2_FUTUR', reason: 'Expansió, recerca o dependència de consolidació: regla lèxica explícita revisable, no ordre d’execució.' };
  if (technicalPattern.test(title)) return { phase: 'FASE_1_ARA', reason: 'Base tècnica o usabilitat humana directa; verificar abast i evidència abans d’implementar.' };
  return { phase: 'FASE_2_FUTUR', reason: 'Abast inicial no acreditat: conservar per al futur fins al triatge humà/editorial.' };
}

export function analyze(input, { reader = () => null, evidence = null, drainage = false } = {}) {
  const doc = scanDocument(input); const rules = validateEvidence(evidence, reader, doc.source);
  const markerSearch = reader.searchMarkers?.(unique(doc.mentions.filter(m => !m.excluded).map(m => m.id))) ?? {};
  const byStart = new Map(doc.blocks.map(b => [b.start, b]));
  const sectionByStart = new Map(doc.headings.map(h => [h.start, h]));
  const codeEvidence = new Map();
  const probePaths = paths => paths.flatMap(file => Object.keys(BASES).map(scope => {
    const key = `${scope}:${file}`; if (!codeEvidence.has(key)) codeEvidence.set(key, probe(scope, file, reader)); return key;
  }));
  const debtLines = unique(doc.mentions.filter(m => m.kind === 'debt').map(m => m.blockStart)).map(Number).sort((a, b) => a - b);
  const debts = debtLines.map(start => {
    const block = byStart.get(start); const mentions = doc.mentions.filter(m => m.kind === 'debt' && m.blockStart === start);
    const operative = mentions.filter(m => !m.excluded);
    const blockExcluded = block.excluded ?? (operative.length ? null : mentions[0]?.excluded ?? null);
    const ids = unique([...(operative.length ? operative : mentions).map(m => m.id), ...doc.ranges.filter(r => r.line === block.startLine && !r.excluded).flatMap(r => r.ids)]); const section = sectionByStart.get(block.section);
    const paths = codePaths(block.text); const markerPaths = ids.flatMap(id => Object.keys(BASES).flatMap(scope => markerSearch[`${scope}:${id}`]?.matches.map(m => m.file) ?? []));
    const rulePaths = rules.filter(r => r.valid && r.sourceMatches && (!r.onlyBlocks || (r.blockSha256s ?? []).includes(block.sha256)) && (r.contains ? r.contains.every(s => block.text.includes(s)) : ids.some(id => (r.markers ?? []).includes(id)))).flatMap(r => r.probes.map(p => p.file));
    const contextPaths = unique([...paths, ...rulePaths, ...(paths.length ? [] : [...codePaths(section?.title ?? ''), ...markerPaths])]).slice(0, 15);
    return { key: `${doc.source.sha256}:line:${block.startLine}:${block.sha256}`, ids, scope: section?.sha256 ?? 'preamble',
      prioritizable: !blockExcluded && (!ids.every(id => ['P0', 'P1', 'P2'].includes(id))) && !/^ {0,3}#{1,6} /.test(block.text), trace: { start: block.start, end: block.end, line: block.startLine, sha256: block.sha256 },
      section: section ? { start: section.start, line: section.line, title: section.title, sha256: section.sha256 } : null,
      codeMarkerRefs: ids.flatMap(id => Object.keys(BASES).map(scope => `${scope}:${id}`)).filter(key => markerSearch[key]),
      contrast: 'Fitxers explícits sondejats en dues bases i cerca literal d’IDs en src/tooling/tests/scripts/supabase/wordpress-plugin; absència no prova resolució.',
      targetFiles: contextPaths,
      excluded: blockExcluded, excerpt: block.text.slice(0, 550), severity: ids.some(i => i.startsWith('P0')) ? 'P0' : ids.some(i => i.startsWith('P1')) ? 'P1' : ids.some(i => i.startsWith('P2')) ? 'P2' : 'P1',
      declaredPending: pendingPattern.test(block.text), evidenceRefs: probePaths(contextPaths),
      ...(blockExcluded ? { status: 'CITA_O_EXEMPLE_NO_OPERATIU', ruleIds: [], limit: 'Inventariat per cobertura literal; exclòs de decisions i drenatge.' } : statusFor(ids, rules, block.sha256, block.text)),
      assessments: ids.map(id => ({ id, ...statusFor([id], rules, block.sha256, block.text) })),
      action: rules.find(r => r.valid && (r.contains ? r.contains.every(s => block.text.includes(s)) : ids.some(id => (r.markers ?? []).includes(id))))?.action ?? (contextPaths.length ? `[${ids.join('/')}] Reproduir el requeriment de la línia ${block.startLine} contra ${contextPaths.join(', ')}; executar regressió específica i contrastar rebut de producció abans de tancar.` : 'Assignar fitxer/operador i reproducció específica: el llibre no identifica una ruta de codi verificable; conservar el deute fins a prova.') };
  });
  const ideas = unique(doc.mentions.filter(m => m.kind === 'idea' && !m.excluded).map(m => m.id)).map(id => {
    const occurrences = doc.mentions.filter(m => m.kind === 'idea' && m.id === id);
    const definitions = occurrences.filter(m => {
      const b = byStart.get(m.blockStart); return !m.excluded && (/^ {0,3}#{1,6} /.test(b.text) || canonicalDefinition(b.text, id) || tableDefinition(b.text, id) !== null);
    });
    // Table rows and heading definitions are independent. The latest explicit definition wins, never the latest passing mention.
    const canonical = definitions.filter(m => canonicalDefinition(byStart.get(m.blockStart).text, id));
    const tableDefinitions = definitions.filter(m => tableDefinition(byStart.get(m.blockStart).text, id) !== null);
    const chosen = canonical.at(-1) ?? tableDefinitions.at(-1) ?? definitions.at(-1) ?? occurrences.find(m => !m.excluded); const block = byStart.get(chosen.blockStart);
    const section = sectionByStart.get(chosen.sectionStart);
    const isHeading = /^ {0,3}#{1,6} /.test(block.text);
    const own = isHeading ? doc.lines.slice(chosen.line, Math.min(chosen.line + 4, section?.endLine ?? chosen.line)).filter(l => !l.excluded).map(l => l.text).join('\n') : block.text;
    const state = (own.match(/(?:Estat[^:]*:\*?\*?\s*|\|\s*)(`?\[[^\]\n]+\]`?|`[^`\n]+`)/i)?.[1] ?? (pendingPattern.test(own) ? 'PENDENT_DECLARAT' : 'NO_ACREDITAT')).slice(0, 400);
    const result = statusFor([id], rules, block.sha256, block.text); const title = cleanTitle(block.text.startsWith('|') ? (tableDefinition(block.text, id) ?? block.text) : block.text.replace(/^ {0,3}#{1,6} /, ''));
    return { id, title, definition: { line: chosen.line, start: block.start, end: isHeading ? section?.end ?? block.end : block.end, sha256: isHeading ? section?.sha256 ?? block.sha256 : block.sha256 },
      definitionKind: canonical.includes(chosen) ? 'CANONICAL_HEADING' : tableDefinitions.includes(chosen) ? 'TABLE_PRIMARY_ID' : definitions.includes(chosen) ? 'CONTEXT_HEADING' : 'MENTION_ONLY_NO_DEFINITION',
      definitions: definitions.map(m => ({ line: m.line, start: m.start })), occurrences: occurrences.map(m => ({ start: m.start, end: m.end, line: m.line, sha256: m.sha256, excluded: m.excluded })),
      declaredState: state, pending: pendingPattern.test(own), verificationPending: result.status !== 'RESOLT_PRODUCCIO_ABAST_ACREDITAT', ...result,
      ...classifyIdea({ id, title, declaredState: state, evidenceStatus: result.status }),
      classificationProposal: result.status !== 'RESOLT_PRODUCCIO_ABAST_ACREDITAT', confidence: id === 'IDEA-390' ? 'alta_reserva_explicita' : canonical.includes(chosen) || tableDefinitions.includes(chosen) ? 'mitjana_regla_lexica' : 'baixa_definicio_contextual', evidenceRefs: probePaths(codePaths(`${block.text}\n${own}`)) };
  }).sort((a, b) => Number(a.id.slice(5)) - Number(b.id.slice(5)));
  const output = { schema: 'sdp.almassera.v1', model: 'GPT-6 · Codex', tokens: 'Comptador no exposat',
    source: doc.source, bases: BASES, policy: { readOnly: true, code: 'Git blobs immutables; fitxer present no prova funcional.',
      classification: 'Regles lèxiques explícites sobre definició (no mencions), conservadores; reserva390 absoluta. Totes les idees sense prova completa es conserven pendents.',
      unknown: 'No inferir resolució d’antiguitat, [FET], nom de fitxer, test present o candidat local.',
      drainage: 'Només blocs [FET] amb SHA exacte i regla de producció≤v1.2.28, proves executades lligades als inputs; proposta sense escriptures.' },
    counts: { mentions: doc.mentions.length, debtMentions: doc.mentions.filter(m => m.kind === 'debt').length, debtEntries: debts.length,
      excludedDebtEntries: debts.filter(d => d.excluded).length, ideas: ideas.length,
      phases: Object.fromEntries(['FASE_1_ARA', 'FASE_2_FUTUR', 'JA_IMPLEMENTADES'].map(p => [p, ideas.filter(i => i.phase === p).length])),
      debtStates: Object.fromEntries(unique(debts.map(d => d.status)).map(s => [s, debts.filter(d => d.status === s).length])) },
    rules, markerSearch, codeEvidence: [...codeEvidence.entries()].sort(([a], [b]) => compare(a, b)).map(([key, value]) => ({ key, ...value })),
    debtMentions: doc.mentions.filter(m => m.kind === 'debt'), debtRanges: doc.ranges, debts, ideas };
  output.implementationQueue = debts.filter(d => d.prioritizable && (d.status === 'VIU_ACREDITAT' || (d.declaredPending && d.status !== 'RESOLT_PRODUCCIO_ABAST_ACREDITAT'))).sort((a, b) => (a.status === 'VIU_ACREDITAT' ? -1 : 0) - (b.status === 'VIU_ACREDITAT' ? -1 : 0) || compare(a.severity, b.severity) || b.trace.line - a.trace.line).map(d => ({ key: d.key, severity: d.severity, status: d.status, line: d.trace.line, ids: d.ids, targetFiles: d.targetFiles, action: d.action, requiresVerificationBeforeWork: d.status !== 'VIU_ACREDITAT' }));
  if (drainage) {
    const citations = unique(doc.blocks.filter(b => !b.excluded && /\[FET(?:\s|\]|[·:])/.test(b.text)).flatMap(b => citedCommits(b.text)));
    output.drainage = proposeDrainage(doc, rules, reader.ancestryFor?.(citations) ?? {});
  }
  return output;
}

export function citedCommits(text) {
  const plain = text.replace(/[*`]/g, '');
  return unique([...plain.matchAll(/(?:\bcommit\s+|\bFET\s*·\s*)([0-9a-f]{7,40})\b/gi)].map(m => m[1].toLowerCase()));
}

export function proposeDrainage(doc, rules, ancestry = {}) {
  const candidates = []; const rejected = []; const historicalCandidates = []; const historicalRejected = [];
  for (const b of doc.blocks) {
    if (b.excluded || !/\[FET(?:\s|\]|[·:])/.test(b.semanticText)) continue;
    const rule = rules.find(r => r.valid && r.sourceMatches && r.drainValid && r.resolved === true && (r.blockSha256s ?? []).includes(b.sha256));
    const members = unique([...b.semanticText.matchAll(debtPattern), ...b.semanticText.matchAll(ideaPattern)].map(m => m[0])).filter(id => !['P0', 'P1', 'P2', '[DEUTE]'].includes(id));
    const unresolvedMembers = rule ? members.filter(id => !(rule.markers ?? []).includes(id)) : [];
    if (!rule || pendingPattern.test(b.semanticText) || unresolvedMembers.length) { rejected.push({ line: b.startLine, sha256: b.sha256, reason: !rule ? 'Sense prova de producció≤v1.2.28 lligada al SHA exacte.' : unresolvedMembers.length ? `Membres sense resolució acreditada: ${unresolvedMembers.join(', ')}` : 'El mateix bloc conserva abast pendent/parcial.' }); continue; }
    candidates.push({ start: b.start, end: b.end, startLine: b.startLine, endLine: b.endLine, bytes: b.end - b.start, lines: 1, sha256: b.sha256,
      replacement: b.text.startsWith('|') ? `| ${unique([...b.text.matchAll(debtPattern)].map(m => m[0])).join('/')} | Històric | [ARXIVAMENT PROPOSAT] | sha256:${b.sha256} | Rebut de custòdia pendent |\n` : `- Històric proposat: sha256:${b.sha256} (custòdia pendent).\n`,
      ruleId: rule.id, archiveReference: `sha256:${b.sha256}`, action: 'PROPOSAR_CUSTODIA_DOBLE_NO_EXECUTAR' });
  }
  candidates.sort((a, b) => a.start - b.start);
  for (const b of doc.blocks) {
    if (b.excluded || !/\[FET(?:\s|\]|[·:])/.test(b.semanticText) || candidates.some(c => c.start === b.start)) continue;
    const citations = citedCommits(b.text);
    const unsafe = pendingPattern.test(b.text) || /\bkit\b|\bkits\b|candidat|patch|futur|1\.2\.(?:29|[3-9][0-9])|sense commit|no certificat|no verificat/i.test(b.text);
    const claims = citations.map(c => ancestry[c]).filter(Boolean);
    const paths = codePaths(b.text);
    const related = paths.filter(p => claims.some(c => c.changedFiles.includes(p)));
    if (unsafe || !citations.length || claims.length !== citations.length || claims.some(c => !c.ancestor) || !related.length) {
      historicalRejected.push({ line: b.startLine, sha256: b.sha256, citations, reason: unsafe ? 'Bloc mixt/candidat/futur: conservar.' : !citations.length ? 'Sense commit citat verificable.' : !related.length ? 'Sense coincidència entre fitxer citat i canvi del commit.' : 'Antecedència no acreditada de totes les cites.' }); continue;
    }
    const ids = unique([...b.text.matchAll(debtPattern)].map(m => m[0]));
    historicalCandidates.push({ start: b.start, end: b.end, startLine: b.startLine, endLine: b.endLine, bytes: b.end - b.start, lines: 1, sha256: b.sha256,
      evidenceClass: 'ANTECEDENCIA_GIT_NO_CERTIFICACIO_FUNCIONAL', claims, relatedFiles: related, requiresIntegrationReview: true,
      archiveReference: `sha256:${b.sha256}`, action: 'PROPOSTA_HISTORICA_CONSERVAR_REVISION_FUNCIONAL',
      replacement: `| ${ids.join('/')} | Històric de commit | [FET DECLARAT · NO CERTIFICAT FUNCIONALMENT] | sha256:${b.sha256} | Revisió funcional pendent |\n` });
  }
  const combined = [...candidates, ...historicalCandidates].sort((a, b) => a.start - b.start);
  const projection = projectDrainage(doc.bytes, candidates);
  return { candidates, rejected, historicalCandidates, historicalRejected, ancestryEvidence: ancestry,
    combinedProjected: projectDrainage(doc.bytes, combined), combinedProjectedWithReferences: projectDrainage(doc.bytes, combined, { replaceReferences: true }), projected: projection, projectedWithReferences: projectDrainage(doc.bytes, candidates, { replaceReferences: true }), policy: 'Cap esborrat ni arxivament. Custòdia + referència/àncora encara requerixen costura autoritzada; les referències afegides augmentarien la projecció.' };
}

export function projectDrainage(bytes, ranges, { replaceReferences = false } = {}) {
  const kept = []; let cursor = 0; let removedLines = 0;
  for (const r of ranges) {
    if (!Number.isSafeInteger(r.start) || !Number.isSafeInteger(r.end) || r.start < cursor || r.end <= r.start || r.end > bytes.length) throw new Error('Rangs invàlids o solapats');
    if (sha256(bytes.subarray(r.start, r.end)) !== r.sha256) throw new Error('SHA de bloc divergent');
    kept.push(bytes.subarray(cursor, r.start));
    if (replaceReferences) kept.push(Buffer.from(r.replacement ?? ''));
    removedLines += bytes.subarray(r.start, r.end).filter(b => b === 10).length; cursor = r.end;
  }
  kept.push(bytes.subarray(cursor)); const projected = Buffer.concat(kept);
  const removedBytes = bytes.length - projected.length;
  return { sourceSha256: sha256(bytes), remainingSha256: sha256(projected), removedBytes, removedNewlines: removedLines,
    remainingBytes: projected.length, remainingKB: Number((projected.length / 1000).toFixed(3)), remainingKiB: Number((projected.length / 1024).toFixed(3)),
    remainingLines: scanDocument(projected).lines.length, referenceBytesAdded: replaceReferences ? ranges.reduce((sum, r) => sum + Buffer.byteLength(r.replacement ?? ''), 0) : 0, nonOverlapping: true, integrity: removedBytes + projected.length === bytes.length };
}

export function main(argv = process.argv.slice(2)) {
  const options = { drainage: false }; const allowed = new Set(['--book', '--repository', '--evidence']);
  for (let i = 0; i < argv.length; i++) {
    const key = argv[i]; if (key === '--proposa-drenatge') { options.drainage = true; continue; }
    if (!allowed.has(key) || !argv[i + 1] || argv[i + 1].startsWith('--')) throw new Error('Ús: --book FITXER --repository REPO [--evidence JSON] [--proposa-drenatge]');
    if (Object.hasOwn(options, key.slice(2))) throw new Error('Opció duplicada'); options[key.slice(2)] = argv[++i];
  }
  const book = options.book ?? path.join(ESCRIPTORI_DIR, '03_llibre_mestre_tasques_i_idees.md');
  const input = fs.readFileSync(book); const evidence = options.evidence ? JSON.parse(fs.readFileSync(options.evidence, 'utf8')) : null;
  const result = analyze(input, { reader: gitReader(options.repository ?? process.cwd()), evidence, drainage: options.drainage });
  process.stdout.write(`${JSON.stringify(result, null, 2)}\n`); return result;
}
if (process.argv[1] && process.argv[1] !== '-' && fs.existsSync(process.argv[1]) && import.meta.url === pathToFileURL(fs.realpathSync(process.argv[1])).href) {
  try { main(); } catch (error) { process.stderr.write(`Almàssera: ${error.message}\n`); process.exitCode = 2; }
}
