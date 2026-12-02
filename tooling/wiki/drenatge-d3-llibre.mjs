#!/usr/bin/env node
/** D3: projecció conservadora sense escriptura de la font, Git ni arxiu fred viu.
 * --book FILE --expected-sha256 HASH --output-dir NEW [--mode inline|satellites]
 * El mode satellites és una proposta editorial: mai inferix aprovació ni FET.
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { scanDocument } from './almassera-llibre-mestre.mjs';
import { CAMINS } from '../lib/arrel.mjs';

// T24 · Porta Rutes: els camins de l'Escriptori vénen de la font única (tooling/lib/arrel.mjs).
export const BOOK = `${CAMINS.escriptori}/03_llibre_mestre_tasques_i_idees.md`;
// Mateix directori que BOOK: cap canvi de base per als enllaços relatius literals.
export const ACTIVE = `${CAMINS.escriptori}/03_llibre_mestre`;
const sha = bytes => crypto.createHash('sha256').update(bytes).digest('hex');
const fail = code => { throw Object.assign(new Error(code), { code }); };
const debt = /\bP[012]-[A-Za-z0-9][A-Za-z0-9-]*/g;
function safeRange(start, end, size) {
  if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start < 0 || end <= start || end > size) fail('D3_RANGE');
  return { start, end };
}
function merged(ranges) {
  const out = [];
  for (const r of [...ranges].sort((a, b) => a.start - b.start || a.end - b.end)) {
    const last = out.at(-1);
    if (last && r.start <= last.end) last.end = Math.max(last.end, r.end);
    else out.push({ start: r.start, end: r.end });
  }
  return out;
}
function subtract(ranges, exclusions) {
  return ranges.flatMap(r => {
    let segments = [r];
    for (const e of exclusions) segments = segments.flatMap(s => e.end <= s.start || e.start >= s.end ? [s]
      : [{ start: s.start, end: Math.min(s.end, e.start) }, { start: Math.max(s.start, e.end), end: s.end }].filter(x => x.end > x.start));
    return segments;
  });
}
/** No estat lèxic implica resolució. Totes les matrius i mencions de deute viuen.
 * Els offsets són bytes UTF-8 originals, incloent CRLF i separadors.
 */
export function projectD3(input, { expectedSha256, limitBytes = 300000, mode = 'inline' } = {}) {
  const bytes = Buffer.isBuffer(input) ? input : Buffer.from(input);
  if (!/^[a-f0-9]{64}$/.test(expectedSha256 ?? '') || sha(bytes) !== expectedSha256) fail('D3_PREIMAGE_MISMATCH');
  if (!Number.isSafeInteger(limitBytes) || limitBytes < 1 || !['inline', 'satellites'].includes(mode)) fail('D3_OPTIONS');
  const doc = scanDocument(bytes);
  const h = doc.headings;
  const quadre = h.filter(x => x.level === 2 && /^Quadre de Comandament Viu/.test(x.title));
  if (quadre.length !== 1) fail('D3_QUADRE_AMBIGUOUS');
  const q = quadre[0];
  const quadreEnd = h.find(x => x.start > q.start && (x.level <= 2 || x.level === 3 && !/^(?:Full de ruta|Checklist viu)/.test(x.title)))?.start ?? bytes.length;
  const fixed = [{ start: 0, end: h.find(x => x.level === 2)?.start ?? q.start }, { start: q.start, end: quadreEnd }];
  const ideas = [];
  for (let id = 463; id <= 480; id++) {
    const defs = h.filter(x => new RegExp(`^IDEA-${id} · `).test(x.title));
    if (defs.length > 1) fail('D3_IDEA_AMBIGUOUS');
    if (defs.length === 1) { fixed.push({ start: defs[0].start, end: defs[0].end }); ideas.push({ id: `IDEA-${id}`, start: defs[0].start, end: defs[0].end }); }
    else {
      const local = doc.lines.filter(l => l.start >= q.start && l.end <= quadreEnd && !l.excluded && new RegExp(`\\bIDEA-${id}\\b`).test(l.semanticText));
      if (!local.length) fail('D3_IDEA_ABSENT');
      ideas.push({ id: `IDEA-${id}`, start: local[0].start, end: local[0].end, location: 'quadre' });
    }
  }
  // El protocol d'herència també continua viu, llevat del seu paràgraf datat per l'ordre humana.
  const heritage = h.filter(x => x.level === 2 && /5\. Protocol d'Herència/.test(x.title));
  if (heritage.length !== 1) fail('D3_HERITAGE_AMBIGUOUS');
  fixed.push({ start: heritage[0].start, end: heritage[0].end });
  const matrix = h.filter(x => x.level === 2 && /\bMatriu P[012]\b/.test(x.title));
  if (matrix.length !== 3 || new Set(matrix.map(x => x.title.match(/Matriu (P[012])/)[1])).size !== 3) fail('D3_MATRICES_AMBIGUOUS');
  const matrixRanges = matrix.map(x => ({ start: x.start, end: x.end }));
  const outside = [];
  // Conservar seccions completes amb ID de deute al títol; un body sense ID
  // repetit no es perd. No es classifiquen relleus vells com a resolts.
  for (const heading of h) if (debt.test(heading.title)) { outside.push({ start: heading.start, end: heading.end }); debt.lastIndex = 0; }
  const debtLines = doc.lines.filter(l => !l.excluded && /\bP[012]-[A-Za-z0-9]/.test(l.semanticText));
  for (const l of debtLines) {
    let first = l.number - 1, last = l.number - 1;
    while (first > 0 && doc.lines[first - 1].text.trim()) first--;
    while (last + 1 < doc.lines.length && doc.lines[last + 1].text.trim()) last++;
    outside.push({ start: doc.lines[first].start, end: doc.lines[last].end });
  }
  const fixedRanges = merged(fixed.map(r => safeRange(r.start, r.end, bytes.length)));
  const otherRanges = merged(subtract(merged(outside), [...fixedRanges, ...matrixRanges]));
  const files = new Map(), routes = [];
  function materialize(name, ranges, introduction = '') {
    let offset = Buffer.byteLength(introduction); const parts = [Buffer.from(introduction)];
    for (const r of ranges) {
      const literal = bytes.subarray(r.start, r.end);
      routes.push({ start: r.start, end: r.end, sha256: sha(literal), destination: name, destination_start: offset, destination_end: offset + literal.length });
      parts.push(literal); offset += literal.length;
      parts.push(Buffer.from('\n')); offset++;
    }
    files.set(name, Buffer.concat(parts));
  }
  const notice = '\n\n<!-- D3: proposta; exigeix conformitat editorial i doble custòdia real abans d’integrar. -->\n\n## Registres actius literals i custòdia D3\n\nLes tasques i els seus estats no es reclassifiquen. Les matrius completes i totes les superfícies amb IDs P0/P1/P2 continuen actives als satèl·lits enllaçats. La preimatge completa es custodia fora del repositori abans de qualsevol integració.\n\n- [[03_llibre_mestre_matrius_literal]]\n- [[03_llibre_mestre_deutes_fora_matrius_literal]]\n- [[00_index_escriptori]]\n';
  if (mode === 'satellites') {
    materialize(BOOK, fixedRanges);
    files.set(BOOK, Buffer.concat([files.get(BOOK), Buffer.from(notice)]));
    materialize(`${ACTIVE}_matrius_literal.md`, matrixRanges, '---\ntype: document\nstatus: esborrany\ndescription: Matrius literals del Llibre Mestre conservades sense reclassificar cap tasca.\ntags: [govern]\n---\n# Matrius literals actives\n\n[[03_llibre_mestre_tasques_i_idees]]\n\n');
    materialize(`${ACTIVE}_deutes_fora_matrius_literal.md`, otherRanges, '---\ntype: document\nstatus: esborrany\ndescription: Superfícies literals amb deute P0 P1 P2 fora de les matrius principals, sense reclassificació.\ntags: [govern]\n---\n# Deute literal fora de les matrius\n\n[[03_llibre_mestre_tasques_i_idees]]\n\n');
  } else materialize(BOOK, merged([...fixedRanges, ...matrixRanges, ...otherRanges]));
  const kept = merged(routes.map(r => ({ start: r.start, end: r.end })));
  const coldRanges = subtract([{ start: 0, end: bytes.length }], kept);
  const partition = [...kept.map(r => ({ ...r, state: 'active' })), ...coldRanges.map(r => ({ ...r, state: 'cold' }))].sort((a, b) => a.start - b.start)
    .map(r => ({ ...r, sha256: sha(bytes.subarray(r.start, r.end)) }));
  const everyDebtLineRetained = debtLines.every(l => kept.some(r => r.start <= l.start && r.end >= l.end));
  const manifest = { schema: 'sdp.d3-llibre-proposal.v1', mode, proposalOnly: true, requiresHumanDecision: mode === 'satellites',
    toolEffects: { sourceWrites: false, liveGit: false, remoteIO: false }, source: { bytes: bytes.length, sha256: sha(bytes) }, limitBytes, bookBytes: files.get(BOOK).length,
    withinLimit: files.get(BOOK).length <= limitBytes, quadre: { start: q.start, end: quadreEnd, sha256: sha(bytes.subarray(q.start, quadreEnd)) },
    ideas: ideas.map(r => ({ ...r, sha256: sha(bytes.subarray(r.start, r.end)) })), debtLines: debtLines.length, everyDebtLineRetained,
    matrixSections: matrix.map(x => ({ title: x.title, start: x.start, end: x.end, sha256: x.sha256 })), routes, partition,
    files: [...files].map(([name, content]) => ({ path: name, bytes: content.length, sha256: sha(content) })),
    cold: { filename: 'llibre_mestre_pre_d3.md', bytes: bytes.length, sha256: sha(bytes), containsWholePreimage: true },
    custody: { requiredBeforeIntegration: true, liveProof: false, requirePrePodaCommitContainingExactSource: true, cannotTagT21AsDirtySnapshot: true,
      note: 'Un tag anotat ha de referenciar un commit que continga la preimatge exacta; el commit T21 no la conté. El manifest fred i el lock D3 es completen només després del commit pre-poda i del tag real, abans d’aplicar la reducció.' } };
  if (!everyDebtLineRetained) fail('D3_DEBT_LOSS');
  return { files, cold: bytes, manifest };
}

function readRegular(absolute) {
  const file = path.resolve(absolute); let cursor = path.parse(file).root;
  for (const segment of file.slice(cursor.length).split(path.sep)) {
    cursor = path.join(cursor, segment);
    if (fs.lstatSync(cursor).isSymbolicLink()) fail('D3_SYMLINK');
  }
  const s = fs.lstatSync(file);
  if (!s.isFile() || s.nlink !== 1 || s.size > 16 * 1024 * 1024) fail('D3_INPUT_FILE');
  return fs.readFileSync(file);
}
export function writeProposal(proposal, outputDir) {
  // La funció exportada no confia en Map/rutes/manifests aportats pel cridador.
  // Regenera una projecció privada i escriu exclusivament els noms canònics.
  if (!proposal || !Buffer.isBuffer(proposal.cold) || !(proposal.files instanceof Map) || !proposal.manifest) fail('D3_PROPOSAL_INVALID');
  const allowed = new Set([BOOK, `${ACTIVE}_matrius_literal.md`, `${ACTIVE}_deutes_fora_matrius_literal.md`]);
  for (const [name, content] of proposal.files) if (!allowed.has(name) || !Buffer.isBuffer(content)) fail('D3_PAYLOAD_PATH');
  const canonical = projectD3(proposal.cold, { expectedSha256: proposal.manifest.source?.sha256, mode: proposal.manifest.mode, limitBytes: proposal.manifest.limitBytes });
  if (JSON.stringify(proposal.manifest) !== JSON.stringify(canonical.manifest) || proposal.files.size !== canonical.files.size
    || [...canonical.files].some(([name, content]) => !proposal.files.get(name)?.equals(content))) fail('D3_PROPOSAL_DIVERGENT');
  proposal = canonical;
  if (!proposal.manifest.withinLimit) fail('D3_BUDGET_EXCEEDED');
  const destination = path.resolve(outputDir), parent = path.dirname(destination);
  // No seguir cap pare simbòlic ni sobreescriure, encara que siga un directori buit.
  let cursor = path.parse(parent).root;
  for (const segment of parent.slice(cursor.length).split(path.sep)) { cursor = path.join(cursor, segment); if (fs.lstatSync(cursor).isSymbolicLink()) fail('D3_SYMLINK'); }
  if (fs.existsSync(destination)) fail('D3_DESTINATION_EXISTS');
  const staging = fs.mkdtempSync(path.join(parent, '.d3-proposta-'));
  try {
    for (const [name, content] of proposal.files) {
      const dest = path.join(staging, 'payload', name); fs.mkdirSync(path.dirname(dest), { recursive: true }); fs.writeFileSync(dest, content, { flag: 'wx' });
    }
    fs.mkdirSync(path.join(staging, 'cold')); fs.writeFileSync(path.join(staging, 'cold', proposal.manifest.cold.filename), proposal.cold, { flag: 'wx' });
    fs.writeFileSync(path.join(staging, 'manifest.json'), JSON.stringify(proposal.manifest, null, 2) + '\n', { flag: 'wx' });
    fs.renameSync(staging, destination);
  } catch (error) { fs.rmSync(staging, { recursive: true, force: true }); throw error; }
}
export function main(args = process.argv.slice(2)) {
  try {
    const options = {};
    for (let i = 0; i < args.length; i += 2) {
      if (!['--book', '--expected-sha256', '--output-dir', '--mode'].includes(args[i]) || !args[i + 1] || Object.hasOwn(options, args[i])) fail('D3_ARGUMENTS');
      options[args[i]] = args[i + 1];
    }
    if (!options['--book'] || !options['--output-dir']) fail('D3_ARGUMENTS');
    const source = readRegular(options['--book']);
    const proposal = projectD3(source, { expectedSha256: options['--expected-sha256'], mode: options['--mode'] ?? 'inline' });
    writeProposal(proposal, options['--output-dir']);
    console.log(JSON.stringify({ valid: true, ...proposal.manifest }, null, 2)); return 0;
  } catch (error) { console.error(JSON.stringify({ valid: false, code: error.code ?? 'D3_FAILED' })); return 1; }
}
if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) process.exitCode = main();
