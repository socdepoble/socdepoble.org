import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fixture, writeDoc } from './helpers/documental.mjs';
import { draft } from '../tooling/wiki/document.mjs';
import { openTurn, deliverContext, bindPlan, readTurn } from '../tooling/documental/turns.mjs';
import { resultatPreflight, empremtaNormativaPla, sincronitzaPlaPropi } from '../tooling/wiki/contracte-jarvis-fluidesa.mjs';
const hash = raw => createHash('sha256').update(raw).digest('hex');

function setup(t) {
  const root = fs.realpathSync(fixture(t)), turn = openTurn(root, { actor: 'codex', scope: 'documents' });
  const file = '_wiki_de_poble/04_escriptori/261129_2142_pla_implementacio_jarvis.md';
  const delivery = deliverContext(root, turn.turn_id, { route: 'pla.implementacio', file });
  const content = draft(delivery, { title: 'Pla de prova Jarvis', description: 'Pla per provar la sincronia explícita' })
    .replaceAll('[pendent]', 'Resultat comprovat amb evidència.');
  const plan = { file, content };
  const priorPlan = plan.content.replace('<!-- SDP:SECTION pla.implementacio.s5 -->',
    '### 4. Guió Viu de Coordinació Atòmica\n\n- Missatge antic.\n\n<!-- SDP:SECTION pla.implementacio.s5 -->');
  writeDoc(root, { ...plan, content: priorPlan });
  bindPlan(root, turn.turn_id, plan.file);
  const current = priorPlan.replace('- Missatge antic.', '- Missatge nou.');
  fs.writeFileSync(path.join(root, plan.file), current);
  const record = path.join(root, '.agents/runtime/turns', turn.turn_id + '.json');
  const request = { root, turnId: turn.turn_id, actor: 'codex', priorPlan,
    expectedPlanSha256: hash(current), expectedRevision: readTurn(root, turn.turn_id).revision };
  return { root, request, record, file: path.join(root, plan.file), priorPlan, current };
}

for (const decision of ['deny', 'ask', 'force_ask', 'unknown', 'ALLOW', '']) test(`preflight ${decision || 'buit'} mai dona èxit`, () => {
  const r = resultatPreflight({ decision, reason: 'Motiu de prova' });
  assert.equal(r.ok, false); assert.equal(r.exitCode, 2);
  assert.equal(r.popupRisk, ['ask', 'force_ask'].includes(decision));
});
test('preflight només allow és èxit i rebutja respostes absents', () => {
  assert.equal(resultatPreflight({ decision: 'allow' }).exitCode, 0);
  assert.equal(resultatPreflight(null).ok, false);
  assert.equal(resultatPreflight({ decision: {} }).ok, false);
});
test('preview és lectura pura amb estat/state i expiresAt actuals', t => {
  const s = setup(t), raw = fs.readFileSync(s.record);
  const result = sincronitzaPlaPropi(s.request);
  assert.equal(result.changed, true); assert.equal(result.applied, false);
  assert.deepEqual(fs.readFileSync(s.record), raw);
  assert.equal(fs.existsSync(s.record + '.lock'), false);
});
test('apply explícit canvia només el torn propi sota pany i deixa traça', t => {
  const s = setup(t), other = openTurn(s.root, { actor: 'claude' });
  const otherFile = path.join(s.root, '.agents/runtime/turns', other.turn_id + '.json'), before = fs.readFileSync(otherFile);
  const result = sincronitzaPlaPropi({ ...s.request, apply: true });
  assert.equal(result.applied, true);
  const turn = readTurn(s.root, s.request.turnId);
  assert.equal(turn.plan.hash, hash(s.current)); assert.equal(turn.revision, s.request.expectedRevision + 1);
  assert.equal(turn.verification, null); assert.equal(turn.state, 'planned');
  assert.equal(turn.history.at(-1).action, 'jarvis-sync-own-plan');
  assert.deepEqual(fs.readFileSync(otherFile), before);
  assert.throws(() => sincronitzaPlaPropi({ ...s.request, apply: true }), /revisió/);
});
test('una sola captura de preimatge no pot autoritzar una norma nova', t => {
  const s = setup(t);
  const changed = s.current.replace('## Canvis proposats', '## Canvis nous proposats');
  fs.writeFileSync(s.file, changed);
  assert.throws(() => sincronitzaPlaPropi({ ...s.request, expectedPlanSha256: hash(changed), apply: true }), /norma/);
});
for (const change of ['actor', 'revision', 'oldPlan', 'currentHash']) test(`CAS refusa ${change} divergent sense escriure`, t => {
  const s = setup(t), raw = fs.readFileSync(s.record), request = { ...s.request, apply: true };
  if (change === 'actor') request.actor = 'claude';
  if (change === 'revision') request.expectedRevision++;
  if (change === 'oldPlan') request.priorPlan += '\n';
  if (change === 'currentHash') request.expectedPlanSha256 = '0'.repeat(64);
  assert.throws(() => sincronitzaPlaPropi(request));
  assert.deepEqual(fs.readFileSync(s.record), raw);
});
for (const phase of ['closed', 'expired']) test(`torn ${phase} no es reobri ni es declara sincronitzat`, t => {
  const s = setup(t), turn = JSON.parse(fs.readFileSync(s.record));
  if (phase === 'closed') turn.state = 'closed'; else turn.expiresAt = '2000-01-01T00:00:00Z';
  fs.writeFileSync(s.record, JSON.stringify(turn)); const raw = fs.readFileSync(s.record);
  assert.throws(() => sincronitzaPlaPropi({ ...s.request, apply: true }));
  assert.deepEqual(fs.readFileSync(s.record), raw);
});
test('pany existent refusa sense recuperar-lo ni perdre dades', t => {
  const s = setup(t), raw = fs.readFileSync(s.record);
  fs.writeFileSync(s.record + '.lock', 'ocupat');
  assert.throws(() => sincronitzaPlaPropi({ ...s.request, apply: true }), /EEXIST/);
  assert.deepEqual(fs.readFileSync(s.record), raw); assert.equal(fs.readFileSync(s.record + '.lock', 'utf8'), 'ocupat');
});
test('canvi de pla després de preview es revalida dins del lock', t => {
  const s = setup(t), raw = fs.readFileSync(s.record), original = fs.openSync;
  let raced = false;
  fs.openSync = (...args) => {
    const fd = original(...args);
    if (args[0] === s.record + '.lock') { raced = true; fs.appendFileSync(s.file, '\nCanvi concurrent\n'); }
    return fd;
  };
  try { assert.throws(() => sincronitzaPlaPropi({ ...s.request, apply: true }), /CAS del pla/); }
  finally { fs.openSync = original; }
  assert.equal(raced, true); assert.deepEqual(fs.readFileSync(s.record), raw);
  assert.match(fs.readFileSync(s.file, 'utf8'), /Canvi concurrent/);
  assert.equal(fs.existsSync(s.record + '.lock'), false);
});
for (const kind of ['symlink', 'hardlink']) test(`pla ${kind} no pot participar en un sync`, t => {
  const s = setup(t), source = path.join(s.root, 'other.md');
  fs.writeFileSync(source, s.current); fs.unlinkSync(s.file);
  if (kind === 'symlink') fs.symlinkSync(source, s.file); else fs.linkSync(source, s.file);
  assert.throws(() => sincronitzaPlaPropi({ ...s.request, apply: true }), /regular/);
});
test('títols dins de codi/comentaris no alteren la frontera normativa', () => {
  const block = '### 4. Guió Viu de Coordinació Atòmica\nantic\n## Verificació\nnorma\n';
  const prefix = '```md\n### 4. Guió Viu de Coordinació Atòmica\n```\n<!--\n### 4. Guió Viu de Coordinació Atòmica\n-->\n';
  assert.equal(empremtaNormativaPla(prefix + block), empremtaNormativaPla(prefix + block.replace('antic', 'nou')));
  assert.notEqual(empremtaNormativaPla(block), empremtaNormativaPla(block.replace('norma', 'altra')));
  assert.throws(() => empremtaNormativaPla(prefix), /absent/);
  assert.throws(() => empremtaNormativaPla(block + block), /ambigu/);
});
test('apply ha de ser booleà i la petició completa: cap flag dubtós activa escriptura', t => {
  const s = setup(t);
  for (const value of ['true', 1, null]) assert.throws(() => sincronitzaPlaPropi({ ...s.request, apply: value }), /incompleta/);
  assert.throws(() => sincronitzaPlaPropi(), /incompleta/);
});
