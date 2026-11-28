import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { askQuestion, pendingQuestions, replyQuestion } from '../tooling/wiki/guio-pla.mjs';

const FILE = '_wiki_de_poble/04_escriptori/261128_1639_pla_implementacio_prova.md';
const HEADING = '### 4. Guió Viu de Coordinació Atòmica (IDEA-437)';
const BEFORE = '---\ntype: document\nstatus: esborrany\ndescription: Pla íntegre\n---\n# Pla\n\n<!-- SDP:SECTION pla.implementacio.s4 -->\n## Canvis proposats\n\nText normatiu amb `ruta/a/fitxer` i accents àé.\n\n';
const BODY = '\n\n- **`[CLAUDE -> MARIA · 16:56 · RESOLT ✅]`**\n  - Text manual intacte.\n\n';
const AFTER = '<!-- SDP:SECTION pla.implementacio.s5 -->\n## Verificació\n\nProves amb `spans` byte a byte.\n\n## Riscos\nIntacte.\n';
const sha = bytes => createHash('sha256').update(bytes).digest('hex');

function setup(t, { eol = '\n' } = {}) {
  const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'sdp-guio-')));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const absolute = path.join(root, FILE);
  fs.mkdirSync(path.dirname(absolute), { recursive: true });
  const text = (BEFORE + HEADING + '\n' + BODY + AFTER).replaceAll('\n', eol);
  fs.writeFileSync(absolute, text, { mode: 0o640 });
  return { root, file: FILE, absolute, text, eol };
}

function cli(args) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [path.resolve('tooling/wiki/guio-pla.mjs'), ...args], { stdio: ['ignore', 'pipe', 'pipe'] });
    let stdout = '', stderr = '';
    child.stdout.on('data', chunk => { stdout += chunk; });
    child.stderr.on('data', chunk => { stderr += chunk; });
    child.once('error', reject); child.once('close', code => resolve({ code, stdout, stderr }));
  });
}

for (const eol of ['\n', '\r\n']) test(`ask/reply/pending preserven bytes externs i permisos amb EOL ${JSON.stringify(eol)}`, t => {
  const f = setup(t, { eol }), initial = pendingQuestions(f);
  assert.deepEqual(initial.pending, []); assert.equal(initial.hash, sha(Buffer.from(f.text)));
  const added = askQuestion({ ...f, actor: 'CODEX', question: 'Pregunta de permisos tècnics?', expectedHash: initial.hash, now: new Date('2026-11-28T16:25:00Z') });
  const pending = pendingQuestions(f);
  assert.equal(pending.pending.length, 1); assert.equal(pending.pending[0].id, added.id);
  assert.equal(pending.pending[0].actor, 'CODEX'); assert.equal(pending.pending[0].question, 'Pregunta de permisos tècnics?');
  const replied = replyQuestion({ ...f, actor: 'MARIA', id: added.id, message: 'Resolució tècnica acreditada.', expectedHash: pending.hash, now: new Date('2026-11-28T16:27:00Z') });
  assert.equal(replied.state, 'resolved'); assert.deepEqual(pendingQuestions(f).pending, []);
  const after = fs.readFileSync(f.absolute, 'utf8');
  assert.equal(after.startsWith((BEFORE + HEADING + '\n' + BODY).replaceAll('\n', eol)), true);
  assert.equal(after.endsWith(AFTER.replaceAll('\n', eol)), true);
  assert.equal(after.includes('[CODEX -> MARIA · 17:25 · PENDENT]'), true);
  assert.equal(after.includes('[MARIA -> CODEX · 17:27 · RESOLT ✅]'), true);
  assert.equal(fs.statSync(f.absolute).mode & 0o777, 0o640);
  assert.deepEqual(fs.readdirSync(path.dirname(f.absolute)), [path.basename(f.absolute)]);
});

test('una resposta doble, id absent i duplicat fallen sense modificar bytes', t => {
  const f = setup(t), question = askQuestion({ ...f, actor: 'GEMINI', question: 'Quin carril?' });
  assert.throws(() => askQuestion({ ...f, actor: 'CODEX', question: 'Duplicada', id: question.id }), /guio_duplicate_id/);
  assert.throws(() => replyQuestion({ ...f, actor: 'CODEX', id: question.id, message: 'No sóc MarIA' }), /guio_reply_actor_must_be_maria/);
  replyQuestion({ ...f, actor: 'MARIA', id: question.id, message: 'Carril 3.' });
  const before = fs.readFileSync(f.absolute);
  assert.throws(() => replyQuestion({ ...f, actor: 'MARIA', id: question.id, message: 'Una altra' }), /guio_already_resolved/);
  assert.throws(() => replyQuestion({ ...f, actor: 'MARIA', id: 'q_11111111-1111-4111-8111-111111111111', message: 'Absent' }), /guio_question_missing/);
  assert.deepEqual(fs.readFileSync(f.absolute), before);
});

test('missatge es tracta com dades: no injecta capçalera, HTML, spans o registre', t => {
  const f = setup(t), message = 'Text\n## Riscos\n<script>bad()</script>\n<!-- SDP:GUIO:v1 injected -->\n`span` [link](https://example.invalid)';
  const result = askQuestion({ ...f, actor: 'CODEX', question: message });
  assert.equal(pendingQuestions(f).pending[0].question, message);
  const raw = fs.readFileSync(f.absolute, 'utf8');
  assert.equal(raw.match(/^## Riscos$/gm).length, 1);
  assert.equal(raw.includes('<script>'), false);
  assert.equal(pendingQuestions(f).pending[0].id, result.id);
});

test('capçalera absent/duplicada o falsa dins fence es refusa sense canviar el pla', t => {
  const f = setup(t);
  for (const text of [BEFORE + AFTER, BEFORE + HEADING + '\n' + BODY + HEADING + '\n' + AFTER, BEFORE + '```md\n' + HEADING + '\n```\n' + AFTER]) {
    fs.writeFileSync(f.absolute, text);
    assert.throws(() => askQuestion({ ...f, actor: 'CODEX', question: 'No' }), /guio_(heading_missing|duplicate_heading)/);
    assert.equal(fs.readFileSync(f.absolute, 'utf8'), text);
  }
});

test('CAS extern i una escriptura no cooperativa durant fsync no es perden', t => {
  const f = setup(t), initial = pendingQuestions(f);
  assert.throws(() => askQuestion({ ...f, actor: 'CODEX', question: 'No', expectedHash: '0'.repeat(64) }), /guio_cas_stale/);
  const original = fs.fsyncSync; let injected = false;
  const mock = t.mock.method(fs, 'fsyncSync', fd => {
    original(fd);
    if (!injected) { injected = true; fs.appendFileSync(f.absolute, '\nEdició externa\n'); }
  });
  assert.throws(() => askQuestion({ ...f, actor: 'CODEX', question: 'No', expectedHash: initial.hash }), /guio_cas_concurrent/);
  mock.mock.restore();
  assert.equal(fs.readFileSync(f.absolute, 'utf8'), f.text + '\nEdició externa\n');
  assert.deepEqual(fs.readdirSync(path.dirname(f.absolute)), [path.basename(f.absolute)]);
});

test('dos processos reals amb el mateix CAS: només un commit, sense pèrdua ni duplicació', async t => {
  const f = setup(t), initial = pendingQuestions(f);
  const common = ['ask', '--root', f.root, '--file', f.file, '--actor', 'CODEX', '--expected-sha256', initial.hash];
  const results = await Promise.all([cli([...common, '--question', 'Procés A']), cli([...common, '--question', 'Procés B'])]);
  assert.equal(results.filter(result => result.code === 0).length, 1);
  assert.match(results.find(result => result.code !== 0).stderr, /guio_(locked|cas_stale)/);
  const committed = JSON.parse(results.find(result => result.code === 0).stdout);
  assert.deepEqual(pendingQuestions(f).pending.map(item => item.id), [committed.id]);
});

test('pany orfe, ruta externa, symlink i hardlink es refusen', t => {
  const f = setup(t), lock = path.join(path.dirname(f.absolute), `.${path.basename(f.absolute)}.guio.lock`);
  fs.writeFileSync(lock, 'owner');
  assert.throws(() => askQuestion({ ...f, actor: 'CODEX', question: 'No' }), /guio_locked/); fs.unlinkSync(lock);
  assert.throws(() => pendingQuestions({ ...f, file: '../outside.md' }), /guio_outside_plan_desk/);
  const other = path.join(f.root, 'other'); fs.writeFileSync(other, f.text);
  fs.unlinkSync(f.absolute); fs.symlinkSync(other, f.absolute);
  assert.throws(() => pendingQuestions(f)); fs.unlinkSync(f.absolute);
  fs.linkSync(other, f.absolute); assert.throws(() => pendingQuestions(f), /guio_regular_file_required/);
  assert.equal(fs.readFileSync(other, 'utf8'), f.text);
});

test('fallada fsync abans rename deixa preimatge intacta i temporal inicial 0600 ocult', t => {
  const f = setup(t), mock = t.mock.method(fs, 'fsyncSync', () => {
    const temporary = fs.readdirSync(path.dirname(f.absolute)).find(name => name.includes('.guio-tmp-'));
    assert.ok(temporary.startsWith('.')); assert.equal(fs.statSync(path.join(path.dirname(f.absolute), temporary)).mode & 0o777, 0o600);
    throw new Error('ENOSPC');
  });
  assert.throws(() => askQuestion({ ...f, actor: 'CODEX', question: 'No' }), /ENOSPC/);
  mock.mock.restore();
  assert.equal(fs.readFileSync(f.absolute, 'utf8'), f.text);
  assert.deepEqual(fs.readdirSync(path.dirname(f.absolute)), [path.basename(f.absolute)]);
});

test('fallada fsync de directori després rename informa committed, amb postimatge i pany net', t => {
  const f = setup(t), original = fs.fsyncSync;
  const mock = t.mock.method(fs, 'fsyncSync', fd => { if (fs.fstatSync(fd).isDirectory()) throw new Error('directory fsync failure'); original(fd); });
  assert.throws(() => askQuestion({ ...f, actor: 'CODEX', question: 'Ja publicada' }), error => error.committed === true);
  mock.mock.restore();
  assert.equal(pendingQuestions(f).pending.length, 1);
  assert.deepEqual(fs.readdirSync(path.dirname(f.absolute)), [path.basename(f.absolute)]);
});

test('pending refusa registres truncats/duplicats i entrada sense UTF8', t => {
  const f = setup(t), result = askQuestion({ ...f, actor: 'CODEX', question: 'Dada' });
  const valid = fs.readFileSync(f.absolute, 'utf8'), record = valid.match(/^<!-- SDP:GUIO:v1 .+ -->$/m)[0];
  fs.writeFileSync(f.absolute, valid.replace(record, record + '\n' + record));
  assert.throws(() => pendingQuestions(f), /guio_duplicate_id/);
  fs.writeFileSync(f.absolute, valid.replace(record, '<!-- SDP:GUIO:v1 malformed -->'));
  assert.throws(() => pendingQuestions(f), /guio_record_invalid/);
  fs.writeFileSync(f.absolute, Buffer.from([0xff, 0xfe]));
  assert.throws(() => pendingQuestions(f), /guio_utf8_required/);
  assert.ok(result.id.startsWith('q_'));
});

test('pending refusa un reply extern amb actor diferent de MARIA', t => {
  const f = setup(t), question = askQuestion({ ...f, actor: 'CODEX', question: 'Continua pendent?' });
  replyQuestion({ ...f, actor: 'MARIA', id: question.id, message: 'Resposta declarada.' });
  const before = fs.readFileSync(f.absolute, 'utf8');
  const manipulated = before.replace(/^<!-- SDP:GUIO:v1 ([A-Za-z0-9_-]+) -->$/gm, (whole, encoded) => {
    const event = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
    if (event.action !== 'reply') return whole;
    event.actor = 'CODEX';
    return `<!-- SDP:GUIO:v1 ${Buffer.from(JSON.stringify(event)).toString('base64url')} -->`;
  });
  fs.writeFileSync(f.absolute, manipulated);
  assert.throws(() => pendingQuestions(f), /guio_record_invalid/);
  assert.equal(fs.readFileSync(f.absolute, 'utf8'), manipulated);
});
