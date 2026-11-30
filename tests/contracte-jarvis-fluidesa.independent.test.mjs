import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fixture, writeDoc } from './helpers/documental.mjs';
import { draft } from '../tooling/wiki/document.mjs';
import { openTurn, deliverContext, bindPlan, readTurn } from '../tooling/documental/turns.mjs';
import { empremtaNormativaPla, sincronitzaPlaPropi } from '../tooling/wiki/contracte-jarvis-fluidesa.mjs';
const sha = x => createHash('sha256').update(x).digest('hex');
function propi(t) {
  const root = fs.realpathSync(fixture(t)), turn = openTurn(root, { actor: 'codex', scope: 'documents' });
  const file = '_wiki_de_poble/04_escriptori/261129_2200_pla_implementacio_independent.md';
  const d = deliverContext(root, turn.turn_id, { route: 'pla.implementacio', file });
  const raw = draft(d, { title: 'Pla independent', description: 'Revisió independent del contracte de sincronització' })
    .replaceAll('[pendent]', 'Verificat.')
    .replace('<!-- SDP:SECTION pla.implementacio.s5 -->', '### 4. Guió Viu de Coordinació Atòmica\n\nConversa.\n\n<!-- SDP:SECTION pla.implementacio.s5 -->');
  writeDoc(root, { file, content: raw }); bindPlan(root, turn.turn_id, file);
  return { root, file: path.join(root, file), request: { root, turnId: turn.turn_id, actor: 'codex', priorPlan: raw, expectedPlanSha256: sha(raw), expectedRevision: readTurn(root, turn.turn_id).revision } };
}
function arbre(root) {
  const out = {};
  function walk(dir) {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const f = path.join(dir, e.name);
      if (e.isDirectory()) walk(f); else out[path.relative(root, f)] = sha(fs.readFileSync(f));
    }
  }
  walk(root); return out;
}
test('independent: apply d’un pla ja coincident és no-op sense pany ni cap escriptura', t => {
  const s = propi(t), before = arbre(s.root);
  const r = sincronitzaPlaPropi({ ...s.request, apply: true });
  assert.equal(r.changed, false); assert.equal(r.applied, false);
  assert.deepEqual(arbre(s.root), before);
});
test('independent: un canvi de conversa sincronitzable no tolera canvis en comentaris normatius del peu', t => {
  const s = propi(t), current = s.request.priorPlan.replace('Conversa.', 'Conversa nova.') + '\n<!-- norma nova al peu -->\n';
  fs.writeFileSync(s.file, current); const before = arbre(s.root);
  assert.throws(() => sincronitzaPlaPropi({ ...s.request, expectedPlanSha256: sha(current), apply: true }), /norma/);
  assert.deepEqual(arbre(s.root), before);
});
test('independent: fences llargues, fences curtes interiors i títols falsos no oculten norma real', () => {
  const prefix = '````md\n```\n### 4. Guió Viu de Coordinació Atòmica\n```\n````\n';
  const raw = prefix + '### 4. Guió Viu de Coordinació Atòmica\n\nantic\n\n## Verificació\nNorma real\n';
  assert.equal(empremtaNormativaPla(raw), empremtaNormativaPla(raw.replace('antic', 'nou')));
  assert.notEqual(empremtaNormativaPla(raw), empremtaNormativaPla(raw.replace('Norma real', 'Norma canviada')));
});
test('independent: una nova conversa amb heading Guió duplicat refusa abans d’escriure', t => {
  const s = propi(t), current = s.request.priorPlan.replace('Conversa.', 'Conversa.\n### 4. Guió Viu de Coordinació Atòmica\nSegon guió.');
  fs.writeFileSync(s.file, current); const before = arbre(s.root);
  assert.throws(() => sincronitzaPlaPropi({ ...s.request, expectedPlanSha256: sha(current), apply: true }), /ambigu/);
  assert.deepEqual(arbre(s.root), before);
});
