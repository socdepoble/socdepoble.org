import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fixture } from './helpers/documental.mjs';
import { openTurn } from '../tooling/documental/turns.mjs';
import { createDraft } from '../tooling/wiki/document.mjs';
import { checkOlivera, avui } from '../tooling/gates/porta-olivera.mjs';
import { inspeccionaText } from '../tooling/gates/porta-plantilla-viva.mjs';

for (const route of ['prompt.local', 'prompt.consell']) test(`Olivera i plantilla-viva accepten ${route} amb el mateix rebut`, t => {
  const root = fixture(t), turn = openTurn(root, { actor: 'paritat', scope: 'documents' });
  const desk = '_wiki_de_poble/04_escriptori', day = avui();
  const plan = `${desk}/${day}_1000_pla_implementacio_paritat.md`, file = `${desk}/${day}_1000_prompt_paritat.md`;
  createDraft(root, turn.turn_id, { route: 'pla.implementacio', file: plan, title: 'Pla de paritat', description: 'Pla de prova de les dues rutes de prompt' });
  fs.writeFileSync(path.join(root, plan), fs.readFileSync(path.join(root, plan), 'utf8').replaceAll('[pendent]', 'Verificat amb prova determinista.'));
  createDraft(root, turn.turn_id, { route, file, title: 'Paritat de portes', description: 'Prompt de prova que conserva la plantilla normativa íntegra' });
  let raw = fs.readFileSync(path.join(root, file), 'utf8').replaceAll('[pendent]', 'Verificat amb prova determinista.');
  if (route === 'prompt.local') raw = raw.replace(/^(## 0\..*)$/m, '$1\n\n- [x] Escriptori i pla verificats.');
  assert.deepEqual(inspeccionaText(root, file, raw).errors, []);
  assert.deepEqual(checkOlivera(root, { contingut: raw, fitxer: file }).errors, []);
  if (route === 'prompt.consell') {
    const forged = raw.replace(/^reflex:.*$/m, 'reflex: sdp:torn_11111111-1111-4111-8111-111111111111:22222222-2222-4222-8222-222222222222');
    assert.ok(checkOlivera(root, { contingut: forged, fitxer: file }).errors.some(e => e.includes('secció 0')));
    assert.ok(inspeccionaText(root, file, raw.replace('## Context', '## Context alterat')).errors.length);
  } else {
    assert.ok(checkOlivera(root, { contingut: raw.replace('- [x]', '- [ ]'), fitxer: file }).errors.length);
    assert.ok(checkOlivera(root, { contingut: raw.replace(/^## 0\..*\n[\s\S]*?(?=^## )/m, ''), fitxer: file }).errors.length);
  }
});
