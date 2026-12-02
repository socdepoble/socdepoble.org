import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import crypto from 'node:crypto';
import { projectD3, writeProposal, BOOK, ACTIVE, main } from '../wiki/drenatge-d3-llibre.mjs';
const tmpRoot = fs.realpathSync(os.tmpdir());
const sha = bytes => crypto.createHash('sha256').update(bytes).digest('hex');
function fixture(newline = '\n', extra = '') {
  return Buffer.from(('---\ntype: document\nstatus: canonic\ndescription: Fixture D3.\n---\n# Llibre\n\n'
    + '## Quadre de Comandament Viu D01–D15\n\n### Full de ruta setmanal\n\nIDEA-480 doctrina recent.\n\n### Checklist viu\n\nD01 D02 D03 D04 D05 D06 D07 D08 D09 D10 D11 D12 D13 D14 D15.\n\n'
    + '## Relleu antic\n\nHistòria sense tasca ni ordre.\n\n'
    + '## Matriu P0\n\n| ID | Àmbit | Estat | Acció |\n| --- | --- | --- | --- |\n| P0-02 | Secret | PENDENT | No tocar secrets. |\n| P0-01 | Fet | FET | No reclassificar. |\n\n'
    + '## Matriu P1\n\n| ID | Àmbit | Estat | Acció |\n| --- | --- | --- | --- |\n| P1-90 | Skills | PARCIAL | Amb accent à i emoji 🐘. |\n\n'
    + '## Matriu P2\n\n| ID | Àmbit | Estat | Acció |\n| --- | --- | --- | --- |\n| P2-15 | Drenatge | BACKLOG | Reversible. |\n\n'
    + '## 5. Protocol d\'Herència\n\nCap pèrdua.\n\n'
    + '## Fora matrius P1-79\n\nText subordinat sense repetir l\'identificador.\n\nUn altre paràgraf complet que també és de la mateixa tasca.\n\n'
    + '## Secció diversa\n\n- La tasca P0-128 continua viva.\n  Continuació de dos línies preservada.\n\n'
    + extra
    + Array.from({ length: 17 }, (_, i) => `### IDEA-${463 + i} · Definició íntegra ${i}\n\nText literal ${i}, cafè i 🐘.\n\n`).join('')).replaceAll('\n', newline));
}
function make(input = fixture(), options = {}) { return projectD3(input, { expectedSha256: sha(input), mode: 'satellites', ...options }); }
function verifyRoutes(p, original) {
  for (const r of p.manifest.routes) {
    const source = original.subarray(r.start, r.end), target = p.files.get(r.destination).subarray(r.destination_start, r.destination_end);
    assert.deepEqual(target, source); assert.equal(sha(target), r.sha256);
  }
}
test('projecció no muta preimatge i manté bytes de totes les rutes', () => {
  const b = fixture(), before = sha(b), p = make(b); verifyRoutes(p, b); assert.equal(sha(b), before);
  assert.equal(p.manifest.ideas.length, 18); assert(p.manifest.everyDebtLineRetained); assert(p.manifest.withinLimit);
});
test('Quadre i 18 IDEA retenen literal exacte', () => {
  const b = fixture(), p = make(b);
  for (const r of [p.manifest.quadre, ...p.manifest.ideas]) assert(p.files.get(BOOK).includes(b.subarray(r.start, r.end)));
});
test('totes matrius romanen actives fins i tot fila FET o desconeguda', () => {
  const p = make(); const m = p.files.get(`${ACTIVE}_matrius_literal.md`).toString();
  assert(m.includes('| P0-01 | Fet | FET | No reclassificar. |')); assert(m.includes('| P1-90 | Skills | PARCIAL |'));
});
test('secció de deute fora matrius conserva paràgrafs sense repetir ID', () => {
  const p = make(), t = p.files.get(`${ACTIVE}_deutes_fora_matrius_literal.md`).toString();
  assert(t.includes('Un altre paràgraf complet')); assert(t.includes('Continuació de dos línies preservada.'));
});
test('partició cobreix cada byte una vegada i reconstruïx original', () => {
  const b = fixture(), p = make(b); let offset = 0;
  for (const r of p.manifest.partition) { assert.equal(r.start, offset); assert.equal(sha(b.subarray(r.start, r.end)), r.sha256); offset = r.end; }
  assert.equal(offset, b.length); assert.deepEqual(Buffer.concat(p.manifest.partition.map(r => b.subarray(r.start, r.end))), b);
  assert.deepEqual(p.cold, b);
});
test('CRLF, accents i Unicode conserven offsets de bytes', () => {
  const b = fixture('\r\n'), p = make(b); verifyRoutes(p, b); assert(p.files.get(BOOK).includes(Buffer.from('\r\n')));
});
test('SHA divergent falla tancat', () => {
  assert.throws(() => projectD3(fixture(), { expectedSha256: '0'.repeat(64), mode: 'satellites' }), { code: 'D3_PREIMAGE_MISMATCH' });
});
test('SHA absent falla tancat', () => { assert.throws(() => projectD3(fixture()), { code: 'D3_PREIMAGE_MISMATCH' }); });
test('IDEA absent falla tancat', () => {
  const b = Buffer.from(fixture().toString().replace('IDEA-479 ·', 'IDEA-999 ·'));
  assert.throws(() => make(b), { code: 'D3_IDEA_ABSENT' });
});
test('IDEA duplicada no se selecciona arbitràriament', () => {
  const b = Buffer.concat([fixture(), Buffer.from('### IDEA-463 · Duplicada\n\nNo assumir.\n')]);
  assert.throws(() => make(b), { code: 'D3_IDEA_AMBIGUOUS' });
});
test('Quadre duplicat no se selecciona arbitràriament', () => {
  const b = Buffer.concat([fixture(), Buffer.from('## Quadre de Comandament Viu duplicat\n')]);
  assert.throws(() => make(b), { code: 'D3_QUADRE_AMBIGUOUS' });
});
test('no confon headings dins de tanca amb definicions IDEA', () => {
  const b = fixture('\n', '```md\n### IDEA-463 · Falsa\nP0-FAKE\n```\n\n'), p = make(b);
  assert.equal(p.manifest.ideas.length, 18);
});
test('UTF8 corrupte no es normalitza silenciosament', () => {
  const b = Buffer.concat([fixture(), Buffer.from([255])]); assert.throws(() => make(b));
});
test('pressupost estricte sense satèl·lits no s’escriu quan excedix', () => {
  const b = fixture(), p = make(b, { mode: 'inline', limitBytes: 100 });
  assert.equal(p.manifest.withinLimit, false);
  const tmp = fs.mkdtempSync(path.join(tmpRoot, 'd3-budget-'));
  try { const dest = path.join(tmp, 'nou'); assert.throws(() => writeProposal(p, dest), { code: 'D3_BUDGET_EXCEEDED' }); assert(!fs.existsSync(dest)); }
  finally { fs.rmSync(tmp, { recursive: true, force: true }); }
});
test('publicació atòmica en destí nou no altera cap byte d’origen', () => {
  const p = make(), tmp = fs.mkdtempSync(path.join(tmpRoot, 'd3-write-'));
  try { const dest = path.join(tmp, 'nou'); writeProposal(p, dest); assert.deepEqual(fs.readFileSync(path.join(dest, 'cold', p.manifest.cold.filename)), p.cold); assert.equal(JSON.parse(fs.readFileSync(path.join(dest, 'manifest.json'))).source.sha256, p.manifest.source.sha256); }
  finally { fs.rmSync(tmp, { recursive: true, force: true }); }
});
test('destí existent rebutjat fins i tot buit', () => {
  const p = make(), tmp = fs.mkdtempSync(path.join(tmpRoot, 'd3-existing-'));
  try { assert.throws(() => writeProposal(p, tmp), { code: 'D3_DESTINATION_EXISTS' }); assert.deepEqual(fs.readdirSync(tmp), []); }
  finally { fs.rmSync(tmp, { recursive: true, force: true }); }
});
test('pare simbòlic rebutjat sense escriure fora', () => {
  const p = make(), tmp = fs.mkdtempSync(path.join(tmpRoot, 'd3-link-'));
  try { fs.mkdirSync(path.join(tmp, 'real')); fs.symlinkSync(path.join(tmp, 'real'), path.join(tmp, 'link')); assert.throws(() => writeProposal(p, path.join(tmp, 'link', 'nou')), { code: 'D3_SYMLINK' }); assert.deepEqual(fs.readdirSync(path.join(tmp, 'real')), []); }
  finally { fs.rmSync(tmp, { recursive: true, force: true }); }
});
test('opcions ambigua o límit no enter es rebutgen', () => {
  assert.throws(() => make(fixture(), { mode: 'trenca' }), { code: 'D3_OPTIONS' });
  assert.throws(() => make(fixture(), { limitBytes: 1.5 }), { code: 'D3_OPTIONS' });
});
test('el mode de satèl·lits declara proposta i doble custòdia pendent real', () => {
  const m = make().manifest; assert.equal(m.proposalOnly, true); assert.equal(m.requiresHumanDecision, true);
  assert.equal(m.custody.liveProof, false); assert.equal(m.custody.requirePrePodaCommitContainingExactSource, true);
});
test('CLI no admet cap acció d’aplicació o ordre executable', () => { assert.equal(main(['--apply', 'sí']), 1); });
test('proposta falsificada amb path traversal no escriu fora staging', () => {
  const p = make(), tmp = fs.mkdtempSync(path.join(tmpRoot, 'd3-traversal-'));
  try {
    p.files.set('../../escape.md', Buffer.from('maliciós'));
    assert.throws(() => writeProposal(p, path.join(tmp, 'nou')), { code: 'D3_PAYLOAD_PATH' });
    assert.deepEqual(fs.readdirSync(tmp), []);
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
});
test('manifest falsificat amb destí fred divergent falla sense escriure', () => {
  const p = make(), tmp = fs.mkdtempSync(path.join(tmpRoot, 'd3-cold-path-'));
  try {
    p.manifest.cold.filename = '../../escape.md';
    assert.throws(() => writeProposal(p, path.join(tmp, 'nou')), { code: 'D3_PROPOSAL_DIVERGENT' }); assert.deepEqual(fs.readdirSync(tmp), []);
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
});
test('payload falsificat amb nom vàlid tampoc s’accepta', () => {
  const p = make(), tmp = fs.mkdtempSync(path.join(tmpRoot, 'd3-bytes-'));
  try {
    p.files.set(BOOK, Buffer.from('modificat'));
    assert.throws(() => writeProposal(p, path.join(tmp, 'nou')), { code: 'D3_PROPOSAL_DIVERGENT' }); assert.deepEqual(fs.readdirSync(tmp), []);
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
});

test('satèl·lits germans mantenen base dels enllaços relatius originals', () => {
  const p = make();
  for (const name of p.files.keys()) assert.equal(path.posix.dirname(name), path.posix.dirname(BOOK));
});
