import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fixture, validDoc, writeDoc, relay, REPO } from './helpers/documental.mjs';
import { openTurn, deliverContext, readTurn, bindPlan, checkTurn, activeReceipts, validateDocument } from '../tooling/documental/turns.mjs';
import { authorizeDocumentCommand } from '../tooling/documental/command-policy.mjs';
import { createDraft } from '../tooling/wiki/document.mjs';
const oldFile = '_wiki_de_poble/04_escriptori/261129_1707_auditoria_codex.md';
const nextFile = '_wiki_de_poble/04_escriptori/261129_1710_auditoria_codex.md';
function setup(t) {
  const root = fixture(t), turn = openTurn(root, { scope: 'documents' }), id = turn.turn_id;
  const old = deliverContext(root, id, { route: 'auditoria', file: oldFile });
  const opts = { route: 'auditoria', file: nextFile, title: 'Prova', description: 'Prova del minut creuat sense document antic', replaceContext: old.reflex };
  return { root, id, old, opts };
}
function finish(s) {
  const file = path.join(s.root, nextFile);
  fs.writeFileSync(file, fs.readFileSync(file, 'utf8').replaceAll('[pendent]', 'Verificat.'));
  const plan = validDoc(s.root, { turn: readTurn(s.root, s.id), route: 'pla.implementacio', suffix: 'pla' });
  writeDoc(s.root, plan); bindPlan(s.root, s.id, plan.file); relay(s.root, s.id);
  return checkTurn(s.root, s.id);
}
test('context1707 absent substituït explícitament per create1710: tancament sense fals eliminat', t => {
  const s = setup(t); createDraft(s.root, s.id, s.opts);
  assert.deepEqual(finish(s).errors, []);
  const turn = readTurn(s.root, s.id), old = turn.receipts[s.old.reflex.split(':').at(-1)];
  assert.ok(old.supersededBy); assert.ok(turn.history.some(e => e.action === 'context-superseded'));
  assert.equal(activeReceipts(turn).some(r => r.file === oldFile), false);
});
test('sense substitució explícita conserva la detecció conservadora', t => {
  const s = setup(t); delete s.opts.replaceContext; createDraft(s.root, s.id, s.opts);
  assert.match(finish(s).errors.join(), /Document eliminat sense relleu.*1707/);
});
test('create real antic després esborrat mai es pot substituir ni ocultar', t => {
  const s = setup(t);
  createDraft(s.root, s.id, { ...s.opts, file: oldFile, replaceContext: undefined });
  fs.unlinkSync(path.join(s.root, oldFile));
  assert.throws(() => createDraft(s.root, s.id, s.opts), /materialitzat/);
  assert.equal(fs.existsSync(path.join(s.root, nextFile)), false);
});
for (const kind of ['file', 'symlink', 'hardlink']) test(`context amb destí ${kind} no es pot substituir`, t => {
  const s = setup(t), file = path.join(s.root, oldFile), source = path.join(s.root, '.agents/ESTAT.md');
  if (kind === 'file') fs.writeFileSync(file, 'existeix');
  else if (kind === 'symlink') fs.symlinkSync(source, file); else fs.linkSync(source, file);
  assert.throws(() => createDraft(s.root, s.id, s.opts));
  assert.equal(fs.existsSync(path.join(s.root, nextFile)), false);
});
test('rebut d’un altre torn i ruta igual no són substitucions', t => {
  const s = setup(t), other = openTurn(s.root);
  assert.throws(() => createDraft(s.root, other.turn_id, s.opts), /context/);
  assert.throws(() => createDraft(s.root, s.id, { ...s.opts, file: oldFile }), /context/);
});
test('create fallit no consumix el context reservat', t => {
  const s = setup(t); fs.writeFileSync(path.join(s.root, nextFile), 'concurrent');
  assert.throws(() => createDraft(s.root, s.id, s.opts), /EEXIST/);
  assert.equal(activeReceipts(readTurn(s.root, s.id)).some(r => r.file === oldFile), true);
});
test('reaparéixer amb el reflex substituït queda rebutjat', t => {
  const s = setup(t); createDraft(s.root, s.id, s.opts);
  const raw = fs.readFileSync(path.join(s.root, nextFile), 'utf8').replace(/reflex: .*/, `reflex: ${s.old.reflex}`);
  fs.writeFileSync(path.join(s.root, oldFile), raw);
  assert.match(validateDocument(s.root, raw, oldFile).join(), /inactiu/);
  assert.match(finish(s).errors.join(), /inactiu/);
});
test('substitució sense traça o amb reemplaç esborrat no amaga cap absència', t => {
  const s = setup(t); createDraft(s.root, s.id, s.opts);
  const turn = readTurn(s.root, s.id);
  turn.history = turn.history.filter(e => e.action !== 'context-superseded');
  assert.throws(() => activeReceipts(turn), /traça/);
  fs.unlinkSync(path.join(s.root, nextFile));
  assert.match(checkTurn(s.root, s.id).errors.join(), /Document eliminat sense relleu.*1710/);
});

test('fitxer que existia a l’inventari inicial mai es considera context buit', t => {
  const root = fixture(t); fs.writeFileSync(path.join(root, oldFile), 'anterior');
  const turn = openTurn(root), id = turn.turn_id, old = deliverContext(root, id, { route: 'auditoria', file: oldFile });
  fs.unlinkSync(path.join(root, oldFile));
  assert.throws(() => createDraft(root, id, { route: 'auditoria', file: nextFile, title: 'Prova', description: 'Prova de document preexistent', replaceContext: old.reflex }), /materialitzat/);
});
test('una ruta o contracte diferent no pot consumir un context alié', t => {
  const s = setup(t);
  assert.throws(() => createDraft(s.root, s.id, { ...s.opts, route: 'pla.implementacio' }), /context/);
  fs.appendFileSync(path.join(s.root, '.agents/protocolledge.json'), '\n');
  assert.throws(() => createDraft(s.root, s.id, s.opts), /context/);
});
test('un fitxer aparegut entre prepare i commit conserva el context i la creació pendent', t => {
  const s = setup(t), original = fs.writeFileSync;
  let injected = false;
  fs.writeFileSync = (...args) => {
    const result = original(...args);
    if (!injected && typeof args[0] === 'number') { injected = true; original(path.join(s.root, oldFile), 'concurrent'); }
    return result;
  };
  try { assert.throws(() => createDraft(s.root, s.id, s.opts), /materialitzat/); }
  finally { fs.writeFileSync = original; }
  assert.equal(injected, true);
  const turn = readTurn(s.root, s.id);
  assert.equal(activeReceipts(turn).some(r => r.file === oldFile), true);
  assert.ok(Object.values(turn.receipts).some(r => r.file === nextFile && r.creation?.state === 'prepared'));
});

test('P13 autoritza el flag explícit amb el context antic i refusa un rebut invàlid', t => {
  const s = setup(t), cli = 'tooling/wiki/document.mjs';
  fs.mkdirSync(path.join(s.root, 'tooling/wiki'), { recursive: true });
  fs.copyFileSync(path.join(REPO, cli), path.join(s.root, cli));
  const command = `node ${cli} create --turn-id ${s.id} --route auditoria --file ${nextFile} --title Prova --description "Prova de política documental" --replace-context ${s.old.reflex}`;
  const payload = text => ({ tool_name: 'Bash', cwd: s.root, tool_input: { command: text } });
  assert.equal(authorizeDocumentCommand(payload(command), s.root).kind, 'document-mutation');
  assert.throws(() => authorizeDocumentCommand(payload(command.replace(s.old.reflex, 'inventat')), s.root), /context/);
  assert.throws(() => authorizeDocumentCommand(payload(command.replace(nextFile, oldFile)), s.root), /context/);
  assert.throws(() => authorizeDocumentCommand(payload(command.replace(' create ', ' context ')), s.root), /Flag/);
});
